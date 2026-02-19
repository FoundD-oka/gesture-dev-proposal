import { describe, it, expect, beforeEach, vi } from "vitest";
import { StateMachine } from "../../src/state/machine.js";
import {
  TimeoutManager,
  type TimerScheduler,
  type TimerCallback,
} from "../../src/state/timer.js";

/** Fake scheduler for deterministic testing */
class FakeScheduler implements TimerScheduler {
  private callback: (() => void) | null = null;
  scheduledMs: number | null = null;

  schedule(ms: number, callback: () => void): void {
    this.scheduledMs = ms;
    this.callback = callback;
  }

  cancel(): void {
    this.callback = null;
    this.scheduledMs = null;
  }

  /** Manually fire the scheduled callback */
  fire(): void {
    if (this.callback) {
      const cb = this.callback;
      this.callback = null;
      cb();
    }
  }

  get pending(): boolean {
    return this.callback !== null;
  }
}

describe("TimeoutManager", () => {
  let sm: StateMachine;
  let scheduler: FakeScheduler;
  let onTimeout: TimerCallback;
  let tm: TimeoutManager;

  beforeEach(() => {
    sm = new StateMachine();
    scheduler = new FakeScheduler();
    onTimeout = vi.fn();
    tm = new TimeoutManager(sm, onTimeout, scheduler);
  });

  describe("approval timeout", () => {
    it("schedules 10s timeout for approval mode", () => {
      sm.transition("permission_request");
      tm.startTimeout("approval");
      expect(scheduler.scheduledMs).toBe(10_000);
    });

    it("fires timeout → deny → normal", () => {
      sm.transition("permission_request");
      tm.startTimeout("approval");
      scheduler.fire();

      expect(sm.mode).toBe("normal");
      expect(onTimeout).toHaveBeenCalledWith("approval", "deny");
    });
  });

  describe("review timeout", () => {
    it("schedules 30s timeout for review mode", () => {
      sm.setHasChanges(true);
      sm.transition("review_enter");
      tm.startTimeout("review");
      expect(scheduler.scheduledMs).toBe(30_000);
    });

    it("fires timeout → exit_review → normal", () => {
      sm.setHasChanges(true);
      sm.transition("review_enter");
      tm.startTimeout("review");
      scheduler.fire();

      expect(sm.mode).toBe("normal");
      expect(onTimeout).toHaveBeenCalledWith("review", "exit_review");
    });
  });

  describe("test_confirm timeout", () => {
    it("schedules 30s timeout for test_confirm mode", () => {
      sm.transition("test_confirm_enter");
      tm.startTimeout("test_confirm");
      expect(scheduler.scheduledMs).toBe(30_000);
    });

    it("fires timeout → notify_only → normal", () => {
      sm.transition("test_confirm_enter");
      tm.startTimeout("test_confirm");
      scheduler.fire();

      expect(sm.mode).toBe("normal");
      expect(onTimeout).toHaveBeenCalledWith("test_confirm", "notify_only");
    });
  });

  describe("cancel", () => {
    it("cancels pending timeout", () => {
      sm.transition("permission_request");
      tm.startTimeout("approval");
      expect(scheduler.pending).toBe(true);

      tm.cancelTimeout();
      expect(scheduler.pending).toBe(false);
    });
  });

  describe("normal mode", () => {
    it("does not schedule timeout for normal mode", () => {
      tm.startTimeout("normal");
      expect(scheduler.scheduledMs).toBeNull();
    });
  });
});
