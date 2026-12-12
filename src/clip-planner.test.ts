import { describe, expect, it } from "vitest";
import {
  combineClipRanges,
  createIntervalClips,
  createManualClip,
  formatTimecode,
} from "./clip-planner";

describe("createManualClip", () => {
  it("creates a valid manual range in integer milliseconds", () => {
    const result = createManualClip({ startSeconds: 2.125, endSeconds: 17.5 }, 60_000);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.clips[0]).toMatchObject({
        startMs: 2125,
        endMs: 17500,
        source: "manual",
      });
    }
  });

  it("rejects durations below 10 seconds or above 60 seconds", () => {
    expect(createManualClip({ startSeconds: 0, endSeconds: 9.99 }, 90_000).ok).toBe(false);
    expect(createManualClip({ startSeconds: 0, endSeconds: 60.001 }, 90_000).ok).toBe(false);
  });

  it("rejects negative, reversed and out-of-source ranges", () => {
    expect(createManualClip({ startSeconds: -1, endSeconds: 12 }, 90_000).ok).toBe(false);
    expect(createManualClip({ startSeconds: 20, endSeconds: 10 }, 90_000).ok).toBe(false);
    expect(createManualClip({ startSeconds: 50, endSeconds: 65 }, 60_000).ok).toBe(false);
  });

  it("rejects an unavailable source duration", () => {
    expect(createManualClip({ startSeconds: 0, endSeconds: 12 }, 0).ok).toBe(false);
  });
});

describe("createIntervalClips", () => {
  it("creates the requested interval sequence", () => {
    const result = createIntervalClips(
      { startSeconds: 5, durationSeconds: 15, stepSeconds: 20, count: 3 },
      90_000,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.clips.map(({ startMs, endMs }) => [startMs, endMs])).toEqual([
        [5000, 20000],
        [25000, 40000],
        [45000, 60000],
      ]);
    }
  });

  it("truncates the sequence at the source or explicit end limit", () => {
    const result = createIntervalClips(
      { startSeconds: 0, durationSeconds: 20, stepSeconds: 15, count: 10, endLimitSeconds: 50 },
      120_000,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.clips).toHaveLength(3);
  });

  it("allows intentional overlap when step is shorter than clip duration", () => {
    const result = createIntervalClips(
      { startSeconds: 0, durationSeconds: 15, stepSeconds: 10, count: 3 },
      60_000,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.clips[1].startMs).toBe(10_000);
  });

  it("rejects invalid duration, step and count", () => {
    expect(
      createIntervalClips(
        { startSeconds: 0, durationSeconds: 9, stepSeconds: 10, count: 2 },
        60_000,
      ).ok,
    ).toBe(false);
    expect(
      createIntervalClips(
        { startSeconds: 0, durationSeconds: 15, stepSeconds: 0, count: 2 },
        60_000,
      ).ok,
    ).toBe(false);
    expect(
      createIntervalClips(
        { startSeconds: 0, durationSeconds: 15, stepSeconds: 10, count: 0 },
        60_000,
      ).ok,
    ).toBe(false);
  });

  it("returns an error when no full segment fits", () => {
    expect(
      createIntervalClips(
        { startSeconds: 55, durationSeconds: 15, stepSeconds: 10, count: 2 },
        60_000,
      ).ok,
    ).toBe(false);
  });
});

describe("combined ranges and timecodes", () => {
  it("sorts manual and interval ranges without deleting deliberate overlaps", () => {
    const manual = [{ id: "m", startMs: 20_000, endMs: 35_000, source: "manual" as const }];
    const intervals = [{ id: "i", startMs: 10_000, endMs: 25_000, source: "interval" as const }];
    expect(combineClipRanges(manual, intervals).map((clip) => clip.id)).toEqual(["i", "m"]);
  });

  it("formats timecodes without floating point drift", () => {
    expect(formatTimecode(61_234)).toBe("01:01.234");
  });
});
