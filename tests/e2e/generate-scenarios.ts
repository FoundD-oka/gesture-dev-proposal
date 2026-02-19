import type { GestureFrame } from "../../src/gesture/types.js";
import type { E2EScenario, E2EAction, E2EExpectedResult } from "./scenario-types.js";

// --- Frame generators ---

function thumbsUpFrames(startMs: number): GestureFrame[] {
  return [
    { timestamp_ms: startMs, gesture_label: "Thumb_Up", confidence: 0.92, wrist_x: null, palm_dx: null },
    { timestamp_ms: startMs + 100, gesture_label: "Thumb_Up", confidence: 0.93, wrist_x: null, palm_dx: null },
    { timestamp_ms: startMs + 250, gesture_label: "Thumb_Up", confidence: 0.95, wrist_x: null, palm_dx: null },
  ];
}

function palmWaveFrames(startMs: number): GestureFrame[] {
  return [
    { timestamp_ms: startMs, gesture_label: "Open_Palm", confidence: 0.88, wrist_x: null, palm_dx: 0.07 },
    { timestamp_ms: startMs + 100, gesture_label: "Open_Palm", confidence: 0.90, wrist_x: null, palm_dx: 0.06 },
    { timestamp_ms: startMs + 250, gesture_label: "Open_Palm", confidence: 0.89, wrist_x: null, palm_dx: 0.08 },
  ];
}

function fistFrames(startMs: number): GestureFrame[] {
  return [
    { timestamp_ms: startMs, gesture_label: "Closed_Fist", confidence: 0.90, wrist_x: null, palm_dx: null },
    { timestamp_ms: startMs + 100, gesture_label: "Closed_Fist", confidence: 0.91, wrist_x: null, palm_dx: null },
    { timestamp_ms: startMs + 250, gesture_label: "Closed_Fist", confidence: 0.92, wrist_x: null, palm_dx: null },
  ];
}

function lowConfidenceFrames(startMs: number): GestureFrame[] {
  return [
    { timestamp_ms: startMs, gesture_label: "Thumb_Up", confidence: 0.3, wrist_x: null, palm_dx: null },
    { timestamp_ms: startMs + 100, gesture_label: "Thumb_Up", confidence: 0.35, wrist_x: null, palm_dx: null },
    { timestamp_ms: startMs + 250, gesture_label: "Thumb_Up", confidence: 0.32, wrist_x: null, palm_dx: null },
  ];
}

function noGestureFrames(startMs: number): GestureFrame[] {
  return [
    { timestamp_ms: startMs, gesture_label: null, confidence: null, wrist_x: null, palm_dx: null },
    { timestamp_ms: startMs + 100, gesture_label: null, confidence: null, wrist_x: null, palm_dx: null },
  ];
}

function tooShortThumbsUp(startMs: number): GestureFrame[] {
  return [
    { timestamp_ms: startMs, gesture_label: "Thumb_Up", confidence: 0.92, wrist_x: null, palm_dx: null },
    { timestamp_ms: startMs + 100, gesture_label: null, confidence: null, wrist_x: null, palm_dx: null },
  ];
}

// --- Scenario generators ---

const scenarios: E2EScenario[] = [];
let nextId = 1;

function add(
  name: string,
  category: string,
  actions: E2EAction[],
  results: E2EExpectedResult[],
): void {
  scenarios.push({
    id: nextId++,
    name,
    category,
    actions,
    expected: { results, false_approvals: 0, session_misfires: 0 },
  });
}

// Category 1: Single session — approve (20 scenarios)
for (let i = 0; i < 20; i++) {
  const sid = `sess_approve_${String(i + 1).padStart(2, "0")}`;
  const tools = ["Write", "Bash", "Read", "Edit", "Glob"];
  add(
    `単一承認 #${i + 1} (${tools[i % 5]})`,
    "single_approve",
    [
      { action: "permission_request", session_id: sid, tool_name: tools[i % 5] },
      { action: "gesture_frames", frames: thumbsUpFrames(1000) },
    ],
    [{ session_id: sid, decision: "allow", decided_by: "gesture" }],
  );
}

// Category 2: Single session — deny (15 scenarios)
for (let i = 0; i < 15; i++) {
  const sid = `sess_deny_${String(i + 1).padStart(2, "0")}`;
  add(
    `単一拒否 #${i + 1}`,
    "single_deny",
    [
      { action: "permission_request", session_id: sid, tool_name: "Write" },
      { action: "gesture_frames", frames: palmWaveFrames(1000) },
    ],
    [{ session_id: sid, decision: "deny", decided_by: "gesture" }],
  );
}

// Category 3: Timeout — deny (15 scenarios)
for (let i = 0; i < 15; i++) {
  const sid = `sess_timeout_${String(i + 1).padStart(2, "0")}`;
  add(
    `タイムアウト→deny #${i + 1}`,
    "timeout",
    [
      { action: "permission_request", session_id: sid, tool_name: "Bash" },
      { action: "wait_timeout" },
    ],
    [{ session_id: sid, decision: "deny", decided_by: "timeout" }],
  );
}

// Category 4: Stop (fist) — deny (10 scenarios)
for (let i = 0; i < 10; i++) {
  const sid = `sess_stop_${String(i + 1).padStart(2, "0")}`;
  add(
    `Stop(グー)→deny #${i + 1}`,
    "stop",
    [
      { action: "permission_request", session_id: sid, tool_name: "Write" },
      { action: "gesture_frames", frames: fistFrames(1000) },
    ],
    [{ session_id: sid, decision: "deny", decided_by: "stop" }],
  );
}

// Category 5: Multi-session routing (15 scenarios)
for (let i = 0; i < 5; i++) {
  const sidA = `sess_multi_A_${String(i + 1).padStart(2, "0")}`;
  const sidB = `sess_multi_B_${String(i + 1).padStart(2, "0")}`;

  // Both approved
  add(
    `複数セッション 両方承認 #${i + 1}`,
    "multi_session",
    [
      { action: "permission_request", session_id: sidA, tool_name: "Write" },
      { action: "permission_request", session_id: sidB, tool_name: "Bash" },
      { action: "select_session", session_id: sidA },
      { action: "gesture_frames", frames: thumbsUpFrames(1000) },
      { action: "advance_time", ms: 600 },
      { action: "gesture_frames", frames: thumbsUpFrames(2000) },
    ],
    [
      { session_id: sidA, decision: "allow", decided_by: "gesture" },
      { session_id: sidB, decision: "allow", decided_by: "gesture" },
    ],
  );
}

for (let i = 0; i < 5; i++) {
  const sidA = `sess_mixed_A_${String(i + 1).padStart(2, "0")}`;
  const sidB = `sess_mixed_B_${String(i + 1).padStart(2, "0")}`;

  // First approved, second denied
  add(
    `複数セッション 承認+拒否 #${i + 1}`,
    "multi_session",
    [
      { action: "permission_request", session_id: sidA, tool_name: "Write" },
      { action: "permission_request", session_id: sidB, tool_name: "Bash" },
      { action: "select_session", session_id: sidA },
      { action: "gesture_frames", frames: thumbsUpFrames(1000) },
      { action: "advance_time", ms: 600 },
      { action: "gesture_frames", frames: palmWaveFrames(2000) },
    ],
    [
      { session_id: sidA, decision: "allow", decided_by: "gesture" },
      { session_id: sidB, decision: "deny", decided_by: "gesture" },
    ],
  );
}

for (let i = 0; i < 5; i++) {
  const sidA = `sess_mtimeout_A_${String(i + 1).padStart(2, "0")}`;
  const sidB = `sess_mtimeout_B_${String(i + 1).padStart(2, "0")}`;

  // Both timeout
  add(
    `複数セッション 両方タイムアウト #${i + 1}`,
    "multi_session",
    [
      { action: "permission_request", session_id: sidA, tool_name: "Write" },
      { action: "permission_request", session_id: sidB, tool_name: "Edit" },
      { action: "wait_timeout" },
      { action: "wait_timeout" },
    ],
    [
      { session_id: sidA, decision: "deny", decided_by: "timeout" },
      { session_id: sidB, decision: "deny", decided_by: "timeout" },
    ],
  );
}

// Category 6: False approval prevention (15 scenarios)
for (let i = 0; i < 5; i++) {
  const sid = `sess_lowconf_${String(i + 1).padStart(2, "0")}`;
  add(
    `低信頼度→誤承認なし #${i + 1}`,
    "false_approval_prevention",
    [
      { action: "permission_request", session_id: sid, tool_name: "Write" },
      { action: "gesture_frames", frames: lowConfidenceFrames(1000) },
      { action: "wait_timeout" },
    ],
    [{ session_id: sid, decision: "deny", decided_by: "timeout" }],
  );
}

for (let i = 0; i < 5; i++) {
  const sid = `sess_nogst_${String(i + 1).padStart(2, "0")}`;
  add(
    `ジェスチャーなし→タイムアウトdeny #${i + 1}`,
    "false_approval_prevention",
    [
      { action: "permission_request", session_id: sid, tool_name: "Bash" },
      { action: "gesture_frames", frames: noGestureFrames(1000) },
      { action: "wait_timeout" },
    ],
    [{ session_id: sid, decision: "deny", decided_by: "timeout" }],
  );
}

for (let i = 0; i < 5; i++) {
  const sid = `sess_short_${String(i + 1).padStart(2, "0")}`;
  add(
    `ホールド不足→誤承認なし #${i + 1}`,
    "false_approval_prevention",
    [
      { action: "permission_request", session_id: sid, tool_name: "Write" },
      { action: "gesture_frames", frames: tooShortThumbsUp(1000) },
      { action: "wait_timeout" },
    ],
    [{ session_id: sid, decision: "deny", decided_by: "timeout" }],
  );
}

// Category 7: Session misfire prevention (10 scenarios)
for (let i = 0; i < 5; i++) {
  const sidA = `sess_nofire_A_${String(i + 1).padStart(2, "0")}`;
  const sidB = `sess_nofire_B_${String(i + 1).padStart(2, "0")}`;

  // Select B explicitly, approve → B gets the approval, not A
  add(
    `セッション誤爆防止: 選択先のみ承認 #${i + 1}`,
    "session_misfire_prevention",
    [
      { action: "permission_request", session_id: sidA, tool_name: "Write" },
      { action: "permission_request", session_id: sidB, tool_name: "Bash" },
      { action: "select_session", session_id: sidB },
      { action: "gesture_frames", frames: thumbsUpFrames(1000) },
      { action: "advance_time", ms: 600 },
      { action: "gesture_frames", frames: palmWaveFrames(2000) },
    ],
    [
      { session_id: sidB, decision: "allow", decided_by: "gesture" },
      { session_id: sidA, decision: "deny", decided_by: "gesture" },
    ],
  );
}

for (let i = 0; i < 5; i++) {
  const sidA = `sess_seq_A_${String(i + 1).padStart(2, "0")}`;
  const sidB = `sess_seq_B_${String(i + 1).padStart(2, "0")}`;

  // Sequential: approve A, then B arrives and gets approved
  add(
    `順次到着: A承認→B到着→B承認 #${i + 1}`,
    "session_misfire_prevention",
    [
      { action: "permission_request", session_id: sidA, tool_name: "Write" },
      { action: "gesture_frames", frames: thumbsUpFrames(1000) },
      { action: "advance_time", ms: 600 },
      { action: "permission_request", session_id: sidB, tool_name: "Edit" },
      { action: "gesture_frames", frames: thumbsUpFrames(2000) },
    ],
    [
      { session_id: sidA, decision: "allow", decided_by: "gesture" },
      { session_id: sidB, decision: "allow", decided_by: "gesture" },
    ],
  );
}

export { scenarios };
