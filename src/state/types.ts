export type Mode = "normal" | "approval" | "review" | "test_confirm";

export type TransitionTrigger =
  | "permission_request"
  | "thumbs_up"
  | "open_palm_wave"
  | "fist" // Stop
  | "swipe_right"
  | "swipe_left"
  | "timeout"
  | "review_enter"
  | "test_confirm_enter"
  | "complete";

export type TransitionResult =
  | { ok: true; from: Mode; to: Mode; action?: string }
  | { ok: false; reason: string };

export interface TimeoutConfig {
  approval: number; // ms
  review: number;
  test_confirm: number;
}

export const DEFAULT_TIMEOUT: TimeoutConfig = {
  approval: 10_000,
  review: 30_000,
  test_confirm: 30_000,
};
