import { createHash } from "node:crypto";

// Patterns that indicate sensitive data
// Matches Unix paths (/foo/bar), Windows paths (C:\foo), or filenames with common extensions
const FILE_PATH_PATTERN =
  /(?:\/[\w.-]+){2,}(?:\.\w+)?|(?:[A-Za-z]:\\[\w.-]+(?:\\[\w.-]+)*)|[\w-]+\.(?:ts|tsx|js|jsx|json|py|rs|toml|yaml|yml|md|txt|html|css|sh|sql|env|cfg|ini|xml|csv|log)/;
const CODE_SNIPPET_PATTERN =
  /(?:function\s|const\s|let\s|var\s|import\s|export\s|class\s|=>|async\s|await\s|\{[^}]*\})/;
const LANDMARK_PATTERN =
  /\[\s*(?:-?\d+\.?\d*\s*,\s*){2,}-?\d+\.?\d*\s*\]/;

const SENSITIVE_FIELD_NAMES = [
  "file_path",
  "file_name",
  "filename",
  "path",
  "code",
  "code_snippet",
  "snippet",
  "source_code",
  "landmarks",
  "landmark_coordinates",
  "coordinates",
];

function hashValue(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 8);
}

function containsFilePath(value: string): boolean {
  return FILE_PATH_PATTERN.test(value);
}

function containsCodeSnippet(value: string): boolean {
  return CODE_SNIPPET_PATTERN.test(value);
}

function containsLandmarks(value: string): boolean {
  return LANDMARK_PATTERN.test(value);
}

/**
 * Filter sensitive data from a log record.
 * - Fields with sensitive names are removed or hashed
 * - String values containing file paths are hashed
 * - String values containing code snippets are removed
 * - String values containing landmark coordinates are removed
 */
export function filterSensitiveData(
  record: Record<string, unknown>,
): Record<string, unknown> {
  const filtered: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(record)) {
    const keyLower = key.toLowerCase();

    // Check if the field name itself is sensitive
    if (SENSITIVE_FIELD_NAMES.includes(keyLower)) {
      if (
        keyLower === "file_path" ||
        keyLower === "file_name" ||
        keyLower === "filename" ||
        keyLower === "path"
      ) {
        // Hash file-related fields
        filtered[key] =
          typeof value === "string" ? hashValue(value) : "[REDACTED]";
      }
      // Code and landmark fields are completely removed
      continue;
    }

    // Check string values for sensitive content
    if (typeof value === "string") {
      if (containsLandmarks(value)) {
        continue; // Remove entirely
      }
      if (containsCodeSnippet(value)) {
        continue; // Remove entirely
      }
      if (containsFilePath(value)) {
        filtered[key] = hashValue(value);
        continue;
      }
    }

    filtered[key] = value;
  }

  return filtered;
}
