import { describe, it, expect } from "vitest";
import { parsePermissionRequest } from "../../src/hook/adapter.js";

describe("parsePermissionRequest", () => {
  it("accepts valid PermissionRequest JSON", () => {
    const result = parsePermissionRequest({
      type: "PermissionRequest",
      session_id: "sess_01",
      tool_name: "Write",
      timestamp: "2026-02-19T10:00:00.000Z",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.request.session_id).toBe("sess_01");
      expect(result.request.tool_name).toBe("Write");
    }
  });

  it("rejects empty session_id", () => {
    const result = parsePermissionRequest({
      type: "PermissionRequest",
      session_id: "",
      tool_name: "Write",
      timestamp: "2026-02-19T10:00:00.000Z",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects missing fields", () => {
    const result = parsePermissionRequest({
      type: "PermissionRequest",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects wrong type", () => {
    const result = parsePermissionRequest({
      type: "GestureIntent",
      gesture_type: "thumbs_up",
      confidence: 0.9,
      timestamp: "2026-02-19T10:00:00.000Z",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects non-object input", () => {
    expect(parsePermissionRequest("string").ok).toBe(false);
    expect(parsePermissionRequest(null).ok).toBe(false);
    expect(parsePermissionRequest(42).ok).toBe(false);
  });
});
