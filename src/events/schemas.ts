import { z } from "zod";

// --- Enums ---

export const GestureType = z.enum([
  "thumbs_up",
  "open_palm_wave",
  "fist",
  "swipe_right",
  "swipe_left",
]);
export type GestureType = z.infer<typeof GestureType>;

export const Mode = z.enum(["normal", "approval", "review", "test_confirm"]);
export type Mode = z.infer<typeof Mode>;

// --- Event Schemas ---

export const PermissionRequestSchema = z.object({
  type: z.literal("PermissionRequest"),
  session_id: z.string().min(1),
  tool_name: z.string().min(1),
  timestamp: z.string().datetime(),
});
export type PermissionRequest = z.infer<typeof PermissionRequestSchema>;

export const GestureIntentSchema = z.object({
  type: z.literal("GestureIntent"),
  gesture_type: GestureType,
  confidence: z.number().min(0).max(1),
  timestamp: z.string().datetime(),
});
export type GestureIntent = z.infer<typeof GestureIntentSchema>;

export const VoiceSelectSchema = z.object({
  type: z.literal("VoiceSelect"),
  command: z.string().min(1),
  target_number: z.number().int().positive(),
  timestamp: z.string().datetime(),
});
export type VoiceSelect = z.infer<typeof VoiceSelectSchema>;

export const StateChangeSchema = z.object({
  type: z.literal("StateChange"),
  from_mode: Mode,
  to_mode: Mode,
  trigger: z.string().min(1),
  timestamp: z.string().datetime(),
});
export type StateChange = z.infer<typeof StateChangeSchema>;

export const LogEventSchema = z.object({
  type: z.literal("LogEvent"),
  timestamp: z.string().datetime(),
  mode: Mode,
  gesture_type: GestureType.nullable(),
  result: z.string(),
  session_id: z.string(),
  latency_ms: z.number().min(0),
  fallback_used: z.boolean(),
  timeout: z.boolean(),
});
export type LogEvent = z.infer<typeof LogEventSchema>;

// --- Union ---

export const EventSchema = z.discriminatedUnion("type", [
  PermissionRequestSchema,
  GestureIntentSchema,
  VoiceSelectSchema,
  StateChangeSchema,
  LogEventSchema,
]);
export type Event = z.infer<typeof EventSchema>;
