import { describe, expect, it } from "vitest";
import {
  RAT_ONE,
  RAT_ZERO,
  gcd,
  rat,
  ratAbs,
  ratAdd,
  ratDiv,
  ratEq,
  ratFromDecimalString,
  ratMul,
  ratNeg,
  ratPowInt,
  ratSub,
  ratToDecimalString,
  ratToLatex,
  ratToPlainString,
} from "./rational";

describe("rational", () => {
  it("gcd basics", () => {
    expect(gcd(12n, 8n)).toBe(4n);
    expect(gcd(-12n, 8n)).toBe(4n);
    expect(gcd(0n, 5n)).toBe(5n);
  });

  it("normalizes sign and reduces", () => {
    expect(rat(2n, 4n)).toEqual({ n: 1n, d: 2n });
    expect(rat(-2n, -4n)).toEqual({ n: 1n, d: 2n });
    expect(rat(2n, -4n)).toEqual({ n: -1n, d: 2n });
  });

  it("arithmetic", () => {
    expect(ratAdd(rat(1n, 3n), rat(1n, 6n))).toEqual({ n: 1n, d: 2n });
    expect(ratSub(rat(1n, 2n), rat(1n, 3n))).toEqual({ n: 1n, d: 6n });
    expect(ratMul(rat(2n, 3n), rat(3n, 4n))).toEqual({ n: 1n, d: 2n });
    expect(ratDiv(rat(2n, 3n), rat(4n, 5n))).toEqual({ n: 5n, d: 6n });
    expect(ratNeg(rat(1n, 2n))).toEqual({ n: -1n, d: 2n });
    expect(ratAbs(rat(-1n, 2n))).toEqual({ n: 1n, d: 2n });
  });

  it("pow int", () => {
    expect(ratPowInt(rat(2n, 1n), 10n)).toEqual({ n: 1024n, d: 1n });
    expect(ratPowInt(rat(2n, 1n), -3n)).toEqual({ n: 1n, d: 8n });
    expect(ratPowInt(rat(3n, 2n), 0n)).toEqual(RAT_ONE);
  });

  it("decimal parsing exact", () => {
    expect(ratFromDecimalString("0.25")).toEqual({ n: 1n, d: 4n });
    expect(ratFromDecimalString("-1.5")).toEqual({ n: -3n, d: 2n });
    expect(ratFromDecimalString("12")).toEqual({ n: 12n, d: 1n });
  });

  it("formatting", () => {
    expect(ratToPlainString(rat(1n, 2n))).toBe("1/2");
    expect(ratToPlainString(rat(-7n, 1n))).toBe("-7");
    expect(ratToLatex(rat(1n, 2n))).toBe("\\frac{1}{2}");
    expect(ratToLatex(rat(-1n, 2n))).toBe("-\\frac{1}{2}");
    expect(ratToDecimalString(rat(1n, 2n))).toBe("0.5");
    expect(ratToDecimalString(rat(1n, 3n), 6)).toBe("0.333333");
  });

  it("throws on division by zero", () => {
    expect(() => rat(1n, 0n)).toThrow();
    expect(() => ratDiv(RAT_ONE, RAT_ZERO)).toThrow();
    expect(() => ratPowInt(RAT_ZERO, -1n)).toThrow();
  });

  it("eq/cmp", () => {
    expect(ratEq(rat(2n, 4n), rat(1n, 2n))).toBe(true);
  });
});
