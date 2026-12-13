import { z } from "zod";
import type { QutritGateStep, SingleGateName, TwoQutritGateName } from "./circuit.ts";

const SingleGateNameSchema = z.enum([
  "I3", "X3", "X3_DAG", "Z3", "Z3_DAG", "H3", "H3_DAG",
  "SWAP01", "SWAP12", "SWAP02", "R01", "R12", "R02", "P1", "P2"
]);

const TwoQutritGateNameSchema = z.enum([
  "CSUM", "CSUM_DAG", "CZ3", "SWAP3"
]);

const QutritStepSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("single"),
    gate: SingleGateNameSchema,
    target: z.union([z.literal(0), z.literal(1)]),
    theta: z.number().optional(),
    phi: z.number().optional(),
  }),
  z.object({
    kind: z.literal("two"),
    gate: TwoQutritGateNameSchema,
    control: z.union([z.literal(0), z.literal(1)]),
    target: z.union([z.literal(0), z.literal(1)]),
  }),
]);

export const QutritCircuitDocumentSchema = z.object({
  schemaVersion: z.literal(1),
  name: z.string(),
  initial: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  /** Optional qutrit count; older documents without it are inferred from their steps. */
  mode: z.union([z.literal(1), z.literal(2)]).optional(),
  steps: z.array(QutritStepSchema),
  createdAt: z.string().datetime().optional(),
});

export type QutritCircuitDocument = z.infer<typeof QutritCircuitDocumentSchema>;

export function serializeCircuit(doc: QutritCircuitDocument): string {
  return JSON.stringify(doc, null, 2);
}

export type ParseResult =
  | { ok: true; document: QutritCircuitDocument }
  | { ok: false; error: string };

export function parseCircuitDocument(text: string): ParseResult {
  try {
    const raw = JSON.parse(text);
    const result = QutritCircuitDocumentSchema.safeParse(raw);
    if (!result.success) {
      return { ok: false, error: result.error.message };
    }
    return { ok: true, document: result.data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid JSON" };
  }
}
