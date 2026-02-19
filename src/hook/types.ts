import type { PermissionRequest } from "../events/schemas.js";

export type ApprovalDecision = "allow" | "deny";

export interface PendingRequest {
  request: PermissionRequest;
  enqueuedAt: number; // timestamp ms
}

export interface ApprovalResult {
  session_id: string;
  tool_name: string;
  decision: ApprovalDecision;
  decided_by: "gesture" | "timeout" | "stop" | "fallback";
  latency_ms: number;
}

export type QueueEvent =
  | { type: "enqueued"; session_id: string; queue_size: number }
  | { type: "auto_routed"; session_id: string }
  | { type: "decided"; result: ApprovalResult }
  | { type: "timeout"; session_id: string };
