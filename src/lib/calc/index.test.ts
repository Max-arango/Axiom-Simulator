// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  CALC_EXAMPLES,
  CALC_LIMITS,
  decodeCalcHash,
  encodeCalcQuery,
  evaluateQuery,
  loadCalcHistory,
  saveCalcHistory,
} from "./index";
import type { CalcDomain, CalcResult, CalcSuccess } from "./types";

function okDomain(r: CalcResult, domain: CalcDomain): asserts r is CalcSuccess {
  if (!r.ok) throw new Error(`Expected ${domain}, got error ${r.code}: ${r.error.en}`);
  expect(r.domain).toBe(domain);
}

describe("evaluateQuery classification", () => {
  const cases: readonly [string, CalcDomain][] = [
    ["2 + 3 * 4", "arithmetic"],
    ["(1/3) + 1/6", "arithmetic"],
    ["2^10", "arithmetic"],
    ["sqrt(2)", "arithmetic"],
    ["solve 2x + 3 = 7", "algebra"],
    ["resolver x^2 - 5x + 6 = 0", "algebra"],
    ["simplify (x+1)^2", "algebra"],
    ["simplifica (x+1)(x-1)", "algebra"],
    ["expand (x+2)^3", "algebra"],
    ["solve x^2 + 1 = 0", "algebra"],
    ["-5 to balanced ternary", "ternary"],
    ["-5 a ternario balanceado", "ternary"],
    ["-5 en ternario", "ternary"],
    ["1T0", "ternary"],
    ["1T0 to decimal", "ternary"],
    ["1T0 + 11", "ternary"],
    ["MIN(1, T)", "ternary"],
    ["neg T", "ternary"],
    ["truth table MIN", "ternary"],
    ["tabla de verdad consensus", "ternary"],
    ["consensus(1, T)", "ternary"],
    ["H3|0>", "qutrit"],
    ["H₃|0⟩", "qutrit"],
    ["X3|1>", "qutrit"],
    ["Z3 H3 |0>", "qutrit"],
    ["normalize (1, 1, 1)", "qutrit"],
    ["55 to t9", "cpu"],
    ["-5 as 9-trit word", "cpu"],
    ["decode t9 000000+0-", "cpu"],
    ["explain LDI", "cpu"],
    ["LDI R1, 10", "cpu"],
    ["ADD R1, R2, R3", "cpu"],
    ["LDI R0, 5\nLDI R1, 3\nADD R0, R0, R1\nHALT", "cpu"],
  ];

  it.each(cases)("routes %s to %s", (query, domain) => {
    const res = evaluateQuery(query);
    okDomain(res, domain);
    expect(res.steps.length).toBeLessThanOrEqual(CALC_LIMITS.maxSteps);
    expect(res.interpretation.en.length).toBeGreaterThan(0);
    expect(res.interpretation.es.length).toBeGreaterThan(0);
    expect(res.result.en.length).toBeGreaterThan(0);
    expect(res.result.es.length).toBeGreaterThan(0);
    expect(res.copyText.length).toBeGreaterThan(0);
  });

  it("every CALC_EXAMPLES entry succeeds with its declared domain", () => {
    expect(CALC_EXAMPLES.length).toBeGreaterThanOrEqual(15);
    const byDomain = new Map<CalcDomain, number>();
    for (const example of CALC_EXAMPLES) {
      const res = evaluateQuery(example.query);
      expect(res.ok, `${example.domain}: ${example.query} -> ${!res.ok ? res.error.en : ""}`).toBe(true);
      okDomain(res, example.domain);
      expect(example.label.en.length).toBeGreaterThan(0);
      expect(example.label.es.length).toBeGreaterThan(0);
      byDomain.set(example.domain, (byDomain.get(example.domain) ?? 0) + 1);
    }
    for (const domain of ["arithmetic", "algebra", "ternary", "qutrit", "cpu"] as const) {
      expect(byDomain.get(domain) ?? 0).toBeGreaterThanOrEqual(3);
    }
  });

  it("lab links from representative queries decode with the lab loaders", () => {
    const cases = ["MIN(1, T)", "H3|0>", "LDI R1, 10", "LDI R0, 5\nHALT"];
    for (const query of cases) {
      const res = evaluateQuery(query);
      expect(res.ok).toBe(true);
      if (res.ok) expect(res.lab?.href.startsWith("/")).toBe(true);
    }
  });
});

describe("evaluateQuery errors and limits", () => {
  it("never throws on bad inputs and returns translated errors", () => {
    const bad: unknown[] = [undefined, null, 42, {}, [], "", "   "];
    for (const input of bad) {
      const res = evaluateQuery(input as string);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("empty");
        expect(res.error.en.length).toBeGreaterThan(0);
        expect(res.error.es.length).toBeGreaterThan(0);
      }
    }
  });

  it("rejects over-limit input before normalize", () => {
    const long = "1+".repeat(CALC_LIMITS.maxInputChars);
    const res = evaluateQuery(long);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("too-long");
      expect(res.query).toBe(long);
      expect(res.error.en).toContain(String(CALC_LIMITS.maxInputChars));
      expect(res.error.es).toContain(String(CALC_LIMITS.maxInputChars));
    }
  });

  it("reports syntax, division-by-zero, limit, and unknown with bilingual hints", () => {
    const div = evaluateQuery("1/0");
    expect(div.ok).toBe(false);
    if (!div.ok) expect(div.code).toBe("division-by-zero");

    const nest = evaluateQuery("(".repeat(CALC_LIMITS.maxDepth + 5) + "1" + ")".repeat(CALC_LIMITS.maxDepth + 5));
    expect(nest.ok).toBe(false);
    if (!nest.ok) expect(["limit", "syntax"]).toContain(nest.code);

    for (const q of ["hello world", "<script>alert(1)</script>", "(((", "???"]) {
      const res = evaluateQuery(q);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.en.length).toBeGreaterThan(0);
        expect(res.error.es.length).toBeGreaterThan(0);
        if (res.hint) {
          expect(res.hint.en).toContain("2 + 3 * 4");
          expect(res.hint.es).toContain("2 + 3 * 4");
        }
      }
    }
  });

  it("treats plain prose as unknown with hint, but keeps math syntax errors", () => {
    const prose = evaluateQuery("hello world");
    expect(prose.ok).toBe(false);
    if (!prose.ok) {
      expect(prose.code).toBe("unknown");
      expect(prose.error.en).toContain("understand");
      expect(prose.hint?.en).toContain("2 + 3 * 4");
    }

    for (const q of ["2 +", "((("]) {
      const res = evaluateQuery(q);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe("syntax");
        expect(res.code).not.toBe("unknown");
      }
    }
  });

  it("is deterministic for identical queries", () => {
    const queries = ["2 + 3 * 4", "solve x^2 + 1 = 0", "MIN(1, T)", "H3|0>", "55 to t9"];
    for (const q of queries) {
      expect(evaluateQuery(q)).toEqual(evaluateQuery(q));
    }
  });
});

describe("share #q= round trip", () => {
  it("encodes and decodes queries including newlines and unicode", () => {
    const queries = ["2 + 3 * 4", "H₃|0⟩", "LDI R0, 5\nHALT", "a&b=c#d"];
    for (const q of queries) {
      const hash = encodeCalcQuery(q);
      expect(hash.startsWith("#q=")).toBe(true);
      expect(decodeCalcHash(hash)).toBe(q);
      expect(decodeCalcHash(hash + "&extra=1")).toBe(q);
      expect(decodeCalcHash("foo=1&" + hash.slice(1))).toBe(q);
    }
  });

  it("handles absent, empty, malformed, and oversized hashes", () => {
    expect(decodeCalcHash("")).toBeNull();
    expect(decodeCalcHash("#other=1")).toBeNull();
    expect(decodeCalcHash("#q=")).toBeNull();
    expect(decodeCalcHash("#q=%E0%A4%A")).toBeNull();
    const long = "1+".repeat(CALC_LIMITS.maxInputChars + 10);
    expect(decodeCalcHash("#q=" + encodeURIComponent(long))?.length).toBeLessThanOrEqual(
      CALC_LIMITS.maxInputChars,
    );
    expect(encodeCalcQuery(long)).toBe("");
  });
});

describe("history persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("round trips validated strings with cap", () => {
    const items = Array.from({ length: CALC_LIMITS.maxHistory + 5 }, (_, i) => `query ${i}`);
    saveCalcHistory(items);
    expect(loadCalcHistory()).toEqual(items.slice(0, CALC_LIMITS.maxHistory));
    expect(loadCalcHistory().length).toBe(CALC_LIMITS.maxHistory);
  });

  it("ignores corrupt, non-array, and non-string storage", () => {
    window.localStorage.setItem("axiom-calc-history", "{bad");
    expect(loadCalcHistory()).toEqual([]);
    window.localStorage.setItem("axiom-calc-history", '{"a":1}');
    expect(loadCalcHistory()).toEqual([]);
    window.localStorage.setItem("axiom-calc-history", '["a", 3, null, "", "b", "a"]');
    expect(loadCalcHistory()).toEqual(["a", "b"]);
  });
});
