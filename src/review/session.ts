import type {
  FileChange,
  FileReviewState,
  MarkDecision,
  ReviewSummary,
  ReviewEvent,
} from "./types.js";

export type ReviewEventHandler = (event: ReviewEvent) => void;

/**
 * ReviewSession manages the state of a code review.
 * All marking operations are no-op (Phase 1): they only set in-memory marks,
 * with ZERO file system side effects.
 */
export class ReviewSession {
  private files: FileReviewState[];
  private currentIndex: number = -1;
  private onEvent: ReviewEventHandler;
  private ended = false;
  private nowFn: () => number;

  constructor(
    changes: FileChange[],
    onEvent: ReviewEventHandler,
    nowFn: () => number = () => Date.now(),
  ) {
    this.files = changes.map((file) => ({
      file,
      mark: "pending",
      reviewed_at: null,
    }));
    this.onEvent = onEvent;
    this.nowFn = nowFn;
  }

  get fileCount(): number {
    return this.files.length;
  }

  get currentFile(): FileReviewState | null {
    if (this.currentIndex < 0 || this.currentIndex >= this.files.length) {
      return null;
    }
    return this.files[this.currentIndex];
  }

  get currentNumber(): number {
    return this.currentIndex + 1;
  }

  get isEnded(): boolean {
    return this.ended;
  }

  /** Select a file by its 1-indexed number */
  selectFile(number: number): boolean {
    if (this.ended) return false;
    const idx = number - 1;
    if (idx < 0 || idx >= this.files.length) return false;

    this.currentIndex = idx;
    this.onEvent({
      type: "file_selected",
      number,
      display_name: this.files[idx].file.display_name,
    });
    return true;
  }

  /** Navigate to next file */
  next(): boolean {
    if (this.ended) return false;
    if (this.currentIndex < 0) return false;
    if (this.currentIndex >= this.files.length - 1) return false;

    this.currentIndex++;
    this.onEvent({
      type: "navigated",
      direction: "next",
      current: this.currentIndex + 1,
    });
    return true;
  }

  /** Navigate to previous file */
  prev(): boolean {
    if (this.ended) return false;
    if (this.currentIndex < 0) return false;
    if (this.currentIndex <= 0) return false;

    this.currentIndex--;
    this.onEvent({
      type: "navigated",
      direction: "prev",
      current: this.currentIndex + 1,
    });
    return true;
  }

  /** Mark current file as accepted (no-op: in-memory only) */
  markAccepted(): boolean {
    return this.mark("accepted");
  }

  /** Mark current file as rejected (no-op: in-memory only) */
  markRejected(): boolean {
    return this.mark("rejected");
  }

  /** End session with reason */
  end(reason: ReviewEvent & { type: "session_ended" } extends { reason: infer R } ? R : never): void {
    if (this.ended) return;
    this.ended = true;
    this.onEvent({ type: "session_ended", reason });
  }

  /** Generate summary of all file review states */
  generateSummary(): ReviewSummary {
    const accepted = this.files.filter((f) => f.mark === "accepted").length;
    const rejected = this.files.filter((f) => f.mark === "rejected").length;
    const pending = this.files.filter((f) => f.mark === "pending").length;

    const summary: ReviewSummary = {
      total: this.files.length,
      accepted,
      rejected,
      pending,
      files: this.files.map((f) => ({
        number: f.file.number,
        display_name: f.file.display_name,
        mark: f.mark,
      })),
      all_reviewed: pending === 0,
    };

    this.onEvent({ type: "summary_generated", summary });
    return summary;
  }

  /** Get the formatted file list for display */
  formatFileList(): string {
    const lines = ["変更ファイル:"];
    for (const entry of this.files) {
      const f = entry.file;
      const markIcon =
        entry.mark === "accepted" ? " [採用]" :
        entry.mark === "rejected" ? " [却下]" :
        "";
      lines.push(
        `  [${f.number}] ${f.display_name}  (+${f.additions}, -${f.deletions})${markIcon}`,
      );
    }
    return lines.join("\n");
  }

  /** Get rejection rewrite template for current file */
  getRewriteTemplate(): string | null {
    const current = this.currentFile;
    if (!current || current.mark !== "rejected") return null;
    return `以下のファイルを修正してください:\n- ファイル: ${current.file.display_name}\n- 理由: [修正理由を記入]\n- 指示: [具体的な修正内容]`;
  }

  private mark(decision: MarkDecision): boolean {
    if (this.ended) return false;
    if (this.currentIndex < 0 || this.currentIndex >= this.files.length) return false;

    this.files[this.currentIndex].mark = decision;
    this.files[this.currentIndex].reviewed_at = this.nowFn();

    this.onEvent({
      type: "marked",
      number: this.currentIndex + 1,
      mark: decision,
    });

    // Auto-advance to next unreviewed file after marking
    const nextPending = this.files.findIndex(
      (f, i) => i > this.currentIndex && f.mark === "pending",
    );
    if (nextPending !== -1) {
      this.currentIndex = nextPending;
      this.onEvent({
        type: "navigated",
        direction: "next",
        current: this.currentIndex + 1,
      });
    }

    // Check if all reviewed
    const allDone = this.files.every((f) => f.mark !== "pending");
    if (allDone) {
      this.generateSummary();
      this.end("all_reviewed");
    }

    return true;
  }
}
