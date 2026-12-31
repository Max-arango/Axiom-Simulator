import { CALC_LIMITS } from "./types";

export interface Rational {
  readonly n: bigint; // numerator
  readonly d: bigint; // denominator > 0
}

function absBig(x: bigint): bigint {
  return x < 0n ? -x : x;
}

export function gcd(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function rat(n: bigint, d: bigint = 1n): Rational {
  if (d === 0n) {
    throw new Error("DIV0");
  }
  let nn = n;
  let dd = d;
  if (dd < 0n) {
    nn = -nn;
    dd = -dd;
  }
  const g = gcd(nn, dd);
  return { n: nn / g, d: dd / g };
}

export const RAT_ZERO = rat(0n, 1n);
export const RAT_ONE = rat(1n, 1n);

export function isZero(r: Rational): boolean {
  return r.n === 0n;
}

export function isInteger(r: Rational): boolean {
  return r.d === 1n;
}

export function ratNeg(r: Rational): Rational {
  return { n: -r.n, d: r.d };
}

export function ratAbs(r: Rational): Rational {
  return { n: absBig(r.n), d: r.d };
}

export function ratAdd(a: Rational, b: Rational): Rational {
  return rat(a.n * b.d + b.n * a.d, a.d * b.d);
}

export function ratSub(a: Rational, b: Rational): Rational {
  return rat(a.n * b.d - b.n * a.d, a.d * b.d);
}

export function ratMul(a: Rational, b: Rational): Rational {
  return rat(a.n * b.n, a.d * b.d);
}

export function ratDiv(a: Rational, b: Rational): Rational {
  if (b.n === 0n) throw new Error("DIV0");
  return rat(a.n * b.d, a.d * b.n);
}

export function ratCmp(a: Rational, b: Rational): number {
  const left = a.n * b.d;
  const right = b.n * a.d;
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function ratEq(a: Rational, b: Rational): boolean {
  return a.n === b.n && a.d === b.d;
}

export function ratPowInt(base: Rational, exp: bigint): Rational {
  if (exp === 0n) return RAT_ONE;
  if (exp < 0n) {
    if (base.n === 0n) throw new Error("DIV0");
    const pos = ratPowInt(base, -exp);
    return rat(pos.d, pos.n);
  }
  if (absBig(exp) > BigInt(CALC_LIMITS.maxExponent)) {
    throw new Error("EXPLIMIT");
  }
  // exponentiation by squaring
  let result = RAT_ONE;
  let cur = base;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) {
      result = ratMul(result, cur);
    }
    e = e >> 1n;
    if (e > 0n) cur = ratMul(cur, cur);
  }
  return result;
}

export function ratFromDecimalString(s: string): Rational {
  // s is like "12", "12.34", "-0.25" (no exponent)
  const sign = s.startsWith("-") ? -1n : 1n;
  const body = s.startsWith("-") || s.startsWith("+") ? s.slice(1) : s;
  const parts = body.split(".");
  if (parts.length === 1) {
    return rat(sign * BigInt(parts[0] || "0"), 1n);
  }
  const intPart = parts[0] || "0";
  const frac = parts[1] || "";
  if (!/^\d*$/.test(intPart) || !/^\d+$/.test(frac)) throw new Error("SYNTAX");
  const denom = 10n ** BigInt(frac.length);
  const numer = BigInt(intPart) * denom + BigInt(frac);
  return rat(sign * numer, denom);
}

function bigintToStringAbs(n: bigint): string {
  return n < 0n ? (-n).toString() : n.toString();
}

export function ratToPlainString(r: Rational): string {
  if (r.d === 1n) return r.n.toString();
  return `${r.n.toString()}/${r.d.toString()}`;
}

export function ratToLatex(r: Rational): string {
  if (r.d === 1n) return r.n.toString();
  const sign = r.n < 0n ? "-" : "";
  return `${sign}\\frac{${bigintToStringAbs(r.n)}}{${r.d.toString()}}`;
}

export function ratToDecimalString(r: Rational, sigDigits = 10): string {
  if (r.d === 1n) return r.n.toString();
  const sign = r.n < 0n ? "-" : "";
  const absN = absBig(r.n);
  const intPart = absN / r.d;
  let rem = absN % r.d;
  if (rem === 0n) return sign + intPart.toString();

  // produce up to sigDigits significant digits total
  // count int digits
  const intStr = intPart.toString();
  const intDigits = intPart === 0n ? 0 : intStr.length;
  const maxFrac = Math.max(0, sigDigits - intDigits);
  let frac = "";
  for (let i = 0; i < maxFrac + 2; i++) { // a couple extra for rounding
    if (rem === 0n) break;
    rem *= 10n;
    const digit = rem / r.d;
    frac += digit.toString();
    rem = rem % r.d;
  }

  if (rem === 0n) {
    // exact decimal
    const trimmed = trimTrailingZeros(frac);
    if (trimmed.length === 0) return sign + intStr;
    return sign + intStr + "." + trimmed;
  }

  // round to maxFrac digits
  const rounded = roundFrac(intStr, frac, Math.max(1, maxFrac));
  if (rounded.frac.length === 0) return sign + rounded.intPart;
  return sign + rounded.intPart + "." + rounded.frac;
}

function trimTrailingZeros(s: string): string {
  let i = s.length - 1;
  while (i >= 0 && s[i] === "0") i--;
  return s.slice(0, i + 1);
}

function roundFrac(intStr: string, frac: string, keep: number): { intPart: string; frac: string } {
  if (frac.length <= keep) {
    return { intPart: intStr, frac: trimTrailingZeros(frac) };
  }
  const cut = frac.slice(0, keep);
  const next = frac[keep] ?? "0";
  if (next < "5") {
    return { intPart: intStr, frac: trimTrailingZeros(cut) };
  }
  // round up
  let carry = 1;
  const digits = (intStr + "." + cut).split("");
  for (let i = digits.length - 1; i >= 0 && carry > 0; i--) {
    const ch = digits[i];
    if (ch === ".") continue;
    const v = (ch.charCodeAt(0) - 48) + carry;
    if (v >= 10) {
      digits[i] = "0";
      carry = 1;
    } else {
      digits[i] = String.fromCharCode(48 + v);
      carry = 0;
    }
  }
  let out = digits.join("");
  if (carry > 0) out = "1" + out;
  const dot = out.indexOf(".");
  if (dot < 0) return { intPart: out, frac: "" };
  const newInt = out.slice(0, dot);
  const newFrac = trimTrailingZeros(out.slice(dot + 1));
  return { intPart: newInt.replace(/^0+(?=\d)/, "") || "0", frac: newFrac };
}
