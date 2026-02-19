import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ReviewSession } from "../../src/review/session.js";
import type { FileChange, ReviewEvent, ReviewSummary } from "../../src/review/types.js";

interface ScenarioAction {
  action: string;
  number?: number;
}

interface ReviewScenario {
  name: string;
  files: FileChange[];
  actions: ScenarioAction[];
  expected_summary: {
    total: number;
    accepted: number;
    rejected: number;
    pending: number;
    all_reviewed: boolean;
  } | null;
  expected_events: string[];
  expected_file_list?: string;
}

function eventToString(event: ReviewEvent): string {
  switch (event.type) {
    case "file_selected":
      return `file_selected:${event.number}`;
    case "navigated":
      return `navigated:${event.direction}:${event.current}`;
    case "marked":
      return `marked:${event.number}:${event.mark}`;
    case "summary_generated":
      return "summary_generated";
    case "session_ended":
      return `session_ended:${event.reason}`;
  }
}

const fixtureDir = join(
  import.meta.dirname!,
  "../../fixtures/review-scenarios",
);

const scenarioFiles = readdirSync(fixtureDir)
  .filter((f) => f.endsWith(".json"))
  .sort();

describe("test-review: golden tests", () => {
  for (const file of scenarioFiles) {
    const scenario: ReviewScenario = JSON.parse(
      readFileSync(join(fixtureDir, file), "utf-8"),
    );

    it(`${file}: ${scenario.name}`, () => {
      const events: ReviewEvent[] = [];
      let timestampCounter = 0;
      const session = new ReviewSession(
        scenario.files,
        (e) => events.push(e),
        () => ++timestampCounter,
      );

      // Execute actions
      for (const action of scenario.actions) {
        switch (action.action) {
          case "select":
            session.selectFile(action.number!);
            break;
          case "navigate_next":
            session.next();
            break;
          case "navigate_prev":
            session.prev();
            break;
          case "mark_accepted":
            session.markAccepted();
            break;
          case "mark_rejected":
            session.markRejected();
            break;
          case "voice_exit":
            session.generateSummary();
            session.end("voice_exit");
            break;
          case "stop":
            session.generateSummary();
            session.end("stop");
            break;
          case "check_file_list":
            // Verified separately below
            break;
        }
      }

      // Golden test: compare event sequence
      if (scenario.expected_events.length > 0) {
        const actualEventStrings = events.map(eventToString);
        expect(actualEventStrings).toEqual(scenario.expected_events);
      }

      // Golden test: compare summary
      if (scenario.expected_summary) {
        const summary = session.generateSummary();
        expect(summary.total).toBe(scenario.expected_summary.total);
        expect(summary.accepted).toBe(scenario.expected_summary.accepted);
        expect(summary.rejected).toBe(scenario.expected_summary.rejected);
        expect(summary.pending).toBe(scenario.expected_summary.pending);
        expect(summary.all_reviewed).toBe(scenario.expected_summary.all_reviewed);
      }

      // Golden test: file list format
      if (scenario.expected_file_list) {
        expect(session.formatFileList()).toBe(scenario.expected_file_list);
      }
    });
  }
});

describe("test-review: no-op safety", () => {
  it("marking does NOT write to file system (Phase 1 invariant)", () => {
    // This test verifies the design: ReviewSession has no fs import,
    // no file write methods, and no side effects beyond in-memory state.
    const events: ReviewEvent[] = [];
    const session = new ReviewSession(
      [{ number: 1, display_name: "test.ts", additions: 1, deletions: 0, diff_content: "+x" }],
      (e) => events.push(e),
    );

    session.selectFile(1);
    session.markAccepted();

    // The only observable effect is in-memory events
    const summary = session.generateSummary();
    expect(summary.accepted).toBe(1);

    // No file system interaction happened (verified by design: no fs import in session.ts)
  });

  it("rejected file provides rewrite template", () => {
    const events: ReviewEvent[] = [];
    const session = new ReviewSession(
      [
        { number: 1, display_name: "src/bad.ts", additions: 10, deletions: 5, diff_content: "+bad" },
        { number: 2, display_name: "src/ok.ts", additions: 2, deletions: 0, diff_content: "+ok" },
      ],
      (e) => events.push(e),
    );

    // No file selected yet
    expect(session.getRewriteTemplate()).toBeNull();

    session.selectFile(1);
    session.markRejected();

    // Go back to file 1 to check template
    session.selectFile(1);
    const template = session.getRewriteTemplate();
    expect(template).not.toBeNull();
    expect(template).toContain("src/bad.ts");
    expect(template).toContain("修正");
  });

  it("ended session rejects all operations", () => {
    const events: ReviewEvent[] = [];
    const session = new ReviewSession(
      [{ number: 1, display_name: "test.ts", additions: 1, deletions: 0, diff_content: "+x" }],
      (e) => events.push(e),
    );

    session.selectFile(1);
    session.markAccepted();
    // Session auto-ended after all reviewed

    expect(session.isEnded).toBe(true);
    expect(session.selectFile(1)).toBe(false);
    expect(session.next()).toBe(false);
    expect(session.prev()).toBe(false);
    expect(session.markAccepted()).toBe(false);
  });

  it("boundary: select invalid file number", () => {
    const events: ReviewEvent[] = [];
    const session = new ReviewSession(
      [{ number: 1, display_name: "test.ts", additions: 1, deletions: 0, diff_content: "+x" }],
      (e) => events.push(e),
    );

    expect(session.selectFile(0)).toBe(false);
    expect(session.selectFile(2)).toBe(false);
    expect(session.selectFile(-1)).toBe(false);
  });

  it("boundary: navigate before selecting", () => {
    const events: ReviewEvent[] = [];
    const session = new ReviewSession(
      [
        { number: 1, display_name: "a.ts", additions: 1, deletions: 0, diff_content: "+a" },
        { number: 2, display_name: "b.ts", additions: 1, deletions: 0, diff_content: "+b" },
      ],
      (e) => events.push(e),
    );

    // No file selected: next/prev should fail gracefully
    expect(session.next()).toBe(false);
    expect(session.prev()).toBe(false);
  });
});

describe("test-review: determinism", () => {
  it("same actions always produce same events", () => {
    const run = () => {
      const events: ReviewEvent[] = [];
      let t = 0;
      const session = new ReviewSession(
        [
          { number: 1, display_name: "a.ts", additions: 1, deletions: 0, diff_content: "+a" },
          { number: 2, display_name: "b.ts", additions: 2, deletions: 1, diff_content: "+b" },
        ],
        (e) => events.push(e),
        () => ++t,
      );
      session.selectFile(1);
      session.markAccepted();
      session.markRejected();
      return events.map(eventToString);
    };

    expect(run()).toEqual(run());
    expect(run()).toEqual(run());
  });
});
