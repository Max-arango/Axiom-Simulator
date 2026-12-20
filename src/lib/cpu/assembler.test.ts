import { describe, it, expect } from 'vitest';
import { assemble } from './assembler';
import { createCpu, loadProgram, run } from './vm';

describe('Assembler', () => {
  it('assembles a simple program with labels, comments, and .word', () => {
    const source = `
      ; Test program
      .org 0
      start:
        LDI R0, 42
        ADDI R0, 5
        JMP end
      unused:
        NOP
      end:
        HALT
      data_val:
        .word 123, 0t10T, start
    `;
    const res = assemble(source);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.words.length).toBeGreaterThan(0);
    expect(res.labels['start']).toBe(0);
    expect(res.labels['end']).toBe(6);
    expect(res.sourceMap[0]).toBeDefined();
  });

  it('handles forward and backward label references correctly', () => {
    const source = `
        JMP target
      back_target:
        NOP
        HALT
      target:
        JMP back_target
    `;
    const res = assemble(source);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const cpu = createCpu();
    loadProgram(cpu, res.words);
    const execRes = run(cpu, 10);
    expect(execRes.halted).toBe(true);
  });

  it('assembles BR3 with 3 label targets', () => {
    const source = `
        CMP R0, R1
        BR3 lbl_neg, lbl_zero, lbl_pos
      lbl_neg:
        LDI R2, -1
        HALT
      lbl_zero:
        LDI R2, 0
        HALT
      lbl_pos:
        LDI R2, 1
        HALT
    `;
    const res = assemble(source);
    expect(res.ok).toBe(true);
  });

  it('collects errors for invalid assembly input without throwing', () => {
    const badSources = [
      'UNKNOWN_MNEMONIC R0, R1',
      'LDI R10, 5',
      'ADDI R0, 100',
      'dup: NOP\ndup: HALT',
      'ADD R0, R1',
      '.org 99999',
    ];

    for (const src of badSources) {
      const res = assemble(src);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errors.length).toBeGreaterThan(0);
      }
    }
  });

  it('rejects undefined labels, bare register numbers, and extra operands cleanly', () => {
    const badCases = [
      'JMP nonexistent_label',
      'LDI R0, missing_sym',
      'STORE R2, R5, 0',
      'HALT R0',
      'JMP R0, 10',
    ];
    for (const src of badCases) {
      const res = assemble(src);
      expect(res.ok).toBe(false);
    }
  });

  it('parses 0t balanced ternary literals and pads .org gaps correctly', () => {
    const src = `
      LDI R0, 0t10T
      HALT
      .org 10
      data_lbl:
      .word 0tT01
    `;
    const res = assemble(src);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.labels['data_lbl']).toBe(10);
    expect(res.words.length).toBe(11);
    expect(res.words[1]).toBe(8);
    expect(res.words[10]).toBe(-8);
  });
});
