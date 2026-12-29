import { MIN_WORD, MAX_WORD } from './trit-word';
import type { SafeParseResult, SafeParseSchema } from '../share-url';

export type CpuStatus = 'running' | 'halted' | 'trapped';
export type CpuTrap =
  | 'OUT_OF_BOUNDS'
  | 'STACK_OVERFLOW'
  | 'STACK_UNDERFLOW'
  | 'INVALID_OPCODE'
  | 'MAX_CYCLES';

export interface CpuProgramDocument {
  schemaVersion: 1;
  name: string;
  description?: string;
  source: string;
  createdAt?: string;
}

export interface CpuSnapshotDocument {
  schemaVersion: 1;
  name?: string;
  regs: number[];
  pc: number;
  sp: number;
  sf: -1 | 0 | 1;
  of: boolean;
  cycles: number;
  status: CpuStatus;
  trap?: CpuTrap;
  ram: number[];
  createdAt?: string;
}

const VALID_STATUSES = new Set<string>(['running', 'halted', 'trapped']);
const VALID_TRAPS = new Set<string>([
  'OUT_OF_BOUNDS',
  'STACK_OVERFLOW',
  'STACK_UNDERFLOW',
  'INVALID_OPCODE',
  'MAX_CYCLES',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isWordArray(value: unknown, expectedLength: number): value is number[] {
  if (!Array.isArray(value) || value.length !== expectedLength) return false;
  for (let i = 0; i < expectedLength; i++) {
    if (!isIntInRange(value[i], MIN_WORD, MAX_WORD)) return false;
  }
  return true;
}

function fail<T>(message: string): SafeParseResult<T> {
  return { success: false, error: { message } };
}

export const CpuProgramDocumentSchema: SafeParseSchema<CpuProgramDocument> = {
  safeParse(input: unknown): SafeParseResult<CpuProgramDocument> {
    if (!isRecord(input)) return fail('Expected object');
    if (input.schemaVersion !== 1) return fail('schemaVersion must be 1');
    if (typeof input.name !== 'string') return fail('name must be a string');
    if (input.description !== undefined && typeof input.description !== 'string') {
      return fail('description must be a string');
    }
    if (typeof input.source !== 'string') return fail('source must be a string');
    const limitError = cpuSourceLimitError(input.source);
    if (limitError) return fail(limitError);
    if (input.createdAt !== undefined && typeof input.createdAt !== 'string') {
      return fail('createdAt must be a string');
    }
    const data: CpuProgramDocument = {
      schemaVersion: 1,
      name: input.name,
      source: input.source,
    };
    if (input.description !== undefined) data.description = input.description;
    if (input.createdAt !== undefined) data.createdAt = input.createdAt;
    return { success: true, data };
  },
};

export const CpuSnapshotDocumentSchema: SafeParseSchema<CpuSnapshotDocument> = {
  safeParse(input: unknown): SafeParseResult<CpuSnapshotDocument> {
    if (!isRecord(input)) return fail('Expected object');
    if (input.schemaVersion !== 1) return fail('schemaVersion must be 1');
    if (input.name !== undefined && typeof input.name !== 'string') {
      return fail('name must be a string');
    }
    if (!isWordArray(input.regs, 9)) return fail('regs must be 9 valid trit words');
    if (!isIntInRange(input.pc, 0, 728)) return fail('pc must be an integer in [0, 728]');
    if (!isIntInRange(input.sp, -1, 728)) return fail('sp must be an integer in [-1, 728]');
    if (input.sf !== -1 && input.sf !== 0 && input.sf !== 1) {
      return fail('sf must be -1, 0, or 1');
    }
    if (typeof input.of !== 'boolean') return fail('of must be a boolean');
    if (typeof input.cycles !== 'number' || !Number.isInteger(input.cycles) || input.cycles < 0) {
      return fail('cycles must be a non-negative integer');
    }
    if (typeof input.status !== 'string' || !VALID_STATUSES.has(input.status)) {
      return fail('status must be running, halted, or trapped');
    }
    if (input.trap !== undefined && (typeof input.trap !== 'string' || !VALID_TRAPS.has(input.trap))) {
      return fail('trap must be a valid CPU trap code');
    }
    if (!isWordArray(input.ram, 729)) return fail('ram must be 729 valid trit words');
    if (input.createdAt !== undefined && typeof input.createdAt !== 'string') {
      return fail('createdAt must be a string');
    }

    const data: CpuSnapshotDocument = {
      schemaVersion: 1,
      regs: input.regs,
      pc: input.pc,
      sp: input.sp,
      sf: input.sf,
      of: input.of,
      cycles: input.cycles,
      status: input.status as CpuStatus,
      ram: input.ram,
    };
    if (input.name !== undefined) data.name = input.name;
    if (input.trap !== undefined) data.trap = input.trap as CpuTrap;
    if (input.createdAt !== undefined) data.createdAt = input.createdAt;
    return { success: true, data };
  },
};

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

/** Import limits: RAM holds 729 words, so larger programs can never be loaded anyway. */
export const CPU_PROGRAM_MAX_FILE_BYTES = 64 * 1024;
export const CPU_PROGRAM_MAX_SOURCE_CHARS = 64 * 1024;
export const CPU_PROGRAM_MAX_SOURCE_LINES = 2000;
export const CPU_SOURCE_TOO_LARGE = 'Program source is too large';
export const CPU_SOURCE_TOO_MANY_LINES = 'Program source has too many lines';

export function cpuSourceLimitError(source: string): string | null {
  if (source.length > CPU_PROGRAM_MAX_SOURCE_CHARS) {
    return `${CPU_SOURCE_TOO_LARGE} (${source.length} chars, max ${CPU_PROGRAM_MAX_SOURCE_CHARS})`;
  }
  let lines = 1;
  for (let i = 0; i < source.length; i++) {
    if (source.charCodeAt(i) === 10) lines++;
  }
  if (lines > CPU_PROGRAM_MAX_SOURCE_LINES) {
    return `${CPU_SOURCE_TOO_MANY_LINES} (${lines} lines, max ${CPU_PROGRAM_MAX_SOURCE_LINES})`;
  }
  return null;
}

export function deserializeCpuProgram(json: string): ProgramParseResult {
  if (json.length > CPU_PROGRAM_MAX_FILE_BYTES * 2) {
    return { ok: false, error: `${CPU_SOURCE_TOO_LARGE} (max ${CPU_PROGRAM_MAX_FILE_BYTES} bytes)` };
  }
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
