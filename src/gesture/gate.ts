import type { Mode } from "../state/types.js";
import type { ConfirmedGesture } from "./types.js";

/** Active modes where gesture recognition is enabled (BR-001) */
const ACTIVE_MODES: ReadonlySet<Mode> = new Set([
  "approval",
  "review",
  "test_confirm",
]);

/**
 * Gate: only passes through gestures when in an active operation mode.
 * In normal mode, gesture recognition is disabled to prevent false positives
 * from everyday hand movements.
 */
export function gateGesture(
  gesture: ConfirmedGesture | null,
  currentMode: Mode,
): ConfirmedGesture | null {
  if (gesture === null) return null;
  if (!ACTIVE_MODES.has(currentMode)) return null;
  return gesture;
}
