import { describe, it, expect } from "vitest";
import { GestureDetector, processFrameSequence } from "../../src/gesture/detector.js";
import type { GestureFrame } from "../../src/gesture/types.js";

function makeFrame(
  timestamp_ms: number,
  gesture_label: GestureFrame["gesture_label"],
  confidence: number | null = 0.9,
  overrides: Partial<GestureFrame> = {},
): GestureFrame {
  return {
    timestamp_ms,
    gesture_label,
    confidence,
    wrist_x: null,
    palm_dx: null,
    ...overrides,
  };
}

describe("GestureDetector — static gestures", () => {
  it("thumbs_up confirmed after hold (250ms)", () => {
    const frames: GestureFrame[] = [
      makeFrame(0, "Thumb_Up"),
      makeFrame(100, "Thumb_Up"),
      makeFrame(200, "Thumb_Up"),
      makeFrame(250, "Thumb_Up"),
    ];
    const results = processFrameSequence(frames);
    expect(results).toHaveLength(1);
    expect(results[0].gesture).toBe("thumbs_up");
  });

  it("thumbs_up NOT confirmed if hold too short", () => {
    const frames: GestureFrame[] = [
      makeFrame(0, "Thumb_Up"),
      makeFrame(100, "Thumb_Up"),
      makeFrame(200, null), // interrupted
    ];
    const results = processFrameSequence(frames);
    expect(results).toHaveLength(0);
  });

  it("fist confirmed after hold", () => {
    const frames: GestureFrame[] = [
      makeFrame(0, "Closed_Fist"),
      makeFrame(100, "Closed_Fist"),
      makeFrame(250, "Closed_Fist"),
    ];
    const results = processFrameSequence(frames);
    expect(results).toHaveLength(1);
    expect(results[0].gesture).toBe("fist");
  });

  it("open_palm_wave requires palm movement", () => {
    // Static open palm without wave → NOT confirmed
    const staticPalm: GestureFrame[] = [
      makeFrame(0, "Open_Palm", 0.9, { palm_dx: 0.01 }),
      makeFrame(250, "Open_Palm", 0.9, { palm_dx: 0.01 }),
    ];
    expect(processFrameSequence(staticPalm)).toHaveLength(0);

    // Open palm with wave → confirmed
    const wavingPalm: GestureFrame[] = [
      makeFrame(0, "Open_Palm", 0.9, { palm_dx: 0.06 }),
      makeFrame(100, "Open_Palm", 0.9, { palm_dx: 0.06 }),
      makeFrame(250, "Open_Palm", 0.9, { palm_dx: 0.06 }),
    ];
    const results = processFrameSequence(wavingPalm);
    expect(results).toHaveLength(1);
    expect(results[0].gesture).toBe("open_palm_wave");
  });

  it("low confidence is rejected", () => {
    const frames: GestureFrame[] = [
      makeFrame(0, "Thumb_Up", 0.3),
      makeFrame(100, "Thumb_Up", 0.3),
      makeFrame(250, "Thumb_Up", 0.3),
    ];
    expect(processFrameSequence(frames)).toHaveLength(0);
  });

  it("cooldown prevents rapid double-confirm", () => {
    const frames: GestureFrame[] = [
      // First thumbs_up
      makeFrame(0, "Thumb_Up"),
      makeFrame(250, "Thumb_Up"),
      // Brief pause then another thumbs_up within cooldown (500ms)
      makeFrame(300, null),
      makeFrame(350, "Thumb_Up"),
      makeFrame(600, "Thumb_Up"), // 600-250=350ms since last confirm, still in cooldown
      // After cooldown
      makeFrame(800, "Thumb_Up"),
      makeFrame(1050, "Thumb_Up"), // 1050-250=800ms since first confirm, cooldown over
    ];
    const results = processFrameSequence(frames);
    expect(results).toHaveLength(2);
    expect(results[0].timestamp_ms).toBe(250);
    expect(results[1].timestamp_ms).toBe(1050);
  });

  it("gesture change resets hold timer", () => {
    const frames: GestureFrame[] = [
      makeFrame(0, "Thumb_Up"),
      makeFrame(200, "Closed_Fist"), // switched → reset
      makeFrame(300, "Closed_Fist"),
      makeFrame(450, "Closed_Fist"), // 450-200=250ms hold → confirm
    ];
    const results = processFrameSequence(frames);
    expect(results).toHaveLength(1);
    expect(results[0].gesture).toBe("fist");
  });
});

describe("GestureDetector — determinism", () => {
  it("same input always produces same output", () => {
    const frames: GestureFrame[] = [
      makeFrame(0, "Thumb_Up"),
      makeFrame(100, "Thumb_Up"),
      makeFrame(250, "Thumb_Up"),
      makeFrame(800, "Closed_Fist"),
      makeFrame(1050, "Closed_Fist"),
    ];

    const run1 = processFrameSequence(frames);
    const run2 = processFrameSequence(frames);
    const run3 = processFrameSequence(frames);

    expect(run1).toEqual(run2);
    expect(run2).toEqual(run3);
  });
});
