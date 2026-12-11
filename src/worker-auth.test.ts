import { describe, expect, it, vi } from "vitest";
import worker from "./worker";

const authenticatedContext = {
  access: {
    aud: "eds-preview-audience",
  },
};

describe("Cloudflare Worker Access integration", () => {
  it("allows an API request when Cloudflare provides an authenticated Access context", async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/private"),
      {},
      authenticatedContext,
    );

    // The private route is intentionally not implemented yet; 404 proves
    // the request passed the native Worker Access check.
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_implemented" });
  });

  it("rejects an API request without an Access context", async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/private"),
      {},
      {},
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
  });

  it("keeps the health endpoint response stable", async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/health"),
      {},
      {},
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "ok",
      service: "eds-clip-factory-api",
    });
  });

  it("serves frontend assets without requiring an API Access context", async () => {
    const assetResponse = new Response("frontend");
    const fetchAssets = vi.fn().mockResolvedValue(assetResponse);
    const response = await worker.fetch(
      new Request("https://example.test/"),
      { ASSETS: { fetch: fetchAssets } },
      {},
    );

    expect(response).toBe(assetResponse);
    expect(fetchAssets).toHaveBeenCalledOnce();
  });
});
