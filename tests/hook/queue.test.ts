import { describe, it, expect, beforeEach, vi } from "vitest";
import { ApprovalQueue, type TimerControl, type QueueEventHandler } from "../../src/hook/queue.js";
import type { PermissionRequest } from "../../src/events/schemas.js";
import type { QueueEvent } from "../../src/hook/types.js";

function makeRequest(session_id: string, tool_name = "Write"): PermissionRequest {
  return {
    type: "PermissionRequest",
    session_id,
    tool_name,
    timestamp: "2026-02-19T10:00:00.000Z",
  };
}

class FakeTimer implements TimerControl {
  private callbacks = new Map<number, { callback: () => void; id: string }>();
  private nextId = 0;
  private _now = 0;

  now(): number {
    return this._now;
  }

  advance(ms: number): void {
    this._now += ms;
  }

  schedule(ms: number, callback: () => void): void {
    const id = this.nextId++;
    this.callbacks.set(id, { callback, id: String(id) });
  }

  cancel(_id: string): void {
    // For simplicity, cancel all pending
    this.callbacks.clear();
  }

  fireAll(): void {
    const cbs = Array.from(this.callbacks.values());
    this.callbacks.clear();
    for (const { callback } of cbs) {
      callback();
    }
  }

  get pendingCount(): number {
    return this.callbacks.size;
  }
}

describe("ApprovalQueue", () => {
  let timer: FakeTimer;
  let events: QueueEvent[];
  let queue: ApprovalQueue;

  beforeEach(() => {
    timer = new FakeTimer();
    events = [];
    queue = new ApprovalQueue(timer, (e) => events.push(e));
  });

  describe("single session", () => {
    it("enqueue → auto-route → decide allow", () => {
      queue.enqueue(makeRequest("sess_01"));

      expect(queue.size).toBe(1);
      expect(queue.activeSession).toBe("sess_01");
      expect(events).toContainEqual(
        expect.objectContaining({ type: "auto_routed", session_id: "sess_01" }),
      );

      const result = queue.decide("allow", "gesture");
      expect(result).not.toBeNull();
      expect(result!.session_id).toBe("sess_01");
      expect(result!.decision).toBe("allow");
      expect(result!.decided_by).toBe("gesture");
      expect(queue.size).toBe(0);
    });

    it("enqueue → decide deny", () => {
      queue.enqueue(makeRequest("sess_02"));
      const result = queue.decide("deny", "gesture");
      expect(result!.decision).toBe("deny");
      expect(queue.size).toBe(0);
    });

    it("enqueue → timeout → deny", () => {
      queue.enqueue(makeRequest("sess_03"));
      timer.advance(10_000);
      timer.fireAll();

      expect(queue.size).toBe(0);
      const decided = events.find(
        (e) => e.type === "decided",
      );
      expect(decided).toBeDefined();
      if (decided && decided.type === "decided") {
        expect(decided.result.decision).toBe("deny");
        expect(decided.result.decided_by).toBe("timeout");
      }
    });

    it("enqueue → stop → deny", () => {
      queue.enqueue(makeRequest("sess_04"));
      const result = queue.decide("deny", "stop");
      expect(result!.decision).toBe("deny");
      expect(result!.decided_by).toBe("stop");
    });
  });

  describe("multiple sessions", () => {
    it("first enqueue auto-routes, second does not", () => {
      queue.enqueue(makeRequest("sess_A"));
      queue.enqueue(makeRequest("sess_B"));

      expect(queue.size).toBe(2);
      expect(queue.activeSession).toBe("sess_A");
    });

    it("select second session, decide both", () => {
      queue.enqueue(makeRequest("sess_A"));
      queue.enqueue(makeRequest("sess_B"));

      const selected = queue.select("sess_B");
      expect(selected).toBe(true);
      expect(queue.activeSession).toBe("sess_B");

      const r1 = queue.decide("allow", "gesture");
      expect(r1!.session_id).toBe("sess_B");

      // After deciding sess_B, sess_A should auto-route
      expect(queue.activeSession).toBe("sess_A");

      const r2 = queue.decide("allow", "gesture");
      expect(r2!.session_id).toBe("sess_A");
      expect(queue.size).toBe(0);
    });

    it("timeout cascades through multiple sessions", () => {
      queue.enqueue(makeRequest("sess_A"));
      queue.enqueue(makeRequest("sess_B"));

      // Timeout first
      timer.advance(10_000);
      timer.fireAll();

      // sess_A should be denied, sess_B auto-routed
      expect(queue.size).toBe(1);
      expect(queue.activeSession).toBe("sess_B");

      // Timeout second
      timer.advance(10_000);
      timer.fireAll();

      expect(queue.size).toBe(0);

      const decisions = events.filter((e) => e.type === "decided");
      expect(decisions).toHaveLength(2);
    });
  });

  describe("edge cases", () => {
    it("duplicate session_id is ignored", () => {
      queue.enqueue(makeRequest("sess_dup", "Write"));
      queue.enqueue(makeRequest("sess_dup", "Bash"));

      expect(queue.size).toBe(1);
      const result = queue.decide("allow", "gesture");
      expect(result!.tool_name).toBe("Write"); // First one wins
    });

    it("select non-existent session returns false", () => {
      queue.enqueue(makeRequest("sess_A"));
      expect(queue.select("sess_Z")).toBe(false);
    });

    it("decide with no active session returns null", () => {
      expect(queue.decide("allow", "gesture")).toBeNull();
    });

    it("listPending returns session IDs in order", () => {
      queue.enqueue(makeRequest("sess_A"));
      queue.enqueue(makeRequest("sess_B"));
      queue.enqueue(makeRequest("sess_C"));

      expect(queue.listPending()).toEqual(["sess_A", "sess_B", "sess_C"]);
    });

    it("interleave: decide then new arrival", () => {
      queue.enqueue(makeRequest("sess_A"));
      queue.decide("allow", "gesture");

      expect(queue.size).toBe(0);
      expect(queue.activeSession).toBeNull();

      queue.enqueue(makeRequest("sess_B"));
      expect(queue.activeSession).toBe("sess_B");

      const result = queue.decide("deny", "gesture");
      expect(result!.session_id).toBe("sess_B");
      expect(queue.size).toBe(0);
    });
  });
});
