export type GestureName =
  | "thumbs_up"
  | "open_palm_wave"
  | "fist"
  | "swipe_right"
  | "swipe_left"
  | "none";

/** Raw recognition frame from MediaPipe (or replay fixture) */
export interface GestureFrame {
  timestamp_ms: number;
  /** Static gesture label from Gesture Recognizer (null if not detected) */
  gesture_label: "Thumb_Up" | "Open_Palm" | "Closed_Fist" | null;
  /** Confidence score 0-1 (null if no gesture detected) */
  confidence: number | null;
  /** Wrist x-coordinate from Hand Landmarker (normalized 0-1, null if no hand) */
  wrist_x: number | null;
  /** Palm movement magnitude for wave detection */
  palm_dx: number | null;
}

/** Confirmed gesture output after hold/cooldown processing */
export interface ConfirmedGesture {
  gesture: GestureName;
  confidence: number;
  timestamp_ms: number;
}

/** Configuration for gesture detection thresholds */
export interface GestureConfig {
  hold_ms: number; // 200-300ms
  cooldown_ms: number; // 500ms
  min_confidence: number; // Minimum confidence to accept
  swipe_threshold: number; // Minimum wrist_x displacement for swipe
  swipe_window_ms: number; // Time window for swipe detection
  wave_threshold: number; // Minimum palm_dx for wave detection
}

export const DEFAULT_GESTURE_CONFIG: GestureConfig = {
  hold_ms: 250,
  cooldown_ms: 500,
  min_confidence: 0.7,
  swipe_threshold: 0.15,
  swipe_window_ms: 400,
  wave_threshold: 0.05,
};
