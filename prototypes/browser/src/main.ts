import { FFmpeg } from "@ffmpeg/ffmpeg";
import classWorkerURL from "@ffmpeg/ffmpeg/worker?url";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";
import "./style.css";

const MAX_FILE_BYTES = 150 * 1024 * 1024;
const videoInput = document.querySelector<HTMLInputElement>("#video")!;
const audioInput = document.querySelector<HTMLInputElement>("#audio")!;
const audioModeInput = document.querySelector<HTMLSelectElement>("#audio-mode")!;
const sourceVolumeInput = document.querySelector<HTMLInputElement>("#source-volume")!;
const externalVolumeInput = document.querySelector<HTMLInputElement>("#external-volume")!;
const startInput = document.querySelector<HTMLInputElement>("#start")!;
const durationInput = document.querySelector<HTMLInputElement>("#duration")!;
const captionInput = document.querySelector<HTMLInputElement>("#caption")!;
const cropXInput = document.querySelector<HTMLInputElement>("#crop-x")!;
const cropXValue = document.querySelector<HTMLOutputElement>("#crop-x-value")!;
const loadButton = document.querySelector<HTMLButtonElement>("#load")!;
const renderButton = document.querySelector<HTMLButtonElement>("#render")!;
const cancelButton = document.querySelector<HTMLButtonElement>("#cancel")!;
const status = document.querySelector<HTMLElement>("#status")!;
const progress = document.querySelector<HTMLProgressElement>("#progress")!;
const resultPanel = document.querySelector<HTMLElement>("#result-panel")!;
const preview = document.querySelector<HTMLVideoElement>("#preview")!;
const download = document.querySelector<HTMLAnchorElement>("#download")!;
const metrics = document.querySelector<HTMLElement>("#metrics")!;

let ffmpeg: FFmpeg | null = null;
let loaded = false;
let outputUrl: string | null = null;

function updateCropLabel() {
  const value = Number(cropXInput.value);
  cropXValue.textContent =
    value === 50
      ? "Centre · 50 %"
      : value < 50
        ? `Gauche · ${value} %`
        : `Droite · ${value} %`;
}

cropXInput.addEventListener("input", updateCropLabel);
updateCropLabel();

function setStatus(message: string) {
  status.textContent = message;
}

function getEngine() {
  if (!ffmpeg) {
    ffmpeg = new FFmpeg();
    ffmpeg.on("log", ({ message }) => {
      console.debug("[FFmpeg.wasm]", message);
      if (/error|invalid|failed/i.test(message)) setStatus(message.slice(0, 240));
    });
    ffmpeg.on("progress", ({ progress: value }) => {
      progress.value = Math.max(0, Math.min(100, Math.round(value * 100)));
    });
  }
  return ffmpeg;
}

function safeText(value: string) {
  return (
    value
      .trim()
      .replace(/[\r\n]+/g, " ")
      .slice(0, 100) || "EDS STUDIO"
  );
}

async function createOverlay(text: string): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas indisponible sur ce navigateur.");
  context.font = "800 56px system-ui, -apple-system, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = 8;
  context.strokeStyle = "#080b12";
  context.fillStyle = "#ffffff";
  const lines = text.match(/.{1,24}(?:\s|$)/g)?.map((line) => line.trim()) ?? [text];
  const visibleLines = lines.slice(0, 3);
  const lineHeight = 72;
  const centerY = 1510;
  visibleLines.forEach((line, index) => {
    const y = centerY + (index - (visibleLines.length - 1) / 2) * lineHeight;
    context.strokeText(line, 540, y, 980);
    context.fillText(line, 540, y, 980);
  });
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) =>
        value ? resolve(value) : reject(new Error("Création de l’image de texte impossible.")),
      "image/png",
    );
  });
  return new Uint8Array(await blob.arrayBuffer());
}

loadButton.addEventListener("click", async () => {
  loadButton.disabled = true;
  setStatus("Téléchargement et initialisation du moteur…");
  try {
    setStatus("Chargement des fichiers FFmpeg locaux…");
    const [coreBlobURL, wasmBlobURL] = await Promise.all([
      toBlobURL(coreURL, "text/javascript"),
      toBlobURL(wasmURL, "application/wasm"),
    ]);
    setStatus("Initialisation du moteur WebAssembly…");
    await getEngine().load({
      classWorkerURL,
      coreURL: coreBlobURL,
      wasmURL: wasmBlobURL,
    });
    loaded = true;
    renderButton.disabled = false;
    cancelButton.disabled = false;
    setStatus("Moteur prêt. Sélectionne une vidéo de test (150 Mo maximum).");
  } catch (error) {
    loadButton.disabled = false;
    setStatus(error instanceof Error ? error.message : "Échec du chargement FFmpeg.wasm.");
  }
});

renderButton.addEventListener("click", async () => {
  const video = videoInput.files?.[0];
  const audio = audioInput.files?.[0];
  const audioMode = audioModeInput.value;
  const sourceVolume = Number(sourceVolumeInput.value) / 100;
  const externalVolume = Number(externalVolumeInput.value) / 100;
  const start = Number(startInput.value);
  const duration = Number(durationInput.value);
  const cropXPercent = Number(cropXInput.value);
  const cropX = cropXPercent / 100;
  if (!video) return setStatus("Sélectionne une vidéo source.");
  if (video.size > MAX_FILE_BYTES || (audio && audio.size > MAX_FILE_BYTES))
    return setStatus("Fichier trop volumineux pour le prototype navigateur (150 Mo maximum).");
  if (!["preserve", "replace", "mix"].includes(audioMode)) return setStatus("Mode audio invalide.");
  if (audioMode !== "preserve" && !audio)
    return setStatus("Sélectionne une piste audio séparée pour ce mode.");
  if (
    !Number.isFinite(sourceVolume) ||
    sourceVolume < 0 ||
    sourceVolume > 2 ||
    !Number.isFinite(externalVolume) ||
    externalVolume < 0 ||
    externalVolume > 2
  )
    return setStatus("Les volumes doivent être compris entre 0 et 200 %.");
  if (
    !Number.isFinite(start) ||
    start < 0 ||
    !Number.isFinite(duration) ||
    duration < 10 ||
    duration > 60
  )
    return setStatus("Début ou durée invalide.");
  if (!Number.isFinite(cropXPercent) || cropXPercent < 0 || cropXPercent > 100)
    return setStatus("La position du cadrage doit être comprise entre 0 et 100 %.");
  if (!loaded) return setStatus("Charge d’abord le moteur.");

  renderButton.disabled = true;
  loadButton.disabled = true;
  progress.value = 0;
  setStatus("Import du média dans la mémoire FFmpeg…");
  const engine = getEngine();
  const started = performance.now();
  const inputName = `source${video.name.toLowerCase().endsWith(".mov") ? ".mov" : ".mp4"}`;
  try {
    await engine.writeFile(inputName, await fetchFile(video));
    if (audio && audioMode !== "preserve")
      await engine.writeFile("external-audio", await fetchFile(audio));
    await engine.writeFile("overlay.png", await createOverlay(safeText(captionInput.value)));
    const ingestElapsedMs = Math.round(performance.now() - started);
    setStatus("Rendu en cours… ne ferme pas cet onglet.");
    const encodeStarted = performance.now();

    const args = [
      "-hide_banner",
      "-y",
      "-ss",
      start.toFixed(3),
      "-i",
      inputName,
      "-loop",
      "1",
      "-framerate",
      "30",
      "-i",
      "overlay.png",
    ];
    if (audio && audioMode !== "preserve") args.push("-i", "external-audio");
    const filters = [
      ` [0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920:x=(in_w-out_w)*${cropX.toFixed(2)}:y=0,setsar=1[base]`.trim(),
      "[base][1:v]overlay=0:0:shortest=1[outv]",
    ];
    if (audioMode === "replace") {
      filters.push(`[2:a]volume=${externalVolume}[outa]`);
    } else if (audioMode === "mix") {
      filters.push(
        `[0:a]volume=${sourceVolume}[original]`,
        `[2:a]volume=${externalVolume}[external]`,
        "[original][external]amix=inputs=2:duration=first:dropout_transition=2[outa]",
      );
    }
    args.push("-t", duration.toFixed(3), "-filter_complex", filters.join(";"), "-map", "[outv]");
    if (audioMode === "replace" || audioMode === "mix") args.push("-map", "[outa]");
    else if (sourceVolume !== 1) args.push("-map", "0:a?", "-af", `volume=${sourceVolume}`);
    else args.push("-map", "0:a?");
    args.push(
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "28",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-movflags",
      "+faststart",
      "result.mp4",
    );

    const exitCode = await engine.exec(args, 300_000);
    const encodeElapsedMs = Math.round(performance.now() - encodeStarted);
    if (exitCode !== 0) throw new Error(`FFmpeg a terminé avec le code ${exitCode}.`);
    const output = await engine.readFile("result.mp4");
    if (typeof output === "string")
      throw new Error("Le moteur a renvoyé un résultat texte inattendu.");
    const outputBytes = new Uint8Array(output.byteLength);
    outputBytes.set(output);
    const blob = new Blob([outputBytes.buffer], { type: "video/mp4" });
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    outputUrl = URL.createObjectURL(blob);
    preview.src = outputUrl;
    download.href = outputUrl;
    resultPanel.hidden = false;
    const elapsedMs = Math.round(performance.now() - started);
    metrics.textContent = JSON.stringify(
      {
        engine: "ffmpeg.wasm single-thread",
        engineVersion: "0.12.15",
        coreVersion: "0.12.10",
        inputName: video.name,
        inputBytes: video.size,
        externalAudio: Boolean(audio && audioMode !== "preserve"),
        audioMode,
        sourceVolume,
        externalVolume,
        outputBytes: blob.size,
        ingestElapsedMs,
        encodeElapsedMs,
        renderElapsedMs: elapsedMs,
        renderSpeedRatio: Number(((duration * 1000) / encodeElapsedMs).toFixed(2)),
        outputResolution: "1080x1920",
        cropXPercent,
        caption: safeText(captionInput.value),
      },
      null,
      2,
    );
    setStatus(
      `Rendu terminé en ${(elapsedMs / 1000).toFixed(1)} s. Vérifie la lecture et télécharge le MP4.`,
    );
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Échec du rendu.");
  } finally {
    renderButton.disabled = false;
    loadButton.disabled = loaded;
  }
});

cancelButton.addEventListener("click", () => {
  if (!ffmpeg) return;
  ffmpeg.terminate();
  ffmpeg = null;
  loaded = false;
  loadButton.disabled = false;
  renderButton.disabled = true;
  cancelButton.disabled = true;
  progress.value = 0;
  setStatus("Traitement annulé. Recharge le moteur pour recommencer.");
});

window.addEventListener("beforeunload", () => {
  if (outputUrl) URL.revokeObjectURL(outputUrl);
});
