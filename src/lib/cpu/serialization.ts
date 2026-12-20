import { z } from 'zod';
import { MIN_WORD, MAX_WORD } from './trit-word';

export const CpuProgramDocumentSchema = z.object({
  schemaVersion: z.literal(1),
  name: z.string(),
  description: z.string().optional(),
  source: z.string(),
  createdAt: z.string().optional(),
});

export type CpuProgramDocument = z.infer<typeof CpuProgramDocumentSchema>;

export const CpuSnapshotDocumentSchema = z.object({
  schemaVersion: z.literal(1),
  name: z.string().optional(),
  regs: z.array(z.number().int().min(MIN_WORD).max(MAX_WORD)).length(9),
  pc: z.number().int().min(0).max(728),
  sp: z.number().int().min(-1).max(728),
  sf: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
  of: z.boolean(),
  cycles: z.number().int().min(0),
  status: z.enum(['running', 'halted', 'trapped']),
  trap: z.enum(['OUT_OF_BOUNDS', 'STACK_OVERFLOW', 'STACK_UNDERFLOW', 'INVALID_OPCODE', 'MAX_CYCLES']).optional(),
  ram: z.array(z.number().int().min(MIN_WORD).max(MAX_WORD)).length(729),
  createdAt: z.string().optional(),
});

export type CpuSnapshotDocument = z.infer<typeof CpuSnapshotDocumentSchema>;

export type ProgramParseResult =
  | { ok: true; data: CpuProgramDocument }
  | { ok: false; error: string };

export type SnapshotParseResult =
  | { ok: true; data: CpuSnapshotDocument }
  | { ok: false; error: string };

export function parseCpuProgramDocument(input: unknown): ProgramParseResult {
  try {
    const result = CpuProgramDocumentSchema.safeParse(input);
    if (!result.success) {
      return { ok: false, error: result.error.message };
    }
    return { ok: true, data: result.data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid program document' };
  }
}

export function parseCpuSnapshotDocument(input: unknown): SnapshotParseResult {
  try {
    const result = CpuSnapshotDocumentSchema.safeParse(input);
    if (!result.success) {
      return { ok: false, error: result.error.message };
    }
    return { ok: true, data: result.data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid snapshot document' };
  }
}

export function serializeCpuProgram(doc: CpuProgramDocument): string {
  return JSON.stringify(doc, null, 2);
}

export function deserializeCpuProgram(json: string): ProgramParseResult {
  try {
    const raw = JSON.parse(json);
    return parseCpuProgramDocument(raw);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Malformed JSON' };
  }
}

export function serializeCpuSnapshot(doc: CpuSnapshotDocument): string {
  return JSON.stringify(doc, null, 2);
}

export function deserializeCpuSnapshot(json: string): SnapshotParseResult {
  try {
    const raw = JSON.parse(json);
    return parseCpuSnapshotDocument(raw);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Malformed JSON' };
  }
}
