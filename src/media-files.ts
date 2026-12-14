export type MediaKind = "video" | "audio";
export type MediaFileDescriptor = {
  name: string;
  size: number;
  type: string;
};
export type MediaFileError = "empty" | "too_large" | "unsupported";

export const MAX_MEDIA_FILE_BYTES = 2 * 1024 * 1024 * 1024;

const extensions: Record<MediaKind, Set<string>> = {
  video: new Set(["mp4", "mov", "m4v"]),
  audio: new Set(["mp3", "wav", "m4a", "aac"]),
};

const mimeTypes: Record<MediaKind, Set<string>> = {
  video: new Set(["video/mp4", "video/quicktime", "video/x-m4v"]),
  audio: new Set(["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/aac"]),
};

export function validateMediaFile(
  file: MediaFileDescriptor,
  kind: MediaKind,
): MediaFileError | null {
  if (!Number.isFinite(file.size) || file.size <= 0) return "empty";
  if (file.size > MAX_MEDIA_FILE_BYTES) return "too_large";

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!extensions[kind].has(extension)) return "unsupported";

  const mimeType = file.type.trim().toLowerCase();
  if (mimeType && mimeType !== "application/octet-stream" && !mimeTypes[kind].has(mimeType)) {
    return "unsupported";
  }

  return null;
}
