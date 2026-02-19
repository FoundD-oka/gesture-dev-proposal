import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ApprovalQueue, type TimerControl } from "../../src/hook/queue.js";
import { parsePermissionRequest } from "../../src/hook/adapter.js";
import type { QueueEvent, ApprovalResult } from "../../src/hook/types.js";

// --- Fixture types ---

interface Step {
  action: string;
  request?: Record<string, unknown>;
  decision?: "allow" | "deny";
  decided_by?: string;
  session_id?: string;
}

interface ExpectedResult {
  session_id: string;
  decision: "allow" | "deny";
  decided_by: string;
}

interface Scenario {
  name: string;
  steps: Step[];
  expected: {
    final_results: ExpectedResult[];
    queue_empty: boolean;
  };
}

// --- Fake timer ---

class FakeTimer implements TimerControl {
  private callbacks: Array<() => void> = [];
  private _now = 0;

  now(): number {
    return this._now;
  }

  schedule(_ms: number, callback: () => void): void {
    this.callbacks.push(callback);
  }

  cancel(_id: string): void {
    this.callbacks = [];
  }

  fireNext(): void {
    this._now += 10_000;
    const cb = this.callbacks.shift();
    if (cb) cb();
  }
}

// --- Replay engine ---

function replayScenario(scenario: Scenario): {
  results: ApprovalResult[];
  queueEmpty: boolean;
} {
  const timer = new FakeTimer();
  const events: QueueEvent[] = [];
  const results: ApprovalResult[] = [];
  const queue = new ApprovalQueue(timer, (e) => {
    events.push(e);
    if (e.type === "decided") {
      results.push(e.result);
    }
  });

  for (const step of scenario.steps) {
    switch (step.action) {
      case "enqueue": {
        const parsed = parsePermissionRequest(step.request);
        if (parsed.ok) {
          queue.enqueue(parsed.request);
        }
        break;
      }
      case "enqueue_invalid": {
        const parsed = parsePermissionRequest(step.request);
        // Should fail validation — do not enqueue
        if (parsed.ok) {
          queue.enqueue(parsed.request);
        }
        break;
      }
      case "decide": {
        queue.decide(
          step.decision!,
          step.decided_by as ApprovalResult["decided_by"],
        );
        break;
      }
      case "select": {
        queue.select(step.session_id!);
        break;
      }
      case "wait_timeout": {
        timer.fireNext();
        break;
      }
    }
  }

  return { results, queueEmpty: queue.size === 0 };
}

// --- Load and run all fixtures ---

const fixtureDir = join(
  import.meta.dirname!,
  "../../fixtures/hook-scenarios",
);

const scenarioFiles = readdirSync(fixtureDir)
  .filter((f) => f.endsWith(".json"))
  .sort();

describe("replay-hook: fixture scenarios", () => {
  for (const file of scenarioFiles) {
    const scenario: Scenario = JSON.parse(
      readFileSync(join(fixtureDir, file), "utf-8"),
    );

    it(`${file}: ${scenario.name}`, () => {
      const { results, queueEmpty } = replayScenario(scenario);

      // Check queue is empty
      expect(queueEmpty).toBe(scenario.expected.queue_empty);

      // Check results match
      expect(results).toHaveLength(scenario.expected.final_results.length);

      for (let i = 0; i < scenario.expected.final_results.length; i++) {
        const expected = scenario.expected.final_results[i];
        const actual = results[i];
        expect(actual.session_id).toBe(expected.session_id);
        expect(actual.decision).toBe(expected.decision);
        expect(actual.decided_by).toBe(expected.decided_by);
      }
    });
  }
});
