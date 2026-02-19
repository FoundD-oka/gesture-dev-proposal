import { describe, it, expect, beforeEach } from "vitest";
import { LogWriter } from "../../src/logger/writer.js";

describe("LogWriter", () => {
  let lines: string[];
  let writer: LogWriter;

  beforeEach(() => {
    lines = [];
    writer = new LogWriter((line) => lines.push(line));
  });

  it("writes JSON Lines format (1 JSON per line + newline)", () => {
    writer.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      mode: "approval",
      gesture_type: "thumbs_up",
      result: "allow",
      session_id: "sess_abc123",
      latency_ms: 150,
      fallback_used: false,
      timeout: false,
    });

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/\n$/); // ends with newline

    const parsed = JSON.parse(lines[0]);
    expect(parsed.timestamp).toBe("2026-02-19T22:37:00.000Z");
    expect(parsed.mode).toBe("approval");
    expect(parsed.result).toBe("allow");
  });

  it("writes multiple lines sequentially", () => {
    writer.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      mode: "approval",
      result: "allow",
      session_id: "s1",
      gesture_type: "thumbs_up",
      latency_ms: 100,
      fallback_used: false,
      timeout: false,
    });
    writer.write({
      timestamp: "2026-02-19T22:37:05.000Z",
      mode: "normal",
      result: "idle",
      session_id: "s1",
      gesture_type: null,
      latency_ms: 0,
      fallback_used: false,
      timeout: false,
    });

    expect(lines).toHaveLength(2);

    // Each line is valid JSON
    for (const line of lines) {
      expect(() => JSON.parse(line)).not.toThrow();
    }
  });

  it("contains all required LogEvent fields", () => {
    writer.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      mode: "approval",
      gesture_type: "thumbs_up",
      result: "allow",
      session_id: "sess_abc123",
      latency_ms: 150,
      fallback_used: false,
      timeout: false,
    });

    const parsed = JSON.parse(lines[0]);
    const requiredFields = [
      "timestamp",
      "mode",
      "gesture_type",
      "result",
      "session_id",
      "latency_ms",
      "fallback_used",
      "timeout",
    ];
    for (const field of requiredFields) {
      expect(parsed).toHaveProperty(field);
    }
  });

  it("applies sensitive data filter by default", () => {
    writer.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      file_path: "/src/secret.ts",
      mode: "review",
      result: "view",
      session_id: "s1",
    });

    const parsed = JSON.parse(lines[0]);
    // file_path should be hashed, not the original value
    expect(parsed.file_path).not.toBe("/src/secret.ts");
    expect(parsed.file_path).toMatch(/^[0-9a-f]{8}$/);
  });

  it("can disable filter", () => {
    const rawWriter = new LogWriter((line) => lines.push(line), false);
    rawWriter.write({
      timestamp: "2026-02-19T22:37:00.000Z",
      file_path: "/src/secret.ts",
    });

    const parsed = JSON.parse(lines[0]);
    expect(parsed.file_path).toBe("/src/secret.ts");
  });
});
