import { useEffect, useRef, useState } from "react";
import { validateMediaFile } from "./media-files";
import { createId } from "./id";
import { MAX_RENDER_SOURCE_BYTES, renderNativeClip, type RenderAudioMode } from "./render-client";
import {
  createPhraseTemplate,
  duplicatePhraseTemplate,
  readPhraseLibrary,
  updatePhraseTemplate,
  writePhraseLibrary,
  TEXT_PRESETS,
  DEFAULT_CATEGORIES,
  type ClipTextAssignment,
  type PhraseTemplate,
  type TextPresetId,
} from "./phrase-library";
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
    id: createId(),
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
  const [phraseTemplates, setPhraseTemplates] = useState<PhraseTemplate[]>(() =>
    readPhraseLibrary(),
  );
  const [phraseTitle, setPhraseTitle] = useState("");
  const [phraseText, setPhraseText] = useState("");
  const [phraseCategory, setPhraseCategory] = useState("Accroche");
  const [phrasePreset, setPhrasePreset] = useState<TextPresetId>("editorial");
  const [editingPhraseId, setEditingPhraseId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("Toutes");
  const [bulkTemplateId, setBulkTemplateId] = useState("");
  const [clipAssignments, setClipAssignments] = useState<Record<string, ClipTextAssignment>>({});
  const [renderingClipId, setRenderingClipId] = useState<string | null>(null);
  const [renderServiceReady, setRenderServiceReady] = useState<boolean | null>(null);
  const [renderError, setRenderError] = useState("");
  const [renderedClips, setRenderedClips] = useState<Record<string, string>>({});
  const [cropXPercent, setCropXPercent] = useState(50);
  const [audioMode, setAudioMode] = useState<RenderAudioMode>("preserve");
  const renderedUrls = useRef(new Set<string>());
  const renderGeneration = useRef(0);

  useEffect(
    () => () => {
      for (const url of inputUrls.current) URL.revokeObjectURL(url);
      inputUrls.current.clear();
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void fetch("/api/render/health", { signal: controller.signal })
      .then((response) => {
        if (active) setRenderServiceReady(response.ok);
      })
      .catch(() => {
        if (active) setRenderServiceReady(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    writePhraseLibrary(phraseTemplates);
  }, [phraseTemplates]);

  useEffect(
    () => () => {
      for (const url of renderedUrls.current) URL.revokeObjectURL(url);
      renderedUrls.current.clear();
    },
    [],
  );

  function clearRenderedClips() {
    renderGeneration.current += 1;
    for (const url of renderedUrls.current) URL.revokeObjectURL(url);
    renderedUrls.current.clear();
    setRenderedClips({});
    setRenderError("");
  }

  const selectedVideo = videos.find((video) => video.id === selectedVideoId) ?? null;
  const plannedClips = combineClipRanges(
    clipMode === "interval" ? [] : manualClips,
    clipMode === "manual" ? [] : intervalClips,
  );

  const activePhrases = phraseTemplates.filter((phrase) => !phrase.archived);
  const phraseCategories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...phraseTemplates.map((phrase) => phrase.category)]),
  );

  function savePhrase() {
    const title = phraseTitle.trim();
    const text = phraseText.trim();
    const category = phraseCategory.trim();
    if (!title || !text || !category) return;
    if (editingPhraseId) {
      setPhraseTemplates((current) =>
        current.map((phrase) =>
          phrase.id === editingPhraseId
            ? updatePhraseTemplate(phrase, { title, text, category, presetId: phrasePreset })
            : phrase,
        ),
      );
    } else {
      setPhraseTemplates((current) => [
        ...current,
        createPhraseTemplate({ title, text, category, presetId: phrasePreset }),
      ]);
    }
    setPhraseTitle("");
    setPhraseText("");
    setEditingPhraseId(null);
  }

  function editPhrase(phrase: PhraseTemplate) {
    setEditingPhraseId(phrase.id);
    setPhraseTitle(phrase.title);
    setPhraseText(phrase.text);
    setPhraseCategory(phrase.category);
    setPhrasePreset(phrase.presetId);
  }

  function assignPhrase(clipId: string, phraseId: string) {
    clearRenderedClips();
    const phrase = activePhrases.find((item) => item.id === phraseId);
    setClipAssignments((current) => ({
      ...current,
      [clipId]: phrase
        ? { templateId: phrase.id, text: phrase.text, presetId: phrase.presetId }
        : { templateId: null, text: "", presetId: "editorial" },
    }));
  }

  function updateClipText(clipId: string, patch: Partial<ClipTextAssignment>) {
    clearRenderedClips();
    setClipAssignments((current) => ({
      ...current,
      [clipId]: {
        ...(current[clipId] ?? { templateId: null, text: "", presetId: "editorial" }),
        ...patch,
      },
    }));
  }

  function applyPhraseToAll() {
    const phrase = activePhrases.find((item) => item.id === bulkTemplateId);
    if (!phrase) return;
    clearRenderedClips();
    setClipAssignments((current) => {
      const next = { ...current };
      for (const clip of plannedClips) {
        next[clip.id] = { templateId: phrase.id, text: phrase.text, presetId: phrase.presetId };
      }
      return next;
    });
  }

  function addManualClip() {
    if (!selectedVideo?.duration) {
      setPlannerError("La durée de la vidéo doit être chargée avant le découpage.");
      return;
    }
    const result = createManualClip(
      { startSeconds: Number(manualStart), endSeconds: Number(manualEnd) },
      Math.round(selectedVideo.duration * 1000),
      `manual-${createId()}`,
    );
    if (!result.ok) {
      setPlannerError(result.message);
      return;
    }
    clearRenderedClips();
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
    clearRenderedClips();
    setIntervalClips(result.clips);
    setPlannerError("");
  }

  function resetPlannerForVideo(videoId: string) {
    clearRenderedClips();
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

    clearRenderedClips();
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
    clearRenderedClips();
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

  async function renderPlannedClip(clip: ClipRange, index: number) {
    if (!selectedVideo) return;
    if (selectedVideo.file.size > MAX_RENDER_SOURCE_BYTES) {
      setRenderError("La vidéo dépasse la limite de 250 Mo du moteur natif actuel.");
      return;
    }
    if (audioMode !== "preserve" && !audio) {
      setRenderError("Ajoute une piste audio avant de la remplacer ou de la mixer.");
      return;
    }

    const assignment = clipAssignments[clip.id] ?? {
      templateId: null,
      text: "",
      presetId: "editorial" as TextPresetId,
    };
    const generation = renderGeneration.current;
    setRenderingClipId(clip.id);
    setRenderError("");
    try {
      const result = await renderNativeClip({
        source: selectedVideo.file,
        audio: audio?.file ?? null,
        startMs: clip.startMs,
        durationMs: clip.endMs - clip.startMs,
        text: assignment.text,
        preset: assignment.presetId,
        cropX: cropXPercent / 100,
        audioMode,
      });
      if (generation !== renderGeneration.current) return;
      const objectUrl = URL.createObjectURL(result);
      const previousUrl = renderedClips[clip.id];
      if (previousUrl) {
        URL.revokeObjectURL(previousUrl);
        renderedUrls.current.delete(previousUrl);
      }
      renderedUrls.current.add(objectUrl);
      setRenderedClips((current) => ({ ...current, [clip.id]: objectUrl }));
      setNotice(`Extrait ${index + 1} rendu avec FFmpeg natif.`);
    } catch (error) {
      if (generation === renderGeneration.current) {
        setRenderError(error instanceof Error ? error.message : "Le rendu a échoué.");
      }
    } finally {
      setRenderingClipId(null);
    }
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
                disabled={renderingClipId !== null}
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
                disabled={renderingClipId !== null}
                onClick={() => {
                  clearRenderedClips();
                  setClipMode("manual");
                }}
              >
                Manuel
              </button>
              <button
                type="button"
                className={clipMode === "interval" ? "mode-button active" : "mode-button"}
                disabled={renderingClipId !== null}
                onClick={() => {
                  clearRenderedClips();
                  setClipMode("interval");
                }}
              >
                Intervalles
              </button>
              <button
                type="button"
                className={clipMode === "mixed" ? "mode-button active" : "mode-button"}
                disabled={renderingClipId !== null}
                onClick={() => {
                  clearRenderedClips();
                  setClipMode("mixed");
                }}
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
                        clearRenderedClips();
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

      <section className="phrase-library-panel" aria-label="Bibliothèque de phrases et habillage">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PHASE 3 · HABILLAGE</p>
            <h2>Bibliothèque de phrases</h2>
          </div>
          <span className="source-count">{activePhrases.length}</span>
        </div>
        <p className="section-description">
          Tes phrases et styles sont enregistrés dans ce navigateur, séparément des médias de la
          session.
        </p>
        <div className="phrase-form">
          <h3>{editingPhraseId ? "Modifier la phrase" : "Créer une phrase"}</h3>
          <div className="planner-input-grid">
            <label className="planner-field">
              <span>Nom de la phrase</span>
              <input
                value={phraseTitle}
                onChange={(event) => setPhraseTitle(event.currentTarget.value)}
                placeholder="Ex. Accroche découverte"
              />
            </label>
            <label className="planner-field">
              <span>Catégorie</span>
              <input
                list="phrase-categories"
                value={phraseCategory}
                onChange={(event) => setPhraseCategory(event.currentTarget.value)}
              />
              <datalist id="phrase-categories">
                {phraseCategories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </label>
          </div>
          <label className="planner-field phrase-text-field">
            <span>Texte à afficher</span>
            <textarea
              rows={3}
              value={phraseText}
              onChange={(event) => setPhraseText(event.currentTarget.value)}
              placeholder="Saisis ta phrase…"
            />
          </label>
          <label className="planner-field phrase-text-field">
            <span>Preset visuel</span>
            <select
              value={phrasePreset}
              onChange={(event) => setPhrasePreset(event.currentTarget.value as TextPresetId)}
            >
              {TEXT_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>
          <div className="phrase-form-actions">
            <button
              type="button"
              className="planner-action"
              onClick={savePhrase}
              disabled={!phraseTitle.trim() || !phraseText.trim() || !phraseCategory.trim()}
            >
              {editingPhraseId ? "Enregistrer les modifications" : "Ajouter à la bibliothèque"}
            </button>
            {editingPhraseId && (
              <button
                type="button"
                className="remove-button"
                onClick={() => {
                  setEditingPhraseId(null);
                  setPhraseTitle("");
                  setPhraseText("");
                }}
              >
                Annuler
              </button>
            )}
          </div>
        </div>
        <div className="phrase-library-list">
          <div className="planned-list-heading">
            <h3>Mes phrases</h3>
            <select
              aria-label="Filtrer par catégorie"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.currentTarget.value)}
            >
              <option value="Toutes">Toutes les catégories</option>
              {phraseCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
              <option value="Archivées">Archivées</option>
            </select>
          </div>
          {phraseTemplates.filter((phrase) =>
            categoryFilter === "Archivées"
              ? phrase.archived
              : !phrase.archived &&
                (categoryFilter === "Toutes" || phrase.category === categoryFilter),
          ).length === 0 ? (
            <div className="empty-state">Aucune phrase dans cette catégorie.</div>
          ) : (
            phraseTemplates
              .filter((phrase) =>
                categoryFilter === "Archivées"
                  ? phrase.archived
                  : !phrase.archived &&
                    (categoryFilter === "Toutes" || phrase.category === categoryFilter),
              )
              .map((phrase) => (
                <article className="phrase-item" key={phrase.id}>
                  <div className="phrase-item-copy">
                    <strong>{phrase.title}</strong>
                    <span>
                      {phrase.category} ·{" "}
                      {TEXT_PRESETS.find((preset) => preset.id === phrase.presetId)?.label}
                    </span>
                    <p>{phrase.text}</p>
                  </div>
                  <div className="phrase-item-actions">
                    <button
                      type="button"
                      className="remove-button"
                      onClick={() => editPhrase(phrase)}
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      className="remove-button"
                      onClick={() =>
                        setPhraseTemplates((current) => [
                          ...current,
                          duplicatePhraseTemplate(phrase),
                        ])
                      }
                    >
                      Dupliquer
                    </button>
                    <button
                      type="button"
                      className="remove-button"
                      onClick={() =>
                        setPhraseTemplates((current) =>
                          current.map((item) =>
                            item.id === phrase.id ? { ...item, archived: !item.archived } : item,
                          ),
                        )
                      }
                    >
                      {phrase.archived ? "Restaurer" : "Archiver"}
                    </button>
                  </div>
                </article>
              ))
          )}
        </div>
        <div className="phrase-bulk-apply">
          <label className="planner-field">
            <span>Appliquer une phrase à tous les extraits ({plannedClips.length})</span>
            <select
              value={bulkTemplateId}
              onChange={(event) => setBulkTemplateId(event.currentTarget.value)}
            >
              <option value="">Choisir une phrase…</option>
              {activePhrases.map((phrase) => (
                <option key={phrase.id} value={phrase.id}>
                  {phrase.title} · {phrase.category}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="planner-action"
            onClick={applyPhraseToAll}
            disabled={!bulkTemplateId || plannedClips.length === 0}
          >
            Appliquer à tous
          </button>
        </div>
        <div className="phrase-clip-list">
          <h3>Personnalisation par extrait</h3>
          {plannedClips.length === 0 ? (
            <div className="empty-state">Prépare d'abord des extraits pour les personnaliser.</div>
          ) : (
            plannedClips.map((clip, index) => {
              const assignment = clipAssignments[clip.id] ?? {
                templateId: null,
                text: "",
                presetId: "editorial" as TextPresetId,
              };
              const preset =
                TEXT_PRESETS.find((item) => item.id === assignment.presetId) ?? TEXT_PRESETS[0];
              return (
                <article className="phrase-clip-editor" key={clip.id}>
                  <strong>
                    Extrait {String(index + 1).padStart(2, "0")} · {formatTimecode(clip.startMs)} —{" "}
                    {formatTimecode(clip.endMs)}
                  </strong>
                  <label className="planner-field">
                    <span>Phrase</span>
                    <select
                      value={assignment.templateId ?? ""}
                      onChange={(event) => assignPhrase(clip.id, event.currentTarget.value)}
                    >
                      <option value="">Aucune phrase</option>
                      {activePhrases.map((phrase) => (
                        <option key={phrase.id} value={phrase.id}>
                          {phrase.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="planner-field phrase-text-field">
                    <span>Texte personnalisé pour cet extrait</span>
                    <textarea
                      rows={2}
                      value={assignment.text}
                      onChange={(event) =>
                        updateClipText(clip.id, {
                          text: event.currentTarget.value,
                          templateId: null,
                        })
                      }
                      placeholder="Texte libre ou phrase modifiée…"
                    />
                  </label>
                  <label className="planner-field">
                    <span>Preset visuel</span>
                    <select
                      value={assignment.presetId}
                      onChange={(event) =>
                        updateClipText(clip.id, {
                          presetId: event.currentTarget.value as TextPresetId,
                        })
                      }
                    >
                      {TEXT_PRESETS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div
                    className={`phrase-live-preview preset-${preset.id}`}
                    style={{
                      fontSize: preset.fontSize,
                      fontWeight: preset.weight,
                      textAlign: preset.align,
                      textTransform: preset.uppercase ? "uppercase" : "none",
                      background: preset.background === "solid" ? "#26364f" : "transparent",
                    }}
                  >
                    {assignment.text || "Aperçu du texte"}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>

      <section className="source-panel render-panel" aria-label="Rendu des extraits">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PHASE 4 · FFmpeg NATIF</p>
            <h2>Générer les extraits</h2>
          </div>
          <span className="source-count">
            {Object.keys(renderedClips).length}/{plannedClips.length}
          </span>
        </div>
        <p className="section-description">
          Rendu serveur isolé en MP4 vertical 1080 × 1920. Source vidéo et piste audio limitées à
          250 Mo chacune.
        </p>
        <p className="render-service-status" role="status" aria-live="polite">
          {renderServiceReady === null
            ? "Vérification du moteur natif…"
            : renderServiceReady
              ? "Moteur natif disponible."
              : "Moteur natif indisponible. Le service local ou le raccordement Preview est requis."}
        </p>
        <div className="planner-input-grid">
          <label className="planner-field">
            <span>Comportement audio</span>
            <select
              value={audioMode}
              onChange={(event) => {
                clearRenderedClips();
                setAudioMode(event.currentTarget.value as RenderAudioMode);
              }}
            >
              <option value="preserve">Conserver l'audio source</option>
              <option value="replace">Remplacer par la piste importée</option>
              <option value="mix">Mixer source et piste importée</option>
            </select>
          </label>
          <label className="planner-field">
            <span>Cadrage horizontal · {cropXPercent}%</span>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={cropXPercent}
              onChange={(event) => {
                clearRenderedClips();
                setCropXPercent(Number(event.currentTarget.value));
              }}
            />
          </label>
        </div>
        {selectedVideo && selectedVideo.file.size > MAX_RENDER_SOURCE_BYTES && (
          <div className="notice notice-error" role="alert">
            <p>
              Cette source dépasse 250 Mo. Le prototype natif limite chaque média à 250 Mo par
              rendu.
            </p>
          </div>
        )}
        {audioMode !== "preserve" && audio && audio.file.size > MAX_RENDER_SOURCE_BYTES && (
          <div className="notice notice-error" role="alert">
            <p>La piste audio dépasse la limite de 250 Mo du moteur natif actuel.</p>
          </div>
        )}
        {renderError && (
          <div className="notice notice-error" role="alert">
            <p>{renderError}</p>
          </div>
        )}
        {plannedClips.length === 0 ? (
          <div className="empty-state">Prépare au moins un extrait pour lancer un rendu.</div>
        ) : !selectedVideo ? (
          <div className="empty-state">Sélectionne une vidéo source.</div>
        ) : (
          <div className="planned-list">
            {plannedClips.map((clip, index) => {
              const renderedUrl = renderedClips[clip.id];
              const baseName =
                selectedVideo.file.name
                  .replace(/\.[^.]+$/, "")
                  .replace(/[^a-zA-Z0-9_-]+/g, "-")
                  .slice(0, 60) || "eds";
              const disabled =
                renderingClipId !== null ||
                renderServiceReady !== true ||
                selectedVideo.file.size > MAX_RENDER_SOURCE_BYTES ||
                (audioMode !== "preserve" && (!audio || audio.file.size > MAX_RENDER_SOURCE_BYTES));
              return (
                <article className="planned-clip render-clip" key={clip.id}>
                  <span className="planned-clip-number">{String(index + 1).padStart(2, "0")}</span>
                  <div className="planned-clip-details">
                    <strong>
                      {formatTimecode(clip.startMs)} — {formatTimecode(clip.endMs)}
                    </strong>
                    <span>
                      {clip.endMs - clip.startMs > 0
                        ? `${((clip.endMs - clip.startMs) / 1000).toFixed(0)} secondes`
                        : "Durée invalide"}
                      {clipAssignments[clip.id]?.text
                        ? ` · ${clipAssignments[clip.id].text.slice(0, 48)}`
                        : " · Sans texte"}
                    </span>
                    {renderedUrl && (
                      <a
                        className="planner-action render-download"
                        href={renderedUrl}
                        download={`${baseName}-${index + 1}.mp4`}
                      >
                        Télécharger le MP4
                      </a>
                    )}
                  </div>
                  <button
                    className="planner-action render-button"
                    type="button"
                    disabled={disabled}
                    onClick={() => void renderPlannedClip(clip, index)}
                  >
                    {renderingClipId === clip.id ? "Rendu…" : renderedUrl ? "Relancer" : "Générer"}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="session-note">
        <span className="note-indicator" aria-hidden="true" />
        <div>
          <strong>Sources de session temporaires</strong>
          <p>
            Les fichiers restent dans cette session pendant la préparation. Lors d'un rendu, les
            sources nécessaires sont envoyées temporairement au service FFmpeg (local en
            développement, distant si raccordé), puis supprimées à la fin du job. Après fermeture ou
            rechargement, il faudra les sélectionner à nouveau.
          </p>
        </div>
      </section>

      <footer className="studio-footer">
        <span>EDS STUDIO · PHASE 4</span>
        <span>Import · Découpage · Rendu</span>
      </footer>
    </main>
  );
}
