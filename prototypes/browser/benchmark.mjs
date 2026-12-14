import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const inputPath = resolve(process.argv[2] ?? "");
const externalAudioPath = process.argv[3] ? resolve(process.argv[3]) : null;
if (!process.argv[2]) {
  throw new Error("Usage: npm run benchmark -- /path/to/benchmark-source.mp4 [external-audio.m4a]");
}

const outputDirectory = resolve(process.env.BENCHMARK_OUT ?? "./benchmark-results");
const baseUrl = process.env.BENCHMARK_URL ?? "http://127.0.0.1:4173";
const server = spawn(
  process.platform === "win32" ? "npm.cmd" : "npm",
  ["run", "dev", "--", "--host", "127.0.0.1", "--port", "4173", "--strictPort"],
  { cwd: here, stdio: ["ignore", "pipe", "pipe"], detached: process.platform !== "win32" },
);

let serverOutput = "";
server.stdout.on("data", (chunk) => (serverOutput += chunk.toString()));
server.stderr.on("data", (chunk) => (serverOutput += chunk.toString()));

async function waitForServer() {
  const started = Date.now();
  while (Date.now() - started < 60_000) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      await new Promise((resolveWait) => setTimeout(resolveWait, 500));
    }
  }
  throw new Error(`Vite did not become ready. Output: ${serverOutput}`);
}

let browser;
let browserServer;
try {
  await mkdir(outputDirectory, { recursive: true });
  await waitForServer();
  browserServer = await chromium.launchServer({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  browser = await chromium.connect(browserServer.wsEndpoint());
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const browserErrors = [];
  page.on("pageerror", (error) => browserErrors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(`console: ${message.text()}`);
    else if (message.text().includes("[FFmpeg.wasm]")) console.log(message.text());
  });
  page.on("requestfailed", (request) => {
    const failure = request.failure()?.errorText ?? "unknown";
    const isExpectedBlobAbort = request.url().startsWith("blob:") && failure === "net::ERR_ABORTED";
    if (!isExpectedBlobAbort) {
      browserErrors.push(`requestfailed: ${request.url()} — ${failure}`);
    }
  });
  page.on("worker", (worker) => {
    console.log(`worker started: ${worker.url()}`);
    worker.on("console", (message) =>
      console.log(`worker console: ${message.type()} ${message.text()}`),
    );
    worker.on("close", () => console.log(`worker closed: ${worker.url()}`));
  });

  await page.goto(baseUrl, { waitUntil: "networkidle", timeout: 60_000 });
  await page.locator("#video").setInputFiles(inputPath);
  await page.locator("#load").click();
  try {
    await page.waitForFunction(
      () => {
        const value = document.querySelector("#status")?.textContent ?? "";
        return value.includes("Moteur prêt") || /échec|impossible|erreur/i.test(value);
      },
      null,
      { timeout: 180_000 },
    );
  } catch (error) {
    throw new Error(
      `FFmpeg.wasm initialization timed out. Status: ${await page.locator("#status").textContent()}. Browser errors: ${browserErrors.join(" | ")}. ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const loadStatus = await page.locator("#status").textContent();
  if (!loadStatus?.includes("Moteur prêt")) {
    throw new Error(
      `FFmpeg.wasm initialization failed: ${loadStatus}. Browser errors: ${browserErrors.join(" | ")}`,
    );
  }

  const results = [];
  for (const duration of [10, 15, 30, 60]) {
    await page.locator("#duration").fill(String(duration));
    await page.locator("#render").click();
    await page.waitForFunction(
      () => document.querySelector("#status")?.textContent?.includes("Rendu terminé"),
      null,
      { timeout: 900_000 },
    );
    const metrics = JSON.parse(await page.locator("#metrics").innerText());
    const previewDuration = await page.locator("#preview").evaluate(
      (element) =>
        new Promise((resolvePreview, rejectPreview) => {
          const video = element;
          const timer = setTimeout(
            () => rejectPreview(new Error("MP4 preview metadata timeout")),
            30_000,
          );
          video.onloadedmetadata = () => {
            clearTimeout(timer);
            resolvePreview(video.duration);
          };
          video.onerror = () => {
            clearTimeout(timer);
            rejectPreview(new Error("Generated MP4 cannot be previewed"));
          };
          if (video.readyState >= 1) {
            clearTimeout(timer);
            resolvePreview(video.duration);
          }
        }),
    );
    const result = {
      requestedDurationSeconds: duration,
      previewDurationSeconds: Number(previewDuration),
      ...metrics,
    };
    if (Math.abs(result.previewDurationSeconds - duration) > 0.1) {
      throw new Error(
        `Duration mismatch: requested ${duration}s, got ${result.previewDurationSeconds}s`,
      );
    }
    results.push(result);
    console.log(JSON.stringify(result));
  }

  const audioResults = [];
  if (externalAudioPath) {
    await page.locator("#audio").setInputFiles(externalAudioPath);
    for (const mode of ["replace", "mix"]) {
      await page.locator("#audio-mode").selectOption(mode);
      await page.locator("#duration").fill("10");
      await page.locator("#render").click();
      await page.waitForFunction(
        () => document.querySelector("#status")?.textContent?.includes("Rendu terminé"),
        null,
        { timeout: 900_000 },
      );
      const audioMetrics = JSON.parse(await page.locator("#metrics").innerText());
      audioResults.push(audioMetrics);
      console.log(JSON.stringify({ audioMode: mode, ...audioMetrics }));
    }
  }

  if (browserErrors.length > 0) throw new Error(`Browser errors: ${browserErrors.join(" | ")}`);
  await writeFile(
    resolve(outputDirectory, "browser-wasm-results.json"),
    JSON.stringify(
      {
        engine: "FFmpeg.wasm single-thread",
        browser: browser.version(),
        operatingSystem: process.platform,
        architecture: process.arch,
        source: inputPath,
        results,
        audioResults,
      },
      null,
      2,
    ),
  );
} finally {
  if (browser) {
    await Promise.race([
      browser.close().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 10_000)),
    ]);
  }

  if (browserServer) {
    const closePromise = browserServer.close().catch(() => undefined);
    const browserServerClosed = await Promise.race([
      closePromise.then(() => true),
      new Promise((resolve) => setTimeout(() => resolve(false), 10_000)),
    ]);
    if (!browserServerClosed) {
      console.warn("Chromium server did not close within 10 seconds; terminating its process.");
      browserServer.process()?.kill("SIGKILL");
      await Promise.race([closePromise, new Promise((resolve) => setTimeout(resolve, 2_000))]);
    }
  }

  if (server.pid) {
    const signalServerGroup = (signal) => {
      try {
        if (process.platform !== "win32") process.kill(-server.pid, signal);
        else server.kill(signal);
      } catch {
        // The process group may already have exited.
      }
    };
    signalServerGroup("SIGTERM");
    const serverClosed = await Promise.race([
      new Promise((resolve) => {
        if (server.exitCode !== null || server.signalCode !== null) resolve(true);
        else server.once("exit", () => resolve(true));
      }),
      new Promise((resolve) => setTimeout(() => resolve(false), 5_000)),
    ]);
    if (!serverClosed) signalServerGroup("SIGKILL");
  }
}
