import { describe, it, expect } from "vitest";
import { scenarios } from "./generate-scenarios.js";
import { runScenario, type E2ERunResult } from "./runner.js";

// Verify we have exactly 100 scenarios
describe("e2e-sim-approval: scenario count", () => {
  it("has exactly 100 scenarios", () => {
    expect(scenarios.length).toBe(100);
  });
});

// Run all 100 scenarios
describe("e2e-sim-approval: 100 scenario replay", () => {
  const allResults: E2ERunResult[] = [];

  for (const scenario of scenarios) {
    it(`#${String(scenario.id).padStart(3, "0")} [${scenario.category}] ${scenario.name}`, () => {
      const result = runScenario(scenario);
      allResults.push(result);

      // Individual scenario assertions
      expect(result.falseApprovals).toBe(0);
      expect(result.sessionMisfires).toBe(0);
      expect(result.pass).toBe(true);

      // Verify result count matches expected
      expect(result.results.length).toBe(scenario.expected.results.length);

      // Verify each result
      for (let i = 0; i < scenario.expected.results.length; i++) {
        const exp = scenario.expected.results[i];
        const act = result.results[i];
        expect(act.session_id, `result[${i}].session_id`).toBe(exp.session_id);
        expect(act.decision, `result[${i}].decision`).toBe(exp.decision);
        expect(act.decided_by, `result[${i}].decided_by`).toBe(exp.decided_by);
      }
    });
  }
});

// Go/No-Go aggregate check
describe("e2e-sim-approval: Go/No-Go judgment", () => {
  it("ZERO false approvals across all 100 scenarios", () => {
    let totalFalseApprovals = 0;
    for (const scenario of scenarios) {
      const result = runScenario(scenario);
      totalFalseApprovals += result.falseApprovals;
    }
    expect(totalFalseApprovals).toBe(0);
  });

  it("ZERO session misfires across all 100 scenarios", () => {
    let totalMisfires = 0;
    for (const scenario of scenarios) {
      const result = runScenario(scenario);
      totalMisfires += result.sessionMisfires;
    }
    expect(totalMisfires).toBe(0);
  });

  it("100% pass rate", () => {
    let passCount = 0;
    for (const scenario of scenarios) {
      const result = runScenario(scenario);
      if (result.pass) passCount++;
    }
    expect(passCount).toBe(100);
  });
});
