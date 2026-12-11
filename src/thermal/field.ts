// Temperature fields compiled through Axiom's parser and evaluator.
//
// The source string is parsed to the shared expression AST (no eval, no Function).
// Only an expression is accepted — assignments and equations are rejected — and the
// free variables must be a subset of the caller's allowed set (x, y, t). Evaluation
// is a pure function of those coordinates: the same input returns the same finite
// number, and NaN / ±Infinity is an error rather than a sample.

import { freeVars, type Node } from "@/simulator/mathlab/core/ast.ts";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { evaluate, type Env } from "@/simulator/mathlab/core/eval.ts";
import { parseStatement } from "@/simulator/mathlab/core/parser.ts";

export type ThermalVariable = "x" | "y" | "t";

/** Bound the work a field expression can do. The evaluator itself is pure. */
export const MAX_FIELD_SOURCE_CHARS = 500;
export const MAX_FIELD_AST_NODES = 256;

export class ThermalFieldError extends InvalidInputError {
  constructor(message: string) {
    super(message);
  }
}

export interface ThermalField {
  /** Trimmed source that was parsed. */
  readonly source: string;
  /** Shared Axiom AST. Treat as read-only; evaluation does not mutate it. */
  readonly ast: Node;
  /** Free variables, sorted. Subset of the allowed set passed to the compiler. */
  readonly variables: readonly ThermalVariable[];
  /**
   * Pure sampler. Throws ThermalFieldError if a coordinate or the value is not finite.
   * `t` defaults to 0 so a steady field can be sampled as f(x, y).
   */
  evaluate(x: number, y: number, t?: number): number;
}

function isThermalVariable(name: string): name is ThermalVariable {
  return name === "x" || name === "y" || name === "t";
}

function countNodes(node: Node): number {
  switch (node.t) {
    case "num":
    case "const":
    case "var":
      return 1;
    case "neg":
      return 1 + countNodes(node.a);
    case "call": {
      let count = 1;
      for (const arg of node.args) count += countNodes(arg);
      return count;
    }
    default:
      return 1 + countNodes(node.a) + countNodes(node.b);
  }
}

function assertFiniteLiterals(node: Node): void {
  switch (node.t) {
    case "num":
      if (!Number.isFinite(node.v)) {
        throw new ThermalFieldError("temperature field contains a non-finite literal");
      }
      return;
    case "const":
    case "var":
      return;
    case "neg":
      assertFiniteLiterals(node.a);
      return;
    case "call":
      for (const arg of node.args) assertFiniteLiterals(arg);
      return;
    default:
      assertFiniteLiterals(node.a);
      assertFiniteLiterals(node.b);
  }
}

/**
 * Compile `source` into a deterministic finite temperature field.
 * `allowed` is the only set of free variables the expression may use.
 */
export function compileThermalField(source: string, allowed: readonly ThermalVariable[]): ThermalField {
  if (typeof source !== "string") {
    throw new ThermalFieldError("temperature field source must be a string");
  }
  const trimmed = source.trim();
  if (trimmed.length === 0) {
    throw new ThermalFieldError("temperature field expression is empty");
  }
  if (trimmed.length > MAX_FIELD_SOURCE_CHARS) {
    throw new ThermalFieldError(`temperature field expression exceeds ${MAX_FIELD_SOURCE_CHARS} characters`);
  }

  const allow = new Set<string>(allowed);
  for (const name of allowed) {
    if (name !== "x" && name !== "y" && name !== "t") {
      throw new ThermalFieldError(`temperature field allowed variable '${name}' is not x, y, or t`);
    }
  }

  let ast: Node;
  try {
    const statement = parseStatement(trimmed);
    if (statement.kind !== "expr") {
      throw new ThermalFieldError("temperature field must be an expression, not an assignment or equation");
    }
    ast = statement.body;
  } catch (err) {
    if (err instanceof ThermalFieldError) throw err;
    const message = err instanceof Error ? err.message : "cannot parse temperature field";
    throw new ThermalFieldError(message);
  }

  const nodes = countNodes(ast);
  if (nodes > MAX_FIELD_AST_NODES) {
    throw new ThermalFieldError(`temperature field AST exceeds ${MAX_FIELD_AST_NODES} nodes`);
  }
  assertFiniteLiterals(ast);

  const variables: ThermalVariable[] = [];
  for (const name of [...freeVars(ast)].sort()) {
    if (!isThermalVariable(name) || !allow.has(name)) {
      const list = allowed.length > 0 ? allowed.join(", ") : "none";
      throw new ThermalFieldError(`temperature field variable '${name}' is not allowed (allowed: ${list})`);
    }
    variables.push(name);
  }

  const evaluateAt = (x: number, y: number, t = 0): number => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(t)) {
      throw new ThermalFieldError("temperature field coordinates must be finite");
    }
    const env: Env = { vars: { x, y, t }, funcs: {} };
    let value: number;
    try {
      value = evaluate(ast, env);
    } catch (err) {
      const message = err instanceof Error ? err.message : "temperature field evaluation failed";
      throw new ThermalFieldError(message);
    }
    if (!Number.isFinite(value)) {
      throw new ThermalFieldError(`temperature field produced a non-finite value at (${x}, ${y}, ${t})`);
    }
    return value;
  };

  return { source: trimmed, ast, variables, evaluate: evaluateAt };
}

/** Sample f(x, y, t) on a tensor grid. u[i][j] = f(xs[i], ys[j], t). Throws on the first non-finite sample. */
export function sampleThermalField(
  field: ThermalField,
  xs: readonly number[],
  ys: readonly number[],
  t = 0,
): number[][] {
  if (!Number.isFinite(t)) throw new ThermalFieldError("temperature field time must be finite");
  const grid: number[][] = [];
  for (let i = 0; i < xs.length; i++) {
    const row: number[] = [];
    for (let j = 0; j < ys.length; j++) {
      row.push(field.evaluate(xs[i], ys[j], t));
    }
    grid.push(row);
  }
  return grid;
}
