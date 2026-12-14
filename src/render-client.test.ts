import { describe, expect, it, vi } from "vitest";
import { MAX_RENDER_SOURCE_BYTES, renderNativeClip } from "./render-client";

const sourceFile = () => new File(["video"], "source.mp4", { type: "video/mp4" });
const audioFile = () => new File(["audio"], "track.m4a", { type: "audio/mp4" });

const options = {
  source: sourceFile(),
  startMs: 5_000,
  durationMs: 15_000,
  text: "Extrait de test",
  preset: "editorial" as const,
  cropX: 0.35,
  audioMode: "preserve" as const,
};

describe("renderNativeClip", () => {
  it("uploads the source, renders an MP4 and always deletes the temporary job", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{}", { status: 201 }))
      .mockResolvedValueOnce(
        new Response(new Blob(["mp4"]), {
          status: 200,
          headers: { "content-type": "video/mp4" },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const result = await renderNativeClip(options, fetcher);

    expect(result.size).toBe(3);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(String(fetcher.mock.calls[0]?.[0])).toMatch(/\/video$/);
    expect(String(fetcher.mock.calls[1]?.[0])).toContain("durationMs=15000");
    expect(String(fetcher.mock.calls[1]?.[0])).toContain("cropX=0.35");
    expect(fetcher.mock.calls[2]?.[1]).toMatchObject({ method: "DELETE" });
  });

  it("uploads a separate audio file before rendering in replace mode", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{}", { status: 201 }))
      .mockResolvedValueOnce(new Response("{}", { status: 201 }))
      .mockResolvedValueOnce(
        new Response(new Blob(["mp4"]), {
          status: 200,
          headers: { "content-type": "video/mp4" },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await renderNativeClip(
      { ...options, audio: audioFile(), audioMode: "replace" },
      fetcher,
    );

    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(String(fetcher.mock.calls[1]?.[0])).toMatch(/\/audio$/);
    expect(String(fetcher.mock.calls[2]?.[0])).toContain("audioMode=replace");
  });

  it("rejects replacement or mixing without an external audio file", async () => {
    const fetcher = vi.fn<typeof fetch>();
    await expect(
      renderNativeClip({ ...options, audioMode: "mix" }, fetcher),
    ).rejects.toThrow("Ajoute une piste audio");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects sources larger than the native service limit", async () => {
    const source = sourceFile();
    Object.defineProperty(source, "size", { value: MAX_RENDER_SOURCE_BYTES + 1 });
    const fetcher = vi.fn<typeof fetch>();
    await expect(renderNativeClip({ ...options, source }, fetcher)).rejects.toThrow("250 Mo");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("deletes the temporary job when an upload fails", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{}", { status: 413 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(renderNativeClip(options, fetcher)).rejects.toThrow("HTTP 413");
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1]?.[1]).toMatchObject({ method: "DELETE" });
  });
});
