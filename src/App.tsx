import { useEffect, useRef, useState } from "react";

type ApiStatus = "checking" | "available" | "unavailable";
type UploadState = "idle" | "preparing" | "uploading" | "completed" | "interrupted" | "error";
type SavedUpload = {
  assetId: string;
  uploadId: string;
  filename: string;
  size: number;
  lastModified: number;
  partSize: number;
};

const RESUME_KEY = "eds-media-upload-v1";

function readSavedUpload(): SavedUpload | null {
  try {
    const value = localStorage.getItem(RESUME_KEY);
    return value ? (JSON.parse(value) as SavedUpload) : null;
  } catch {
    return null;
  }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const data = (await response.json().catch(() => ({}))) as T & {
    error?: string;
    canRestart?: boolean;
  };
  if (!response.ok) {
    const error = new Error(data.error ?? `HTTP ${response.status}`) as Error & {
      status?: number;
      canRestart?: boolean;
    };
    error.status = response.status;
    error.canRestart = data.canRestart;
    throw error;
  }
  return data;
}

export default function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [savedUpload, setSavedUpload] = useState<SavedUpload | null>(() => readSavedUpload());
  const [selectedName, setSelectedName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("API unavailable");
        return response.json() as Promise<{ status: string }>;
      })
      .then((data) => setApiStatus(data.status === "ok" ? "available" : "unavailable"))
      .catch(() => {
        if (!controller.signal.aborted) setApiStatus("unavailable");
      });
    return () => controller.abort();
  }, []);

  async function uploadFile(file: File) {
    if (uploadState === "uploading" || uploadState === "preparing") return;
    setSelectedName(file.name);
    setProgress(0);
    setMessage("");
    setUploadState("preparing");

    let session = savedUpload;
    const matchesPrevious =
      session &&
      session.filename === file.name &&
      session.size === file.size &&
      session.lastModified === file.lastModified;

    try {
      if (savedUpload && !matchesPrevious) {
        await api(`/api/media/uploads/${savedUpload.assetId}`, { method: "DELETE" }).catch(
          () => undefined,
        );
        localStorage.removeItem(RESUME_KEY);
        setSavedUpload(null);
        session = null;
      }

      if (!matchesPrevious) {
        const created = await api<{
          assetId: string;
          uploadId: string;
          partSize: number;
        }>("/api/media/uploads", {
          method: "POST",
          body: JSON.stringify({
            filename: file.name,
            mimeType: file.type,
            size: file.size,
          }),
        });
        session = {
          ...created,
          filename: file.name,
          size: file.size,
          lastModified: file.lastModified,
        };
        localStorage.setItem(RESUME_KEY, JSON.stringify(session));
        setSavedUpload(session);
      }

      if (!session) throw new Error("upload_session_missing");

      const status = await api<{
        status: string;
        parts: Array<{ part_number: number; etag: string; byte_size: number }>;
      }>(`/api/media/uploads/${session.assetId}/status`);
      if (status.status === "completed") {
        localStorage.removeItem(RESUME_KEY);
        setSavedUpload(null);
        setUploadState("completed");
        setProgress(100);
        setMessage("Fichier déjà importé et vérifié dans R2.");
        return;
      }

      const completedParts = new Map(
        status.parts.map((part) => [part.part_number, part.byte_size]),
      );
      const totalParts = Math.ceil(file.size / session.partSize);
      const completedBytes = Array.from(completedParts.values()).reduce(
        (sum, bytes) => sum + bytes,
        0,
      );
      setProgress(Math.round((completedBytes / file.size) * 100));
      setUploadState("uploading");
      setMessage(
        matchesPrevious
          ? "Reprise de l'import précédent. Gardez Safari ouvert au premier plan."
          : "Import en cours. Gardez Safari ouvert au premier plan.",
      );

      for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
        if (completedParts.has(partNumber)) continue;
        const start = (partNumber - 1) * session.partSize;
        const end = Math.min(start + session.partSize, file.size);
        const chunk = file.slice(start, end);

        const signed = await api<{ url: string }>(
          `/api/media/uploads/${session.assetId}/parts/${partNumber}/url`,
          { method: "POST" },
        );
        const putResponse = await fetch(signed.url, {
          method: "PUT",
          headers: { "content-type": file.type },
          body: chunk,
        });
        if (!putResponse.ok) throw new Error(`r2_part_upload_http_${putResponse.status}`);
        const etag = putResponse.headers.get("ETag");
        if (!etag) throw new Error("r2_etag_missing_check_bucket_cors_expose_headers");
        await api(`/api/media/uploads/${session.assetId}/parts/${partNumber}/confirm`, {
          method: "POST",
          body: JSON.stringify({ etag, size: chunk.size }),
        });
        completedParts.set(partNumber, chunk.size);
        const bytes = Array.from(completedParts.values()).reduce((sum, value) => sum + value, 0);
        setProgress(Math.round((bytes / file.size) * 100));
      }

      await api(`/api/media/uploads/${session.assetId}/complete`, { method: "POST" });
      localStorage.removeItem(RESUME_KEY);
      setSavedUpload(null);
      setProgress(100);
      setUploadState("completed");
      setMessage("Import terminé. Le fichier est privé et vérifié dans R2.");
    } catch (error) {
      const failure = error as Error & { status?: number; canRestart?: boolean };
      if (failure.status === 410 || failure.canRestart) {
        localStorage.removeItem(RESUME_KEY);
        setSavedUpload(null);
        setUploadState("error");
        setMessage(
          "La session a expiré. Sélectionnez à nouveau le fichier pour démarrer un nouvel import.",
        );
      } else {
        setUploadState("interrupted");
        setMessage(
          "Import interrompu. Votre progression confirmée est conservée. Sélectionnez le même fichier pour reprendre.",
        );
      }
    }
  }

  const labels: Record<ApiStatus, string> = {
    checking: "Vérification de l'API…",
    available: "API opérationnelle",
    unavailable: "API indisponible ou non déployée",
  };

  return (
    <main className="shell">
      <section className="panel" aria-labelledby="page-title">
        <p className="eyebrow">ESPACE PRIVÉ · STOCKAGE MÉDIA</p>
        <h1 id="page-title">EDS Clip Factory</h1>
        <p className="intro">
          Importez vos clips et fichiers audio depuis iPhone ou ordinateur. Les originaux sont
          conservés dans un stockage privé.
        </p>
        <div className="status-row">
          <span className={`status-dot status-${apiStatus}`} aria-hidden="true" />
          <span role="status" aria-live="polite">
            {labels[apiStatus]}
          </span>
        </div>
        <div className="upload-panel">
          <h2>Importer un média</h2>
          <p>MP4, MOV, M4V, MP3, WAV, M4A ou AAC · maximum 2 Go.</p>
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/x-m4v,audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/aac"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void uploadFile(file);
              event.currentTarget.value = "";
            }}
            disabled={uploadState === "preparing" || uploadState === "uploading"}
          />
          <div className="upload-progress" aria-label={`Progression ${progress}%`}>
            <div className="upload-progress-track">
              <div className="upload-progress-value" style={{ width: `${progress}%` }} />
            </div>
            <span>{progress}%</span>
          </div>
          <p className="upload-message" role="status" aria-live="polite">
            {message}
          </p>
          {selectedName && <p className="upload-filename">{selectedName}</p>}
          {savedUpload && uploadState === "interrupted" && (
            <p className="footnote">
              Reprise disponible pour le même fichier, avec le même nom et la même taille.
            </p>
          )}
          {savedUpload && uploadState === "idle" && (
            <p className="footnote">
              Un import précédent peut être repris : sélectionnez à nouveau exactement le même
              fichier.
            </p>
          )}
          {uploadState === "completed" && (
            <button type="button" onClick={() => inputRef.current?.click()}>
              Importer un autre fichier
            </button>
          )}
        </div>
        <p className="footnote">
          Phase 1 — upload multipart direct vers R2, reprise après interruption et métadonnées D1.
        </p>
      </section>
    </main>
  );
}
