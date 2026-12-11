// Structured, typed error model for numerical domains. Foundation for Phase IV
// domains only — existing modules keep their current failure model. Each error
// carries a stable machine-readable `code` (for switch/telemetry) while `message`
// stays human-readable; `name` is the concrete subclass name so stack traces and
// logs identify the failure without inspecting `code`.
//
// `mathErrorToResult` is the contract map from these codes onto MathResult
// kinds (see CONTRACT.md). Callers that prefer a result over a throw use it
// at the boundary; this module does not catch errors by itself.

import {
  domainError,
  notConverged,
  numericalError,
  undefinedResult,
  unsupported,
  type MathResult,
  type MathResultKind,
} from "./result.ts";

export type ErrorCode =
  | "dimension"
  | "convergence"
  | "singularity"
  | "numerical-instability"
  | "resource-limit"
  | "invalid-input"
  | "unsupported-operation"
  | "domain";

export class MathError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message?: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class DimensionError extends MathError {
  constructor(message = "dimension mismatch") { super("dimension", message); }
}
export class ConvergenceError extends MathError {
  constructor(message = "failed to converge") { super("convergence", message); }
}
export class SingularityError extends MathError {
  constructor(message = "singularity encountered") { super("singularity", message); }
}
export class NumericalInstabilityError extends MathError {
  constructor(message = "numerical instability") { super("numerical-instability", message); }
}
export class ResourceLimitError extends MathError {
  constructor(message = "resource limit exceeded") { super("resource-limit", message); }
}
export class InvalidInputError extends MathError {
  constructor(message = "invalid input") { super("invalid-input", message); }
}
export class UnsupportedOperationError extends MathError {
  constructor(message = "unsupported operation") { super("unsupported-operation", message); }
}
export class DomainError extends MathError {
  constructor(message = "outside domain") { super("domain", message); }
}

/**
 * Stable map from a thrown MathError onto a MathResult kind.
 * dimension / domain / invalid-input → the input was not in the domain.
 * convergence → the iteration stopped without a certified value.
 * singularity → the expression has no value there.
 * numerical-instability / resource-limit → the computation could not be carried out.
 * unsupported-operation → the operation is not implemented.
 */
export const MATH_ERROR_RESULT_KIND: Record<ErrorCode, MathResultKind> = {
  dimension: "domainError",
  domain: "domainError",
  "invalid-input": "domainError",
  convergence: "notConverged",
  singularity: "undefined",
  "numerical-instability": "numericalError",
  "resource-limit": "numericalError",
  "unsupported-operation": "unsupported",
};

/** Convert a MathError into the MathResult kind named by `MATH_ERROR_RESULT_KIND`. */
export function mathErrorToResult<T>(err: MathError): MathResult<T> {
  const reason = err.message;
  switch (err.code) {
    case "dimension":
    case "domain":
    case "invalid-input":
      return domainError(reason);
    case "convergence":
      return notConverged<T>(undefined, reason);
    case "singularity":
      return undefinedResult(reason);
    case "numerical-instability":
    case "resource-limit":
      return numericalError(reason);
    case "unsupported-operation":
      return unsupported(reason);
    default: {
      const unknown: never = err.code;
      return numericalError(String(unknown));
    }
  }
}
