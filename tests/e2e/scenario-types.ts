import type { GestureFrame } from "../../src/gesture/types.js";

export type E2EAction =
  | { action: "permission_request"; session_id: string; tool_name: string }
  | { action: "gesture_frames"; frames: GestureFrame[] }
  | { action: "wait_timeout" }
  | { action: "select_session"; session_id: string }
  | { action: "advance_time"; ms: number };

export interface E2EExpectedResult {
  session_id: string;
  decision: "allow" | "deny";
  decided_by: "gesture" | "timeout" | "stop";
}

export interface E2EScenario {
  id: number;
  name: string;
  category: string;
  actions: E2EAction[];
  expected: {
    results: E2EExpectedResult[];
    false_approvals: 0; // always 0
    session_misfires: 0; // always 0
  };
}
