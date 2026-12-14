import { createId } from "./id";

export const MAX_RENDER_SOURCE_BYTES = 250 * 1024 * 1024;

export type RenderAudioMode = "preserve" | "replace" | "mix";
export type RenderPreset = "editorial" | "impact" | "minimal";

export type NativeRenderOptions = {
  source: File;
  audio?: File | null;
  startMs: number;
  durationMs: number;
  text: string;
  preset: RenderPreset;
  cropX: number;
  audioMode: RenderAudioMode;
};

const VIDEO_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  m4v: "video/x-m4v",
};

const AUDIO_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
};

function contentType(file: File, kind: "video" | "audio"): string {
  const declared = file.type.split(";")[0]?.trim().toLowerCase();
  const allowed = kind === "video" ? VIDEO_TYPES : AUDIO_TYPES;
  if (declared && Object.values(allowed).includes(declared)) return declared;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const inferred = allowed[extension];
  if (!inferred) throw new Error(`Format ${kind} non pris en charge pour le rendu.`);
  return inferred;
}

async function ensureOk(response: Response, action: string): Promise<void> {
  if (response.ok) return;
  let detail = "";
  try {
    const payload = (await response.json()) as { error?: string; detail?: string };
    detail = payload.detail || payload.error || "";
  } catch {
    // The service may return a plain-text error.
  }
  const suffix = detail ? ` (${detail})` : "";
  throw new Error(`Échec ${action} : HTTP ${response.status}${suffix}`);
}

export async function renderNativeClip(
  options: NativeRenderOptions,
  fetcher: typeof fetch = fetch,
): Promise<Blob> {
  const { source, audio, startMs, durationMs, text, preset, cropX, audioMode } = options;
  if (source.size < 1 || source.size > MAX_RENDER_SOURCE_BYTES) {
    throw new Error("La vidéo source doit peser au maximum 250 Mo pour le rendu.");
  }
  if (!Number.isInteger(startMs) || startMs < 0) {
    throw new Error("Le début de l'extrait est invalide.");
  }
  if (!Number.isInteger(durationMs) || durationMs < 10_000 || durationMs > 60_000) {
    throw new Error("La durée de l'extrait doit être comprise entre 10 et 60 secondes.");
  }
  if (!Number.isFinite(cropX) || cropX < 0 || cropX > 1) {
    throw new Error("Le cadrage horizontal est invalide.");
  }
  if (!["editorial", "impact", "minimal"].includes(preset)) {
    throw new Error("Le preset visuel est invalide.");
  }
  if (!["preserve", "replace", "mix"].includes(audioMode)) {
    throw new Error("Le mode audio est invalide.");
  }
  if (audioMode !== "preserve" && !audio) {
    throw new Error("Ajoute une piste audio avant de la remplacer ou de la mixer.");
  }
  if (audio && audio.size > MAX_RENDER_SOURCE_BYTES) {
    throw new Error("La piste audio dépasse la limite de 250 Mo.");
  }

  const jobId = createId().replaceAll("-", "");
  const jobPath = `/api/render/jobs/${jobId}`;

  try {
    const videoResponse = await fetcher(`${jobPath}/video`, {
      method: "POST",
      headers: { "content-type": contentType(source, "video") },
      body: source,
    });
    await ensureOk(videoResponse, "l'envoi de la vidéo");

    if (audio && audioMode !== "preserve") {
      const audioResponse = await fetcher(`${jobPath}/audio`, {
        method: "POST",
        headers: { "content-type": contentType(audio, "audio") },
        body: audio,
      });
      await ensureOk(audioResponse, "l'envoi de l'audio");
    }

    const params = new URLSearchParams({
      startMs: String(startMs),
      durationMs: String(durationMs),
      audioMode,
      text: text.slice(0, 100),
      preset,
      cropX: String(cropX),
    });
    const renderResponse = await fetcher(`${jobPath}/render?${params.toString()}`, {
      method: "POST",
    });
    await ensureOk(renderResponse, "du rendu vidéo");
    const result = await renderResponse.blob();
    if (result.size === 0 || (result.type && result.type !== "video/mp4")) {
      throw new Error("Le service a renvoyé un fichier MP4 invalide.");
    }
    return result;
  } finally {
    await fetcher(jobPath, { method: "DELETE" }).catch(() => undefined);
  }
}
