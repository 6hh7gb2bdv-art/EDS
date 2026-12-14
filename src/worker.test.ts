import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { handleRenderApi } from "./worker";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Worker API", () => {
  it("exposes a minimal health endpoint", async () => {
    const response = await worker.fetch(new Request("https://example.test/api/health"), {});
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      service: "eds-clip-factory-api",
    });
  });

  it("rejects private API requests without Access configuration", async () => {
    const response = await worker.fetch(new Request("https://example.test/api/private"), {});
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "unauthorized" });
  });

  it("requires Access authentication before exposing the render proxy", async () => {
    const response = await worker.fetch(new Request("https://example.test/api/render/health"), {});
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "unauthorized" });
  });

  it("returns an explicit unavailable response when no native service is configured", async () => {
    const request = new Request("https://example.test/api/render/health");
    const response = await handleRenderApi(request, {}, new URL(request.url));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: "render_service_unavailable" });
  });

  it("rejects non-HTTPS render service URLs", async () => {
    const request = new Request("https://example.test/api/render/health");
    const response = await handleRenderApi(
      request,
      { FFMPEG_SERVICE_URL: "http://untrusted.example" },
      new URL(request.url),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: "render_service_misconfigured" });
  });

  it("forwards the streamed upload and only the required headers to the native service", async () => {
    const upstreamFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("stored", {
        status: 201,
        headers: { "content-type": "application/json", "cache-control": "public" },
      }),
    );
    vi.stubGlobal("fetch", upstreamFetch);
    const request = new Request("https://example.test/api/render/jobs/12345678/video", {
      method: "POST",
      headers: {
        "content-type": "video/mp4",
        "Cf-Access-Jwt-Assertion": "access-token",
        cookie: "must-not-forward",
      },
      body: "video-bytes",
    });
    const response = await handleRenderApi(
      request,
      { FFMPEG_SERVICE_URL: "https://ffmpeg.example/" },
      new URL(request.url),
    );

    expect(response.status).toBe(201);
    expect(await response.text()).toBe("stored");
    expect(upstreamFetch).toHaveBeenCalledOnce();
    const [target, init] = upstreamFetch.mock.calls[0]!;
    expect(String(target)).toBe("https://ffmpeg.example/jobs/12345678/video");
    expect(init?.method).toBe("POST");
    const forwardedHeaders = new Headers(init?.headers);
    expect(forwardedHeaders.get("content-type")).toBe("video/mp4");
    expect(forwardedHeaders.get("Cf-Access-Jwt-Assertion")).toBe("access-token");
    expect(forwardedHeaders.has("cookie")).toBe(false);
    expect(init?.body).toBeInstanceOf(ReadableStream);
  });

  it("does not expose unknown non-API paths", async () => {
    const response = await worker.fetch(new Request("https://example.test/unknown"), {});
    expect(response.status).toBe(404);
  });
});
