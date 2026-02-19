import { describe, it, expect, beforeEach } from "vitest";
import { StateMachine } from "../../src/state/machine.js";

describe("Stop (fist) priority interrupt", () => {
  let sm: StateMachine;

  beforeEach(() => {
    sm = new StateMachine();
  });

  it("stop in approval mode → deny + return to normal", () => {
    sm.transition("permission_request");
    expect(sm.mode).toBe("approval");

    const result = sm.transition("fist");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.from).toBe("approval");
      expect(result.to).toBe("normal");
      expect(result.action).toBe("deny");
    }
    expect(sm.mode).toBe("normal");
  });

  it("stop in review mode → exit without action + return to normal", () => {
    sm.setHasChanges(true);
    sm.transition("review_enter");
    expect(sm.mode).toBe("review");

    const result = sm.transition("fist");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.from).toBe("review");
      expect(result.to).toBe("normal");
      expect(result.action).toBe("exit_review");
    }
    expect(sm.mode).toBe("normal");
  });

  it("stop in test_confirm mode → exit without action + return to normal", () => {
    sm.transition("test_confirm_enter");
    expect(sm.mode).toBe("test_confirm");

    const result = sm.transition("fist");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.from).toBe("test_confirm");
      expect(result.to).toBe("normal");
      expect(result.action).toBe("exit_test_confirm");
    }
    expect(sm.mode).toBe("normal");
  });

  it("stop in normal mode → no-op (already normal)", () => {
    expect(sm.mode).toBe("normal");
    const result = sm.transition("fist");
    expect(result.ok).toBe(false);
    expect(sm.mode).toBe("normal");
  });

  it("stop takes priority over pending approval gesture", () => {
    sm.transition("permission_request");

    // Even if a thumbs_up could be valid, fist (stop) should take priority
    // This test ensures fist is processed correctly regardless of mode state
    const result = sm.transition("fist");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.action).toBe("deny");
    }
    expect(sm.mode).toBe("normal");
  });
});
