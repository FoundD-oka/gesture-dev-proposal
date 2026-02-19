import { PermissionRequestSchema, type PermissionRequest } from "../events/schemas.js";

export type AdapterResult =
  | { ok: true; request: PermissionRequest }
  | { ok: false; reason: string };

/**
 * Parse raw JSON input into a validated PermissionRequest.
 * This adapter sits between Claude Code Hooks (or test fixtures) and the queue.
 */
export function parsePermissionRequest(input: unknown): AdapterResult {
  const result = PermissionRequestSchema.safeParse(input);
  if (result.success) {
    return { ok: true, request: result.data };
  }
  return {
    ok: false,
    reason: result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; "),
  };
}
