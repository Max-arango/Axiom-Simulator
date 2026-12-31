import { describe, expect, it } from "vitest";
import { CALC_LIMITS, type CalcResult, type CalcSuccess } from "./types";
import { solveProofCpu, solveProofTernary } from "./proof-ternary";

function ok(res: CalcResult | null): CalcSuccess {
  expect(res).not.toBeNull();
  expect(res!.ok).toBe(true);
  return res as CalcSuccess;
}

function expectBilingual(res: CalcResult | null): void {
  expect(res).not.toBeNull();
  if (res!.ok) {
    expect(res!.domain).toBe("proof");
    expect(res!.interpretation.en.length).toBeGreaterThan(0);
    expect(res!.interpretation.es.length).toBeGreaterThan(0);
    expect(res!.result.en.length).toBeGreaterThan(0);
    expect(res!.result.es.length).toBeGreaterThan(0);
    expect(res!.steps.length).toBeLessThanOrEqual(CALC_LIMITS.maxSteps);
    for (const step of res!.steps) {
      expect(step.title.en.length).toBeGreaterThan(0);
      expect(step.title.es.length).toBeGreaterThan(0);
    }
    expect(res!.proof).toBeDefined();
    expect(res!.proof!.method.en.length).toBeGreaterThan(0);
    expect(res!.proof!.method.es.length).toBeGreaterThan(0);
    for (const header of res!.table?.headers ?? []) {
      expect(header.en.length).toBeGreaterThan(0);
      expect(header.es.length).toBeGreaterThan(0);
    }
  } else {
    expect(res!.error.en.length).toBeGreaterThan(0);
    expect(res!.error.es.length).toBeGreaterThan(0);
    expect(res!.error.en).not.toBe(res!.error.es);
  }
}

describe("solveProofTernary: logic identities", () => {
  it("proves NEG(NEG(a)) = a with a 3-row case table", () => {
    const res = ok(solveProofTernary("NEG(NEG(a)) = a", "prove NEG(NEG(a)) = a"));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
    expect(res.proof?.method.en).toBe("Exhaustive case analysis (3 cases)");
    expect(res.table?.rows).toHaveLength(3);
    expect(res.lab).toEqual({ lab: "ternary", href: "/ternary" });
    expect(res.result.en).toContain("Proved");
  });

  it("supports NOT/STI aliases and other gates", () => {
    for (const s of [
      "NOT(NOT(a)) = a",
      "STI(a) = NEG(a)",
      "NAND(a, b) = NEG(MIN(a, b))",
      "NOR(a, b) = NEG(MAX(a, b))",
      "XOR(a, b) = NEG(XNOR(a, b))",
      "SUM(a, b) = SUM(b, a)",
      "CARRY(a, b) = CARRY(b, a)",
      "COMPARE(a, b) = NEG(COMPARE(b, a))",
      "CONSENSUS(a, b) = CONSENSUS(b, a)",
    ]) {
      const res = ok(solveProofTernary(s, `prove ${s}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
    }
  });

  it("proves commutativity, associativity, distributivity and De Morgan", () => {
    const cases = [
      "MIN(a, b) = MIN(b, a)",
      "MAX(a, b) = MAX(b, a)",
      "MIN(MIN(a, b), c) = MIN(a, MIN(b, c))",
      "MIN(a, MAX(b, c)) = MAX(MIN(a, b), MIN(a, c))",
      "NEG(MIN(a, b)) = MAX(NEG(a), NEG(b))",
      "NEG(MAX(a, b)) = MIN(NEG(a), NEG(b))",
    ];
    for (const s of cases) {
      const res = ok(solveProofTernary(s, `prove ${s}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      const vars = new Set((s.match(/[abc]/g) ?? []));
      expect(res.table?.rows).toHaveLength(3 ** vars.size);
      expect(res.table?.rows.length).toBeLessThanOrEqual(27);
    }
  });

  it("returns False with a counterexample and row for false claims", () => {
    for (const s of [
      "MIN(a, b) = MAX(a, b)",
      "NEG(a) = a",
      "MIN(a, b) = a",
    ]) {
      const res = ok(solveProofTernary(s, `prove ${s}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("false");
      expect(res.proof?.counterexample?.en.length).toBeGreaterThan(0);
      expect(res.proof?.counterexample?.es.length).toBeGreaterThan(0);
      expect(res.result.en).toContain("False");
      expect(res.table?.rows.length).toBeGreaterThan(0);
    }
  });

  it("limits ternary proofs to at most 3 variables", () => {
    const res = solveProofTernary(
      "MIN(a, MIN(b, MIN(c, d))) = MIN(a, b)",
      "prove MIN(a, MIN(b, MIN(c, d))) = MIN(a, b)",
    );
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (res && !res.ok) expect(res.code).toBe("limit");
  });

  it("rejects malformed gate syntax as a syntax error", () => {
    const res = solveProofTernary("NEG(a = a", "prove NEG(a = a");
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (res && !res.ok) expect(res.code).toBe("syntax");
  });

  it("returns null when the statement is not ternary logic", () => {
    expect(solveProofTernary("x + 1 = 2", "prove x + 1 = 2")).toBeNull();
    expect(solveProofTernary("", "")).toBeNull();
  });

  it("handles double equals", () => {
    const res = ok(solveProofTernary("MIN(a, b) == MIN(b, a)", "prove MIN(a, b) == MIN(b, a)"));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
  });
});

describe("solveProofTernary: balanced ternary representation facts", () => {
  it("proves negation flips every trit over all 9-trit words", () => {
    for (const q of [
      "negation flips every trit",
      "negar invierte cada trit",
      "demuestra que negar invierte cada trit",
    ]) {
      const res = ok(solveProofTernary(q, `prove ${q}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toContain("19683");
      expect(res.result.en).toContain("-9841");
      expect(res.result.en).toContain("9841");
      expect(res.lab).toEqual({ lab: "ternary", href: "/ternary" });
    }
  });

  it("proves a number and its negation sum to zero over all 9-trit words", () => {
    for (const q of [
      "a number and its negation sum to zero",
      "un número y su negación suman cero",
    ]) {
      const res = ok(solveProofTernary(q, `prove ${q}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toContain("19683");
      expect(res.result.en).toContain("19683");
      expect(res.steps.some((st) => (st.detail?.en ?? "").includes("-9841"))).toBe(true);
    }
  });

  it("returns null for unrelated statements", () => {
    expect(solveProofTernary("sum k from 1 to n = n(n+1)/2", "prove sum k from 1 to n = n(n+1)/2")).toBeNull();
  });
});

describe("solveProofCpu: T9 facts and execution claims", () => {
  it("proves the T9 range -9841 to 9841 via exhaustive enumeration", () => {
    for (const q of [
      "t9 range is -9841 to 9841",
      "el rango de t9 es de -9841 a 9841",
      "the 9-trit word range is -9841 to 9841",
    ]) {
      const res = ok(solveProofCpu(q, `prove ${q}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.result.en).toContain("9841");
      expect(res.result.en).toContain("19683");
      expect(res.lab).toEqual({ lab: "cpu", href: "/cpu" });
    }
  });

  it("returns False with actual bounds for a wrong range claim", () => {
    const res = ok(solveProofCpu("t9 range is -9000 to 9000", "prove t9 range is -9000 to 9000"));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("false");
    expect(res.proof?.counterexample?.en).toContain("-9841");
    expect(res.proof?.counterexample?.en).toContain("9841");
    expect(res.result.en).toContain("False");
  });

  it("verifies a final register claim by executing the snippet", () => {
    for (const q of [
      "LDI R0, 8\nHALT ends with R0 = 8",
      "LDI R0, 8\nHALT termina con R0 = 8",
      "LDI R0, 5; ADDI R0, 3; HALT ends with R0 = 8",
    ]) {
      const res = ok(solveProofCpu(q, `prove ${q}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toBe("Verified by execution");
      expect(res.proof?.method.es).toBe("Verificado por ejecución");
      expect(res.lab).toEqual({ lab: "cpu", href: "/cpu" });
      expect(res.table?.rows).toHaveLength(9);
    }
  });

  it("verifies PC and multiple claims by execution", () => {
    const res = ok(
      solveProofCpu(
        "LDI R0, 8\nHALT ends with R0 = 8, PC = 3",
        "prove LDI R0, 8\nHALT ends with R0 = 8, PC = 3",
      ),
    );
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
    expect(res.result.en).toContain("PC = 3");
  });

  it("returns False with the actual value for a wrong claim", () => {
    const res = ok(
      solveProofCpu(
        "LDI R0, 8\nHALT ends with R0 = 9",
        "prove LDI R0, 8\nHALT ends with R0 = 9",
      ),
    );
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("false");
    expect(res.proof?.counterexample?.en).toContain("R0 = 8");
    expect(res.proof?.counterexample?.es).toContain("R0 = 8");
    expect(res.result.en).toContain("False");
  });

  it("returns a syntax failure for an unassemblable snippet", () => {
    const res = solveProofCpu(
      "BOGUS R0, 1\nHALT ends with R0 = 1",
      "prove BOGUS R0, 1\nHALT ends with R0 = 1",
    );
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (res && !res.ok) expect(res.code).toBe("syntax");
  });

  it("returns null when the statement is not a T9 proof", () => {
    expect(solveProofCpu("MIN(a, b) = MIN(b, a)", "prove MIN(a, b) = MIN(b, a)")).toBeNull();
    expect(solveProofCpu("hello world", "prove hello world")).toBeNull();
    expect(solveProofCpu("", "")).toBeNull();
  });
});
