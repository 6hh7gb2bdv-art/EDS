interface Env {
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

interface WorkerContext {
  access?: {
    aud?: string;
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

export default {
  async fetch(request: Request, env: Env, ctx: WorkerContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ status: "ok", service: "eds-clip-factory-api" });
    }

    if (url.pathname.startsWith("/api/")) {
      // Worker-level Cloudflare Access provides this context only after an
      // authorized request has passed the Access policy at the edge.
      if (!ctx.access) {
        return json({ error: "unauthorized" }, 401);
      }

      return json({ error: "not_implemented" }, 404);
    }

    return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
  },
};
