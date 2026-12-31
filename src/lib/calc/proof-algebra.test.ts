import { describe, expect, it } from "vitest";
import { solveProofAlgebra } from "./proof-algebra";
import type { CalcResult } from "./types";

function ok(statement: string) {
  const r = solveProofAlgebra(statement, statement);
  expect(r).not.toBeNull();
  if (!r || !r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  expect(r.domain).toBe("proof");
  expect(r.proof).toBeDefined();
  return r;
}

function failedRaw(statement: string): CalcResult | null {
  return solveProofAlgebra(statement, statement);
}

describe("proof-algebra polynomial and rational identities", () => {
  it("proves (x+1)^2 = x^2+2x+1 with expansion steps", () => {
    const r = ok("(x+1)^2 = x^2+2x+1");
    expect(r.proof?.verdict).toBe("proved");
    expect(r.steps.length).toBeGreaterThanOrEqual(2);
    const text = r.steps.map((s) => `${s.title.en} ${s.detail?.en ?? ""}`).join(" ");
    expect(text).toContain("Expand");
    expect(text).toContain("x^2");
    expect(r.proof?.method.en).toContain("Polynomial");
  });

  it("proves multi-variable difference of squares", () => {
    const r = ok("(a+b)(a-b) = a^2-b^2");
    expect(r.proof?.verdict).toBe("proved");
    const r2 = ok("(x+y+z)^2 = x^2+y^2+z^2+2x*y+2x*z+2y*z");
    expect(r2.proof?.verdict).toBe("proved");
  });

  it("refutes a false polynomial identity with a counterexample", () => {
    const r = ok("(x+1)^2 = x^2+1");
    expect(r.proof?.verdict).toBe("false");
    expect(r.proof?.counterexample?.en).toContain("x = 1");
    expect(r.proof?.counterexample?.en).toContain("left = 4");
    expect(r.proof?.counterexample?.en).toContain("right = 2");
  });

  it("treats a non-identity equation as false for all values and suggests solving it", () => {
    const r = ok("2x + 3 = 7");
    expect(r.proof?.verdict).toBe("false");
    expect(r.proof?.counterexample?.en).toContain("Does not hold for all values");
    expect(r.result.en).toContain("False: the equality is not an identity (it does not hold for all values).");
    expect(r.result.en).toContain("If you want to find the values of x that satisfy it, use: solve 2x + 3 = 7");
    expect(r.result.es).toContain("Falso: la igualdad no es una identidad (no se cumple para todos los valores).");
    expect(r.result.es).toContain("Si quieres encontrar los valores de x que la satisfacen, usa: resuelve 2x + 3 = 7");
    expect(r.copyText).toContain("If you want to find the values of x that satisfy it, use: solve 2x + 3 = 7");
    const last = r.steps[r.steps.length - 1];
    expect(last.title.en).toBe("Solve the equation");
    expect(last.detail?.es).toContain("resuelve 2x + 3 = 7");
  });

  it("suggests solving x^2 + 1 = 0 and omits the suggestion for variable-free false equalities", () => {
    const r = ok("x^2 + 1 = 0");
    expect(r.proof?.verdict).toBe("false");
    expect(r.result.en).toContain("solve x^2 + 1 = 0");
    expect(r.result.es).toContain("resuelve x^2 + 1 = 0");
    const constant = ok("1 = 2");
    expect(constant.proof?.verdict).toBe("false");
    expect(constant.result.en).toBe("False: the equality is not an identity (it does not hold for all values).");
    expect(constant.result.es).toBe("Falso: la igualdad no es una identidad (no se cumple para todos los valores).");
    expect(constant.steps.some((s) => s.title.en === "Solve the equation")).toBe(false);
  });

  it("proves rational identities and refutes false ones", () => {
    const r = ok("1/x + 1/(x+1) = (2x+1)/(x(x+1))");
    expect(r.proof?.verdict).toBe("proved");
    expect(r.proof?.method.en).toContain("Rational");
    const falseR = ok("1/(x+1) = 1/x");
    expect(falseR.proof?.verdict).toBe("false");
    expect(falseR.proof?.counterexample?.en).toContain("left =");
  });

  it("returns null for out-of-scope and unrelated statements", () => {
    expect(failedRaw("the sky is blue")).toBeNull();
    expect(failedRaw("NEG(NEG(a)) = a")).toBeNull();
    expect(failedRaw("H3^3 = I")).toBeNull();
    expect(failedRaw("t9 range is -9841 to 9841")).toBeNull();
    expect(failedRaw("MIN(a,b) = MIN(b,a)")).toBeNull();
  });

  it("reports translated limit errors for too many variables or degree", () => {
    const vars = failedRaw("a+b+c+d+e = e+d+c+b+a");
    expect(vars).not.toBeNull();
    if (vars) {
      expect(vars.ok).toBe(false);
      if (!vars.ok) {
        expect(vars.code).toBe("limit");
        expect(vars.error.en.length).toBeGreaterThan(0);
        expect(vars.error.es.length).toBeGreaterThan(0);
      }
    }
    const deg = failedRaw("(x+1)^13 = x^13+13*x^12");
    expect(deg).not.toBeNull();
    if (deg) {
      expect(deg.ok).toBe(false);
      if (!deg.ok) expect(deg.code).toBe("limit");
    }
  });
});

describe("proof-algebra induction", () => {
  it("proves sum k with base, hypothesis and step", () => {
    const r = ok("sum k from 1 to n = n(n+1)/2");
    expect(r.proof?.verdict).toBe("proved");
    expect(r.proof?.method.en).toBe("Induction");
    const titles = r.steps.map((s) => s.title.en);
    expect(titles).toContain("Base case");
    expect(titles).toContain("Inductive hypothesis");
    expect(titles).toContain("Inductive step");
  });

  it("proves Spanish sum k and sum k^2, sum k^3", () => {
    const es = ok("la suma de k desde 1 hasta n = n(n+1)/2");
    expect(es.proof?.verdict).toBe("proved");
    const sq = ok("sum k^2 from 1 to n = n(n+1)(2n+1)/6");
    expect(sq.proof?.verdict).toBe("proved");
    const cube = ok("sum k^3 = (n(n+1)/2)^2");
    expect(cube.proof?.verdict).toBe("proved");
  });

  it("supports optional sigma notation", () => {
    const r = ok("sum_{k=1}^{n} k = n(n+1)/2");
    expect(r.proof?.verdict).toBe("proved");
  });

  it("refutes wrong closed forms with a counterexample n", () => {
    const r = ok("sum k from 1 to n = n(n+1)/2 + 1");
    expect(r.proof?.verdict).toBe("false");
    expect(r.proof?.counterexample?.en).toContain("n = 1");
    const r2 = ok("sum k^2 from 1 to n = n(n+1)(2n+1)/6 + 1");
    expect(r2.proof?.verdict).toBe("false");
    expect(r2.proof?.counterexample?.en).toContain("n =");
  });

  it("proves geometric series with symbolic and rational ratio", () => {
    const sym = ok("sum r^k from 0 to n = (1-r^(n+1))/(1-r)");
    expect(sym.proof?.verdict).toBe("proved");
    const ratR = ok("sum (1/2)^k from 0 to n = (1-(1/2)^(n+1))/(1-1/2)");
    expect(ratR.proof?.verdict).toBe("proved");
    const alt = ok("sum (1/2)^k from 0 to n = 2 - 2^(-n)");
    expect(alt.proof?.verdict).toBe("proved");
    const titles = ratR.steps.map((s) => s.title.en);
    expect(titles).toContain("Base case");
    expect(titles).toContain("Inductive hypothesis");
    expect(titles).toContain("Inductive step");
  });

  it("refutes a wrong geometric closed form with counterexample n", () => {
    const r = ok("sum r^k from 0 to n = (1-r^n)/(1-r)");
    expect(r.proof?.verdict).toBe("false");
    expect(r.proof?.counterexample?.en).toContain("n = 0");
  });
});
