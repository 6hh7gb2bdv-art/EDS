import { describe, expect, it } from "vitest";
import { MAX_MEDIA_FILE_BYTES, validateMediaFile } from "./media-files";

describe("validateMediaFile", () => {
  it("accepts supported video formats", () => {
    expect(validateMediaFile({ name: "clip.mp4", size: 1024, type: "video/mp4" }, "video")).toBe(
      null,
    );
    expect(
      validateMediaFile({ name: "clip.MOV", size: 1024, type: "video/quicktime" }, "video"),
    ).toBe(null);
  });

  it("accepts supported audio formats and generic iOS MIME fallbacks", () => {
    expect(validateMediaFile({ name: "track.m4a", size: 1024, type: "audio/mp4" }, "audio")).toBe(
      null,
    );
    expect(
      validateMediaFile(
        { name: "voice.wav", size: 1024, type: "application/octet-stream" },
        "audio",
      ),
    ).toBe(null);
    expect(validateMediaFile({ name: "clip.mp4", size: 1024, type: "" }, "video")).toBe(null);
  });

  it("rejects a file with the wrong media type", () => {
    expect(validateMediaFile({ name: "clip.mp4", size: 1024, type: "audio/mpeg" }, "video")).toBe(
      "unsupported",
    );
    expect(validateMediaFile({ name: "track.mp3", size: 1024, type: "video/mp4" }, "audio")).toBe(
      "unsupported",
    );
  });

  it("rejects empty files", () => {
    expect(validateMediaFile({ name: "clip.mp4", size: 0, type: "video/mp4" }, "video")).toBe(
      "empty",
    );
  });

  it("rejects files larger than two gibibytes", () => {
    expect(
      validateMediaFile(
        { name: "large.mp4", size: MAX_MEDIA_FILE_BYTES + 1, type: "video/mp4" },
        "video",
      ),
    ).toBe("too_large");
  });

  it("rejects unsupported extensions", () => {
    expect(
      validateMediaFile({ name: "document.pdf", size: 1024, type: "application/pdf" }, "video"),
    ).toBe("unsupported");
  });
});
