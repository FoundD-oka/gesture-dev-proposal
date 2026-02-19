import { describe, it, expect, beforeEach } from "vitest";
import { StateMachine } from "../../src/state/machine.js";

describe("StateMachine transitions", () => {
  let sm: StateMachine;

  beforeEach(() => {
    sm = new StateMachine();
  });

  it("starts in normal mode", () => {
    expect(sm.mode).toBe("normal");
  });

  // --- Normal → Approval → Normal ---
  it("normal → approval on permission_request", () => {
    const result = sm.transition("permission_request");
    expect(result.ok).toBe(true);
    expect(sm.mode).toBe("approval");
  });

  it("approval → normal on thumbs_up (allow)", () => {
    sm.transition("permission_request");
    const result = sm.transition("thumbs_up");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.action).toBe("allow");
    expect(sm.mode).toBe("normal");
  });

  it("approval → normal on open_palm_wave (deny)", () => {
    sm.transition("permission_request");
    const result = sm.transition("open_palm_wave");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.action).toBe("deny");
    expect(sm.mode).toBe("normal");
  });

  // --- Normal → Review → Normal ---
  it("normal → review when changes exist", () => {
    sm.setHasChanges(true);
    const result = sm.transition("review_enter");
    expect(result.ok).toBe(true);
    expect(sm.mode).toBe("review");
  });

  it("review → normal on complete", () => {
    sm.setHasChanges(true);
    sm.transition("review_enter");
    const result = sm.transition("complete");
    expect(result.ok).toBe(true);
    expect(sm.mode).toBe("normal");
  });

  // --- Normal → TestConfirm → Normal ---
  it("normal → test_confirm", () => {
    const result = sm.transition("test_confirm_enter");
    expect(result.ok).toBe(true);
    expect(sm.mode).toBe("test_confirm");
  });

  it("test_confirm → normal on complete", () => {
    sm.transition("test_confirm_enter");
    const result = sm.transition("complete");
    expect(result.ok).toBe(true);
    expect(sm.mode).toBe("normal");
  });

  // --- Forbidden transitions ---
  it("FORBIDDEN: normal → review without changes", () => {
    sm.setHasChanges(false);
    const result = sm.transition("review_enter");
    expect(result.ok).toBe(false);
    expect(sm.mode).toBe("normal");
  });

  it("FORBIDDEN: approval → review (approval not completed)", () => {
    sm.transition("permission_request");
    const result = sm.transition("review_enter");
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.reason).toContain("approval not completed");
    expect(sm.mode).toBe("approval");
  });

  it("FORBIDDEN: approval → test_confirm (direct mode-to-mode)", () => {
    sm.transition("permission_request");
    const result = sm.transition("test_confirm_enter");
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.reason).toContain("must go through normal mode");
    expect(sm.mode).toBe("approval");
  });

  it("FORBIDDEN: review → approval (direct mode-to-mode)", () => {
    sm.setHasChanges(true);
    sm.transition("review_enter");
    const result = sm.transition("permission_request");
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(result.reason).toContain("must go through normal mode");
    expect(sm.mode).toBe("review");
  });

  it("FORBIDDEN: review → test_confirm (direct mode-to-mode)", () => {
    sm.setHasChanges(true);
    sm.transition("review_enter");
    const result = sm.transition("test_confirm_enter");
    expect(result.ok).toBe(false);
    expect(sm.mode).toBe("review");
  });

  it("FORBIDDEN: test_confirm → approval (direct mode-to-mode)", () => {
    sm.transition("test_confirm_enter");
    const result = sm.transition("permission_request");
    expect(result.ok).toBe(false);
    expect(sm.mode).toBe("test_confirm");
  });

  it("FORBIDDEN: test_confirm → review (direct mode-to-mode)", () => {
    sm.transition("test_confirm_enter");
    const result = sm.transition("review_enter");
    expect(result.ok).toBe(false);
    expect(sm.mode).toBe("test_confirm");
  });
});
