import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { processFrameSequence } from "../../src/gesture/detector.js";
import { gateGesture } from "../../src/gesture/gate.js";
import type { GestureFrame, ConfirmedGesture } from "../../src/gesture/types.js";
import type { Mode } from "../../src/state/types.js";

interface GestureScenario {
  name: string;
  mode: Mode;
  frames: GestureFrame[];
  expected: Array<{ gesture: string; timestamp_ms: number }>;
}

const fixtureDir = join(
  import.meta.dirname!,
  "../../fixtures/gesture-sequences",
);

const scenarioFiles = readdirSync(fixtureDir)
  .filter((f) => f.endsWith(".json"))
  .sort();

describe("test-gesture: fixture replay", () => {
  for (const file of scenarioFiles) {
    const scenario: GestureScenario = JSON.parse(
      readFileSync(join(fixtureDir, file), "utf-8"),
    );

    it(`${file}: ${scenario.name}`, () => {
      // Process all frames through the detector
      const rawResults = processFrameSequence(scenario.frames);

      // Apply mode gate
      const gated = rawResults
        .map((r) => gateGesture(r, scenario.mode))
        .filter((r): r is ConfirmedGesture => r !== null);

      // Check count
      expect(gated).toHaveLength(scenario.expected.length);

      // Check each result
      for (let i = 0; i < scenario.expected.length; i++) {
        expect(gated[i].gesture).toBe(scenario.expected[i].gesture);
        expect(gated[i].timestamp_ms).toBe(scenario.expected[i].timestamp_ms);
      }
    });
  }
});

describe("test-gesture: determinism guarantee", () => {
  it("all fixtures produce identical output on 3 consecutive runs", () => {
    for (const file of scenarioFiles) {
      const scenario: GestureScenario = JSON.parse(
        readFileSync(join(fixtureDir, file), "utf-8"),
      );

      const run = () => {
        const raw = processFrameSequence(scenario.frames);
        return raw
          .map((r) => gateGesture(r, scenario.mode))
          .filter((r): r is ConfirmedGesture => r !== null);
      };

      const r1 = run();
      const r2 = run();
      const r3 = run();

      expect(r1, `${file} determinism`).toEqual(r2);
      expect(r2, `${file} determinism`).toEqual(r3);
    }
  });
});
