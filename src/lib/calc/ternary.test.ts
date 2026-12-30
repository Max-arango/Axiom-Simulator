import { describe, expect, it } from "vitest";
import { decodeSharePayload, readShareFragment } from "@/lib/share-url";
import { z } from "@/lib/schema";
import {
  balancedToDecimal,
  simulate,
  truthTableFor,
  validate,
} from "@/lib/ternary";
import { parseCircuit } from "@/lib/ternary/persist";
import { decodeTernaryShareFragment } from "@/lib/ternary/share-state";
import { CALC_LIMITS, type CalcResult, type CalcSuccess } from "./types";
import { solveTernary } from "./ternary";

const shareSchema = z
  .object({ version: z.unknown().optional(), circuit: z.unknown().optional() })
  .passthrough();

function ok(res: CalcResult | null): CalcSuccess {
  expect(res).not.toBeNull();
  expect(res!.ok).toBe(true);
  return res as CalcSuccess;
}

function expectBilingual(res: CalcResult | null): void {
  expect(res).not.toBeNull();
  if (res!.ok) {
    expect(res!.interpretation.en.length).toBeGreaterThan(0);
    expect(res!.interpretation.es.length).toBeGreaterThan(0);
    expect(res!.result.en.length).toBeGreaterThan(0);
    expect(res!.result.es.length).toBeGreaterThan(0);
    expect(res!.steps.length).toBeLessThanOrEqual(CALC_LIMITS.maxSteps);
    for (const step of res!.steps) {
      expect(step.title.en.length).toBeGreaterThan(0);
      expect(step.title.es.length).toBeGreaterThan(0);
    }
  } else {
    expect(res!.error.en.length).toBeGreaterThan(0);
    expect(res!.error.es.length).toBeGreaterThan(0);
    expect(res!.error.en).not.toBe(res!.error.es);
  }
}

function roundTripGateLink(href: string, expectedOutput: number): void {
  expect(href).toMatch(/^\/ternary#s=v1b\./);
  const fragment = readShareFragment(href.slice(href.indexOf("#")));
  expect(fragment).not.toBeNull();
  const decoded = decodeSharePayload(fragment!, { lab: "ternary", schema: shareSchema });
  expect(decoded.ok).toBe(true);
  if (!decoded.ok) return;
  const parsed = parseCircuit(decoded.data);
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) return;
  expect(validate(parsed.circuit).ok).toBe(true);
  expect(decodeTernaryShareFragment(fragment!).notice).toEqual({ kind: "loaded" });
  const { values } = simulate(parsed.circuit);
  expect(values.o).toBe(expectedOutput);
}

describe("solveTernary: conversion", () => {
  it("converts negative decimal to balanced ternary with expansion", () => {
    for (const q of [
      "-5 to balanced ternary",
      "-5 a ternario balanceado",
      "-5 en ternario",
      "decimal -5 to ternary",
      "to ternary -5",
    ]) {
      const res = ok(solveTernary(q));
      expectBilingual(res);
      expect(res.domain).toBe("ternary");
      expect(res.result.en).toContain("T11");
      expect(res.result.en).toContain("-++");
      expect(res.result.en).toContain("-5");
      expect(res.table?.rows).toHaveLength(3);
      expect(res.lab).toEqual({ lab: "ternary", href: "/ternary" });
    }
  });

  it("handles zero, positive balanced and unbalanced conversions", () => {
    const zero = ok(solveTernary("0 to balanced ternary"));
    expect(zero.result.en).toContain("= 0");
    expect(zero.steps.length).toBeGreaterThan(1);

    const bal = ok(solveTernary("10 to balanced ternary"));
    expect(bal.result.en).toContain("101");

    const unbal = ok(solveTernary("13 to unbalanced ternary"));
    expect(unbal.result.en).toContain("111");
    expect(unbal.result.es).toContain("desbalanceado");
    expect(ok(solveTernary("13 a ternario desbalanceado")).result.en).toContain("111");
  });

  it("rejects negative unbalanced ternary with EN/ES error", () => {
    const res = solveTernary("-5 to unbalanced ternary");
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    expect(res!.ok).toBe(false);
    if (!res!.ok) {
      expect(res!.error.en).toMatch(/unsigned|negative/i);
      expect(res!.error.es).toMatch(/negativos|signo/i);
    }
  });

  it("enforces numeric limit with EN/ES error", () => {
    const res = solveTernary("1000000000001 to balanced ternary");
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (!res!.ok) expect(res!.code).toBe("limit");
  });

  it("converts balanced and unbalanced literals to decimal", () => {
    for (const q of ["1T0 to decimal", "1T0 a decimal", "ternary 1T0", "balanced 1T0", "+-0 to decimal", "balanced +-0", "1T0"]) {
      const res = ok(solveTernary(q));
      expectBilingual(res);
      expect(res.result.en).toContain("1T0");
      expect(res.result.en).toContain("6");
      expect(res.table?.rows).toHaveLength(3);
      expect(res.lab?.href).toBe("/ternary");
    }
    expect(ok(solveTernary("T to decimal")).result.en).toContain("-1");
    expect(ok(solveTernary("unbalanced 112")).result.en).toContain("14");
    expect(solveTernary("+-0")).toBeNull();
  });
});

describe("solveTernary: arithmetic", () => {
  it("adds, subtracts and multiplies with carry steps", () => {
    const add = ok(solveTernary("1T0 + 11"));
    expectBilingual(add);
    expect(add.result.en).toContain("101");
    expect(add.result.en).toContain("10");
    expect(add.table?.rows.length).toBeGreaterThan(0);
    expect(add.steps.some((s) => s.mono?.includes("carry"))).toBe(true);

    const sub = ok(solveTernary("1T0 - 1T"));
    expectBilingual(sub);
    expect(sub.result.en).toContain("11");
    expect(sub.result.en).toContain("4");

    const mul = ok(solveTernary("1T * 1T"));
    expectBilingual(mul);
    expect(mul.result.en).toContain("11");
    expect(mul.result.en).toContain("4");

    expect(ok(solveTernary("ternary 1T0 + 11")).result.en).toContain("101");
  });
});

describe("solveTernary: gates and truth tables", () => {
  it("evaluates gates and round-trips every lab circuit link", () => {
    const cases: [string, string, number][] = [
      ["MIN(1, T)", "MIN", -1],
      ["max(1,-1)", "MAX", 1],
      ["AND(1, 0)", "AND", 0],
      ["OR(T, 1)", "OR", 1],
      ["NOT T", "NOT", 1],
      ["neg T", "NOT", 1],
      ["STI T", "NOT", 1],
      ["PTI 1", "PTI", 0],
      ["NTI T", "NTI", 0],
      ["XOR(1, 1)", "XOR", -1],
      ["XNOR(1, T)", "XNOR", -1],
      ["NAND(1, 1)", "NAND", -1],
      ["NOR(T, 0)", "NOR", 0],
      ["SUM(1, 1)", "SUM", -1],
      ["CARRY(1, 1)", "CARRY", 1],
      ["COMPARE(T, 1)", "COMPARE", -1],
    ];
    for (const [q, gate, expected] of cases) {
      const res = ok(solveTernary(q));
      expectBilingual(res);
      expect(res.result.en).toContain(String(expected === -1 ? "T" : expected));
      if (["NOT", "PTI", "NTI"].includes(gate)) continue;
      expect(res.lab).toBeDefined();
      if (gate === "MIN" || gate === "MAX" || gate === "NOT" || gate === "SUM") {
        roundTripGateLink(res.lab!.href, expected);
      }
    }
  });

  it("links plain /ternary for CONSENSUS", () => {
    const res = ok(solveTernary("consensus(1, T)"));
    expectBilingual(res);
    expect(res.result.en).toContain("= 0");
    expect(res.lab?.href).toBe("/ternary");
    const tt = ok(solveTernary("tabla de verdad de consensus"));
    expect(tt.table?.rows).toHaveLength(9);
    expect(tt.lab?.href).toBe("/ternary");
  });

  it("builds full truth tables matching the lab gates", () => {
    const unary = ok(solveTernary("truth table NOT"));
    expectBilingual(unary);
    expect(unary.table?.rows).toEqual(truthTableFor("balanced", "NOT").map((r) => [r.inputs[0] === -1 ? "T" : String(r.inputs[0]), r.output === -1 ? "T" : String(r.output)]));
    roundTripGateLink(unary.lab!.href, 0);

    const binary = ok(solveTernary("truth table MIN"));
    expectBilingual(binary);
    expect(binary.table?.rows).toHaveLength(9);
    expect(binary.table?.rows[0]).toEqual(["T", "T", "T"]);
    roundTripGateLink(binary.lab!.href, 0);
  });

  it("accepts reversed truth-table order", () => {
    for (const q of ["consensus truth table", "MIN truth table", "NOT truth table"]) {
      const res = ok(solveTernary(q));
      expectBilingual(res);
      expect(res.table?.rows.length).toBeGreaterThan(0);
    }
  });

  it("reports EN/ES errors for unknown gates, bad arity and bad trits", () => {
    for (const q of ["FOO(1, T)", "NOT(1, T)", "MIN(1)", "MIN(1, 2)"]) {
      const res = solveTernary(q);
      expect(res?.ok).toBe(false);
      expectBilingual(res);
    }
  });
});

describe("solveTernary: boundaries", () => {
  it("returns null for non-ternary input and never throws", () => {
    expect(solveTernary("")).toBeNull();
    expect(solveTernary("   ")).toBeNull();
    expect(solveTernary("2 + 2")).toBeNull();
    expect(solveTernary("hello world")).toBeNull();
    expect(solveTernary("@@@")).toBeNull();
    const weird: string[] = [
      "1T0 + +",
      "MIN(",
      "T".repeat(100),
      "-999999999999999999999999999999 to balanced ternary",
      "1T0 + 1T0 + 1T0",
    ];
    for (const q of weird) {
      expect(() => solveTernary(q)).not.toThrow();
      const res = solveTernary(q);
      expect(res).not.toBeNull();
      expectBilingual(res);
    }
  });

  it("round-trips arbitrary balanced encodings", () => {
    for (let n = -40; n <= 40; n++) {
      const res = ok(solveTernary(`${n} to balanced ternary`));
      const digits = res.result.en.split(" = ")[1].split(" ")[0];
      const decoded = ok(solveTernary(`${digits} to decimal`));
      expect(decoded.result.en).toContain(`${digits} = ${n}`);
      expect(balancedToDecimal([...digits].reverse().map((c) => (c === "T" ? -1 : c === "1" ? 1 : 0)))).toBe(n);
    }
  });
});
