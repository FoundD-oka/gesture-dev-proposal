import { StateMachine } from "../state/machine.js";
import type { TransitionResult } from "../state/types.js";
import { GestureDetector, type processFrameSequence } from "../gesture/detector.js";
import { gateGesture } from "../gesture/gate.js";
import { ApprovalQueue, type TimerControl } from "../hook/queue.js";
import { parsePermissionRequest } from "../hook/adapter.js";
import { LogWriter } from "../logger/writer.js";
import type { GestureFrame, ConfirmedGesture, GestureConfig } from "../gesture/types.js";
import type { PermissionRequest } from "../events/schemas.js";
import type { ApprovalResult, QueueEvent } from "../hook/types.js";

export interface PipelineEvent {
  type: string;
  timestamp_ms: number;
  detail: Record<string, unknown>;
}

export interface PipelineConfig {
  gestureConfig?: Partial<GestureConfig>;
  approvalTimeoutMs?: number;
}

/**
 * Orchestrator: wires GestureDetector + StateMachine + ApprovalQueue + LogWriter.
 * Designed for deterministic replay testing (no real I/O).
 */
export class Pipeline {
  readonly state: StateMachine;
  readonly queue: ApprovalQueue;
  readonly detector: GestureDetector;
  readonly events: PipelineEvent[] = [];
  readonly results: ApprovalResult[] = [];
  readonly logLines: string[] = [];

  private logger: LogWriter;
  private timer: TimerControl;

  constructor(timer: TimerControl, config?: PipelineConfig) {
    this.timer = timer;
    this.state = new StateMachine();
    this.detector = new GestureDetector(config?.gestureConfig);

    this.logger = new LogWriter(
      (line) => this.logLines.push(line),
      true,
    );

    this.queue = new ApprovalQueue(
      timer,
      (event) => this.handleQueueEvent(event),
      config?.approvalTimeoutMs ?? 10_000,
    );
  }

  /** Feed a PermissionRequest into the pipeline */
  ingestPermissionRequest(raw: unknown): void {
    const parsed = parsePermissionRequest(raw);
    if (!parsed.ok) {
      this.pushEvent("parse_error", this.timer.now(), { reason: parsed.reason });
      return;
    }

    // Enqueue the request
    this.queue.enqueue(parsed.request);

    // Transition state if we're in normal mode
    if (this.state.mode === "normal") {
      const result = this.state.transition("permission_request");
      if (result.ok) {
        this.pushEvent("state_change", this.timer.now(), {
          from: result.from,
          to: result.to,
        });
      }
    }
  }

  /** Feed a gesture frame into the pipeline */
  ingestGestureFrame(frame: GestureFrame): void {
    const raw = this.detector.processFrame(frame);
    const gated = gateGesture(raw, this.state.mode);

    if (gated === null) return;

    this.pushEvent("gesture_confirmed", frame.timestamp_ms, {
      gesture: gated.gesture,
      confidence: gated.confidence,
    });

    this.applyGesture(gated);
  }

  /** Manually trigger timeout on the active queue item */
  triggerTimeout(): void {
    // Queue handles timeout internally via timer callbacks
    // This is called when the fake timer fires
  }

  private applyGesture(gesture: ConfirmedGesture): void {
    const mode = this.state.mode;

    // Fist (Stop) — highest priority in all modes
    if (gesture.gesture === "fist") {
      const result = this.state.transition("fist");
      if (result.ok) {
        this.pushEvent("stop", gesture.timestamp_ms, {
          from: result.from,
          action: result.action,
        });
        // If we were in approval mode, deny the active session
        if (result.from === "approval" && this.queue.activeSession) {
          this.queue.decide("deny", "stop");
        }
      }
      return;
    }

    if (mode === "approval") {
      if (gesture.gesture === "thumbs_up") {
        // Approve
        const stateResult = this.state.transition("thumbs_up");
        if (stateResult.ok) {
          this.queue.decide("allow", "gesture");
          // Re-enter approval if more pending
          if (this.queue.size > 0 && this.state.mode === "normal") {
            this.state.transition("permission_request");
          }
        }
      } else if (gesture.gesture === "open_palm_wave") {
        // Deny
        const stateResult = this.state.transition("open_palm_wave");
        if (stateResult.ok) {
          this.queue.decide("deny", "gesture");
          if (this.queue.size > 0 && this.state.mode === "normal") {
            this.state.transition("permission_request");
          }
        }
      }
    } else if (mode === "review") {
      // Swipe handling for review mode
      if (gesture.gesture === "swipe_right" || gesture.gesture === "swipe_left") {
        this.pushEvent("navigate", gesture.timestamp_ms, {
          direction: gesture.gesture === "swipe_right" ? "next" : "prev",
        });
      } else if (gesture.gesture === "thumbs_up") {
        this.pushEvent("mark_accepted", gesture.timestamp_ms, {});
      } else if (gesture.gesture === "open_palm_wave") {
        this.pushEvent("mark_rejected", gesture.timestamp_ms, {});
      }
    }
  }

  private handleQueueEvent(event: QueueEvent): void {
    if (event.type === "decided") {
      this.results.push(event.result);

      this.logger.write({
        timestamp: new Date(event.result.latency_ms).toISOString(),
        mode: "approval",
        gesture_type: event.result.decided_by === "gesture" ? "thumbs_up" : null,
        result: event.result.decision,
        session_id: event.result.session_id,
        latency_ms: event.result.latency_ms,
        fallback_used: false,
        timeout: event.result.decided_by === "timeout",
      });

      // If timeout, also transition state machine back to normal
      if (event.result.decided_by === "timeout" && this.state.mode === "approval") {
        this.state.transition("timeout");
        // Re-enter approval if more pending
        if (this.queue.size > 0 && this.state.mode === "normal") {
          this.state.transition("permission_request");
        }
      }
    }

    this.pushEvent("queue", this.timer.now(), event as unknown as Record<string, unknown>);
  }

  private pushEvent(type: string, timestamp_ms: number, detail: Record<string, unknown>): void {
    this.events.push({ type, timestamp_ms, detail });
  }
}
