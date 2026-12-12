// Decimal <-> ternary conversion. EXACT round-trip is the core correctness
// property: for every integer n, decode(encode(n)) === n.
//
// Integer-only. JS numbers are exact up to 2^53; 3^33 ≈ 5.5e15 < 2^53, so
// vectors up to ~33 trits decode exactly. Callers staying under that are safe.

import {
  System,
  TernaryNumber,
  Trit,
  TritVector,
  assertSystem,
} from "./trit";

// Domain guard for every number entering this module. Ternary digits are exact
// integers; NaN/±Infinity/non-integers and values above 2^53-1 would silently
// lose precision in the digit loop, so reject them at the boundary.
function assertSafeInteger(n: number, what: string): void {
  if (typeof n !== "number" || Number.isNaN(n))
    throw new RangeError(`${what} must be a number (not NaN); got ${String(n)}`);
  if (!Number.isFinite(n))
    throw new RangeError(`${what} must be finite; got ${String(n)}`);
  if (!Number.isInteger(n))
    throw new RangeError(`${what} must be an integer; got ${String(n)}`);
  if (!Number.isSafeInteger(n))
    throw new RangeError(
      `${what} must be a safe integer (|n| <= 2^53-1); got ${String(n)}`,
    );
}

const MAX_SAFE_BIG = BigInt(Number.MAX_SAFE_INTEGER);
const MIN_SAFE_BIG = BigInt(Number.MIN_SAFE_INTEGER);

// Decode exactly with BigInt: 3^34 is already larger than 2^53, so the old
// float pow loop silently lost precision at the top of the safe-integer range.
function decodeDigits(trits: TritVector, system: System): number {
  assertSystem(trits, system);
  let value = 0n;
  let pow = 1n;
  for (let i = 0; i < trits.length; i++) {
    value += BigInt(trits[i]) * pow;
    pow *= 3n;
  }
  if (value > MAX_SAFE_BIG || value < MIN_SAFE_BIG)
    throw new RangeError(`${system} value exceeds safe integer range: ${value}`);
  return Number(value); // exact: value is within ±(2^53-1)
}

// --- balanced (signed) ---

/** Encode any integer (negative, zero, positive) as balanced ternary.
 *  n = Σ trits[i]·3^i with trits[i] ∈ {-1,0,1}.
 *  Throws on NaN, ±Infinity, non-integers and unsafe integers. */
export function decimalToBalanced(n: number): TritVector {
  assertSafeInteger(n, "balanced input");
  const out: Trit[] = [];
  while (n !== 0) {
    // rem ∈ {0,1,2}; balanced digit maps 2 → -1 (borrow up), else identity.
    const rem = ((n % 3) + 3) % 3;
    const digit: Trit = rem === 2 ? -1 : (rem as Trit);
    out.push(digit);
    n = (n - digit) / 3; // exact: (n - digit) is divisible by 3 by construction
  }
  return out;
}

export function balancedToDecimal(trits: TritVector): number {
  return decodeDigits(trits, "balanced");
}

// --- unbalanced (unsigned, plain base-3) ---

/** Encode n ≥ 0 as plain base-3. Domain is unsigned: negative n throws,
 *  because {0,1,2} digits cannot represent a sign. Also throws on NaN,
 *  ±Infinity, non-integers and unsafe integers. */
export function decimalToUnbalanced(n: number): TritVector {
  assertSafeInteger(n, "unbalanced input");
  if (n < 0) throw new RangeError(`unbalanced ternary is unsigned; got ${n}`);
  const out: Trit[] = [];
  while (n > 0) {
    const rem = n % 3; // exact for safe integers; rem ∈ {0,1,2}
    out.push(rem as Trit);
    n = (n - rem) / 3; // exact: n - rem is divisible by 3
  }
  return out;
}

export function unbalancedToDecimal(trits: TritVector): number {
  return decodeDigits(trits, "unbalanced");
}

// --- cross-system (value-preserving) ---
// Routed through the exact decimal value: integers convert losslessly, so a
// dedicated digit-shuffling algorithm would add code without adding accuracy.

/** balanced → unbalanced. Throws if the value is negative (unrepresentable). */
export function balancedToUnbalanced(trits: TritVector): TritVector {
  return decimalToUnbalanced(balancedToDecimal(trits));
}

/** unbalanced → balanced. Always representable. */
export function unbalancedToBalanced(trits: TritVector): TritVector {
  return decimalToBalanced(unbalancedToDecimal(trits));
}

// --- tagged-number helpers (the "one conceptual state" layer) ---

export const decode = (n: TernaryNumber): number =>
  n.system === "balanced"
    ? balancedToDecimal(n.trits)
    : unbalancedToDecimal(n.trits);

export const encode = (value: number, system: System): TernaryNumber => ({
  system,
  trits:
    system === "balanced"
      ? decimalToBalanced(value)
      : decimalToUnbalanced(value),
});

/** Re-express a number in the other (or same) system, value preserved. */
export const toSystem = (n: TernaryNumber, target: System): TernaryNumber =>
  n.system === target ? n : encode(decode(n), target);
