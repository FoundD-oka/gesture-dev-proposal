import { describe, it, expect } from "vitest";
import {
  PermissionRequestSchema,
  GestureIntentSchema,
  VoiceSelectSchema,
  StateChangeSchema,
  LogEventSchema,
} from "../../src/events/schemas.js";
import { validateEvent } from "../../src/events/validate.js";

describe("PermissionRequestSchema", () => {
  it("accepts valid input", () => {
    const result = PermissionRequestSchema.safeParse({
      type: "PermissionRequest",
      session_id: "sess_abc123",
      tool_name: "Write",
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing session_id", () => {
    const result = PermissionRequestSchema.safeParse({
      type: "PermissionRequest",
      tool_name: "Write",
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty session_id", () => {
    const result = PermissionRequestSchema.safeParse({
      type: "PermissionRequest",
      session_id: "",
      tool_name: "Write",
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid timestamp", () => {
    const result = PermissionRequestSchema.safeParse({
      type: "PermissionRequest",
      session_id: "sess_abc123",
      tool_name: "Write",
      timestamp: "not-a-timestamp",
    });
    expect(result.success).toBe(false);
  });
});

describe("GestureIntentSchema", () => {
  it("accepts valid input", () => {
    const result = GestureIntentSchema.safeParse({
      type: "GestureIntent",
      gesture_type: "thumbs_up",
      confidence: 0.95,
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(true);
  });

  it("accepts all gesture types", () => {
    const types = [
      "thumbs_up",
      "open_palm_wave",
      "fist",
      "swipe_right",
      "swipe_left",
    ];
    for (const gesture_type of types) {
      const result = GestureIntentSchema.safeParse({
        type: "GestureIntent",
        gesture_type,
        confidence: 0.9,
        timestamp: "2026-02-19T22:37:00.000Z",
      });
      expect(result.success, `${gesture_type} should be valid`).toBe(true);
    }
  });

  it("rejects invalid gesture type", () => {
    const result = GestureIntentSchema.safeParse({
      type: "GestureIntent",
      gesture_type: "peace_sign",
      confidence: 0.9,
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(false);
  });

  it("rejects confidence out of range", () => {
    const over = GestureIntentSchema.safeParse({
      type: "GestureIntent",
      gesture_type: "thumbs_up",
      confidence: 1.5,
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(over.success).toBe(false);

    const under = GestureIntentSchema.safeParse({
      type: "GestureIntent",
      gesture_type: "thumbs_up",
      confidence: -0.1,
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(under.success).toBe(false);
  });
});

describe("VoiceSelectSchema", () => {
  it("accepts valid input", () => {
    const result = VoiceSelectSchema.safeParse({
      type: "VoiceSelect",
      command: "2番を開いて",
      target_number: 2,
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(true);
  });

  it("rejects non-positive target_number", () => {
    const result = VoiceSelectSchema.safeParse({
      type: "VoiceSelect",
      command: "0番",
      target_number: 0,
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-integer target_number", () => {
    const result = VoiceSelectSchema.safeParse({
      type: "VoiceSelect",
      command: "2.5番",
      target_number: 2.5,
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(false);
  });
});

describe("StateChangeSchema", () => {
  it("accepts valid input", () => {
    const result = StateChangeSchema.safeParse({
      type: "StateChange",
      from_mode: "normal",
      to_mode: "approval",
      trigger: "permission_request",
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(true);
  });

  it("rejects invalid mode", () => {
    const result = StateChangeSchema.safeParse({
      type: "StateChange",
      from_mode: "normal",
      to_mode: "unknown_mode",
      trigger: "test",
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(false);
  });
});

describe("LogEventSchema", () => {
  it("accepts valid input with null gesture_type", () => {
    const result = LogEventSchema.safeParse({
      type: "LogEvent",
      timestamp: "2026-02-19T22:37:00.000Z",
      mode: "normal",
      gesture_type: null,
      result: "idle",
      session_id: "sess_abc123",
      latency_ms: 0,
      fallback_used: false,
      timeout: false,
    });
    expect(result.success).toBe(true);
  });

  it("accepts valid input with gesture_type", () => {
    const result = LogEventSchema.safeParse({
      type: "LogEvent",
      timestamp: "2026-02-19T22:37:00.000Z",
      mode: "approval",
      gesture_type: "thumbs_up",
      result: "allow",
      session_id: "sess_abc123",
      latency_ms: 150,
      fallback_used: false,
      timeout: false,
    });
    expect(result.success).toBe(true);
  });

  it("rejects negative latency_ms", () => {
    const result = LogEventSchema.safeParse({
      type: "LogEvent",
      timestamp: "2026-02-19T22:37:00.000Z",
      mode: "normal",
      gesture_type: null,
      result: "idle",
      session_id: "sess_abc123",
      latency_ms: -1,
      fallback_used: false,
      timeout: false,
    });
    expect(result.success).toBe(false);
  });
});

describe("validateEvent (discriminated union)", () => {
  it("validates PermissionRequest via union", () => {
    const result = validateEvent({
      type: "PermissionRequest",
      session_id: "sess_abc123",
      tool_name: "Write",
      timestamp: "2026-02-19T22:37:00.000Z",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.type).toBe("PermissionRequest");
    }
  });

  it("returns errors for completely invalid input", () => {
    const result = validateEvent({ type: "Unknown", foo: "bar" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it("returns errors for missing required fields", () => {
    const result = validateEvent({
      type: "PermissionRequest",
      // missing session_id, tool_name, timestamp
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });

  it("returns errors for non-object input", () => {
    const result = validateEvent("not an object");
    expect(result.success).toBe(false);
  });

  it("returns errors for null input", () => {
    const result = validateEvent(null);
    expect(result.success).toBe(false);
  });
});
