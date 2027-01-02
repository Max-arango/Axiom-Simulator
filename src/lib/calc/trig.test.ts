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

function podById(result: ReturnType<typeof solveTrig>, id: string) {
  if (!result || !result.ok) return undefined;
  return (result.pods ?? []).find((p) => p.id === id);
}

function resultText(result: ReturnType<typeof solveTrig>): string {
  if (!result || !result.ok) return "";
  return result.result.en;
}

describe("trig exact symbolic evaluation", () => {
  it("ln(e^2) exact 2", () => {
    const r = solveTrig("ln(e^2)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toBe("2");
    expect(podById(r, "exact")?.mono).toBe("2");
    expect(podById(r, "decimal")?.mono).toBe("2.000000000000");
    expect(r.steps.length).toBeGreaterThan(0);
  });

  it("sqrt(8) exact 2*sqrt(2)", () => {
    const r = solveTrig("sqrt(8)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toBe("2*sqrt(2)");
    expect(podById(r, "exact")?.mono).toBe("2*sqrt(2)");
    expect(podById(r, "exact")?.latex).toContain("\\sqrt{2}");
    expect(podById(r, "decimal")?.mono).toBe("2.828427124746");
  });

  it("asin(1/2) exact pi/6", () => {
    const r = solveTrig("asin(1/2)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toBe("pi/6");
    expect(podById(r, "exact")?.mono).toBe("pi/6");
    expect(podById(r, "exact")?.latex).toBe("\\frac{\\pi}{6}");
    expect(podById(r, "decimal")?.mono).toBe("0.523598775598");
  });

  it("sanity evaluations are exact", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["sin(pi/6)", "1/2"],
      ["cos(pi/4)", "sqrt(2)/2"],
      ["tan(60 deg)", "sqrt(3)"],
      ["ln(e^2)", "2"],
      ["log(100)", "2"],
      ["log(8, 2)", "3"],
      ["log_2(8)", "3"],
      ["sqrt(8)", "2*sqrt(2)"],
      ["asin(1/2)", "pi/6"],
      ["atan2(1, 1)", "pi/4"],
      ["cos(pi)", "-1"],
      ["root(27, 3)", "3"],
      ["cbrt(27)", "3"],
      ["sin(30°)", "1/2"],
      ["sin(30 deg)", "1/2"],
      ["sin(30 grados)", "1/2"],
    ];
    for (const [query, expected] of cases) {
      const r = solveTrig(query);
      expect(r?.ok, query).toBe(true);
      expect(resultText(r), query).toBe(expected);
      expect(podById(r, "exact")?.mono, query).toBe(expected);
    }
  });

  it("decimal pod for exact 1/2", () => {
    const r = solveTrig("sin(pi/6)");
    expect(podById(r, "decimal")?.mono).toBe("0.500000000000");
    expect(r?.ok && r.steps.length > 0).toBe(true);
  });

  it("domain errors include ln(0)", () => {
    for (const query of ["asin(2)", "sqrt(-1)", "ln(0)"]) {
      const r = solveTrig(query);
      expect(r?.ok, query).toBe(false);
      if (r && !r.ok) {
        expect(r.code).toBe("domain");
        expect(r.error.en.length).toBeGreaterThan(0);
        expect(r.error.es.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("trig identities and properties", () => {
  it("simplify identities exactly", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["simplify sin(x)^2 + cos(x)^2", "1"],
      ["simplify 1 + tan(x)^2", "sec(x)^2"],
      ["simplify cosh(x)^2 - sinh(x)^2", "1"],
    ];
    for (const [query, expected] of cases) {
      const r = solveTrig(query);
      expect(r?.ok, query).toBe(true);
      expect(resultText(r), query).toBe(expected);
      expect(podById(r, "exact")?.mono, query).toBe(expected);
      expect(r?.ok && r.steps.length > 0).toBe(true);
    }
  });

  it("sin(x) function properties pods", () => {
    const r = solveTrig("sin(x)");
    expect(r?.ok).toBe(true);
    expect(podById(r, "domain")?.text?.en).toBe("All real numbers");
    expect(podById(r, "range")?.text?.en).toBe("[-1, 1]");
    expect(podById(r, "period")?.text?.en).toBe("2π");
    expect(podById(r, "amplitude")?.text?.en).toBe("1");
    expect(podById(r, "parity")?.text?.en).toContain("Odd");
    expect(podById(r, "plot")?.plot).toBeDefined();
  });

  it("cos(2x) function properties", () => {
    const r = solveTrig("cos(2x)");
    expect(r?.ok).toBe(true);
    expect(podById(r, "period")?.text?.en).toBe("π");
    expect(podById(r, "amplitude")?.text?.en).toBe("1");
    expect(podById(r, "parity")?.text?.en).toContain("Even");
  });

  it("3sin(2x)+1 function properties", () => {
    const r = solveTrig("3sin(2x)+1");
    expect(r?.ok).toBe(true);
    expect(podById(r, "period")?.text?.en).toBe("π");
    expect(podById(r, "amplitude")?.text?.en).toBe("3");
    expect(podById(r, "range")?.text?.en).toBe("[-2, 4]");
    expect(podById(r, "parity")?.text?.en).toContain("Neither");
  });

  it("tan(x) function properties", () => {
    const r = solveTrig("tan(x)");
    expect(r?.ok).toBe(true);
    expect(podById(r, "period")?.text?.en).toBe("π");
    expect(podById(r, "domain")?.text?.en).toContain("π/2");
    expect(podById(r, "parity")?.text?.en).toContain("Odd");
    expect(podById(r, "amplitude")).toBeUndefined();
  });
});

describe("trig equations general solutions", () => {
  it("solve sin(x) = 1/2", () => {
    const r = solveTrig("solve sin(x) = 1/2");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toContain("π/6");
    expect(r.result.en).toContain("5π/6");
    expect(r.result.en).toContain("2πk");
    expect(r.result.en).toContain("ℤ");
    expect(podById(r, "exact")?.mono).toContain("x = pi/6 + 2*pi*k");
    expect(podById(r, "exact")?.mono).toContain("x = 5*pi/6 + 2*pi*k");
    expect(r.result.en).not.toContain("0.5236");
    expect(r.steps.length).toBeGreaterThan(0);
    expect(podById(r, "solutions")?.plot).toBeUndefined();
  });

  it("solve cos(x) = 0", () => {
    const r = solveTrig("solve cos(x) = 0");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toBe("x = π/2 + πk, k ∈ ℤ");
    expect(podById(r, "exact")?.mono).toBe("x = pi/2 + pi*k, k in Z");
    expect(r.result.en).not.toContain("0.0000");
    expect(r.steps.length).toBeGreaterThan(0);
  });

  it("solve tan(x) = 1", () => {
    const r = solveTrig("solve tan(x) = 1");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toBe("x = π/4 + πk, k ∈ ℤ");
    expect(podById(r, "exact")?.mono).toBe("x = pi/4 + pi*k, k in Z");
    expect(r.result.en).not.toContain("1.5708");
    expect(r.steps.length).toBeGreaterThan(0);
  });

  it("does not duplicate the general solution in a second pod", () => {
    const r = solveTrig("solve tan(x) = 1");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect((r.pods ?? []).map((pod) => pod.id)).toEqual(["input", "exact"]);
    expect(podById(r, "solutions")).toBeUndefined();
    expect(podById(r, "exact")?.text).toBeUndefined();
    expect(podById(r, "exact")?.latex).toBeDefined();
    expect(podById(r, "exact")?.mono).toBeDefined();
  });

  it("solve 2sin(x) - 1 = 0 and bare equation", () => {
    for (const query of ["solve 2sin(x) - 1 = 0", "2sin(x) - 1 = 0"]) {
      const r = solveTrig(query);
      expect(r?.ok, query).toBe(true);
      if (!r || !r.ok) continue;
      expect(r.result.en).toContain("π/6");
      expect(r.result.en).toContain("5π/6");
      expect(r.steps.length).toBeGreaterThan(0);
    }
  });

  it("solve sin(x) = 0", () => {
    const r = solveTrig("solve sin(x) = 0");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toContain("πk");
  });
});

describe("trig undefined, radians default and alternatives", () => {
  it("tan(pi/2) is undefined", () => {
    const r = solveTrig("tan(pi/2)");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toBe("Undefined");
    expect(r.copyText).toBe("undefined");
    expect(r.result.en).not.toContain("1633");
    expect(r.steps.length).toBeGreaterThan(0);
  });

  it("sin 30 defaults to radians with degrees alternative", () => {
    const r = solveTrig("sin 30");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toBe("-0.988031624093");
    expect(podById(r, "alternate")).toBeDefined();
    const alts = r.alternatives ?? [];
    expect(alts.length).toBeGreaterThan(0);
    expect(alts.some((a) => a.query.includes("deg"))).toBe(true);
    expect(alts.some((a) => a.label.en.toLowerCase().includes("degrees"))).toBe(true);
  });

  it("log 100 defaults to log10 with ln alternative", () => {
    const r = solveTrig("log 100");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.result.en).toBe("2");
    expect(podById(r, "alternate")).toBeDefined();
    const alts = r.alternatives ?? [];
    expect(alts.some((a) => a.query.startsWith("ln("))).toBe(true);
  });

  it("tan 1 defaults to radians with degrees alternative", () => {
    const r = solveTrig("tan 1");
    expect(r?.ok).toBe(true);
    if (!r || !r.ok) return;
    const alts = r.alternatives ?? [];
    expect(alts.some((a) => a.query.includes("deg"))).toBe(true);
  });
});
