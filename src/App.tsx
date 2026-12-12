import { useEffect, useRef, useState } from "react";
import { validateMediaFile } from "./media-files";
import {
  combineClipRanges,
  createIntervalClips,
  createManualClip,
  formatTimecode,
  type ClipRange,
} from "./clip-planner";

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
  const [selectedVideoId, setSelectedVideoId] = useState("");
  const [clipMode, setClipMode] = useState<"manual" | "interval" | "mixed">("manual");
  const [manualStart, setManualStart] = useState("0");
  const [manualEnd, setManualEnd] = useState("15");
  const [intervalStart, setIntervalStart] = useState("0");
  const [intervalDuration, setIntervalDuration] = useState("15");
  const [intervalStep, setIntervalStep] = useState("15");
  const [intervalCount, setIntervalCount] = useState("3");
  const [manualClips, setManualClips] = useState<ClipRange[]>([]);
  const [intervalClips, setIntervalClips] = useState<ClipRange[]>([]);
  const [plannerError, setPlannerError] = useState("");
  const inputUrls = useRef(new Set<string>());

  useEffect(
    () => () => {
      for (const url of inputUrls.current) URL.revokeObjectURL(url);
      inputUrls.current.clear();
    },
    [],
  );

  const selectedVideo = videos.find((video) => video.id === selectedVideoId) ?? null;
  const plannedClips = combineClipRanges(
    clipMode === "interval" ? [] : manualClips,
    clipMode === "manual" ? [] : intervalClips,
  );

  function addManualClip() {
    if (!selectedVideo?.duration) {
      setPlannerError("La durée de la vidéo doit être chargée avant le découpage.");
      return;
    }
    const result = createManualClip(
      { startSeconds: Number(manualStart), endSeconds: Number(manualEnd) },
      Math.round(selectedVideo.duration * 1000),
      `manual-${Date.now()}`,
    );
    if (!result.ok) {
      setPlannerError(result.message);
      return;
    }
    setManualClips((current) => [...current, ...result.clips]);
    setPlannerError("");
  }

  function generateIntervalClips() {
    if (!selectedVideo?.duration) {
      setPlannerError("La durée de la vidéo doit être chargée avant le découpage.");
      return;
    }
    const result = createIntervalClips(
      {
        startSeconds: Number(intervalStart),
        durationSeconds: Number(intervalDuration),
        stepSeconds: Number(intervalStep),
        count: Number(intervalCount),
      },
      Math.round(selectedVideo.duration * 1000),
    );
    if (!result.ok) {
      setPlannerError(result.message);
      return;
    }
    setIntervalClips(result.clips);
    setPlannerError("");
  }

  function resetPlannerForVideo(videoId: string) {
    setSelectedVideoId(videoId);
    setManualClips([]);
    setIntervalClips([]);
    setPlannerError("");
  }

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
      if (!selectedVideoId) setSelectedVideoId(nextVideos[0].id);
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
    if (selectedVideoId === id) {
      const replacement = videos.find((item) => item.id !== id);
      resetPlannerForVideo(replacement?.id ?? "");
    }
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

      <section className="source-panel planner-panel" aria-label="Découpage des extraits">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PHASE 2 · MOTEUR DE DÉCOUPAGE</p>
            <h2>Préparer les extraits</h2>
          </div>
          <span className="source-count">{plannedClips.length}</span>
        </div>
        {videos.length === 0 ? (
          <div className="empty-state">Importe une vidéo pour préparer ses extraits.</div>
        ) : (
          <>
            <label className="planner-field">
              <span>Vidéo source</span>
              <select
                value={selectedVideo?.id ?? ""}
                onChange={(event) => resetPlannerForVideo(event.currentTarget.value)}
              >
                {videos.map((video) => (
                  <option key={video.id} value={video.id}>
                    {video.file.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="planner-modes" role="group" aria-label="Mode de découpage">
              <button
                type="button"
                className={clipMode === "manual" ? "mode-button active" : "mode-button"}
                onClick={() => setClipMode("manual")}
              >
                Manuel
              </button>
              <button
                type="button"
                className={clipMode === "interval" ? "mode-button active" : "mode-button"}
                onClick={() => setClipMode("interval")}
              >
                Intervalles
              </button>
              <button
                type="button"
                className={clipMode === "mixed" ? "mode-button active" : "mode-button"}
                onClick={() => setClipMode("mixed")}
              >
                Mixte
              </button>
            </div>
            {(clipMode === "manual" || clipMode === "mixed") && (
              <div className="planner-controls">
                <h3>Extrait manuel</h3>
                <div className="planner-input-grid">
                  <label className="planner-field">
                    <span>Début (secondes)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={manualStart}
                      onChange={(event) => setManualStart(event.currentTarget.value)}
                    />
                  </label>
                  <label className="planner-field">
                    <span>Fin (secondes)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={manualEnd}
                      onChange={(event) => setManualEnd(event.currentTarget.value)}
                    />
                  </label>
                </div>
                <button type="button" className="planner-action" onClick={addManualClip}>
                  Ajouter cet extrait
                </button>
              </div>
            )}
            {(clipMode === "interval" || clipMode === "mixed") && (
              <div className="planner-controls">
                <h3>Génération par intervalles</h3>
                <div className="planner-input-grid">
                  <label className="planner-field">
                    <span>Départ (s)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.1"
                      value={intervalStart}
                      onChange={(event) => setIntervalStart(event.currentTarget.value)}
                    />
                  </label>
                  <label className="planner-field">
                    <span>Durée d'un extrait (s)</span>
                    <input
                      type="number"
                      min="10"
                      max="60"
                      step="1"
                      value={intervalDuration}
                      onChange={(event) => setIntervalDuration(event.currentTarget.value)}
                    />
                  </label>
                  <label className="planner-field">
                    <span>Pas entre les départs (s)</span>
                    <input
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={intervalStep}
                      onChange={(event) => setIntervalStep(event.currentTarget.value)}
                    />
                  </label>
                  <label className="planner-field">
                    <span>Nombre maximum</span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="1"
                      value={intervalCount}
                      onChange={(event) => setIntervalCount(event.currentTarget.value)}
                    />
                  </label>
                </div>
                <button type="button" className="planner-action" onClick={generateIntervalClips}>
                  Calculer les intervalles
                </button>
              </div>
            )}
            {plannerError && (
              <p className="notice notice-error" role="alert">
                {plannerError}
              </p>
            )}
            <div className="planned-list">
              <div className="planned-list-heading">
                <h3>Aperçu des extraits</h3>
                <span>{plannedClips.length} passage(s)</span>
              </div>
              {plannedClips.length === 0 ? (
                <div className="empty-state">Aucun extrait calculé.</div>
              ) : (
                plannedClips.map((clip, index) => (
                  <article className="planned-clip" key={clip.id}>
                    <span className="planned-clip-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="planned-clip-details">
                      <strong>
                        {formatTimecode(clip.startMs)} — {formatTimecode(clip.endMs)}
                      </strong>
                      <span>
                        {(clip.endMs - clip.startMs) / 1000}s ·{" "}
                        {clip.source === "manual" ? "Manuel" : "Intervalle"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="remove-button"
                      onClick={() => {
                        setManualClips((current) => current.filter((item) => item.id !== clip.id));
                        setIntervalClips((current) =>
                          current.filter((item) => item.id !== clip.id),
                        );
                      }}
                      aria-label={`Retirer l'extrait ${index + 1}`}
                    >
                      Retirer
                    </button>
                  </article>
                ))
              )}
            </div>
            <p className="planner-footnote">
              Les plages sont calculées en millisecondes. Chaque extrait dure entre 10 et 60
              secondes et reste dans les limites de la vidéo. Les chevauchements volontaires sont
              autorisés. Aucun rendu vidéo n'est encore lancé.
            </p>
          </>
        )}
      </section>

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
        <span>Import · Découpage</span>
      </footer>
    </main>
  );
}
