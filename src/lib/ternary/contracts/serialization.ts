// Versioned, structural serialization schemas (ADR-005).
//
// These schemas describe circuit / trace / experiment documents only. They do
// not evaluate anything: a gate is any stable non-empty name, not a truth
// table. Schema version 1 is the only accepted version for the strict parsers.
//
// `parseVersionedCircuit` NEVER throws: it returns a discriminated result.
// `serializeVersionedCircuit` validates with the same schema and may throw a
// ZodError if handed an invalid object; that is a programmer error, not
// untrusted input.
//
// Backward compatibility with the current localStorage payloads lives in
// `parseLegacyCircuitPayload`, which upgrades either the historical raw
// circuit object or the `{ version: 1, circuit }` envelope to schemaVersion 1.

import { z, type Infer, type ZodError } from "../../schema.ts";
import { isTritValueForSystem } from "./policies.ts";
import {
  executionTraceSchema,
  experimentRecordSchema,
  stableIdSchema,
  tritSchema,
  tritSystemSchema,
} from "./types.ts";

export const CIRCUIT_SCHEMA_VERSION = 1 as const;
export const MAX_NODES = 100;
export const MAX_EDGES = 300;

/** `{ ok: true, value }` or `{ ok: false, error }`; parsers never throw. */
export type ParseResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

function parseOk<T>(value: T): ParseResult<T> {
  return { ok: true, value };
}

function parseFail<T>(error: string): ParseResult<T> {
  return { ok: false, error };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function issuesToMessage(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "<root>";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}

export const circuitNodeV1Schema = z
  .object({
    id: stableIdSchema,
    kind: z.enum(["input", "gate", "output"]),
    gate: z.string().min(1).max(32).optional(),
    label: z
      .string()
      .max(80)
      .refine((label) => !/[\u0000-\u001f\u007f]/.test(label), {
        message: "label contains control characters",
      })
      .optional(),
  })
  .superRefine((node, ctx) => {
    if (node.kind === "gate" && node.gate === undefined) {
      ctx.addIssue({
        code: "custom",
        message: "gate node requires a gate name",
        path: ["gate"],
      });
    }
    if (node.kind !== "gate" && node.gate !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: `${node.kind} node must not carry a gate`,
        path: ["gate"],
      });
    }
  });

export const circuitEdgeV1Schema = z.object({
  from: stableIdSchema,
  to: stableIdSchema,
  port: z.number().int().min(0).max(1),
});

export const circuitV1Schema = z
  .object({
    system: tritSystemSchema,
    nodes: z.array(circuitNodeV1Schema).max(MAX_NODES),
    edges: z.array(circuitEdgeV1Schema).max(MAX_EDGES),
    inputs: z.record(stableIdSchema, tritSchema),
  })
  .superRefine((circuit, ctx) => {
    const ids = new Set<string>();
    for (let i = 0; i < circuit.nodes.length; i++) {
      const node = circuit.nodes[i];
      if (ids.has(node.id)) {
        ctx.addIssue({
          code: "custom",
          message: `duplicate node id "${node.id}"`,
          path: ["nodes", i, "id"],
        });
      }
      ids.add(node.id);
    }

    const inputIds = new Set(
      circuit.nodes.filter((node) => node.kind === "input").map((node) => node.id),
    );

    for (const [id, trit] of Object.entries(circuit.inputs)) {
      if (!inputIds.has(id)) {
        ctx.addIssue({
          code: "custom",
          message: `input value for unknown input "${id}"`,
          path: ["inputs", id],
        });
      }
      if (!isTritValueForSystem(trit, circuit.system)) {
        ctx.addIssue({
          code: "custom",
          message: `trit ${trit} is not legal for ${circuit.system}`,
          path: ["inputs", id],
        });
      }
    }

    const wired = new Set<string>();
    for (let i = 0; i < circuit.edges.length; i++) {
      const edge = circuit.edges[i];
      if (!ids.has(edge.from)) {
        ctx.addIssue({
          code: "custom",
          message: `edge from unknown node "${edge.from}"`,
          path: ["edges", i, "from"],
        });
      }
      if (!ids.has(edge.to)) {
        ctx.addIssue({
          code: "custom",
          message: `edge to unknown node "${edge.to}"`,
          path: ["edges", i, "to"],
        });
      }
      const key = `${edge.to}#${edge.port}`;
      if (wired.has(key)) {
        ctx.addIssue({
          code: "custom",
          message: `two edges into "${edge.to}" port ${edge.port}`,
          path: ["edges", i, "port"],
        });
      }
      wired.add(key);
    }
  });

export const versionedCircuitV1Schema = z.object({
  schemaVersion: z.literal(CIRCUIT_SCHEMA_VERSION),
  circuit: circuitV1Schema,
});

export const versionedExecutionTraceV1Schema = z.object({
  schemaVersion: z.literal(CIRCUIT_SCHEMA_VERSION),
  trace: executionTraceSchema,
});

export const versionedExperimentRecordV1Schema = z.object({
  schemaVersion: z.literal(CIRCUIT_SCHEMA_VERSION),
  experiment: experimentRecordSchema,
});

export type CircuitV1 = Infer<typeof circuitV1Schema>;
export type VersionedCircuitV1 = Infer<typeof versionedCircuitV1Schema>;
export type VersionedExecutionTraceV1 = Infer<
  typeof versionedExecutionTraceV1Schema
>;
export type VersionedExperimentRecordV1 = Infer<
  typeof versionedExperimentRecordV1Schema
>;

/**
 * Strict V1 parser. Accepts an object or a JSON string. Rejects a missing,
 * unknown or non-literal `schemaVersion` (e.g. absent, 2, or "1").
 */
export function parseVersionedCircuit(
  input: unknown,
): ParseResult<VersionedCircuitV1> {
  let value = input;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (err) {
      const message = err instanceof Error ? err.message : "parse error";
      return parseFail(`invalid JSON: ${message}`);
    }
  }
  const parsed = versionedCircuitV1Schema.safeParse(value);
  if (!parsed.success) return parseFail(issuesToMessage(parsed.error));
  return parseOk(parsed.data);
}

/** Validate and serialize a V1 circuit document. Throws ZodError if invalid. */
export function serializeVersionedCircuit(value: VersionedCircuitV1): string {
  return JSON.stringify(versionedCircuitV1Schema.parse(value));
}

/**
 * Upgrade a legacy localStorage payload to V1. Accepts:
 *   - the historical raw circuit object (`{ system, nodes, edges, inputs }`),
 *   - the existing envelope (`{ version: 1, circuit }`),
 *   - a JSON string of either.
 * Any other `version` is rejected. Never throws.
 */
export function parseLegacyCircuitPayload(
  input: unknown,
): ParseResult<VersionedCircuitV1> {
  let value = input;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (err) {
      const message = err instanceof Error ? err.message : "parse error";
      return parseFail(`invalid JSON: ${message}`);
    }
  }
  if (!isRecord(value)) {
    return parseFail("legacy circuit payload must be a JSON object");
  }
  let body: unknown = value;
  if ("version" in value) {
    if (value.version !== CIRCUIT_SCHEMA_VERSION) {
      return parseFail(`unsupported legacy circuit version: ${String(value.version)}`);
    }
    body = value.circuit;
  }
  return parseVersionedCircuit({
    schemaVersion: CIRCUIT_SCHEMA_VERSION,
    circuit: body,
  });
}

export const versionedCircuitJsonSchema = z.string().refine(
  (json) => {
    try {
      return versionedCircuitV1Schema.safeParse(JSON.parse(json)).success;
    } catch {
      return false;
    }
  },
  { message: "invalid versioned circuit JSON" },
);
