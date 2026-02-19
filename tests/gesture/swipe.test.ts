import { describe, it, expect } from "vitest";
import { detectSwipe } from "../../src/gesture/swipe.js";
import type { GestureFrame } from "../../src/gesture/types.js";
import { DEFAULT_GESTURE_CONFIG } from "../../src/gesture/types.js";

function makeWristFrame(
  timestamp_ms: number,
  wrist_x: number | null,
): GestureFrame {
  return {
    timestamp_ms,
    gesture_label: null,
    confidence: null,
    wrist_x,
    palm_dx: null,
  };
}

describe("detectSwipe", () => {
  it("detects right swipe (positive dx)", () => {
    const frames = [
      makeWristFrame(0, 0.3),
      makeWristFrame(100, 0.35),
      makeWristFrame(200, 0.4),
      makeWristFrame(300, 0.5),
    ];
    expect(detectSwipe(frames, DEFAULT_GESTURE_CONFIG)).toBe("swipe_right");
  });

  it("detects left swipe (negative dx)", () => {
    const frames = [
      makeWristFrame(0, 0.6),
      makeWristFrame(100, 0.55),
      makeWristFrame(200, 0.5),
      makeWristFrame(300, 0.4),
    ];
    expect(detectSwipe(frames, DEFAULT_GESTURE_CONFIG)).toBe("swipe_left");
  });

  it("returns none for insufficient displacement", () => {
    const frames = [
      makeWristFrame(0, 0.5),
      makeWristFrame(100, 0.52),
      makeWristFrame(200, 0.54),
    ];
    expect(detectSwipe(frames, DEFAULT_GESTURE_CONFIG)).toBe("none");
  });

  it("returns none with too few frames", () => {
    const frames = [makeWristFrame(0, 0.5)];
    expect(detectSwipe(frames, DEFAULT_GESTURE_CONFIG)).toBe("none");
  });

  it("returns none with no wrist data", () => {
    const frames = [
      makeWristFrame(0, null),
      makeWristFrame(100, null),
    ];
    expect(detectSwipe(frames, DEFAULT_GESTURE_CONFIG)).toBe("none");
  });

  it("returns none if time window exceeded", () => {
    const frames = [
      makeWristFrame(0, 0.3),
      makeWristFrame(500, 0.6), // 500ms > 400ms window
    ];
    expect(detectSwipe(frames, DEFAULT_GESTURE_CONFIG)).toBe("none");
  });

  it("returns none if elapsed too short", () => {
    const frames = [
      makeWristFrame(0, 0.3),
      makeWristFrame(30, 0.6), // 30ms < 50ms minimum
    ];
    expect(detectSwipe(frames, DEFAULT_GESTURE_CONFIG)).toBe("none");
  });
});
