import type { Mode, TimeoutConfig } from "./types.js";
import { DEFAULT_TIMEOUT } from "./types.js";
import { StateMachine } from "./machine.js";

export type TimerCallback = (mode: Mode, action: string) => void;

export interface TimerScheduler {
  schedule(ms: number, callback: () => void): void;
  cancel(): void;
}

/** Default scheduler using setTimeout */
export class RealTimerScheduler implements TimerScheduler {
  private handle: ReturnType<typeof setTimeout> | null = null;

  schedule(ms: number, callback: () => void): void {
    this.cancel();
    this.handle = setTimeout(callback, ms);
  }

  cancel(): void {
    if (this.handle !== null) {
      clearTimeout(this.handle);
      this.handle = null;
    }
  }
}

export class TimeoutManager {
  private scheduler: TimerScheduler;
  private config: TimeoutConfig;

  constructor(
    private machine: StateMachine,
    private onTimeout?: TimerCallback,
    scheduler?: TimerScheduler,
    config?: TimeoutConfig,
  ) {
    this.scheduler = scheduler ?? new RealTimerScheduler();
    this.config = config ?? DEFAULT_TIMEOUT;
  }

  /** Start a timeout for the current mode. Call after entering a non-normal mode. */
  startTimeout(mode: Mode): void {
    if (mode === "normal") return;

    const ms = this.config[mode];
    this.scheduler.schedule(ms, () => {
      const result = this.machine.transition("timeout");
      if (result.ok && this.onTimeout) {
        this.onTimeout(mode, result.action ?? "timeout");
      }
    });
  }

  /** Cancel any pending timeout. Call when leaving a mode early. */
  cancelTimeout(): void {
    this.scheduler.cancel();
  }
}
