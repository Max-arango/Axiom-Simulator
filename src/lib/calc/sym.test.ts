import { describe, expect, it } from "vitest";
import { CALC_LIMITS } from "./types";
import {
  containsCall,
  countNodes,
  degreesToRadians,
  evalSym,
  exactTrig,
  freeVars,
  parseSym,
  simplifySym,
  substitute,
  symAdd,
  symCall,
  symConst,
  symDepth,
  symDiv,
  symMul,
  symNeg,
  symNum,
  symPow,
  symToLatex,
  symToPlain,
  symVar,
  type Sym,
} from "./sym";

function parseOk(text: string): Sym {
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

describe("sym parsing", () => {
  it("respects precedence and associativity", () => {
    expect(evalSym(parseOk("1 + 2 * 3"))).toBe(7);
    expect(evalSym(parseOk("(1 + 2) * 3"))).toBe(9);
    expect(evalSym(parseOk("2^3^2"))).toBe(512);
    expect(evalSym(parseOk("-2^2"))).toBe(-4);
    expect(evalSym(parseOk("8 / 2 / 2"))).toBe(2);
    expect(evalSym(parseOk("2^-3"))).toBe(0.125);
    expect(evalSym(parseOk("2 * 3 + 4 * 5"))).toBe(26);
  });

  it("supports implicit multiplication", () => {
    expect(evalSym(parseOk("2x"), { x: 3 })).toBe(6);
    expect(evalSym(parseOk("3sin(x)"), { x: Math.PI / 2 })).toBeCloseTo(3, 10);
    expect(evalSym(parseOk("2pi"))).toBeCloseTo(2 * Math.PI, 12);
    expect(evalSym(parseOk("2(3 + 4)"))).toBe(14);
    expect(evalSym(parseOk("(x + 1)(x - 1)"), { x: 5 })).toBe(24);
    expect(evalSym(parseOk("2√3"))).toBeCloseTo(2 * Math.sqrt(3), 12);
    expect(symToPlain(parseOk("2x"))).toBe("2*x");
  });

  it("supports unicode symbols and postfix degrees", () => {
    expect(symToPlain(parseOk("π"))).toBe("pi");
    expect(evalSym(parseOk("2·x"), { x: 4 })).toBe(8);
    expect(evalSym(parseOk("6×2"))).toBe(12);
    expect(evalSym(parseOk("6÷2"))).toBe(3);
    expect(evalSym(parseOk("1−2"))).toBe(-1);
    expect(evalSym(parseOk("x²"), { x: 5 })).toBe(25);
    expect(evalSym(parseOk("x³"), { x: 3 })).toBe(27);
    expect(evalSym(parseOk("√8"))).toBeCloseTo(Math.sqrt(8), 12);
    expect(evalSym(parseOk("sin(30°)"))).toBeCloseTo(0.5, 12);
    expect(evalSym(parseOk("sin 30 deg"))).toBeCloseTo(0.5, 12);
    expect(evalSym(parseOk("sin(30 grados)"))).toBeCloseTo(0.5, 12);
    expect(containsCall(parseOk("30°"), "deg")).toBe(true);
    expect(symToPlain(degreesToRadians(parseOk("30°")))).toBe("pi/6");
  });

  it("supports logarithms with bases", () => {
    expect(evalSym(parseOk("log(100)"))).toBeCloseTo(2, 12);
    expect(evalSym(parseOk("log(8, 2)"))).toBeCloseTo(3, 12);
    expect(evalSym(parseOk("log_2(8)"))).toBeCloseTo(3, 12);
    expect(evalSym(parseOk("ln(e^2)"))).toBeCloseTo(2, 12);
    expect(symToPlain(parseOk("log_2(8)"))).toBe("log_2(8)");
  });

  it("supports sin^2(x) notation", () => {
    expect(simplified("sin^2(x) + cos^2(x)")).toBe("1");
  });
});

describe("sym exact special trig values", () => {
  it("returns exact values for common angles", () => {
    expect(symToPlain(exactTrig("sin", parseOk("pi/6")) as Sym)).toBe("1/2");
    expect(symToPlain(exactTrig("cos", parseOk("pi/4")) as Sym)).toBe("sqrt(2)/2");
    expect(symToPlain(exactTrig("tan", parseOk("pi/3")) as Sym)).toBe("sqrt(3)");
    expect(symToPlain(exactTrig("sin", parseOk("30°")) as Sym)).toBe("1/2");
    expect(symToPlain(exactTrig("cos", parseOk("pi/3")) as Sym)).toBe("1/2");
    expect(symToPlain(exactTrig("tan", parseOk("pi/4")) as Sym)).toBe("1");
    expect(symToPlain(exactTrig("sin", parseOk("pi/2")) as Sym)).toBe("1");
    expect(symToPlain(exactTrig("cos", parseOk("pi")) as Sym)).toBe("-1");
    expect(symToPlain(exactTrig("sin", parseOk("5pi/6")) as Sym)).toBe("1/2");
    expect(symToPlain(exactTrig("tan", parseOk("pi/6")) as Sym)).toBe("sqrt(3)/3");
  });

  it("returns null for non-special or undefined angles", () => {
    expect(exactTrig("sin", parseOk("1"))).toBeNull();
    expect(exactTrig("sin", parseOk("pi/7"))).toBeNull();
    expect(exactTrig("tan", parseOk("pi/2"))).toBeNull();
    expect(exactTrig("cos", parseOk("x"))).toBeNull();
  });

  it("covers denominators 1,2,3,4,5,6,8,10,12 numerically", () => {
    const angles = [
      "0",
      "pi/12",
      "pi/10",
      "pi/8",
      "pi/6",
      "pi/5",
      "pi/4",
      "3pi/10",
      "pi/3",
      "3pi/8",
      "2pi/5",
      "5pi/12",
      "pi/2",
      "7pi/12",
      "7pi/10",
      "7pi/8",
      "5pi/6",
      "4pi/5",
      "3pi/4",
      "5pi/6",
      "7pi/6",
      "-pi/6",
      "pi",
      "3pi/2",
    ];
    for (const angle of angles) {
      const arg = parseOk(angle);
      const numeric = evalSym(parseOk(`sin(${angle})`));
      const sinExact = exactTrig("sin", arg);
      expect(sinExact).not.toBeNull();
      if (sinExact !== null) expect(evalSym(sinExact)).toBeCloseTo(numeric, 10);

      const cosNumeric = evalSym(parseOk(`cos(${angle})`));
      const cosExact = exactTrig("cos", arg);
      expect(cosExact).not.toBeNull();
      if (cosExact !== null) expect(evalSym(cosExact)).toBeCloseTo(cosNumeric, 10);

      if (Math.abs(Math.cos(evalSym(arg))) > 1e-9) {
        const tanNumeric = evalSym(parseOk(`tan(${angle})`));
        const tanExact = exactTrig("tan", arg);
        expect(tanExact).not.toBeNull();
        if (tanExact !== null) expect(evalSym(tanExact)).toBeCloseTo(tanNumeric, 9);
      }
    }
  });

  it("evaluates exact trig through simplifySym", () => {
    expect(simplified("sin(pi/6)")).toBe("1/2");
    expect(simplified("cos(pi/4)")).toBe("sqrt(2)/2");
    expect(simplified("tan(pi/3)")).toBe("sqrt(3)");
    expect(simplified("sin(30°)")).toBe("1/2");
    expect(simplified("sin(30 deg)")).toBe("1/2");
  });
});

describe("sym simplifier", () => {
  it("simplifies trig and hyperbolic identities", () => {
    expect(simplified("sin(x)^2 + cos(x)^2")).toBe("1");
    expect(simplified("1 + tan(x)^2")).toBe("sec(x)^2");
    expect(simplified("tan(x)^2 + 1")).toBe("sec(x)^2");
    expect(simplified("cosh(x)^2 - sinh(x)^2")).toBe("1");
    expect(simplified("sin(x)^2 + cos(x)^2 + x")).toBe("x + 1");
  });

  it("folds rationals and combines like terms", () => {
    expect(simplified("1/3 + 1/6")).toBe("1/2");
    expect(simplified("2/3 * 3/4")).toBe("1/2");
    expect(simplified("x + x")).toBe("2*x");
    expect(simplified("2x + 3x")).toBe("5*x");
    expect(simplified("x - x")).toBe("0");
    expect(simplified("1 + 2 + x")).toBe("x + 3");
    expect(simplified("x*x")).toBe("x^2");
    expect(simplified("(2 + 3)^2")).toBe("25");
  });

  it("simplifies square roots exactly", () => {
    expect(simplified("sqrt(8)")).toBe("2*sqrt(2)");
    expect(simplified("sqrt(4/9)")).toBe("2/3");
    expect(simplified("sqrt(12)")).toBe("2*sqrt(3)");
    expect(simplified("sqrt(2/3)")).toBe("sqrt(6)/3");
    expect(simplified("sqrt(-1)")).toBe("sqrt(-1)");
  });

  it("evaluates exact roots and logs", () => {
    expect(simplified("cbrt(27)")).toBe("3");
    expect(simplified("root(27, 3)")).toBe("3");
    expect(simplified("root(16, 4)")).toBe("2");
    expect(simplified("log(100)")).toBe("2");
    expect(simplified("log(8, 2)")).toBe("3");
    expect(simplified("log_2(8)")).toBe("3");
    expect(simplified("log_10(1000)")).toBe("3");
    expect(simplified("ln(e^2)")).toBe("2");
  });

  it("keeps division by zero symbolic instead of throwing", () => {
    expect(() => simplifySym(parseOk("1/0"))).not.toThrow();
    expect(symToPlain(simplifySym(parseOk("1/0")))).toBe("1/0");
  });
});

describe("sym numeric evaluator", () => {
  it("evaluates trig, logs and roots", () => {
    expect(evalSym(parseOk("sin(pi/2)"))).toBeCloseTo(1, 12);
    expect(evalSym(parseOk("cos(0)"))).toBe(1);
    expect(evalSym(parseOk("tan(pi/4)"))).toBeCloseTo(1, 12);
    expect(evalSym(parseOk("ln(e)"))).toBeCloseTo(1, 12);
    expect(evalSym(parseOk("log(100)"))).toBeCloseTo(2, 12);
    expect(evalSym(parseOk("log(8, 2)"))).toBeCloseTo(3, 12);
    expect(evalSym(parseOk("log_2(8)"))).toBeCloseTo(3, 12);
    expect(evalSym(parseOk("sqrt(2)"))).toBeCloseTo(Math.SQRT2, 12);
    expect(evalSym(parseOk("root(27, 3)"))).toBeCloseTo(3, 9);
    expect(evalSym(parseOk("root(-8, 3)"))).toBeCloseTo(-2, 9);
    expect(evalSym(parseOk("cbrt(27)"))).toBeCloseTo(3, 9);
    expect(evalSym(parseOk("abs(-3)"))).toBe(3);
    expect(evalSym(parseOk("asin(1)"))).toBeCloseTo(Math.PI / 2, 12);
    expect(evalSym(parseOk("atan2(1, 1)"))).toBeCloseTo(Math.PI / 4, 12);
  });

  it("evaluates with an environment", () => {
    expect(evalSym(parseOk("2x + y"), { x: 3, y: 4 })).toBe(10);
    expect(Number.isNaN(evalSym(parseOk("x + 1")))).toBe(true);
  });

  it("propagates non-finite and domain results to callers", () => {
    expect(evalSym(parseOk("1/0"))).toBe(Infinity);
    expect(Number.isNaN(evalSym(parseOk("sqrt(-1)")))).toBe(true);
    expect(evalSym(parseOk("ln(0)"))).toBe(-Infinity);
    expect(Number.isNaN(evalSym(parseOk("unknownFn(2)")))).toBe(true);
  });
});

describe("sym utilities and constructors", () => {
  it("collects free variables and detects calls", () => {
    expect(freeVars(parseOk("y + sin(x) * pi"))).toEqual(["x", "y"]);
    expect(freeVars(parseOk("2 + pi"))).toEqual([]);
    const expr = parseOk("sin(x) + 1");
    expect(containsCall(expr)).toBe(true);
    expect(containsCall(expr, "sin")).toBe(true);
    expect(containsCall(expr, "cos")).toBe(false);
    expect(containsCall(parseOk("x + 1"))).toBe(false);
  });

  it("substitutes variables", () => {
    const expr = parseOk("x^2 + y");
    const replaced = substitute(expr, { x: symNum(3), y: symVar("t") });
    expect(symToPlain(replaced)).toBe("3^2 + t");
    expect(evalSym(simplifySym(substitute(expr, { x: symNum(3) })), { y: 4 })).toBe(13);
  });

  it("counts nodes and depth", () => {
    expect(countNodes(parseOk("1 + 2 * 3"))).toBe(5);
    expect(symDepth(parseOk("1 + 2 * 3"))).toBe(3);
    const built = symAdd(symNum(1), symMul(symConst("pi"), symVar("x")));
    expect(evalSym(built, { x: 2 })).toBeCloseTo(1 + 2 * Math.PI, 12);
    expect(symToPlain(symNeg(symNum(2)))).toBe("-2");
  });

  it("prints LaTeX", () => {
    expect(symToLatex(parseOk("1/2"))).toBe("\\frac{1}{2}");
    expect(symToLatex(parseOk("x^2"))).toBe("x^{2}");
    expect(symToLatex(parseOk("sqrt(2)/2"))).toBe("\\frac{\\sqrt{2}}{2}");
    expect(symToLatex(parseOk("sin(x)^2 + cos(x)^2"))).toBe(
      "\\sin(x)^{2} + \\cos(x)^{2}",
    );
    expect(symToLatex(symCall("sin", symConst("pi")))).toBe("\\sin(\\pi)");
    expect(symToLatex(parseOk("sin(30°)"))).toBe("\\sin(30^{\\circ})");
    expect(symToLatex(parseOk("log_2(8)"))).toBe("\\log_{2}(8)");
    expect(symToLatex(symDiv(symConst("pi"), symNum(6)))).toBe("\\frac{\\pi}{6}");
  });

  it("prints plain text with minimal parentheses", () => {
    expect(symToPlain(parseOk("(x + 1) * 2"))).toBe("(x + 1)*2");
    expect(symToPlain(parseOk("1/2"))).toBe("1/2");
    expect(symToPlain(parseOk("sqrt(8)"))).toBe("sqrt(8)");
    expect(symToPlain(parseOk("30°"))).toBe("30°");
  });
});

describe("sym errors and caps", () => {
  it("reports empty, syntax and too-long errors", () => {
    expectParseError("", "empty");
    expectParseError("   ", "empty");
    expectParseError("2 +", "syntax");
    expectParseError("sin(", "syntax");
    expectParseError("2 + * 3", "syntax");
    expectParseError("2 @ 3", "syntax");
    expectParseError("sin(1, 2)", "syntax");
    expectParseError("log_2(8, 2)", "syntax");
    expectParseError("1".repeat(CALC_LIMITS.maxInputChars + 1), "too-long");
  });

  it("caps expression nodes", () => {
    const balanced = (levels: number): string => {
      if (levels === 0) return "x";
      const inner = balanced(levels - 1);
      return `(${inner}+${inner})`;
    };
    const text = balanced(8);
    expect(text.length).toBeLessThan(CALC_LIMITS.maxInputChars);
    expectParseError(text, "limit");
  });

  it("caps expression depth", () => {
    const deep = `${"sin(".repeat(40)}x${")".repeat(40)}`;
    expectParseError(deep, "limit");
  });

  it("caps parser recursion for long unary or power chains", () => {
    expectParseError(`${"-".repeat(100)}x`, "limit");
    expectParseError(`${"x^".repeat(100)}2`, "limit");
  });
});
