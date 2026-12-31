import { describe, expect, it } from "vitest";
import { CALC_LIMITS, type CalcResult, type CalcSuccess } from "./types";
import { solveProofQutrit } from "./proof-qutrit";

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
    expect(res!.lab).toEqual({ lab: "qutrit", href: "/qutrit" });
  } else {
    expect(res!.error.en.length).toBeGreaterThan(0);
    expect(res!.error.es.length).toBeGreaterThan(0);
  }
}

describe("solveProofQutrit: unitarity of named gates", () => {
  it("proves H3, X3, Z3 and their daggers are unitary exactly", () => {
    for (const gate of ["H3", "X3", "Z3", "H3_DAG", "X3_DAG", "Z3_DAG"]) {
      const res = ok(solveProofQutrit(`${gate} is unitary`, `prove ${gate} is unitary`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toContain("Exact matrix arithmetic");
      expect(res.result.en).toContain("Proved");
      expect(res.steps.some((step) => step.latex !== undefined)).toBe(true);
    }
  });

  it("proves the other named constant gates are unitary", () => {
    for (const gate of [
      "I3",
      "SWAP01",
      "SWAP12",
      "SWAP02",
      "CSUM",
      "CSUM_DAG",
      "CZ3",
      "SWAP3",
    ]) {
      const res = ok(solveProofQutrit(`${gate} is unitary`, `prove ${gate} is unitary`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toContain("Exact matrix arithmetic");
    }
  });

  it("accepts dagger and U†U equation forms", () => {
    for (const s of [
      "H3†H3 = I",
      "H3† H3 = I",
      "X3^† X3 = I",
      "Z3^\\dagger Z3 = I",
      "U†U = I for H3",
      "U†U = I for Z3_DAG",
      "H3 dagger is unitary",
    ]) {
      const res = ok(solveProofQutrit(s, `prove ${s}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toContain("Exact matrix arithmetic");
    }
  });

  it("checks parametric gates numerically with a stated tolerance", () => {
    for (const s of ["R01(pi/4) is unitary", "P1(0.3) is unitary", "R12(1) is unitary"]) {
      const res = ok(solveProofQutrit(s, `prove ${s}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toContain("Numeric matrix arithmetic (tolerance 1e-9)");
    }
  });

  it("proves multiple named gates at once", () => {
    const res = ok(
      solveProofQutrit("H3, X3 and Z3 are unitary", "prove H3, X3 and Z3 are unitary"),
    );
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
  });
});

describe("solveProofQutrit: unitarity of user matrices", () => {
  it("proves the identity matrix is unitary exactly", () => {
    const s = "[[1,0,0],[0,1,0],[0,0,1]] is unitary";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
    expect(res.proof?.method.en).toContain("Exact matrix arithmetic");
  });

  it("proves an exact Q(ω) matrix involving ω is unitary", () => {
    const s = "[[ω,0,0],[0,1,0],[0,0,ω²]] is unitary";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
    expect(res.proof?.method.en).toContain("Exact matrix arithmetic");
  });

  it("falls back to numeric arithmetic with tolerance for complex entries", () => {
    const s = "[[1,0,0],[0,i,0],[0,0,-i]] is unitary";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
    expect(res.proof?.method.en).toContain("Numeric matrix arithmetic (tolerance 1e-9)");
  });

  it("returns False with a counterexample entry for non-unitary matrices", () => {
    const s = "[[2,0,0],[0,1,0],[0,0,1]] is unitary";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("false");
    expect(res.proof?.counterexample?.en).toContain("Counterexample entry");
    expect(res.proof?.counterexample?.en).toContain("row 1, column 1");
    expect(res.proof?.counterexample?.en).toContain("expected 1");
    expect(res.result.en).toContain("False");
  });

  it("returns False for non-unitary exact Q(ω) matrices", () => {
    const s = "[[1,0,0],[0,1,0],[0,0,2ω]] is unitary";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("false");
    expect(res.proof?.counterexample?.en).toContain("row 3, column 3");
  });
});

describe("solveProofQutrit: state normalization", () => {
  it("proves named qutrit states are normalized", () => {
    for (const ket of ["|0>", "|1>", "|2>", "|+>", "|w>", "|w2>", "|0+1>"]) {
      const s = `${ket} is normalized`;
      const res = ok(solveProofQutrit(s, `prove ${s}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toContain("Exact arithmetic in Q(ω)");
    }
  });

  it("proves a tuple with exact unit norm is normalized", () => {
    const s = "(1/√3, 1/√3, 1/√3) is normalized";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
    expect(res.proof?.method.en).toContain("Numeric check (tolerance 1e-9)");
  });

  it("returns False with norm² counterexample for a non-normalized tuple", () => {
    const s = "(1,1,1) is normalized";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("false");
    expect(res.proof?.counterexample?.en).toContain("3");
    expect(res.proof?.counterexample?.en).toContain("≠ 1");
    expect(res.result.en).toContain("False");
  });

  it("proves that normalizing a nonzero state yields unit norm", () => {
    const s = "normalize (1,1,1) has norm 1";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
    expect(res.proof?.method.en).toContain("Exact arithmetic in Q(ω)");
    expect(res.result.en).toContain("unit norm");
    expect(res.steps.some((step) => step.latex?.includes("\\|v\\|^2"))).toBe(true);
  });

  it("rejects normalizing the zero vector", () => {
    const res = solveProofQutrit(
      "normalize (0,0,0) has norm 1",
      "prove normalize (0,0,0) has norm 1",
    );
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (res && !res.ok) expect(res.code).toBe("domain");
  });
});

describe("solveProofQutrit: matrix identities", () => {
  it("proves X3^3 = I and Z3^3 = I exactly", () => {
    for (const s of ["X3^3 = I", "Z3^3 = I"]) {
      const res = ok(solveProofQutrit(s, `prove ${s}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("proved");
      expect(res.proof?.method.en).toContain("Exact matrix arithmetic");
      expect(res.result.en).toContain("Proved");
    }
  });

  it("returns False with a counterexample entry for X3^2 = I", () => {
    const res = ok(solveProofQutrit("X3^2 = I", "prove X3^2 = I"));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("false");
    expect(res.proof?.counterexample?.en).toContain("Counterexample entry");
    expect(res.result.en).toContain("False");
  });

  it("proves the Weyl commutation relation Z3 X3 = ω X3 Z3", () => {
    const s = "Z3 X3 = ω X3 Z3";
    const res = ok(solveProofQutrit(s, `prove ${s}`));
    expectBilingual(res);
    expect(res.proof?.verdict).toBe("proved");
    expect(res.proof?.method.en).toContain("Exact matrix arithmetic");
    expect(res.result.en).toContain("Proved");
  });

  it("returns False with counterexample entries for false commutation variants", () => {
    for (const s of [
      "Z3 X3 = X3 Z3",
      "Z3 X3 = ω² X3 Z3",
      "Z3 X3 = -ω X3 Z3",
      "X3 Z3 = ω Z3 X3",
    ]) {
      const res = ok(solveProofQutrit(s, `prove ${s}`));
      expectBilingual(res);
      expect(res.proof?.verdict).toBe("false");
      expect(res.proof?.counterexample?.en).toContain("Counterexample entry");
      expect(res.proof?.counterexample?.es.length).toBeGreaterThan(0);
      expect(res.result.en).toContain("False");
    }
  });
});

describe("solveProofQutrit: routing", () => {
  it("returns null for non-qutrit statements", () => {
    for (const s of [
      "x + 1 = 2",
      "2 + 2 = 4",
      "NEG(NEG(a)) = a",
      "MIN(a, b) = MAX(a, b)",
      "sum k from 1 to n = n(n+1)/2",
      "(x+1)^2 = x^2 + 2x + 1",
    ]) {
      expect(solveProofQutrit(s, `prove ${s}`)).toBeNull();
    }
  });

  it("reports syntax errors for clearly qutrit statements with bad matrix entries", () => {
    const res = solveProofQutrit(
      "[[1,0,0],[0,1,0],[0,0,q]] is unitary",
      "prove [[1,0,0],[0,1,0],[0,0,q]] is unitary",
    );
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (res && !res.ok) expect(res.code).toBe("syntax");
  });
});
