export type ClipRange = {
  id: string;
  startMs: number;
  endMs: number;
  source: "manual" | "interval";
};

export type ManualClipInput = {
  startSeconds: number;
  endSeconds: number;
};

export type IntervalClipInput = {
  startSeconds: number;
  durationSeconds: number;
  stepSeconds: number;
  count: number;
  endLimitSeconds?: number;
};

export type PlannerError =
  | "invalid_source_duration"
  | "invalid_time"
  | "invalid_duration"
  | "invalid_interval"
  | "invalid_count"
  | "out_of_bounds";

export type PlannerResult = { ok: true; clips: ClipRange[] } | {
  ok: false;
  error: PlannerError;
  message: string;
};

export const MIN_CLIP_DURATION_MS = 10_000;
export const MAX_CLIP_DURATION_MS = 60_000;

function secondsToMs(value: number): number {
  return Math.round(value * 1000);
}

function validateSourceDuration(sourceDurationMs: number): PlannerResult | null {
  if (!Number.isFinite(sourceDurationMs) || sourceDurationMs <= 0) {
    return {
      ok: false,
      error: "invalid_source_duration",
      message: "La durée de la vidéo source est indisponible.",
    };
  }
  return null;
}

function validateRange(
  startMs: number,
  endMs: number,
  sourceDurationMs: number,
): PlannerResult | null {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs < 0 || endMs <= startMs) {
    return {
      ok: false,
      error: "invalid_time",
      message: "Les temps de début et de fin sont invalides.",
    };
  }
  const durationMs = endMs - startMs;
  if (durationMs < MIN_CLIP_DURATION_MS || durationMs > MAX_CLIP_DURATION_MS) {
    return {
      ok: false,
      error: "invalid_duration",
      message: "Chaque extrait doit durer entre 10 et 60 secondes.",
    };
  }
  if (endMs > sourceDurationMs) {
    return {
      ok: false,
      error: "out_of_bounds",
      message: "Un extrait dépasse la durée de la vidéo source.",
    };
  }
  return null;
}

export function createManualClip(
  input: ManualClipInput,
  sourceDurationMs: number,
  id = "manual-1",
): PlannerResult {
  const sourceError = validateSourceDuration(sourceDurationMs);
  if (sourceError) return sourceError;

  const startMs = secondsToMs(input.startSeconds);
  const endMs = secondsToMs(input.endSeconds);
  const rangeError = validateRange(startMs, endMs, sourceDurationMs);
  if (rangeError) return rangeError;

  return { ok: true, clips: [{ id, startMs, endMs, source: "manual" }] };
}

export function createIntervalClips(
  input: IntervalClipInput,
  sourceDurationMs: number,
  idPrefix = "interval",
): PlannerResult {
  const sourceError = validateSourceDuration(sourceDurationMs);
  if (sourceError) return sourceError;

  const startMs = secondsToMs(input.startSeconds);
  const durationMs = secondsToMs(input.durationSeconds);
  const stepMs = secondsToMs(input.stepSeconds);
  const count = Math.floor(input.count);
  const endLimitMs =
    input.endLimitSeconds === undefined || !Number.isFinite(input.endLimitSeconds)
      ? sourceDurationMs
      : Math.min(sourceDurationMs, secondsToMs(input.endLimitSeconds));

  if (!Number.isFinite(startMs) || startMs < 0) {
    return { ok: false, error: "invalid_time", message: "Le point de départ doit être positif." };
  }
  if (
    !Number.isFinite(durationMs) ||
    durationMs < MIN_CLIP_DURATION_MS ||
    durationMs > MAX_CLIP_DURATION_MS
  ) {
    return {
      ok: false,
      error: "invalid_duration",
      message: "Chaque extrait doit durer entre 10 et 60 secondes.",
    };
  }
  if (!Number.isFinite(stepMs) || stepMs <= 0) {
    return { ok: false, error: "invalid_interval", message: "Le pas doit être supérieur à zéro." };
  }
  if (!Number.isFinite(input.count) || count < 1 || count > 100) {
    return {
      ok: false,
      error: "invalid_count",
      message: "Le nombre d'extraits doit être compris entre 1 et 100.",
    };
  }
  if (!Number.isFinite(endLimitMs) || endLimitMs <= 0 || endLimitMs > sourceDurationMs) {
    return {
      ok: false,
      error: "out_of_bounds",
      message: "La limite de fin est hors de la vidéo source.",
    };
  }

  const clips: ClipRange[] = [];
  for (let index = 0; index < count; index += 1) {
    const clipStartMs = startMs + index * stepMs;
    const clipEndMs = clipStartMs + durationMs;
    if (clipEndMs > endLimitMs) break;
    clips.push({
      id: `${idPrefix}-${index + 1}`,
      startMs: clipStartMs,
      endMs: clipEndMs,
      source: "interval",
    });
  }

  if (clips.length === 0) {
    return {
      ok: false,
      error: "out_of_bounds",
      message: "Aucun extrait complet ne tient dans la limite de fin.",
    };
  }

  return { ok: true, clips };
}

export function combineClipRanges(...groups: ClipRange[][]): ClipRange[] {
  return groups.flat().sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
}

export function formatTimecode(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const millis = milliseconds % 1000;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(
    millis,
  ).padStart(3, "0")}`;
}
