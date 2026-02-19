export type MarkDecision = "accepted" | "rejected" | "pending";

export interface FileChange {
  /** Display number (1-indexed) */
  number: number;
  /** File identifier (SHA-256 first 8 chars in logs, display name in UI) */
  display_name: string;
  /** Lines added */
  additions: number;
  /** Lines removed */
  deletions: number;
  /** Diff content (for display only, never logged) */
  diff_content: string;
}

export interface FileReviewState {
  file: FileChange;
  mark: MarkDecision;
  reviewed_at: number | null; // timestamp ms, null if pending
}

export interface ReviewSummary {
  total: number;
  accepted: number;
  rejected: number;
  pending: number;
  files: Array<{
    number: number;
    display_name: string;
    mark: MarkDecision;
  }>;
  all_reviewed: boolean;
}

export type ReviewEvent =
  | { type: "file_selected"; number: number; display_name: string }
  | { type: "navigated"; direction: "next" | "prev"; current: number }
  | { type: "marked"; number: number; mark: MarkDecision }
  | { type: "summary_generated"; summary: ReviewSummary }
  | { type: "session_ended"; reason: "all_reviewed" | "voice_exit" | "timeout" | "stop" };
