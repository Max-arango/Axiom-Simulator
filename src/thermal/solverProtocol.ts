// Wire protocol between the UI and the thermal solver worker.
//
// Messages carry data only: numbers, strings, and arrays. A temperature field or a
// source is an Axiom expression string, compiled on the receiving side to the bounded
// AST in field.ts — never a closure or code. Incoming messages are untrusted, so
// they are validated here before any solver runs. `v` versions the format.
//
// `respondToSolverMessage` is the single pure entry point: the worker and the
// synchronous fallback in solverClient.ts both call it, so they behave identically.

import { z, type Infer } from "@/lib/schema";
import { heat2dCrankNicolson } from "@/simulator/mathlab/pde/crankNicolson.ts";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { compileThermalField, MAX_FIELD_SOURCE_CHARS } from "@/thermal/field.ts";
import { fieldRange } from "@/thermal/invariants.ts";
import { solveThermal, type BoundarySpec } from "@/thermal/solver.ts";

export const SOLVER_PROTOCOL_VERSION = 1;

const grid = z.object({ xMin: z.number(), xMax: z.number(), nx: z.number() });
const fieldSpec = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("constant"), value: z.number() }),
  z.object({ kind: z.literal("expression"), source: z.string().max(MAX_FIELD_SOURCE_CHARS) }),
]);
const boundarySide = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("adiabatic") }),
  z.object({ kind: z.literal("dirichlet"), value: z.number() }),
]);

const solveParams = z.object({
  solver: z.enum(["ftcs", "crank-nicolson"]),
  gridX: grid,
  gridY: grid,
  alpha: z.number(),
  dt: z.number(),
  steps: z.number(),
  /** T(x, y, 0); an expression may use x and y. */
  initial: fieldSpec,
  boundary: z.object({ left: boundarySide, right: boundarySide, bottom: boundarySide, top: boundarySide }),
  /** Temperature rate s(x, y, t); an expression may use x, y and t. Omitted means none. */
  source: fieldSpec.optional(),
});

const request = solveParams.extend({ v: z.literal(SOLVER_PROTOCOL_VERSION), id: z.number().int() });

export type ThermalSolveParamsData = Infer<typeof solveParams>;
export type ThermalSolveRequest = Infer<typeof request>;

/** What the UI needs from a solve; plain data, safe to clone across the worker boundary. */
export interface ThermalSolution {
  x: number[];
  y: number[];
  t: number[];
  /** u[time][xIndex][yIndex]. */
  u: number[][][];
  method: string;
  stabilityNumber: number;
  warnings: string[];
  globalMin: number;
  globalMax: number;
}

export type SolverResponse =
  | { v: typeof SOLVER_PROTOCOL_VERSION; id: number; ok: true; solution: ThermalSolution }
  | { v: typeof SOLVER_PROTOCOL_VERSION; id: number; ok: false; error: { name: string; message: string } };

function sampler2d(spec: Infer<typeof fieldSpec>): (x: number, y: number) => number {
  if (spec.kind === "constant") return () => spec.value;
  const field = compileThermalField(spec.source, ["x", "y"]);
  return (x, y) => field.evaluate(x, y);
}

function sampler3d(spec: Infer<typeof fieldSpec>): (x: number, y: number, t: number) => number {
  if (spec.kind === "constant") return () => spec.value;
  const field = compileThermalField(spec.source, ["x", "y", "t"]);
  return (x, y, t) => field.evaluate(x, y, t);
}

function dirichletValue(side: Infer<typeof boundarySide>): number {
  if (side.kind !== "dirichlet") {
    throw new InvalidInputError("Crank–Nicolson supports Dirichlet boundaries only");
  }
  return side.value;
}

function toBoundarySpec(side: Infer<typeof boundarySide>): BoundarySpec {
  return side;
}

/** Run a validated request. Throws the solver's typed errors unchanged. */
export function runSolveRequest(req: ThermalSolveParamsData): ThermalSolution {
  const initial = sampler2d(req.initial);
  const { gridX, gridY, alpha, dt, steps } = req;

  if (req.solver === "crank-nicolson") {
    if (req.source) throw new InvalidInputError("Crank–Nicolson does not support heat sources");
    const result = heat2dCrankNicolson({
      gridX,
      gridY,
      alpha,
      dt,
      steps,
      initial,
      boundary: {
        left: dirichletValue(req.boundary.left),
        right: dirichletValue(req.boundary.right),
        bottom: dirichletValue(req.boundary.bottom),
        top: dirichletValue(req.boundary.top),
      },
    });
    let globalMin = Infinity;
    let globalMax = -Infinity;
    for (const frame of result.u) {
      const range = fieldRange(frame);
      if (range.min < globalMin) globalMin = range.min;
      if (range.max > globalMax) globalMax = range.max;
    }
    const { x, y, t, u, method, stabilityNumber, warnings } = result;
    return { x, y, t, u, method, stabilityNumber, warnings, globalMin, globalMax };
  }

  const result = solveThermal({
    gridX,
    gridY,
    alpha,
    dt,
    steps,
    initial,
    boundary: {
      left: toBoundarySpec(req.boundary.left),
      right: toBoundarySpec(req.boundary.right),
      bottom: toBoundarySpec(req.boundary.bottom),
      top: toBoundarySpec(req.boundary.top),
    },
    source: req.source ? sampler3d(req.source) : undefined,
  });
  const { x, y, t, u, method, stabilityNumber, warnings, globalMin, globalMax } = result;
  return { x, y, t, u, method, stabilityNumber, warnings, globalMin, globalMax };
}

function messageId(data: unknown): number {
  if (typeof data === "object" && data !== null && "id" in data) {
    const id = (data as { id: unknown }).id;
    if (typeof id === "number" && Number.isInteger(id)) return id;
  }
  return -1;
}

/** Validate an untrusted message and solve it. Never throws: failure is a response. */
export function respondToSolverMessage(data: unknown): SolverResponse {
  const id = messageId(data);
  const parsed = request.safeParse(data);
  if (!parsed.success) {
    return {
      v: SOLVER_PROTOCOL_VERSION,
      id,
      ok: false,
      error: { name: "InvalidInputError", message: `invalid solver request: ${parsed.error.issues[0]?.message ?? "malformed"}` },
    };
  }
  try {
    return { v: SOLVER_PROTOCOL_VERSION, id, ok: true, solution: runSolveRequest(parsed.data) };
  } catch (err) {
    const error = err instanceof Error ? err : new Error("Thermal solve failed");
    return { v: SOLVER_PROTOCOL_VERSION, id, ok: false, error: { name: error.name, message: error.message } };
  }
}
