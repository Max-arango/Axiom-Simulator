import { describe, it, expect } from 'vitest';
import { createCpu, loadProgram, run, resetCpu , step } from './vm';
import { encodeInstruction, packTrits } from './isa';

describe('Virtual Machine execution', () => {
  it('executes a simple arithmetic and halt program', () => {
    const cpu = createCpu();
    const program = [
      ...encodeInstruction({ mnemonic: 'LDI', rd: 1, imm9: 10 }),
      ...encodeInstruction({ mnemonic: 'LDI', rd: 2, imm9: 20 }),
      ...encodeInstruction({ mnemonic: 'ADD', rd: 3, ra: 1, rb: 2 }),
      ...encodeInstruction({ mnemonic: 'HALT' }),
    ];
    loadProgram(cpu, program);
    const result = run(cpu);
    expect(result.halted).toBe(true);
    expect(cpu.registers[3]).toBe(30);
  });

  it('handles ADDI and conditional jumps', () => {
    const cpu = createCpu();
    const program = [
      ...encodeInstruction({ mnemonic: 'LDI', rd: 1, imm9: 0 }), // 0, 1
      ...encodeInstruction({ mnemonic: 'ADDI', rd: 1, imm4: 0 }), // 2 (SF = 0)
      ...encodeInstruction({ mnemonic: 'JZ', rd: 0, imm9: 8 }), // 3, 4 (Jumps to address 8)
      ...encodeInstruction({ mnemonic: 'LDI', rd: 2, imm9: 99 }), // 5, 6 (Skipped)
      ...encodeInstruction({ mnemonic: 'HALT' }), // 7
      ...encodeInstruction({ mnemonic: 'LDI', rd: 2, imm9: 42 }), // 8, 9
      ...encodeInstruction({ mnemonic: 'HALT' }), // 10
    ];
    loadProgram(cpu, program);
    run(cpu);
    expect(cpu.registers[2]).toBe(42);
  });

  it('handles stack push and pop operations', () => {
    const cpu = createCpu();
    const program = [
      ...encodeInstruction({ mnemonic: 'LDI', rd: 1, imm9: 77 }),
      ...encodeInstruction({ mnemonic: 'PUSH', ra: 1 }),
      ...encodeInstruction({ mnemonic: 'LDI', rd: 1, imm9: 0 }),
      ...encodeInstruction({ mnemonic: 'POP', rd: 2 }),
      ...encodeInstruction({ mnemonic: 'HALT' }),
    ];
    loadProgram(cpu, program);
    run(cpu);
    expect(cpu.registers[2]).toBe(77);
  });

  it('traps on stack overflow', () => {
    const cpu = createCpu();
    cpu.sp = -1; // Force overflow condition
    const program = [...encodeInstruction({ mnemonic: 'PUSH', ra: 1 }), ...encodeInstruction({ mnemonic: 'HALT' })];
    loadProgram(cpu, program);
    const res = run(cpu);
    expect(res.halted).toBe(true);
    expect(res.trap).toBe('STACK_OVERFLOW');
  });

  it('traps on stack underflow', () => {
    const cpu = createCpu();
    cpu.sp = 728; // Force underflow condition on pop
    const program = [...encodeInstruction({ mnemonic: 'POP', rd: 1 }), ...encodeInstruction({ mnemonic: 'HALT' })];
    loadProgram(cpu, program);
    const res = run(cpu);
    expect(res.halted).toBe(true);
    expect(res.trap).toBe('STACK_UNDERFLOW');
  });

  it('traps on invalid opcode', () => {
    const cpu = createCpu();
    cpu.ram[0] = packTrits([
      { value: 12, size: 3 },
      { value: 0, size: 6 },
    ]); // Reserved opcode 12
    const res = run(cpu);
    expect(res.halted).toBe(true);
    expect(res.trap).toBe('INVALID_OPCODE');
  });

  it('traps on out of bounds PC or memory access', () => {
    const cpu = createCpu();
    cpu.pc = 1000;
    const res = run(cpu);
    expect(res.halted).toBe(true);
    expect(res.trap).toBe('OUT_OF_BOUNDS');

    const cpu2 = createCpu();
    const program = [
      ...encodeInstruction({ mnemonic: 'LDI', rd: 1, imm9: 1000 }),
      ...encodeInstruction({ mnemonic: 'LDI', rd: 2, imm9: 0 }),
      ...encodeInstruction({ mnemonic: 'LOAD', rd: 3, ra: 1, rb: 2 }),
      ...encodeInstruction({ mnemonic: 'HALT' }),
    ];
    loadProgram(cpu2, program);
    const res2 = run(cpu2);
    expect(res2.halted).toBe(true);
    expect(res2.trap).toBe('OUT_OF_BOUNDS');
  });

  it('traps on max cycles', () => {
    const cpu = createCpu();
    const program = [
      ...encodeInstruction({ mnemonic: 'JMP', imm9: 0 }), // Infinite loop
    ];
    loadProgram(cpu, program);
    const res = run(cpu, 50);
    expect(res.halted).toBe(true);
    expect(res.trap).toBe('MAX_CYCLES');
  });

  it('handles boundary -9841 / +9841 overflow wrap and OF flag', () => {
    const cpu = createCpu();
    const program = [
      ...encodeInstruction({ mnemonic: 'LDI', rd: 1, imm9: 9841 }),
      ...encodeInstruction({ mnemonic: 'ADDI', rd: 1, imm4: 2 }), // Overflow beyond 9841
      ...encodeInstruction({ mnemonic: 'HALT' }),
    ];
    loadProgram(cpu, program);
    run(cpu);
    expect(cpu.of).toBe(true);
    expect(cpu.registers[1]).toBeLessThan(9841);
  });

  it('resets CPU state correctly', () => {
    const cpu = createCpu();
    cpu.registers[1] = 50;
    cpu.pc = 10;
    resetCpu(cpu);
    expect(cpu.registers[1]).toBe(0);
    expect(cpu.pc).toBe(0);
    expect(cpu.sp).toBe(728);
  });

  it('CMP compares large signed values without 9-trit wrap distortion', () => {
    const cpu = createCpu();
    const prog = [
      ...encodeInstruction({ mnemonic: 'LDI', rd: 0, imm9: 9000 }),
      ...encodeInstruction({ mnemonic: 'LDI', rd: 1, imm9: -9000 }),
      ...encodeInstruction({ mnemonic: 'CMP', ra: 0, rb: 1 }),
      ...encodeInstruction({ mnemonic: 'HALT' }),
    ];
    loadProgram(cpu, prog);
    const res = run(cpu);
    expect(res.trap).toBeUndefined();
    expect(cpu.sf).toBe(1);

    const cpu2 = createCpu();
    const prog2 = [
      ...encodeInstruction({ mnemonic: 'LDI', rd: 0, imm9: -9000 }),
      ...encodeInstruction({ mnemonic: 'LDI', rd: 1, imm9: 9000 }),
      ...encodeInstruction({ mnemonic: 'CMP', ra: 0, rb: 1 }),
      ...encodeInstruction({ mnemonic: 'HALT' }),
    ];
    loadProgram(cpu2, prog2);
    run(cpu2);
    expect(cpu2.sf).toBe(-1);
  });

  it('traps OUT_OF_BOUNDS when fetching multi-word instruction past RAM end', () => {
    const cpu = createCpu();
    const ldiWord0 = encodeInstruction({ mnemonic: 'LDI', rd: 0, imm9: 1 })[0];
    cpu.ram[728] = ldiWord0;
    cpu.pc = 728;
    const res = step(cpu);
    expect(res.halted).toBe(true);
    expect(res.trap).toBe('OUT_OF_BOUNDS');
  });

  it('preserves SP=728 on stack underflow and does not push on CALL OOB target', () => {
    const cpu = createCpu();
    loadProgram(cpu, encodeInstruction({ mnemonic: 'POP', rd: 0 }));
    const popRes = step(cpu);
    expect(popRes.trap).toBe('STACK_UNDERFLOW');
    expect(cpu.sp).toBe(728);

    const cpu2 = createCpu();
    loadProgram(cpu2, encodeInstruction({ mnemonic: 'CALL', imm9: 900 }));
    const callRes = step(cpu2);
    expect(callRes.trap).toBe('OUT_OF_BOUNDS');
    expect(cpu2.sp).toBe(728);
  });

  it('records cycle-accurate execution trace with isolated register snapshots', () => {
    const cpu = createCpu();
    const prog = [
      ...encodeInstruction({ mnemonic: 'LDI', rd: 0, imm9: 10 }),
      ...encodeInstruction({ mnemonic: 'ADDI', rd: 0, imm4: 5 }),
      ...encodeInstruction({ mnemonic: 'HALT' }),
    ];
    loadProgram(cpu, prog);
    const res = run(cpu, 100, { recordTrace: true });
    expect(res.halted).toBe(true);
    expect(res.trace.length).toBe(3);
    expect(res.trace[0].pc).toBe(0);
    expect(res.trace[0].instruction).toBe('LDI R0, 10');
    expect(res.trace[0].registers[0]).toBe(10);
    expect(res.trace[1].pc).toBe(2);
    expect(res.trace[1].registers[0]).toBe(15);
    expect(res.trace[0].registers[0]).toBe(10); // not mutated by step 1
  });
});
