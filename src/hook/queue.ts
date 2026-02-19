import type { PermissionRequest } from "../events/schemas.js";
import type {
  PendingRequest,
  ApprovalDecision,
  ApprovalResult,
  QueueEvent,
} from "./types.js";

export type QueueEventHandler = (event: QueueEvent) => void;

export interface TimerControl {
  schedule(ms: number, callback: () => void): void;
  cancel(id: string): void;
  now(): number;
}

export class ApprovalQueue {
  private pending: Map<string, PendingRequest> = new Map();
  private activeSessionId: string | null = null;
  private timeoutMs: number;
  private timer: TimerControl;
  private onEvent: QueueEventHandler;

  constructor(
    timer: TimerControl,
    onEvent: QueueEventHandler,
    timeoutMs = 10_000,
  ) {
    this.timer = timer;
    this.onEvent = onEvent;
    this.timeoutMs = timeoutMs;
  }

  /** Number of pending requests */
  get size(): number {
    return this.pending.size;
  }

  /** Currently active (routed) session, or null */
  get activeSession(): string | null {
    return this.activeSessionId;
  }

  /** List pending session IDs in enqueue order */
  listPending(): string[] {
    return Array.from(this.pending.keys());
  }

  /** Enqueue a new PermissionRequest */
  enqueue(request: PermissionRequest): void {
    const sid = request.session_id;

    // Reject duplicate session_id
    if (this.pending.has(sid)) {
      return;
    }

    this.pending.set(sid, {
      request,
      enqueuedAt: this.timer.now(),
    });

    this.onEvent({
      type: "enqueued",
      session_id: sid,
      queue_size: this.pending.size,
    });

    // Auto-route if only one pending
    if (this.pending.size === 1 && this.activeSessionId === null) {
      this.routeTo(sid);
    }
  }

  /** Manually select a session (for multi-session scenario) */
  select(sessionId: string): boolean {
    if (!this.pending.has(sessionId)) {
      return false;
    }
    this.routeTo(sessionId);
    return true;
  }

  /** Decide on the currently active session */
  decide(decision: ApprovalDecision, decidedBy: ApprovalResult["decided_by"]): ApprovalResult | null {
    if (this.activeSessionId === null) {
      return null;
    }

    const entry = this.pending.get(this.activeSessionId);
    if (!entry) {
      return null;
    }

    const result: ApprovalResult = {
      session_id: this.activeSessionId,
      tool_name: entry.request.tool_name,
      decision,
      decided_by: decidedBy,
      latency_ms: this.timer.now() - entry.enqueuedAt,
    };

    this.timer.cancel(this.activeSessionId);
    this.pending.delete(this.activeSessionId);
    this.activeSessionId = null;

    this.onEvent({ type: "decided", result });

    // Auto-route next if exactly one remains
    if (this.pending.size === 1) {
      const nextSid = this.pending.keys().next().value!;
      this.routeTo(nextSid);
    }

    return result;
  }

  /** Timeout the active session with deny */
  private timeoutActive(sessionId: string): void {
    if (this.activeSessionId !== sessionId) return;
    if (!this.pending.has(sessionId)) return;

    this.onEvent({ type: "timeout", session_id: sessionId });
    this.decide("deny", "timeout");
  }

  private routeTo(sessionId: string): void {
    this.activeSessionId = sessionId;

    this.onEvent({
      type: "auto_routed",
      session_id: sessionId,
    });

    // Start timeout for this session
    this.timer.schedule(this.timeoutMs, () => {
      this.timeoutActive(sessionId);
    });
  }
}
