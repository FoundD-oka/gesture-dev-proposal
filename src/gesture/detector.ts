import type {
  GestureFrame,
  GestureName,
  ConfirmedGesture,
  GestureConfig,
} from "./types.js";
import { DEFAULT_GESTURE_CONFIG } from "./types.js";
import { detectSwipe } from "./swipe.js";

/**
 * Stateful gesture detector that processes a stream of GestureFrames.
 * Handles hold detection, cooldown, and swipe time-series analysis.
 *
 * Pure-function alternative: use `processFrameSequence()` for deterministic replay.
 */
export class GestureDetector {
  private config: GestureConfig;
  private holdStartMs: number | null = null;
  private holdGesture: GestureName = "none";
  private lastConfirmedMs: number = -Infinity;
  private recentFrames: GestureFrame[] = [];

  constructor(config?: Partial<GestureConfig>) {
    this.config = { ...DEFAULT_GESTURE_CONFIG, ...config };
  }

  /** Process one frame. Returns a confirmed gesture or null. */
  processFrame(frame: GestureFrame): ConfirmedGesture | null {
    // Maintain recent frames window for swipe detection
    this.recentFrames.push(frame);
    const cutoff = frame.timestamp_ms - this.config.swipe_window_ms;
    this.recentFrames = this.recentFrames.filter(
      (f) => f.timestamp_ms >= cutoff,
    );

    // Cooldown check
    if (frame.timestamp_ms - this.lastConfirmedMs < this.config.cooldown_ms) {
      return null;
    }

    // Try swipe detection first (dynamic gesture)
    const swipe = detectSwipe(this.recentFrames, this.config);
    if (swipe !== "none") {
      return this.confirm(swipe, 1.0, frame.timestamp_ms);
    }

    // Static gesture detection with hold
    const current = mapStaticGesture(frame, this.config);

    if (current === "none") {
      this.holdStartMs = null;
      this.holdGesture = "none";
      return null;
    }

    if (current !== this.holdGesture) {
      // New gesture started
      this.holdStartMs = frame.timestamp_ms;
      this.holdGesture = current;
      return null;
    }

    // Same gesture continuing — check hold duration
    if (this.holdStartMs === null) {
      this.holdStartMs = frame.timestamp_ms;
      return null;
    }

    const held = frame.timestamp_ms - this.holdStartMs;
    if (held >= this.config.hold_ms) {
      return this.confirm(
        current,
        frame.confidence ?? 0,
        frame.timestamp_ms,
      );
    }

    return null;
  }

  private confirm(
    gesture: GestureName,
    confidence: number,
    timestamp_ms: number,
  ): ConfirmedGesture {
    this.lastConfirmedMs = timestamp_ms;
    this.holdStartMs = null;
    this.holdGesture = "none";
    this.recentFrames = [];
    return { gesture, confidence, timestamp_ms };
  }

  /** Reset detector state */
  reset(): void {
    this.holdStartMs = null;
    this.holdGesture = "none";
    this.lastConfirmedMs = -Infinity;
    this.recentFrames = [];
  }
}

/** Map a MediaPipe gesture label to our gesture name (static only) */
function mapStaticGesture(
  frame: GestureFrame,
  config: GestureConfig,
): GestureName {
  if (
    frame.gesture_label === null ||
    frame.confidence === null ||
    frame.confidence < config.min_confidence
  ) {
    return "none";
  }

  switch (frame.gesture_label) {
    case "Thumb_Up":
      return "thumbs_up";
    case "Closed_Fist":
      return "fist";
    case "Open_Palm":
      // Check for wave (palm movement)
      if (
        frame.palm_dx !== null &&
        Math.abs(frame.palm_dx) >= config.wave_threshold
      ) {
        return "open_palm_wave";
      }
      // Static open palm without wave — not a confirmed gesture
      return "none";
    default:
      return "none";
  }
}

/**
 * Pure function: process a sequence of frames and return all confirmed gestures.
 * Deterministic — same input always produces same output.
 */
export function processFrameSequence(
  frames: GestureFrame[],
  config?: Partial<GestureConfig>,
): ConfirmedGesture[] {
  const detector = new GestureDetector(config);
  const results: ConfirmedGesture[] = [];

  for (const frame of frames) {
    const result = detector.processFrame(frame);
    if (result) {
      results.push(result);
    }
  }

  return results;
}
