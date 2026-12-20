import { describe, it, expect } from 'vitest';
import { CPU_PRESETS } from './presets';
import { assemble } from './assembler';
import { createCpu, loadProgram, run } from './vm';

describe('CPU Presets', () => {
  it('assembles and executes fibonacci preset correctly', () => {
    const preset = CPU_PRESETS.find((p) => p.id === 'fibonacci');
    expect(preset).toBeDefined();
    if (!preset) return;

    const asm = assemble(preset.source);
    expect(asm.ok).toBe(true);
    if (!asm.ok) return;

    const cpu = createCpu();
    loadProgram(cpu, asm.words);
    const res = run(cpu, 1000);

    expect(res.halted).toBe(true);
    expect(res.trap).toBeUndefined();
    expect(cpu.registers[0]).toBe(55); // F(10)
    expect(cpu.ram[100]).toBe(0);
    expect(cpu.ram[101]).toBe(1);
    expect(cpu.ram[110]).toBe(55);
    expect(cpu.cycles).toBeGreaterThan(0);
  });

  it('assembles and executes array-sum preset correctly', () => {
    const preset = CPU_PRESETS.find((p) => p.id === 'array-sum');
    expect(preset).toBeDefined();
    if (!preset) return;

    const asm = assemble(preset.source);
    expect(asm.ok).toBe(true);
    if (!asm.ok) return;

    const cpu = createCpu();
    loadProgram(cpu, asm.words);
    const res = run(cpu, 1000);

    expect(res.halted).toBe(true);
    expect(res.trap).toBeUndefined();
    expect(cpu.registers[0]).toBe(26); // 10 - 5 + 3 - 2 + 20 = 26
    expect(cpu.cycles).toBeGreaterThan(0);
  });

  it('assembles and executes ternary-sign-classifier preset correctly', () => {
    const preset = CPU_PRESETS.find((p) => p.id === 'ternary-sign-classifier');
    expect(preset).toBeDefined();
    if (!preset) return;

    const asm = assemble(preset.source);
    expect(asm.ok).toBe(true);
    if (!asm.ok) return;

    const cpu = createCpu();
    loadProgram(cpu, asm.words);
    const res = run(cpu, 2000);

    expect(res.halted).toBe(true);
    expect(res.trap).toBeUndefined();
    expect(cpu.ram[200]).toBe(2); // 2 negatives: -3, -1
    expect(cpu.ram[201]).toBe(3); // 3 zeros: 0, 0, 0
    expect(cpu.ram[202]).toBe(2); // 2 positives: 5, 2
    expect(cpu.cycles).toBeGreaterThan(0);
  });

  it('assembles and executes recursive-factorial preset correctly', () => {
    const preset = CPU_PRESETS.find((p) => p.id === 'recursive-factorial');
    expect(preset).toBeDefined();
    if (!preset) return;

    const asm = assemble(preset.source);
    expect(asm.ok).toBe(true);
    if (!asm.ok) return;

    const cpu = createCpu();
    loadProgram(cpu, asm.words);
    const res = run(cpu, 5000);

    expect(res.halted).toBe(true);
    expect(res.trap).toBeUndefined();
    expect(cpu.registers[0]).toBe(720); // 6! = 720
    expect(cpu.cycles).toBeGreaterThan(0);
  });
});
