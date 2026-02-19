import { describe, it, expect } from "vitest";
import { filterSensitiveData } from "../../src/logger/filter.js";

describe("filterSensitiveData", () => {
  describe("normal log records pass through", () => {
    it("passes through safe fields unchanged", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        mode: "approval",
        gesture_type: "thumbs_up",
        result: "allow",
        session_id: "sess_abc123",
        latency_ms: 150,
        fallback_used: false,
        timeout: false,
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).toEqual(record);
    });
  });

  describe("file name filtering", () => {
    it("hashes file_path field (SHA-256 first 8 chars)", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        file_path: "/src/components/App.tsx",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered.file_path).toMatch(/^[0-9a-f]{8}$/);
      expect(filtered.file_path).not.toBe("/src/components/App.tsx");
    });

    it("hashes file_name field", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        file_name: "secret.ts",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered.file_name).toMatch(/^[0-9a-f]{8}$/);
    });

    it("hashes path field", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        path: "/home/user/project/index.ts",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered.path).toMatch(/^[0-9a-f]{8}$/);
    });

    it("hashes string values that look like file paths", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        detail: "/Users/dev/project/src/main.ts",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered.detail).toMatch(/^[0-9a-f]{8}$/);
    });

    it("does not hash non-path strings", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        result: "allow",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered.result).toBe("allow");
    });
  });

  describe("code snippet filtering", () => {
    it("removes code_snippet field entirely", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        code_snippet: "function hello() { return 'world'; }",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("code_snippet");
    });

    it("removes code field entirely", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        code: "const x = 42;",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("code");
    });

    it("removes string values that look like code", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        detail: "function processData() { return data; }",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("detail");
    });

    it("removes values with import statements", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        detail: 'import { useState } from "react"',
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("detail");
    });

    it("removes values with arrow functions", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        detail: "const fn = () => value",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("detail");
    });
  });

  describe("landmark coordinate filtering", () => {
    it("removes landmarks field entirely", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        landmarks: [
          [0.5, 0.3, 0.1],
          [0.6, 0.4, 0.2],
        ],
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("landmarks");
    });

    it("removes coordinates field entirely", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        coordinates: [[100, 200, 50]],
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("coordinates");
    });

    it("removes string values that look like coordinate arrays", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        detail: "hand position [0.5, 0.3, 0.1] detected",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("detail");
    });

    it("removes values with negative coordinates", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        detail: "position [-0.5, 0.3, -0.1]",
      };
      const filtered = filterSensitiveData(record);
      expect(filtered).not.toHaveProperty("detail");
    });
  });

  describe("output does not contain sensitive data", () => {
    it("comprehensive: no file names in output", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        mode: "review",
        file_path: "/src/secret/internal.ts",
        file_name: "credentials.json",
        detail: "/Users/dev/.ssh/id_rsa",
      };
      const filtered = filterSensitiveData(record);
      const output = JSON.stringify(filtered);

      expect(output).not.toContain("internal.ts");
      expect(output).not.toContain("credentials.json");
      expect(output).not.toContain("id_rsa");
      expect(output).not.toContain("/src/secret");
      expect(output).not.toContain("/Users/dev");
    });

    it("comprehensive: no code in output", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        code: "const apiKey = 'secret123';",
        snippet: "export default class Foo {}",
        detail: "function processPayment() { charge(card); }",
      };
      const filtered = filterSensitiveData(record);
      const output = JSON.stringify(filtered);

      expect(output).not.toContain("apiKey");
      expect(output).not.toContain("secret123");
      expect(output).not.toContain("Foo");
      expect(output).not.toContain("processPayment");
      expect(output).not.toContain("charge");
    });

    it("comprehensive: no coordinates in output", () => {
      const record = {
        timestamp: "2026-02-19T22:37:00.000Z",
        landmarks: [[0.123, 0.456, 0.789]],
        detail: "detected at [0.5, 0.3, 0.1]",
      };
      const filtered = filterSensitiveData(record);
      const output = JSON.stringify(filtered);

      expect(output).not.toContain("0.123");
      expect(output).not.toContain("0.456");
      expect(output).not.toContain("0.789");
      expect(output).not.toContain("[0.5");
    });
  });
});
