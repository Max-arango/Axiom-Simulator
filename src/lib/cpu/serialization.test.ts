import { describe, it, expect } from 'vitest';
import {
  serializeCpuProgram,
  deserializeCpuProgram,
  serializeCpuSnapshot,
  deserializeCpuSnapshot,
  parseCpuProgramDocument,
  parseCpuSnapshotDocument,
  CpuProgramDocument,
  CpuSnapshotDocument,
} from './serialization';

describe('Serialization and Validation', () => {
  it('successfully round-trips valid CPU program document', () => {
    const doc: CpuProgramDocument = {
      schemaVersion: 1,
      name: 'Test Program',
      description: 'A test program description',
      source: 'LDI R0, 42\nHALT',
      createdAt: '2026-01-01T00:00:00.000Z',
    };

    const json = serializeCpuProgram(doc);
    const parsed = deserializeCpuProgram(json);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.name).toBe('Test Program');
      expect(parsed.data.schemaVersion).toBe(1);
      expect(parsed.data.source).toBe(doc.source);
    }
  });

  it('successfully round-trips valid CPU snapshot document', () => {
    const doc: CpuSnapshotDocument = {
      schemaVersion: 1,
      name: 'Test Snapshot',
      regs: [42, 0, 0, 0, 0, 0, 0, 0, 0],
      pc: 10,
      sp: 720,
      sf: 1,
      of: false,
      cycles: 100,
      status: 'halted',
      ram: new Array<number>(729).fill(0),
      createdAt: '2026-01-01T00:00:00.000Z',
    };

    const json = serializeCpuSnapshot(doc);
    const parsed = deserializeCpuSnapshot(json);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.schemaVersion).toBe(1);
      expect(parsed.data.pc).toBe(10);
      expect(parsed.data.regs[0]).toBe(42);
      expect(parsed.data.ram.length).toBe(729);
    }
  });

  it('handles schemaVersion mismatch or invalid structure gracefully (never throws)', () => {
    const badProgram = {
      schemaVersion: 2,
      name: 'Bad Version',
      source: 'HALT',
    };
    const res1 = parseCpuProgramDocument(badProgram);
    expect(res1.ok).toBe(false);

    const badSnapshot = {
      schemaVersion: 1,
      regs: [99999], // out of range word
      pc: -5,
      sp: 1000,
      sf: 2, // invalid SF
      of: 'not-a-bool',
      cycles: -1,
      status: 'unknown',
      ram: [0], // wrong length
    };
    const res2 = parseCpuSnapshotDocument(badSnapshot);
    expect(res2.ok).toBe(false);

    const badJson = '{ invalid json ... ';
    const res3 = deserializeCpuProgram(badJson);
    expect(res3.ok).toBe(false);

    const res4 = deserializeCpuSnapshot(badJson);
    expect(res4.ok).toBe(false);
  });

  it('rejects invalid status values in snapshot documents', () => {
    const doc = {
      schemaVersion: 1,
      regs: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      pc: 0,
      sp: 728,
      sf: 0,
      of: false,
      cycles: 0,
      status: 'bogus_status',
      ram: new Array<number>(729).fill(0),
    };
    const res = parseCpuSnapshotDocument(doc);
    expect(res.ok).toBe(false);
  });
});
