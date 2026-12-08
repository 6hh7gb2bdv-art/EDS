import { useEffect, useState } from "react";

type ApiStatus = "checking" | "available" | "unavailable";

export default function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");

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

  const labels: Record<ApiStatus, string> = {
    checking: "Vérification de l'API…",
    available: "API opérationnelle",
    unavailable: "API indisponible ou non déployée",
  };

  return (
    <main className="shell">
      <section className="panel" aria-labelledby="page-title">
        <p className="eyebrow">ESPACE PRIVÉ · SOCLE TECHNIQUE</p>
        <h1 id="page-title">EDS Clip Factory</h1>
        <p className="intro">
          Fondation technique en cours de mise en place. Les modules de création vidéo ne sont pas
          encore activés.
        </p>
        <div className="status-row">
          <span className={`status-dot status-${apiStatus}`} aria-hidden="true" />
          <span role="status" aria-live="polite">
            {labels[apiStatus]}
          </span>
        </div>
        <p className="footnote">Phase 0 — dépôt, sécurité et socle projet.</p>
      </section>
    </main>
  );
}
