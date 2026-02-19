// gesture-dev v0.1 public API
export { StateMachine } from "./state/machine.js";
export { TimeoutManager } from "./state/timer.js";
export type {
  Mode,
  TransitionTrigger,
  TransitionResult,
  TimeoutConfig,
} from "./state/types.js";
export { DEFAULT_TIMEOUT } from "./state/types.js";

export {
  PermissionRequestSchema,
  GestureIntentSchema,
  VoiceSelectSchema,
  StateChangeSchema,
  LogEventSchema,
  EventSchema,
  GestureType,
  Mode as ModeSchema,
} from "./events/schemas.js";
export type {
  PermissionRequest,
  GestureIntent,
  VoiceSelect,
  StateChange,
  LogEvent,
  Event,
} from "./events/schemas.js";
export { validateEvent } from "./events/validate.js";

export { LogWriter } from "./logger/writer.js";
export { filterSensitiveData } from "./logger/filter.js";
