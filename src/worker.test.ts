import { describe, expect, it } from "vitest";
import worker from "./worker";

describe("Worker API", () => {
  it("exposes a minimal health endpoint", async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/health"),
      {},
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      service: "eds-clip-factory-api",
    });
  });

  it("rejects private API requests without Access configuration", async () => {
    const response = await worker.fetch(
      new Request("https://example.test/api/private"),
      {},
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: "unauthorized" });
  });

  it("does not expose unknown non-API paths", async () => {
    const response = await worker.fetch(
      new Request("https://example.test/unknown"),
      {},
    );
    expect(response.status).toBe(404);
  });
});
