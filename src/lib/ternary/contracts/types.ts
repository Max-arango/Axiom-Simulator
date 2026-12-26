// Pure domain contracts for the AXIOM ternary engines.
//
// This module defines names, shapes and runtime schemas only. It contains no
// gate tables, arithmetic, conversion or simulation logic, and it imports only
// from "../../schema.ts". Engines (representation, logic, arithmetic, circuit, sequential)
// own the math; these contracts are the shared vocabulary they agree on.
//
// CANONICAL CONVENTIONS (ADR-001):
//   - balanced digits   {-1, 0, +1}
//   - unbalanced digits { 0, 1, 2}
//   - words are little-endian (index 0 is the 3^0 place)
//   - a Trit only means something together with its TritSystem; conversion is
//     explicit and never implicit.

import { z } from "../../schema.ts";

/** The two canonical digit systems. */
export type TritSystem = "balanced" | "unbalanced";

/** A digit of the balanced system. */
export type BalancedTrit = -1 | 0 | 1;

/** A digit of the unbalanced system. */
export type UnbalancedTrit = 0 | 1 | 2;

/** Any digit from either system. The system tag gives it meaning. */
export type Trit = -1 | 0 | 1 | 2;

/** Default word width: a tryte of 6 trits has 3^6 = 729 states (ADR-002). */
export const DEFAULT_TRYTE_WIDTH = 6;
export const DEFAULT_TRYTE_STATES = 729;
/** Highest width whose state count stays a safe integer (3^33 < 2^53 < 3^34). */
export const MAX_WORD_WIDTH = 33;

/** A fixed-width little-endian word. `trits.length` must equal `width`. */
export interface TritWord {
  readonly system: TritSystem;
  readonly width: number;
  readonly trits: readonly Trit[];
}

/** A word whose default width is the six-trit tryte. */
export interface Tryte extends TritWord {
  readonly width: typeof DEFAULT_TRYTE_WIDTH;
}

/** Representation chosen for a computation. Width is configurable (ADR-002). */
export interface RepresentationConfig {
  readonly system: TritSystem;
  readonly width: number;
}

/** Named many-valued logic families. Semantics are owned by the logic engine. */
export type LogicFamily = "K3" | "L3" | "post-cyclic" | "balanced";

/**
 * Declares one operator without defining its truth table. `systems` is the
 * compatibility tag: an operator may only be applied to compatible systems.
 */
export interface OperatorDescriptor {
  readonly id: StableId;
  readonly name: string;
  readonly family: LogicFamily;
  readonly systems: readonly TritSystem[];
  readonly arity: 1 | 2;
  readonly description?: string;
}

/** Stable identifier for cross-version references (nodes, traces, experiments). */
export type StableId = string;

/** Lifecycle of a reproducible execution. */
export type ExecutionState =
  | "idle"
  | "ready"
  | "running"
  | "paused"
  | "halted"
  | "error";

/** One evaluated step. `values` maps node id to its value at that step. */
export interface ExecutionStep {
  readonly index: number;
  readonly nodeId?: StableId;
  readonly values: Readonly<Record<StableId, Trit>>;
  readonly clock?: number;
}

/** An inspectable, reproducible execution of a circuit. */
export interface ExecutionTrace {
  readonly id: StableId;
  readonly circuitId: StableId;
  readonly state: ExecutionState;
  readonly steps: readonly ExecutionStep[];
  readonly startedAt?: string;
  readonly finishedAt?: string;
}

/** A recorded research experiment (CONTRACTS.md, Research). */
export interface ExperimentRecord {
  readonly id: StableId;
  readonly question: string;
  readonly hypothesis: string;
  readonly baseline?: string;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly engineVersion: string;
  readonly metrics: Readonly<Record<string, number>>;
  readonly result?: string;
  readonly createdAt?: string;
}

// --- runtime schemas -------------------------------------------------------

export const tritSystemSchema = z.enum(["balanced", "unbalanced"]);

export const balancedTritSchema = z.union([
  z.literal(-1),
  z.literal(0),
  z.literal(1),
]);

export const unbalancedTritSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
]);

export const tritSchema = z.union([
  z.literal(-1),
  z.literal(0),
  z.literal(1),
  z.literal(2),
]);

export const stableIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._:-]+$/, "stable id may contain A-Z a-z 0-9 . _ : -");

export const wordWidthSchema = z
  .number()
  .int()
  .min(1)
  .max(MAX_WORD_WIDTH);

export const tritWordSchema = z
  .object({
    system: tritSystemSchema,
    width: wordWidthSchema,
    trits: z.array(tritSchema),
  })
  .superRefine((word, ctx) => {
    if (word.trits.length !== word.width) {
      ctx.addIssue({
        code: "custom",
        message: `trits length ${word.trits.length} does not match width ${word.width}`,
        path: ["trits"],
      });
    }
    for (let i = 0; i < word.trits.length; i++) {
      const digit = word.trits[i];
      const legal = word.system === "balanced" ? digit >= -1 && digit <= 1 : digit >= 0 && digit <= 2;
      if (!legal) {
        ctx.addIssue({
          code: "custom",
          message: `trit ${digit} is not a legal ${word.system} digit`,
          path: ["trits", i],
        });
      }
    }
  });

export const tryteSchema = tritWordSchema.superRefine((word, ctx) => {
  if (word.width !== DEFAULT_TRYTE_WIDTH) {
    ctx.addIssue({
      code: "custom",
      message: `tryte width must be ${DEFAULT_TRYTE_WIDTH}`,
      path: ["width"],
    });
  }
});

export const representationConfigSchema = z.object({
  system: tritSystemSchema,
  width: wordWidthSchema,
});

export const logicFamilySchema = z.enum(["K3", "L3", "post-cyclic", "balanced"]);

export const operatorDescriptorSchema = z.object({
  id: stableIdSchema,
  name: z.string().min(1).max(80),
  family: logicFamilySchema,
  systems: z.array(tritSystemSchema).min(1),
  arity: z.union([z.literal(1), z.literal(2)]),
  description: z.string().max(500).optional(),
});

export const executionStateSchema = z.enum([
  "idle",
  "ready",
  "running",
  "paused",
  "halted",
  "error",
]);

export const executionStepSchema = z.object({
  index: z.number().int().min(0),
  nodeId: stableIdSchema.optional(),
  values: z.record(stableIdSchema, tritSchema),
  clock: z.number().int().min(0).optional(),
});

export const executionTraceSchema = z.object({
  id: stableIdSchema,
  circuitId: stableIdSchema,
  state: executionStateSchema,
  steps: z.array(executionStepSchema),
  startedAt: z.string().min(1).optional(),
  finishedAt: z.string().min(1).optional(),
});

export const experimentRecordSchema = z.object({
  id: stableIdSchema,
  question: z.string().min(1).max(500),
  hypothesis: z.string().min(1).max(500),
  baseline: z.string().max(500).optional(),
  parameters: z.record(z.string(), z.unknown()),
  engineVersion: z.string().min(1).max(80),
  metrics: z.record(z.string(), z.number()),
  result: z.string().max(2000).optional(),
  createdAt: z.string().min(1).optional(),
});
