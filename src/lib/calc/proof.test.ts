import { describe, expect, it } from "vitest";
import { evaluateQuery } from "./index";
import { solveProof } from "./proof";
import { CALC_PROOF_EXAMPLES } from "../../components/calc/calc-proof-examples";
import type { CalcResult, CalcSuccess } from "./types";

function okProof(res: CalcResult): CalcSuccess {
  if (!res.ok) throw new Error(`Expected proof result, got ${res.code}: ${res.error.en}`);
  expect(res.domain).toBe("proof");
  expect(res.proof).toBeDefined();
  return res;
}

describe("solveProof triggers", () => {
  const triggers = [
    "demuestra que",
    "demuestra",
    "demostrar que",
    "demostrar",
    "prueba que",
    "prueba",
    "prove that",
    "prove",
    "show that",
    "verify that",
    "verify",
    "verifica que",
    "verifica",
  ];

  it.each(triggers)("detects trigger %s in English and Spanish statements", (trigger) => {
    for (const statement of ["(x+1)^2 = x^2+2x+1", "(a+b)(a-b) = a^2-b^2"]) {
      const res = okProof(evaluateQuery(`${trigger} ${statement}`));
      expect(res.proof?.verdict).toBe("proved");
    }
  });

  it("is case-insensitive and strips the longest trigger", () => {
    for (const q of [
      "PROVE (x+1)^2 = x^2+2x+1",
      "Demuestra que (x+1)^2 = x^2+2x+1",
      "Demostrar que (x+1)^2 = x^2+2x+1",
      "Prueba que (x+1)^2 = x^2+2x+1",
      "Show that (x+1)^2 = x^2+2x+1",
      "Verify that (x+1)^2 = x^2+2x+1",
      "Verifica que (x+1)^2 = x^2+2x+1",
    ]) {
      const res = okProof(evaluateQuery(q));
      expect(res.proof?.verdict).toBe("proved");
    }
  });

  it("returns null for non-proof queries", () => {
    for (const q of ["2 + 3 * 4", "MIN(1, T)", "run JMP 0", "solve 2x + 3 = 7", "proved"]) {
      expect(solveProof(q)).toBeNull();
    }
  });

  it("rejects a bare trigger with a translated error and hint", () => {
    const res = evaluateQuery("prove");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(["unknown", "unsupported"]).toContain(res.code);
      expect(res.error.en.length).toBeGreaterThan(0);
      expect(res.error.es.length).toBeGreaterThan(0);
      expect(res.hint?.en).toContain("prove (x+1)^2");
      expect(res.hint?.es).toContain("demuestra que");
    }
  });
});

describe("solveProof routing and verdicts", () => {
  const cases: readonly [string, string][] = [
    ["prove (x+1)^2 = x^2+2x+1", "proved"],
    ["prove (a+b)(a-b) = a^2-b^2", "proved"],
    ["prove (x+1)^2 = x^2+1", "false"],
    ["prove 2x + 3 = 7", "false"],
    ["prove sum k from 1 to n = n(n+1)/2", "proved"],
    ["demuestra que la suma de k desde 1 hasta n = n(n+1)/2", "proved"],
    ["prove sum k^2 from 1 to n = n(n+1)(2n+1)/6", "proved"],
    ["prove sum k^3 = (n(n+1)/2)^2", "proved"],
    ["prove NEG(NEG(a)) = a", "proved"],
    ["prove MIN(a,b) = MIN(b,a)", "proved"],
    ["prove MIN(MIN(a,b),c) = MIN(a,MIN(b,c))", "proved"],
    ["prove MIN(a, MAX(b,c)) = MAX(MIN(a,b), MIN(a,c))", "proved"],
    ["prove NEG(MIN(a,b)) = MAX(NEG(a), NEG(b))", "proved"],
    ["prove MIN(a,b) = MAX(a,b)", "false"],
    ["prove negation flips every trit", "proved"],
    ["demuestra que negar invierte cada trit", "proved"],
    ["prove H3 is unitary", "proved"],
    ["prove X3 is unitary", "proved"],
    ["prove Z3 is unitary", "proved"],
    ["prove H3_DAG H3 = I", "proved"],
    ["prove X3^3 = I", "proved"],
    ["prove Z3 X3 = ω X3 Z3", "proved"],
    ["prove t9 range is -9841 to 9841", "proved"],
    [
      "prove\nLDI R0, 5\nLDI R1, 3\nADD R0, R0, R1\nHALT\nends with R0 = 8",
      "proved",
    ],
  ];

  it.each(cases)("%s -> %s", (query, verdict) => {
    const res = okProof(evaluateQuery(query));
    expect(res.proof?.verdict).toBe(verdict);
    expect(res.interpretation.en.length).toBeGreaterThan(0);
    expect(res.interpretation.es.length).toBeGreaterThan(0);
    expect(res.result.en.length).toBeGreaterThan(0);
    expect(res.result.es.length).toBeGreaterThan(0);
  });

  it("routes ternary, cpu, qutrit and algebra statements to the right engine", () => {
    const ternary = okProof(evaluateQuery("prove NEG(NEG(a)) = a"));
    expect(ternary.proof?.method.en).toContain("Exhaustive case analysis");
    expect(ternary.table?.rows).toHaveLength(3);

    const cpu = okProof(evaluateQuery("prove t9 range is -9841 to 9841"));
    expect(cpu.proof?.method.en).toContain("Exhaustive enumeration");
    expect(cpu.lab).toEqual({ lab: "cpu", href: "/cpu" });

    const program = okProof(
      evaluateQuery("prove\nLDI R0, 5\nHALT\nends with R0 = 5"),
    );
    expect(program.proof?.method.en).toBe("Verified by execution");

    const qutrit = okProof(evaluateQuery("prove X3^3 = I"));
    expect(qutrit.proof?.method.en).toContain("Exact matrix arithmetic");
    expect(qutrit.lab).toEqual({ lab: "qutrit", href: "/qutrit" });

    const algebra = okProof(evaluateQuery("prove sum k from 1 to n = n(n+1)/2"));
    expect(algebra.proof?.method.en).toBe("Induction");

    const identity = okProof(evaluateQuery("prove (x+1)^2 = x^2+2x+1"));
    expect(identity.proof?.method.en).toContain("Polynomial");
  });

  it("returns a translated error with hint for unknown proof statements", () => {
    const res = evaluateQuery("prove the moon is cheese");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(["unknown", "unsupported"]).toContain(res.code);
      expect(res.error.en.length).toBeGreaterThan(0);
      expect(res.error.es.length).toBeGreaterThan(0);
      expect(res.error.en).not.toBe(res.error.es);
      expect(res.hint?.en).toContain("prove (x+1)^2 = x^2+2x+1");
      expect(res.hint?.en).toContain("sum k from 1 to n");
      expect(res.hint?.es).toContain("demuestra que");
    }
  });

  it("keeps non-proof queries unchanged", () => {
    const ternary = evaluateQuery("MIN(1, T)");
    expect(ternary.ok).toBe(true);
    if (ternary.ok) {
      expect(ternary.domain).toBe("ternary");
      expect(ternary.result.en).toContain("MIN(1, T) = T");
    }
    const arithmetic = evaluateQuery("2 + 3 * 4");
    expect(arithmetic.ok).toBe(true);
    if (arithmetic.ok) {
      expect(arithmetic.domain).toBe("arithmetic");
      expect(arithmetic.result.en).toBe("14");
    }
    const cpu = evaluateQuery("run JMP 0");
    expect(cpu.ok).toBe(true);
    if (cpu.ok) {
      expect(cpu.domain).toBe("cpu");
      expect(cpu.result.en).toContain("MAX_CYCLES");
    }
  });
});

describe("solveProof qualifiers and conditions", () => {
  it.each([
    "prove (x+1)^2 = x^2+2x+1 for all real x",
    "prove (x+1)^2 = x^2+2x+1 for all x",
    "prove (x+1)^2 = x^2+2x+1 para todo x",
    "prove (x+1)^2 = x^2+2x+1 para todo x real",
    "prove (x+1)^2 = x^2+2x+1 ∀x",
    "demuestra que (x+1)^2 = x^2+2x+1 para todo x real",
  ])("strips trailing qualifier in %s", (query) => {
    const res = okProof(evaluateQuery(query));
    expect(res.proof?.verdict).toBe("proved");
  });

  it("still refutes a false identity with a trailing qualifier", () => {
    const res = okProof(
      evaluateQuery("prove (x+1)^2 = x^2+1 for all real x"),
    );
    expect(res.proof?.verdict).toBe("false");
    expect(res.proof?.counterexample?.en).toContain("x = 1");
  });

  it("states the r != 1 condition for the geometric series", () => {
    const en = okProof(
      evaluateQuery("prove sum r^k from 0 to n = (1-r^(n+1))/(1-r)"),
    );
    expect(en.proof?.verdict).toBe("proved");
    expect(en.result.en).toContain("r ≠ 1");
    expect(en.steps.some((step) => step.title.en === "Condition")).toBe(true);
    expect(en.copyText.length).toBeGreaterThan(0);

    const es = okProof(
      evaluateQuery(
        "demuestra que la suma de r^k desde 0 hasta n = (1-r^(n+1))/(1-r)",
      ),
    );
    expect(es.proof?.verdict).toBe("proved");
    expect(es.result.es).toContain("r ≠ 1");
    expect(es.steps.some((step) => step.title.es === "Condición")).toBe(true);
  });
});

describe("proof examples all compute", () => {
  it("every CALC_PROOF_EXAMPLES chip yields a proof result", () => {
    expect(CALC_PROOF_EXAMPLES.length).toBeGreaterThanOrEqual(6);
    for (const example of CALC_PROOF_EXAMPLES) {
      const res = okProof(evaluateQuery(example.query));
      expect(res.proof?.verdict).toBeDefined();
      expect(example.label.en.length).toBeGreaterThan(0);
      expect(example.label.es.length).toBeGreaterThan(0);
    }
  });
});

describe("proof soundness regressions (P0/P1/P2)", () => {
  function verdictOf(query: string): string | undefined {
    const res = okProof(evaluateQuery(query));
    return res.proof?.verdict;
  }

  it("checks both sides of qutrit and algebra conjunctions", () => {
    expect(verdictOf("prove H3 is unitary and X3^2 = Z3")).toBe("false");
    expect(verdictOf("prove H3 is unitary and 1 = 2")).toBe("false");
    expect(verdictOf("prove H3 is unitary; X3^2 = Z3")).toBe("false");
    expect(verdictOf("prove H3 is unitary and X3^3 = I")).toBe("proved");
  });

  it("handles qutrit unitarity negation correctly", () => {
    expect(verdictOf("prove H3 is not unitary")).toBe("false");
    expect(verdictOf("prove X3 is not unitary")).toBe("false");
    expect(verdictOf("prove X3^2 = I is not true")).toBe("proved");
    expect(verdictOf("prove X3^3 = I is not true")).toBe("false");
  });

  it("honors qutrit state norm claims, gate prefixes and negations", () => {
    expect(verdictOf("prove H3|0> is not normalized")).toBe("false");
    expect(verdictOf("prove H3|0> has norm 2")).toBe("false");
    const conj = okProof(
      evaluateQuery("prove H3|0> is normalized and X3 is not unitary"),
    );
    expect(conj.proof?.verdict).toBe("false");
  });

  it("does not prove trapped or non-halting T9 programs", () => {
    for (const query of [
      "prove\nLDI R0, 5\nPOP R1\nends with R0 = 5",
      "prove\nLDI R0, 0\nJMP 0\nends with R0 = 0",
      "prove\nLDI R0, 5\nends with R0 = 5",
    ]) {
      const res = okProof(evaluateQuery(query));
      expect(res.proof?.verdict).toBe("false");
    }
  });

  it("checks ternary negation claims and rejects unsupported qualifiers", () => {
    expect(verdictOf("prove negation does not flip every trit")).toBe("false");
    const unsupported = evaluateQuery("prove negation flips only some trits");
    expect(unsupported.ok).toBe(false);
    if (!unsupported.ok) expect(unsupported.code).toBe("unsupported");
  });

  it("supports sqrt and rejects arbitrary multi-letter identifiers", () => {
    expect(verdictOf("prove sqrt(4) = 2")).toBe("proved");
    expect(verdictOf("prove 2 = sqrt(4)")).toBe("proved");
    expect(verdictOf("prove sqrt(x^2) = x")).toBe("false");
    const unknown = evaluateQuery("prove FOO(a) = a");
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.code).toBe("unsupported");
  });

  it("states denominator domain conditions for rational identities in EN and ES", () => {
    const en = okProof(evaluateQuery("prove x/x = 1"));
    expect(en.proof?.verdict).toBe("proved");
    expect(`${en.interpretation.en} ${en.result.en}`).toContain("denominators are nonzero");
    const en2 = okProof(evaluateQuery("prove (x^2-1)/(x-1) = x+1"));
    expect(en2.proof?.verdict).toBe("proved");
    expect(`${en2.interpretation.en} ${en2.result.en}`).toContain("denominators are nonzero");
    const es = okProof(evaluateQuery("demuestra que x/x = 1"));
    expect(es.proof?.verdict).toBe("proved");
    expect(`${es.interpretation.es} ${es.result.es}`).toContain("distintos de cero");
  });

  it("proves constant geometric sums without a false ratio condition", () => {
    const res = okProof(evaluateQuery("prove sum 1^k from 0 to n = n+1"));
    expect(res.proof?.verdict).toBe("proved");
    expect(res.result.en).not.toContain("≠ 1");
  });

  it("strips trailing punctuation/domain qualifiers and rejects unknown qualifiers", () => {
    for (const query of [
      "prove (x+1)^2 = x^2+2x+1.",
      "prove (x+1)^2 = x^2+2x+1?",
      "prove (x+1)^2 = x^2+2x+1!",
      "prove (x+1)^2 = x^2+2x+1 where x is real",
      "prove (x+1)^2 = x^2+2x+1 for n >= 1",
    ]) {
      expect(verdictOf(query)).toBe("proved");
    }
    const unknown = evaluateQuery("prove (x+1)^2 = x^2+2x+1 under the sea");
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.code).toBe("unsupported");
  });

  it("suggests solve queries that evaluateQuery accepts in EN and ES", () => {
    const en = okProof(evaluateQuery("prove x^2 + 1 = 0"));
    expect(en.result.en).toContain("use: solve x^2 + 1 = 0");
    expect(en.result.es).toContain("usa: resuelve x^2 + 1 = 0");
    const es = okProof(evaluateQuery("demuestra que 2x + 3 = 7"));
    expect(es.result.en).toContain("use: solve 2x + 3 = 7");
    expect(es.result.es).toContain("usa: resuelve 2x + 3 = 7");
    for (const query of ["solve x^2 + 1 = 0", "resuelve x^2 + 1 = 0", "solve 2x + 3 = 7", "resuelve 2x + 3 = 7"]) {
      const res = evaluateQuery(query);
      expect(res.ok, query).toBe(true);
      if (res.ok) expect(res.domain).toBe("algebra");
    }
    const linear = evaluateQuery("resuelve 2x + 3 = 7");
    expect(linear.ok).toBe(true);
    if (linear.ok) expect(linear.result.es).toBe("x = 2");
  });

  it("checks chained equalities and algebra conjunctions", () => {
    expect(verdictOf("prove x+1 = 1+x = x+1")).toBe("proved");
    expect(verdictOf("prove x+1 = 1+x and x*0 = 0")).toBe("proved");
    expect(
      verdictOf(
        "prove (x+1)^2 = x^2+2x+1 and (a+b)(a-b) = a^2-b^2",
      ),
    ).toBe("proved");
    expect(verdictOf("prove x+1 = 1+x and 1 = 2")).toBe("false");
  });
});
