import { EventSchema, type Event } from "./schemas.js";

export type ValidationResult =
  | { success: true; data: Event }
  | { success: false; errors: string[] };

export function validateEvent(input: unknown): ValidationResult {
  const result = EventSchema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return {
    success: false,
    errors: result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`
    ),
  };
}
