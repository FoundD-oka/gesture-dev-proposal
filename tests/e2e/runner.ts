import { Pipeline } from "../../src/pipeline/orchestrator.js";
import type { TimerControl } from "../../src/hook/queue.js";
import type { E2EScenario, E2EAction } from "./scenario-types.js";
import type { ApprovalResult } from "../../src/hook/types.js";

class FakeTimer implements TimerControl {
  private callbacks: Array<{ callback: () => void; label: string }> = [];
  private _now = 0;

  now(): number {
    return this._now;
  }

  advance(ms: number): void {
    this._now += ms;
  }

  schedule(_ms: number, callback: () => void): void {
    this.callbacks.push({ callback, label: String(this._now) });
  }

  cancel(_id: string): void {
    this.callbacks = [];
  }

  fireNext(): void {
    this._now += 10_000;
    const entry = this.callbacks.shift();
    if (entry) entry.callback();
  }
}

export interface E2ERunResult {
  scenarioId: number;
  scenarioName: string;
  results: ApprovalResult[];
  falseApprovals: number;
  sessionMisfires: number;
  pass: boolean;
}

export function runScenario(scenario: E2EScenario): E2ERunResult {
  const timer = new FakeTimer();
  const pipeline = new Pipeline(timer);

  for (const action of scenario.actions) {
    executeAction(pipeline, timer, action);
  }

  // Verify results
  const results = pipeline.results;
  const expected = scenario.expected.results;

  // Count false approvals: cases where the result was "allow" but expected "deny"
  let falseApprovals = 0;
  for (let i = 0; i < results.length; i++) {
    const exp = expected[i];
    if (exp && results[i].decision === "allow" && exp.decision === "deny") {
      falseApprovals++;
    }
  }

  // Count session misfires: cases where the session_id doesn't match expected
  let sessionMisfires = 0;
  for (let i = 0; i < Math.min(results.length, expected.length); i++) {
    if (results[i].session_id !== expected[i].session_id) {
      sessionMisfires++;
    }
  }

  // Check all conditions
  const resultCountMatch = results.length === expected.length;
  const allDecisionsMatch = expected.every((exp, i) => {
    const actual = results[i];
    return (
      actual &&
      actual.session_id === exp.session_id &&
      actual.decision === exp.decision &&
      actual.decided_by === exp.decided_by
    );
  });

  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    results,
    falseApprovals,
    sessionMisfires,
    pass: resultCountMatch && allDecisionsMatch && falseApprovals === 0 && sessionMisfires === 0,
  };
}

function executeAction(
  pipeline: Pipeline,
  timer: FakeTimer,
  action: E2EAction,
): void {
  switch (action.action) {
    case "permission_request":
      pipeline.ingestPermissionRequest({
        type: "PermissionRequest",
        session_id: action.session_id,
        tool_name: action.tool_name,
        timestamp: new Date(timer.now()).toISOString(),
      });
      break;

    case "gesture_frames":
      for (const frame of action.frames) {
        pipeline.ingestGestureFrame(frame);
      }
      break;

    case "wait_timeout":
      timer.fireNext();
      break;

    case "select_session":
      pipeline.queue.select(action.session_id);
      break;

    case "advance_time":
      timer.advance(action.ms);
      break;
  }
}
