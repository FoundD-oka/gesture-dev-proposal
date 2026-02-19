import type { GestureFrame, GestureName, GestureConfig } from "./types.js";

/**
 * Pure function: detect swipe direction from recent frames.
 * Uses wrist x-coordinate displacement over the time window.
 *
 * Returns "swipe_right", "swipe_left", or "none".
 */
export function detectSwipe(
  frames: GestureFrame[],
  config: GestureConfig,
): GestureName {
  // Need at least 2 frames with wrist data
  const withWrist = frames.filter((f) => f.wrist_x !== null);
  if (withWrist.length < 2) return "none";

  const first = withWrist[0];
  const last = withWrist[withWrist.length - 1];

  // Time window check
  const elapsed = last.timestamp_ms - first.timestamp_ms;
  if (elapsed < 50 || elapsed > config.swipe_window_ms) return "none";

  const dx = last.wrist_x! - first.wrist_x!;

  if (dx >= config.swipe_threshold) return "swipe_right";
  if (dx <= -config.swipe_threshold) return "swipe_left";

  return "none";
}
