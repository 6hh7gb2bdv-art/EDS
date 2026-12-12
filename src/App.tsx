import { useEffect, useRef, useState } from "react";
import { validateMediaFile } from "./media-files";

type MediaKind = "video" | "audio";
type LocalMedia = {
  id: string;
  file: File;
  url: string;
  duration: number | null;
  width: number | null;
  height: number | null;
};

const VIDEO_ACCEPT = ".mp4,.mov,.m4v,video/mp4,video/quicktime,video/x-m4v";
const AUDIO_ACCEPT = ".mp3,.wav,.m4a,.aac,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/aac";

function createMedia(file: File): LocalMedia {
  return {
    id: crypto.randomUUID(),
    file,
    url: URL.createObjectURL(file),
    duration: null,
    width: null,
    height: null,
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} Mo`;
  return `${(bytes / 1024 ** 3).toFixed(2)} Go`;
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "Durée en cours de lecture";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const remaining = whole % 60;
  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function errorMessage(error: string): string {
  if (error === "empty") return "Le fichier est vide.";
  if (error === "too_large") return "Le fichier dépasse la limite de 2 Go.";
  return "Format non pris en charge. Vérifie le type de média et l'extension du fichier.";
}

export default function App() {
  const [videos, setVideos] = useState<LocalMedia[]>([]);
  const [audio, setAudio] = useState<LocalMedia | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const inputUrls = useRef(new Set<string>());

  useEffect(
    () => () => {
      for (const url of inputUrls.current) URL.revokeObjectURL(url);
      inputUrls.current.clear();
    },
    [],
  );

  function addVideoFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    const nextVideos: LocalMedia[] = [];
    const nextErrors: string[] = [];

    for (const file of Array.from(fileList)) {
      const validation = validateMediaFile(file, "video");
      if (validation) {
        nextErrors.push(`${file.name} : ${errorMessage(validation)}`);
        continue;
      }

      const duplicate = videos.some(
        (item) =>
          item.file.name === file.name &&
          item.file.size === file.size &&
          item.file.lastModified === file.lastModified,
      );
      if (duplicate) {
        nextErrors.push(`${file.name} : déjà ajouté à cette session.`);
        continue;
      }

      const media = createMedia(file);
      inputUrls.current.add(media.url);
      nextVideos.push(media);
    }

    if (nextVideos.length) {
      setVideos((current) => [...current, ...nextVideos]);
      setNotice(`${nextVideos.length} vidéo(s) ajoutée(s) à la session.`);
    }
    setErrors(nextErrors);
  }

  function addAudioFile(file: File | undefined) {
    if (!file) return;
    const validation = validateMediaFile(file, "audio");
    if (validation) {
      setErrors([`${file.name} : ${errorMessage(validation)}`]);
      return;
    }

    if (audio) {
      URL.revokeObjectURL(audio.url);
      inputUrls.current.delete(audio.url);
    }

    const media = createMedia(file);
    inputUrls.current.add(media.url);
    setAudio(media);
    setErrors([]);
    setNotice("Piste audio ajoutée à la session.");
  }

  function removeVideo(id: string) {
    const media = videos.find((item) => item.id === id);
    if (media) {
      URL.revokeObjectURL(media.url);
      inputUrls.current.delete(media.url);
    }
    setVideos((current) => current.filter((item) => item.id !== id));
  }

  function removeAudio() {
    if (!audio) return;
    URL.revokeObjectURL(audio.url);
    inputUrls.current.delete(audio.url);
    setAudio(null);
  }

  function updateVideoMetadata(id: string, element: HTMLVideoElement) {
    setVideos((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              duration: Number.isFinite(element.duration) ? element.duration : null,
              width: element.videoWidth || null,
              height: element.videoHeight || null,
            }
          : item,
      ),
    );
  }

  function updateAudioMetadata(id: string, element: HTMLAudioElement) {
    setAudio((current) =>
      current?.id === id
        ? {
            ...current,
            duration: Number.isFinite(element.duration) ? element.duration : null,
          }
        : current,
    );
  }

  return (
    <main className="studio-shell">
      <header className="studio-header">
        <div>
          <p className="eyebrow">ENFANT DU SUD · OUTIL PERSONNEL</p>
          <h1>EDS Studio</h1>
          <p className="intro">
            Importe tes sources vidéo et audio. Prépare une session de montage en un seul endroit.
          </p>
        </div>
        <span className="session-pill">Session locale</span>
      </header>

      <section className="session-summary" aria-label="Résumé de la session">
        <div>
          <span className="summary-value">{videos.length}</span>
          <span className="summary-label">Vidéo(s)</span>
        </div>
        <div>
          <span className="summary-value">{audio ? "1" : "0"}</span>
          <span className="summary-label">Piste audio</span>
        </div>
        <div>
          <span className="summary-value">{videos.length + (audio ? 1 : 0)}</span>
          <span className="summary-label">Source(s)</span>
        </div>
      </section>

      <section className="source-grid" aria-label="Import des sources">
        <div className="source-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SOURCE 01</p>
              <h2>Vidéos</h2>
            </div>
            <span className="source-count">{videos.length}</span>
          </div>
          <p className="section-description">
            Ajoute une ou plusieurs vidéos. Les fichiers restent dans cette session.
          </p>
          <label className="file-picker">
            <input
              type="file"
              accept={VIDEO_ACCEPT}
              multiple
              onChange={(event) => {
                addVideoFiles(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
            />
            <span className="picker-icon" aria-hidden="true">
              ＋
            </span>
            <span className="picker-title">Importer une vidéo</span>
            <span className="picker-detail">MP4 · MOV · M4V · Maximum 2 Go par fichier</span>
          </label>

          {videos.length > 0 && (
            <div className="media-list">
              {videos.map((media, index) => (
                <article className="media-card" key={media.id}>
                  <video
                    className="video-preview"
                    src={media.url}
                    controls
                    playsInline
                    preload="metadata"
                    onLoadedMetadata={(event) => updateVideoMetadata(media.id, event.currentTarget)}
                  />
                  <div className="media-details">
                    <span className="media-index">VIDÉO {String(index + 1).padStart(2, "0")}</span>
                    <strong>{media.file.name}</strong>
                    <span>
                      {formatBytes(media.file.size)} · {formatDuration(media.duration)}
                      {media.width && media.height ? ` · ${media.width} × ${media.height}` : ""}
                    </span>
                  </div>
                  <button
                    className="remove-button"
                    type="button"
                    onClick={() => removeVideo(media.id)}
                    aria-label={`Retirer ${media.file.name}`}
                  >
                    Retirer
                  </button>
                </article>
              ))}
            </div>
          )}
          {videos.length === 0 && (
            <div className="empty-state">Aucune vidéo importée pour le moment.</div>
          )}
        </div>

        <div className="source-panel audio-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SOURCE 02 · FACULTATIVE</p>
              <h2>Piste audio</h2>
            </div>
            <span className="source-count">{audio ? "1" : "0"}</span>
          </div>
          <p className="section-description">
            Ajoute séparément un morceau ou une piste sonore à utiliser dans le montage.
          </p>
          <label className="file-picker">
            <input
              type="file"
              accept={AUDIO_ACCEPT}
              onChange={(event) => {
                addAudioFile(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
            <span className="picker-icon" aria-hidden="true">
              ＋
            </span>
            <span className="picker-title">
              {audio ? "Remplacer la piste audio" : "Importer un audio"}
            </span>
            <span className="picker-detail">MP3 · WAV · M4A · AAC · Maximum 2 Go</span>
          </label>

          {audio ? (
            <article className="audio-card">
              <div className="audio-file-icon" aria-hidden="true">
                ♫
              </div>
              <div className="media-details">
                <span className="media-index">PISTE AUDIO</span>
                <strong>{audio.file.name}</strong>
                <span>
                  {formatBytes(audio.file.size)} · {formatDuration(audio.duration)}
                </span>
              </div>
              <button
                className="remove-button"
                type="button"
                onClick={removeAudio}
                aria-label={`Retirer ${audio.file.name}`}
              >
                Retirer
              </button>
              <audio
                className="audio-preview"
                src={audio.url}
                controls
                preload="metadata"
                onLoadedMetadata={(event) => updateAudioMetadata(audio.id, event.currentTarget)}
              />
            </article>
          ) : (
            <div className="empty-state">Aucune piste audio séparée.</div>
          )}
        </div>
      </section>

      {errors.length > 0 && (
        <div className="notice notice-error" role="alert">
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
      )}
      {notice && (
        <p className="notice notice-success" role="status" aria-live="polite">
          {notice}
        </p>
      )}

      <section className="session-note">
        <span className="note-indicator" aria-hidden="true" />
        <div>
          <strong>Fichiers conservés localement</strong>
          <p>
            Les fichiers ne sont pas envoyés vers Cloudflare. Ils restent disponibles tant que cette
            page est ouverte. Après fermeture ou rechargement, il faudra les sélectionner à nouveau.
          </p>
        </div>
      </section>

      <footer className="studio-footer">
        <span>EDS STUDIO · PHASE 1</span>
        <span>Import vidéo + audio</span>
      </footer>
    </main>
  );
}
