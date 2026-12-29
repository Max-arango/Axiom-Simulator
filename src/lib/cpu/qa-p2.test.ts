import { describe, it, expect } from 'vitest';
import {
  assemble,
  deserializeCpuProgram,
  serializeCpuProgram,
  cpuAssemblySync,
  cpuCanExecute,
  CPU_PROGRAM_MAX_SOURCE_LINES,
} from './index';

describe('CPU P2: import limits', () => {
  it('rejects sources with too many lines', () => {
    const source = Array.from({ length: CPU_PROGRAM_MAX_SOURCE_LINES + 1 }, () => 'NOP').join('\n');
    const res = deserializeCpuProgram(serializeCpuProgram({ schemaVersion: 1, name: 'big', source }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('too many lines');
  });

  it('rejects sources with too many characters', () => {
    const source = '; ' + 'x'.repeat(70 * 1024);
    const res = deserializeCpuProgram(JSON.stringify({ schemaVersion: 1, name: 'big', source }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('too large');
  });

  it('accepts a normal program', () => {
    const res = deserializeCpuProgram(serializeCpuProgram({ schemaVersion: 1, name: 'ok', source: 'NOP\nHALT' }));
    expect(res.ok).toBe(true);
  });
});

describe('CPU P2: stale program state', () => {
  it('is ready only when source equals the assembled source and there are no errors', () => {
    expect(cpuAssemblySync('NOP', 'NOP', 0)).toBe('ready');
    expect(cpuAssemblySync('NOP\nHALT', 'NOP', 0)).toBe('modified');
    expect(cpuAssemblySync('NOP', null, 0)).toBe('modified');
    expect(cpuAssemblySync('NOP', 'NOP', 1)).toBe('error');
    expect(cpuCanExecute('ready')).toBe(true);
    expect(cpuCanExecute('modified')).toBe(false);
    expect(cpuCanExecute('error')).toBe(false);
  });
});

describe('CPU P2: assembler diagnostics', () => {
  it('rejects an empty program', () => {
    const res = assemble('  \n; only a comment\n');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors[0].message).toMatch(/empty/);
  });

  it('reports second-pass errors together with first-pass errors', () => {
    const res = assemble('FOO R0\nLDI R9, 1\nHALT');
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.map((e) => e.line)).toEqual([1, 2]);
    }
  });
});
