import { createServer } from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? "127.0.0.1";
const MAX_UPLOAD_BYTES = 250 * 1024 * 1024;
const MAX_RENDER_MS = 5 * 60 * 1000;
const JOB_TTL_MS = 2 * 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
const root = join(tmpdir(), "eds-ffmpeg-jobs");
await mkdir(root, { recursive: true });

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

function mediaExtension(contentType, kind) {
  const type = (contentType ?? "").split(";")[0].trim().toLowerCase();
  const accepted =
    kind === "video"
      ? new Map([
          ["video/mp4", ".mp4"],
          ["video/quicktime", ".mov"],
          ["video/x-m4v", ".m4v"],
        ])
      : new Map([
          ["audio/mpeg", ".mp3"],
          ["audio/wav", ".wav"],
          ["audio/x-wav", ".wav"],
          ["audio/mp4", ".m4a"],
          ["audio/aac", ".aac"],
        ]);
  return accepted.get(type) ?? null;
}

async function saveRequestBody(req, destination) {
  let bytes = 0;
  const limit = new Transform({
    transform(chunk, _encoding, callback) {
      bytes += chunk.length;
      if (bytes > MAX_UPLOAD_BYTES) callback(new Error("UPLOAD_TOO_LARGE"));
      else callback(null, chunk);
    },
  });
  await pipeline(req, limit, createWriteStream(destination, { flags: "wx" }));
  if (bytes === 0) throw new Error("EMPTY_UPLOAD");
  return bytes;
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const started = process.hrtime.bigint();
    const child = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), MAX_RENDER_MS);
    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk.toString()).slice(-20_000);
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
      if (code === 0) resolve({ elapsedMs, stderr });
      else reject(new Error(`FFmpeg failed (${code ?? signal}): ${stderr.slice(-3000)}`));
    });
  });
}

function probe(filePath) {
  const raw = execFileSync(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration,size:stream=codec_name,codec_type,width,height",
      "-of",
      "json",
      filePath,
    ],
    { encoding: "utf8", timeout: 15_000, maxBuffer: 1024 * 1024 },
  );
  return JSON.parse(raw);
}

const TEXT_PRESETS = {
  editorial: {
    fontFile: "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    fontSize: 48,
    x: "w*0.08",
    uppercase: false,
    box: true,
  },
  impact: {
    fontFile: "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    fontSize: 60,
    x: "(w-text_w)/2",
    uppercase: true,
    box: true,
  },
  minimal: {
    fontFile: "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    fontSize: 40,
    x: "(w-text_w)/2",
    uppercase: false,
    box: false,
  },
};

async function cleanupExpiredJobs() {
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const directory = join(root, entry.name);
        const info = await stat(directory).catch(() => null);
        if (info && Date.now() - info.mtimeMs > JOB_TTL_MS) {
          await rm(directory, { recursive: true, force: true });
        }
      }),
  );
}

await cleanupExpiredJobs();
const cleanupTimer = setInterval(() => void cleanupExpiredJobs(), CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

const server = createServer(async (req, res) => {
  res.setHeader("access-control-allow-origin", process.env.ALLOWED_ORIGIN ?? "*");
  res.setHeader("access-control-allow-methods", "GET,POST,DELETE,OPTIONS");
  res.setHeader("access-control-allow-headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  try {
    if (req.method === "GET" && url.pathname === "/health") {
      const ffmpegVersion = execFileSync("ffmpeg", ["-version"], {
        encoding: "utf8",
        timeout: 5000,
      }).split("\n")[0];
      return sendJson(res, 200, {
        ok: true,
        ffmpegVersion,
        node: process.version,
        maxUploadBytes: MAX_UPLOAD_BYTES,
      });
    }

    const uploadMatch = url.pathname.match(/^\/jobs\/([a-zA-Z0-9_-]{8,80})\/(video|audio)$/);
    if (req.method === "POST" && uploadMatch) {
      const [, jobId, kind] = uploadMatch;
      const extension = mediaExtension(req.headers["content-type"], kind);
      if (!extension) return sendJson(res, 415, { error: "unsupported_media_type" });
      const directory = join(root, jobId);
      await mkdir(directory, { recursive: true });
      const destination = join(directory, `${kind}${extension}`);
      const bytes = await saveRequestBody(req, destination);
      return sendJson(res, 201, { jobId, kind, bytes, extension });
    }

    const renderMatch = url.pathname.match(/^\/jobs\/([a-zA-Z0-9_-]{8,80})\/render$/);
    if (req.method === "POST" && renderMatch) {
      const jobId = renderMatch[1];
      const directory = join(root, jobId);
      const files = await readdir(directory).catch(() => []);
      const videoPath = files.find((name) => name.startsWith("video."));
      if (!videoPath) return sendJson(res, 404, { error: "video_not_uploaded" });
      const videoFile = join(directory, videoPath);
      const audioFile = files.find((name) => name.startsWith("audio."));
      const startMs = Number(url.searchParams.get("startMs") ?? 0);
      const durationMs = Number(url.searchParams.get("durationMs") ?? 10_000);
      const mode = url.searchParams.get("audioMode") ?? "preserve";
      const overlay = (url.searchParams.get("text") ?? "EDS STUDIO").slice(0, 100);
      const presetId = url.searchParams.get("preset") ?? "editorial";
      const preset = Object.hasOwn(TEXT_PRESETS, presetId) ? TEXT_PRESETS[presetId] : null;
      const cropX = Number(url.searchParams.get("cropX") ?? 0.5);
      if (!Number.isFinite(startMs) || startMs < 0 || !Number.isInteger(startMs))
        return sendJson(res, 400, { error: "invalid_start_ms" });
      if (
        !Number.isFinite(durationMs) ||
        durationMs < 10_000 ||
        durationMs > 60_000 ||
        !Number.isInteger(durationMs)
      )
        return sendJson(res, 400, { error: "invalid_duration_ms" });
      if (!Number.isFinite(cropX) || cropX < 0 || cropX > 1)
        return sendJson(res, 400, { error: "invalid_crop_x" });
      if (!preset) return sendJson(res, 400, { error: "invalid_text_preset" });
      if (!["preserve", "replace", "mix"].includes(mode))
        return sendJson(res, 400, { error: "invalid_audio_mode" });
      if (mode !== "preserve" && !audioFile)
        return sendJson(res, 400, { error: "audio_not_uploaded" });

      const sourceInfo = probe(videoFile);
      const sourceDurationMs = Math.floor(Number(sourceInfo.format?.duration) * 1000);
      if (!Number.isFinite(sourceDurationMs) || startMs + durationMs > sourceDurationMs + 250)
        return sendJson(res, 400, { error: "clip_out_of_bounds", sourceDurationMs });
      const hasSourceAudio = (sourceInfo.streams ?? []).some(
        (stream) => stream.codec_type === "audio",
      );
      const outputPath = join(directory, `render-${randomUUID()}.mp4`);
      let textFilter = "";
      if (overlay.length > 0) {
        const overlayPath = join(directory, `overlay-${randomUUID()}.txt`);
        const overlayText = preset.uppercase ? overlay.toLocaleUpperCase("fr-FR") : overlay;
        await writeFile(overlayPath, overlayText, "utf8");
        const textBox = preset.box ? ":box=1:boxcolor=black@0.55:boxborderw=18" : ":box=0";
        textFilter = `,drawtext=fontfile=${preset.fontFile}:textfile='${overlayPath}':x=${preset.x}:y=h*0.78:fontsize=${preset.fontSize}:fontcolor=white:borderw=3:bordercolor=black:expansion=none${textBox}`;
      }
      const baseFilter = `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920:x=(in_w-out_w)*${cropX}:y=0,setsar=1${textFilter}`;
      const args = ["-hide_banner", "-y", "-ss", (startMs / 1000).toFixed(3), "-i", videoFile];
      if (mode !== "preserve") args.push("-i", join(directory, audioFile));
      args.push("-t", (durationMs / 1000).toFixed(3));
      if (mode === "mix" && hasSourceAudio) {
        args.push(
          "-filter_complex",
          `[0:v:0]${baseFilter}[v];[0:a:0][1:a:0]amix=inputs=2:duration=first:dropout_transition=2[a]`,
          "-map",
          "[v]",
          "-map",
          "[a]",
        );
      } else {
        args.push("-vf", baseFilter, "-map", "0:v:0");
        if (mode === "replace") args.push("-map", "1:a:0");
        else if (mode === "mix") args.push("-map", "1:a:0");
        else args.push("-map", "0:a?");
      }
      args.push("-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", "-pix_fmt", "yuv420p");
      if (mode === "mix" && hasSourceAudio) args.push("-c:a", "aac", "-b:a", "128k");
      else if (mode !== "preserve" || hasSourceAudio) args.push("-c:a", "aac", "-b:a", "128k");
      args.push("-movflags", "+faststart", outputPath);

      const started = process.hrtime.bigint();
      const { elapsedMs } = await runFfmpeg(args);
      const outputStat = await stat(outputPath);
      const totalElapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
      const outputInfo = probe(outputPath);
      res.writeHead(200, {
        "content-type": "video/mp4",
        "content-length": outputStat.size,
        "content-disposition": `attachment; filename="eds-${jobId}.mp4"`,
        "x-render-time-ms": String(Math.round(elapsedMs)),
        "x-total-server-time-ms": String(Math.round(totalElapsedMs)),
        "x-input-bytes": String((await stat(videoFile)).size),
        "x-output-bytes": String(outputStat.size),
        "x-process-rss-after-render-bytes": String(process.memoryUsage().rss),
        "x-source-video-codec": String(
          (sourceInfo.streams ?? []).find((stream) => stream.codec_type === "video")?.codec_name ??
            "unknown",
        ),
        "x-output-video-codec": String(
          (outputInfo.streams ?? []).find((stream) => stream.codec_type === "video")?.codec_name ??
            "unknown",
        ),
        "x-output-duration-ms": String(Math.round(Number(outputInfo.format?.duration ?? 0) * 1000)),
        "access-control-expose-headers":
          "x-render-time-ms,x-total-server-time-ms,x-input-bytes,x-output-bytes,x-source-video-codec,x-output-video-codec,x-output-duration-ms,x-process-rss-after-render-bytes",
      });
      return createReadStream(outputPath).pipe(res);
    }

    const deleteMatch = url.pathname.match(/^\/jobs\/([a-zA-Z0-9_-]{8,80})$/);
    if (req.method === "DELETE" && deleteMatch) {
      await rm(join(root, deleteMatch[1]), { recursive: true, force: true });
      res.writeHead(204);
      return res.end();
    }

    return sendJson(res, 404, { error: "not_found" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "internal_error";
    const status = message === "UPLOAD_TOO_LARGE" ? 413 : message === "EMPTY_UPLOAD" ? 400 : 500;
    if (!res.headersSent)
      sendJson(res, status, {
        error: status === 500 ? "render_failed" : message,
        detail: status === 500 ? message.slice(0, 1500) : undefined,
      });
    else res.destroy(error instanceof Error ? error : undefined);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`EDS native FFmpeg prototype listening on :${PORT}`);
});
