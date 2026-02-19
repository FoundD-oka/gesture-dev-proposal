import type { Mode, TransitionTrigger, TransitionResult } from "./types.js";

export class StateMachine {
  private _mode: Mode = "normal";
  private _hasChanges = false;
  private _approvalCompleted = false;

  get mode(): Mode {
    return this._mode;
  }

  /** For testing: set whether changes exist (required for review mode) */
  setHasChanges(value: boolean): void {
    this._hasChanges = value;
  }

  transition(trigger: TransitionTrigger): TransitionResult {
    const from = this._mode;

    // Stop (fist) is highest priority in any non-normal mode
    if (trigger === "fist") {
      return this.handleStop(from);
    }

    switch (from) {
      case "normal":
        return this.fromNormal(trigger);
      case "approval":
        return this.fromApproval(trigger);
      case "review":
        return this.fromReview(trigger);
      case "test_confirm":
        return this.fromTestConfirm(trigger);
    }
  }

  private handleStop(from: Mode): TransitionResult {
    if (from === "normal") {
      return { ok: false, reason: "Already in normal mode" };
    }

    const action =
      from === "approval" ? "deny" : `exit_${from}`;

    this._mode = "normal";
    if (from === "approval") {
      this._approvalCompleted = false;
    }
    return { ok: true, from, to: "normal", action };
  }

  private fromNormal(trigger: TransitionTrigger): TransitionResult {
    switch (trigger) {
      case "permission_request":
        this._mode = "approval";
        this._approvalCompleted = false;
        return { ok: true, from: "normal", to: "approval" };

      case "review_enter":
        if (!this._hasChanges) {
          return {
            ok: false,
            reason: "Cannot enter review mode: no changes to review",
          };
        }
        this._mode = "review";
        return { ok: true, from: "normal", to: "review" };

      case "test_confirm_enter":
        this._mode = "test_confirm";
        return { ok: true, from: "normal", to: "test_confirm" };

      default:
        return {
          ok: false,
          reason: `Invalid trigger "${trigger}" in normal mode`,
        };
    }
  }

  private fromApproval(trigger: TransitionTrigger): TransitionResult {
    switch (trigger) {
      case "thumbs_up":
        this._mode = "normal";
        this._approvalCompleted = true;
        return { ok: true, from: "approval", to: "normal", action: "allow" };

      case "open_palm_wave":
        this._mode = "normal";
        this._approvalCompleted = false;
        return { ok: true, from: "approval", to: "normal", action: "deny" };

      case "timeout":
        this._mode = "normal";
        this._approvalCompleted = false;
        return {
          ok: true,
          from: "approval",
          to: "normal",
          action: "deny",
        };

      // Forbidden: approval -> review (approval not completed)
      case "review_enter":
        return {
          ok: false,
          reason: "Cannot enter review mode: approval not completed",
        };

      // Forbidden: direct mode-to-mode transition
      case "test_confirm_enter":
        return {
          ok: false,
          reason:
            "Cannot transition directly between modes: must go through normal mode",
        };

      default:
        return {
          ok: false,
          reason: `Invalid trigger "${trigger}" in approval mode`,
        };
    }
  }

  private fromReview(trigger: TransitionTrigger): TransitionResult {
    switch (trigger) {
      case "complete":
        this._mode = "normal";
        return {
          ok: true,
          from: "review",
          to: "normal",
          action: "review_complete",
        };

      case "timeout":
        this._mode = "normal";
        return {
          ok: true,
          from: "review",
          to: "normal",
          action: "exit_review",
        };

      // Forbidden: direct mode-to-mode transition
      case "permission_request":
      case "test_confirm_enter":
        return {
          ok: false,
          reason:
            "Cannot transition directly between modes: must go through normal mode",
        };

      default:
        return {
          ok: false,
          reason: `Invalid trigger "${trigger}" in review mode`,
        };
    }
  }

  private fromTestConfirm(trigger: TransitionTrigger): TransitionResult {
    switch (trigger) {
      case "complete":
        this._mode = "normal";
        return {
          ok: true,
          from: "test_confirm",
          to: "normal",
          action: "test_confirm_complete",
        };

      case "timeout":
        this._mode = "normal";
        return {
          ok: true,
          from: "test_confirm",
          to: "normal",
          action: "notify_only",
        };

      // Forbidden: direct mode-to-mode transition
      case "permission_request":
      case "review_enter":
        return {
          ok: false,
          reason:
            "Cannot transition directly between modes: must go through normal mode",
        };

      default:
        return {
          ok: false,
          reason: `Invalid trigger "${trigger}" in test_confirm mode`,
        };
    }
  }
}
