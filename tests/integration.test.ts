import { describe, it, expect, beforeEach } from "vitest";
import { StateMachine } from "../src/state/machine.js";
import { validateEvent } from "../src/events/validate.js";
import { LogWriter } from "../src/logger/writer.js";
import { StateChangeSchema } from "../src/events/schemas.js";

describe("Integration: event → state → log pipeline", () => {
  let sm: StateMachine;
  let lines: string[];
  let logger: LogWriter;

  beforeEach(() => {
    sm = new StateMachine();
    lines = [];
    logger = new LogWriter((line) => lines.push(line));
  });

  it("AT-001: PermissionRequest → Normal→Approval transition → StateChange event", () => {
    // 1. Validate incoming event
    const eventResult = validateEvent({
      type: "PermissionRequest",
      session_id: "sess_test01",
      tool_name: "Write",
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(eventResult.success).toBe(true);

    // 2. Trigger state transition
    const transition = sm.transition("permission_request");
    expect(transition.ok).toBe(true);
    if (transition.ok) {
      expect(transition.from).toBe("normal");
      expect(transition.to).toBe("approval");
    }

    // 3. Create StateChange event
    const stateChangeResult = StateChangeSchema.safeParse({
      type: "StateChange",
      from_mode: "normal",
      to_mode: "approval",
      trigger: "permission_request",
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(stateChangeResult.success).toBe(true);

    // 4. Log the event
    logger.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      mode: "approval",
      gesture_type: null,
      result: "mode_change",
      session_id: "sess_test01",
      latency_ms: 5,
      fallback_used: false,
      timeout: false,
    });

    expect(lines).toHaveLength(1);
    const logEntry = JSON.parse(lines[0]);
    expect(logEntry.mode).toBe("approval");
    expect(logEntry.session_id).toBe("sess_test01");
  });

  it("AT-002: Approval timeout → deny → Normal", () => {
    sm.transition("permission_request");
    expect(sm.mode).toBe("approval");

    const result = sm.transition("timeout");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.from).toBe("approval");
      expect(result.to).toBe("normal");
      expect(result.action).toBe("deny");
    }

    logger.write({
      timestamp: "2026-02-19T22:37:10.000Z",
      mode: "approval",
      gesture_type: null,
      result: "deny",
      session_id: "sess_test01",
      latency_ms: 10000,
      fallback_used: false,
      timeout: true,
    });

    const logEntry = JSON.parse(lines[0]);
    expect(logEntry.result).toBe("deny");
    expect(logEntry.timeout).toBe(true);
  });

  it("AT-003: Stop (fist) is highest priority in all modes", () => {
    // Approval mode
    sm.transition("permission_request");
    let result = sm.transition("fist");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.action).toBe("deny");
    expect(sm.mode).toBe("normal");

    // Review mode
    sm.setHasChanges(true);
    sm.transition("review_enter");
    result = sm.transition("fist");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.action).toBe("exit_review");
    expect(sm.mode).toBe("normal");

    // TestConfirm mode
    sm.transition("test_confirm_enter");
    result = sm.transition("fist");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.action).toBe("exit_test_confirm");
    expect(sm.mode).toBe("normal");
  });

  it("AT-004: Log output is JSON Lines with all required fields", () => {
    const record = {
      timestamp: "2026-02-19T22:37:00.000Z",
      mode: "approval",
      gesture_type: "thumbs_up",
      result: "allow",
      session_id: "sess_test01",
      latency_ms: 150,
      fallback_used: false,
      timeout: false,
    };

    logger.write(record);
    logger.write({
      ...record,
      timestamp: "2026-02-19T22:37:05.000Z",
      result: "idle",
      gesture_type: null,
    });

    // JSON Lines: each line is valid JSON
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line).toMatch(/\n$/);
      const parsed = JSON.parse(line);

      // All required fields present
      expect(parsed).toHaveProperty("timestamp");
      expect(parsed).toHaveProperty("mode");
      expect(parsed).toHaveProperty("result");
      expect(parsed).toHaveProperty("session_id");
      expect(parsed).toHaveProperty("latency_ms");
      expect(parsed).toHaveProperty("fallback_used");
      expect(parsed).toHaveProperty("timeout");
    }
  });

  it("FP-001: Forbidden transitions are rejected", () => {
    // Normal → Review without changes
    sm.setHasChanges(false);
    expect(sm.transition("review_enter").ok).toBe(false);

    // Approval → Review (approval not completed)
    sm.transition("permission_request");
    expect(sm.transition("review_enter").ok).toBe(false);

    // Direct mode-to-mode (approval → test_confirm)
    expect(sm.transition("test_confirm_enter").ok).toBe(false);
  });

  it("FP-002: Log does not contain file names", () => {
    logger.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      file_path: "/src/secret/api-keys.ts",
      mode: "review",
      result: "view",
      session_id: "sess_test01",
    });

    const output = lines.join("");
    expect(output).not.toContain("api-keys.ts");
    expect(output).not.toContain("/src/secret");
  });

  it("FP-003: Log does not contain code snippets", () => {
    logger.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      code_snippet: "const secret = process.env.API_KEY;",
      mode: "review",
      result: "view",
      session_id: "sess_test01",
    });

    const output = lines.join("");
    expect(output).not.toContain("secret");
    expect(output).not.toContain("API_KEY");
    expect(output).not.toContain("process.env");
  });

  it("FP-004: Log does not contain landmark coordinates", () => {
    logger.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      landmarks: [[0.5, 0.3, 0.1]],
      mode: "normal",
      result: "detected",
      session_id: "sess_test01",
    });

    const output = lines.join("");
    expect(output).not.toContain("0.5");
    expect(output).not.toContain("0.3");
    expect(output).not.toContain("0.1");
    expect(output).not.toContain("landmarks");
  });
});
