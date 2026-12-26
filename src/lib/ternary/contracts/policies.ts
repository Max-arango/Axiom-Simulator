// Explicit policy contracts for arithmetic and representation.
//
// Policy values are data, not behaviour: this module validates shape and
// range only. The arithmetic engine reads an ArithmeticPolicy and decides what
// wrap/saturate/extend or error/zero mean. Keeping the choice explicit prevents
// silent overflow or division semantics (ADR-004).

import { z } from "../../schema.ts";
import {
  DEFAULT_TRYTE_WIDTH,
  MAX_WORD_WIDTH,
  representationConfigSchema,
  tritSystemSchema,
  type RepresentationConfig,
  type TritSystem,
} from "./types.ts";

/** What happens when a fixed-width result does not fit. */
export type OverflowPolicy = "wrap" | "saturate" | "extend";

/** What happens when a divisor is zero. */
export type DivByZeroPolicy = "error" | "zero";

/** Complete arithmetic policy. Every engine call must receive one explicitly. */
export interface ArithmeticPolicy {
  readonly overflow: OverflowPolicy;
  readonly divByZero: DivByZeroPolicy;
}

/** P0 default: widen on overflow, fail loudly on division by zero. */
export const DEFAULT_ARITHMETIC_POLICY: ArithmeticPolicy = {
  overflow: "extend",
  divByZero: "error",
} as const;

/** P0 default representation: balanced, six-trit tryte. */
export const DEFAULT_REPRESENTATION_CONFIG: RepresentationConfig = {
  system: "balanced",
  width: DEFAULT_TRYTE_WIDTH,
} as const;

export const overflowPolicySchema = z.enum(["wrap", "saturate", "extend"]);

export const divByZeroPolicySchema = z.enum(["error", "zero"]);

export const arithmeticPolicySchema = z.object({
  overflow: overflowPolicySchema,
  divByZero: divByZeroPolicySchema,
});

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly string[] };

function fail<T>(errors: readonly string[]): ValidationResult<T> {
  return { ok: false, errors };
}

/** True when `value` is a digit of `system`; no arithmetic is performed. */
export function isTritValueForSystem(value: unknown, system: TritSystem): boolean {
  if (typeof value !== "number" || !Number.isInteger(value)) return false;
  if (system === "balanced") return value === -1 || value === 0 || value === 1;
  return value === 0 || value === 1 || value === 2;
}

/** Width must be an integer in [1, MAX_WORD_WIDTH] so 3^width stays exact. */
export function isValidWordWidth(width: unknown): width is number {
  return (
    typeof width === "number" &&
    Number.isInteger(width) &&
    width >= 1 &&
    width <= MAX_WORD_WIDTH
  );
}

/** Validate an untrusted representation config (shape + range only). */
export function validateRepresentationConfig(
  value: unknown,
): ValidationResult<RepresentationConfig> {
  const parsed = representationConfigSchema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  return fail(parsed.error.issues.map((issue) => issue.message));
}

/** Validate an untrusted arithmetic policy (shape only). */
export function validateArithmeticPolicy(
  value: unknown,
): ValidationResult<ArithmeticPolicy> {
  const parsed = arithmeticPolicySchema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  return fail(parsed.error.issues.map((issue) => issue.message));
}

/** Validate a system tag from untrusted input. */
export function validateTritSystem(
  value: unknown,
): ValidationResult<TritSystem> {
  const parsed = tritSystemSchema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };
  return fail(parsed.error.issues.map((issue) => issue.message));
}
