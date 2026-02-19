import { describe, it, expect } from "vitest";
import { gateGesture } from "../../src/gesture/gate.js";
import type { ConfirmedGesture } from "../../src/gesture/types.js";

const gesture: ConfirmedGesture = {
  gesture: "thumbs_up",
  confidence: 0.95,
  timestamp_ms: 250,
};

describe("gateGesture", () => {
  it("passes gesture in approval mode", () => {
    expect(gateGesture(gesture, "approval")).toEqual(gesture);
  });

  it("passes gesture in review mode", () => {
    expect(gateGesture(gesture, "review")).toEqual(gesture);
  });

  it("passes gesture in test_confirm mode", () => {
    expect(gateGesture(gesture, "test_confirm")).toEqual(gesture);
  });

  it("blocks gesture in normal mode", () => {
    expect(gateGesture(gesture, "normal")).toBeNull();
  });

  it("returns null for null input", () => {
    expect(gateGesture(null, "approval")).toBeNull();
  });
});
