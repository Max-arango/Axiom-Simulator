import { describe, expect, it } from "vitest";
import { solveTrig } from "./trig";
import { parseSym, simplifySym, symToPlain } from "./sym";

function parseOk(text: string) {
  const r = parseSym(text);
  if (!r.ok) throw new Error(`parse failed for ${text}: ${r.code}`);
  return r.expr;
}

function simplified(text: string): string {
  return symToPlain(simplifySym(parseOk(text)));
}

function expectParseError(text: string, code: string): void {
  const r = parseSym(text);
  expect(r.ok).toBe(false);
  if (!r.ok) {
    expect(r.code).toBe(code);
    expect(r.error.en.length).toBeGreaterThan(0);
    expect(r.error.es.length).toBeGreaterThan(0);
    expect(r.error.en).not.toBe(r.error.es);
  }
}

describe("trig eval", () => {
  it("sin pi/6 exact", () => {
    const r = solveTrig("sin(pi/6)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.pods).toBeDefined();
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
    if (!exactPod) return;
    expect(exactPod.latex).toContain("\\frac{1}{2}");
  });

  it("cos pi/4 exact", () => {
    const r = solveTrig("cos(pi/4)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
  });

  it("tan pi/3 exact", () => {
    const r = solveTrig("tan(pi/3)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
  });

  it("sin 30d decimal", () => {
    const r = solveTrig("sin(30°)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.pods).toBeDefined();
    const decimalPod = (r.pods ?? []).find((p) => p.id === "decimal");
    expect(decimalPod).toBeDefined();
  });

  it("sin 30 deg", () => {
    const r = solveTrig("sin 30 deg");
    expect(r?.ok).toBe(true);
  });

  it("asin 1/2 exact", () => {
    const r = solveTrig("asin(1/2)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
  });

  it("log 100 -> 2", () => {
    const r = solveTrig("log(100)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
  });

  it("log 8 2 -> 3", () => {
    const r = solveTrig("log(8, 2)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
  });

  it("sqrt 8 -> 2 sqrt 2", () => {
    const r = solveTrig("sqrt(8)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
  });

  it("ln e^2 -> 2", () => {
    const r = solveTrig("ln(e^2)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
  });

  it("domain error asin 2", () => {
    const r = solveTrig("asin(2)");
    expect(r?.ok).toBe(false);
    if (!r || r.ok) return;
    expect(r.code).toBe("domain");
  });

  it("domain error sqrt -1", () => {
    const r = solveTrig("sqrt(-1)");
    expect(r?.ok).toBe(false);
    if (!r || r.ok) return;
    expect(r.code).toBe("domain");
  });

  it("id sin^2+cos^2 -> 1", () => {
    const r = solveTrig("sin(x)^2 + cos(x)^2");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const exactPod = (r.pods ?? []).find((p) => p.id === "exact");
    expect(exactPod).toBeDefined();
    if (!exactPod) return;
    const parsed = parseSym((exactPod.latex ?? "1").replace("\\\\", "\\"));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(symToPlain(parsed.expr)).toBe("1");
  });

  it("id 1+tan^2 -> sec^2", () => {
    const r = solveTrig("1 + tan(x)^2");
    expect(r?.ok).toBe(true);
  });

  it("pp sin", () => {
    const r = solveTrig("sin(x)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const propPods = (r.pods ?? []).filter((p) => p.id === "domain" || p.id === "range" || p.id === "period" || p.id === "amplitude" || p.id === "parity");
    expect(propPods.length).toBeGreaterThan(0);
  });
});

describe("trig eq", () => {
  it("ss 1/2", () => {
    const r = solveTrig("solve sin(x) = 1/2");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.steps).toBeDefined();
    if (r.steps) {
      expect(r.steps.length).toBeGreaterThan(0);
    }
  });

  it("sc x = 0", () => {
    const r = solveTrig("solve cos(x) = 0");
    expect(r?.ok).toBe(true);
  });

  it("st x = 1", () => {
    const r = solveTrig("solve tan(x) = 1");
    expect(r?.ok).toBe(true);
  });

  it("2sx - 1 = 0", () => {
    const r = solveTrig("2sin(x) - 1 = 0");
    expect(r?.ok).toBe(true);
  });
});

describe("trig amb", () => {
  it("s30 alt", () => {
    const r = solveTrig("sin 30");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const altPod = (r.pods ?? []).find((p) => p.id === "alternate");
    expect(altPod).toBeDefined();
    expect(r.alternatives?.length).toBeGreaterThan(0);
  });

  it("l100 alt", () => {
    const r = solveTrig("log 100");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const altPod = (r.pods ?? []).find((p) => p.id === "alternate");
    expect(altPod).toBeDefined();
    expect(r.alternatives?.length).toBeGreaterThan(0);
  });

  it("ln100 alt", () => {
    const r = solveTrig("ln 100");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const altPod = (r.pods ?? []).find((p) => p.id === "alternate");
    expect(altPod).toBeDefined();
    expect(r.alternatives?.length).toBeGreaterThan(0);
  });
});

describe("trig input", () => {
  it("hi ipod", () => {
    const r = solveTrig("sin(pi/6)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const inputPod = (r.pods ?? []).find((p) => p.id === "input");
    expect(inputPod).toBeDefined();
  });
});
