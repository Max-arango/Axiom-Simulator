import { MIN_WORD, MAX_WORD, wrapWord9, signOf, minWord9, maxWord9, shlWord9, shrWord9 } from './trit-word';
import { decodeInstruction, disassembleInstruction } from './isa';

export type TrapReason =
  | 'OUT_OF_BOUNDS'
  | 'STACK_OVERFLOW'
  | 'STACK_UNDERFLOW'
  | 'INVALID_OPCODE'
  | 'MAX_CYCLES';

export interface CpuState {
  ram: number[];
  registers: number[];
  pc: number;
  sp: number;
  sf: number;
  of: boolean;
  halted: boolean;
  cycles: number;
}

export interface TraceEntry {
  pc: number;
  instruction: string;
  registers: number[];
  sp: number;
  sf: number;
  of: boolean;
}

export function createCpu(): CpuState {
  return {
    ram: new Array<number>(729).fill(0),
    registers: new Array<number>(9).fill(0),
    pc: 0,
    sp: 728,
    sf: 0,
    of: false,
    halted: false,
    cycles: 0,
  };
}

export function resetCpu(state: CpuState): void {
  state.ram.fill(0);
  state.registers.fill(0);
  state.pc = 0;
  state.sp = 728;
  state.sf = 0;
  state.of = false;
  state.halted = false;
  state.cycles = 0;
}

export function loadProgram(state: CpuState, program: number[], origin: number = 0): void {
  if (origin < 0 || origin + program.length > 729) {
    throw new Error('Program exceeds RAM bounds (729 words)');
  }
  for (let i = 0; i < program.length; i++) {
    state.ram[origin + i] = wrapWord9(program[i]);
  }
}

export function step(state: CpuState): { halted: boolean; trap?: TrapReason; trace?: TraceEntry } {
  if (state.halted) {
    return { halted: true };
  }

  if (state.pc < 0 || state.pc > 728) {
    state.halted = true;
    return { halted: true, trap: 'OUT_OF_BOUNDS' };
  }

  const pcBefore = state.pc;
  const inst = decodeInstruction(state.ram, state.pc);

  if (inst.code === 12 || inst.code === 13 || inst.mnemonic === 'RESERVED') {
    state.halted = true;
    return { halted: true, trap: 'INVALID_OPCODE' };
  }

  if (state.pc + inst.wordsConsumed > 729) {
    state.halted = true;
    return { halted: true, trap: 'OUT_OF_BOUNDS' };
  }

  switch (inst.mnemonic) {
    case 'NOP': {
      state.pc += 1;
      break;
    }
    case 'HALT': {
      state.halted = true;
      state.pc += 1;
      break;
    }
    case 'LDI': {
      const rd = inst.rd ?? 0;
      const val = wrapWord9(inst.imm9 ?? 0);
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.of = false;
      state.pc += 2;
      break;
    }
    case 'ADDI': {
      const rd = inst.rd ?? 0;
      const cur = state.registers[rd];
      const imm = inst.imm4 ?? 0;
      const mathRes = cur + imm;
      state.of = mathRes < MIN_WORD || mathRes > MAX_WORD;
      const val = wrapWord9(mathRes);
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.pc += 1;
      break;
    }
    case 'MOV': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const val = state.registers[ra];
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.of = false;
      state.pc += 1;
      break;
    }
    case 'LOAD': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const rb = inst.rb ?? 0;
      const addr = state.registers[ra] + state.registers[rb];
      if (addr < 0 || addr > 728) {
        state.halted = true;
        return { halted: true, trap: 'OUT_OF_BOUNDS' };
      }
      const val = state.ram[addr];
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.of = false;
      state.pc += 1;
      break;
    }
    case 'STORE': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const rb = inst.rb ?? 0;
      const addr = state.registers[ra] + state.registers[rb];
      if (addr < 0 || addr > 728) {
        state.halted = true;
        return { halted: true, trap: 'OUT_OF_BOUNDS' };
      }
      state.ram[addr] = state.registers[rd];
      state.pc += 1;
      break;
    }
    case 'PUSH': {
      const ra = inst.ra ?? 0;
      const val = state.registers[ra];
      if (state.sp < 0) {
        state.halted = true;
        return { halted: true, trap: 'STACK_OVERFLOW' };
      }
      state.ram[state.sp] = val;
      state.sp -= 1;
      state.pc += 1;
      break;
    }
    case 'POP': {
      const rd = inst.rd ?? 0;
      if (state.sp >= 728) {
        state.halted = true;
        return { halted: true, trap: 'STACK_UNDERFLOW' };
      }
      state.sp += 1;
      const val = state.ram[state.sp];
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.of = false;
      state.pc += 1;
      break;
    }
    case 'ADD': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const rb = inst.rb ?? 0;
      const mathRes = state.registers[ra] + state.registers[rb];
      state.of = mathRes < MIN_WORD || mathRes > MAX_WORD;
      const val = wrapWord9(mathRes);
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.pc += 1;
      break;
    }
    case 'SUB': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const rb = inst.rb ?? 0;
      const mathRes = state.registers[ra] - state.registers[rb];
      state.of = mathRes < MIN_WORD || mathRes > MAX_WORD;
      const val = wrapWord9(mathRes);
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.pc += 1;
      break;
    }
    case 'NEG': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const mathRes = -state.registers[ra];
      state.of = mathRes < MIN_WORD || mathRes > MAX_WORD;
      const val = wrapWord9(mathRes);
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.pc += 1;
      break;
    }
    case 'MUL': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const rb = inst.rb ?? 0;
      const mathRes = state.registers[ra] * state.registers[rb];
      state.of = mathRes < MIN_WORD || mathRes > MAX_WORD;
      const val = wrapWord9(mathRes);
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.pc += 1;
      break;
    }
    case 'MIN': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const rb = inst.rb ?? 0;
      const val = minWord9(state.registers[ra], state.registers[rb]);
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.of = false;
      state.pc += 1;
      break;
    }
    case 'MAX': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const rb = inst.rb ?? 0;
      const val = maxWord9(state.registers[ra], state.registers[rb]);
      state.registers[rd] = val;
      state.sf = signOf(val);
      state.of = false;
      state.pc += 1;
      break;
    }
    case 'SHL': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const res = shlWord9(state.registers[ra]);
      state.registers[rd] = res.value;
      state.of = res.overflow;
      state.sf = signOf(res.value);
      state.pc += 1;
      break;
    }
    case 'SHR': {
      const rd = inst.rd ?? 0;
      const ra = inst.ra ?? 0;
      const res = shrWord9(state.registers[ra]);
      state.registers[rd] = res.value;
      state.of = false;
      state.sf = signOf(res.value);
      state.pc += 1;
      break;
    }
    case 'CMP': {
      const ra = inst.ra ?? 0;
      const rb = inst.rb ?? 0;
      const a = state.registers[ra];
      const b = state.registers[rb];
      state.sf = a < b ? -1 : a > b ? 1 : 0;
      state.of = false;
      state.pc += 1;
      break;
    }
    case 'JMP': {
      const target = inst.imm9 ?? 0;
      if (target < 0 || target > 728) {
        state.halted = true;
        return { halted: true, trap: 'OUT_OF_BOUNDS' };
      }
      state.pc = target;
      break;
    }
    case 'JZ': {
      if (state.sf === 0) {
        const target = inst.imm9 ?? 0;
        if (target < 0 || target > 728) {
          state.halted = true;
          return { halted: true, trap: 'OUT_OF_BOUNDS' };
        }
        state.pc = target;
      } else {
        state.pc += 2;
      }
      break;
    }
    case 'JNEG': {
      if (state.sf === -1) {
        const target = inst.imm9 ?? 0;
        if (target < 0 || target > 728) {
          state.halted = true;
          return { halted: true, trap: 'OUT_OF_BOUNDS' };
        }
        state.pc = target;
      } else {
        state.pc += 2;
      }
      break;
    }
    case 'JPOS': {
      if (state.sf === 1) {
        const target = inst.imm9 ?? 0;
        if (target < 0 || target > 728) {
          state.halted = true;
          return { halted: true, trap: 'OUT_OF_BOUNDS' };
        }
        state.pc = target;
      } else {
        state.pc += 2;
      }
      break;
    }
    case 'BR3': {
      let target = 0;
      if (state.sf === -1) {
        target = inst.imm9_1 ?? 0;
      } else if (state.sf === 0) {
        target = inst.imm9_2 ?? 0;
      } else {
        target = inst.imm9_3 ?? 0;
      }
      if (target < 0 || target > 728) {
        state.halted = true;
        return { halted: true, trap: 'OUT_OF_BOUNDS' };
      }
      state.pc = target;
      break;
    }
    case 'CALL': {
      const target = inst.imm9 ?? 0;
      if (target < 0 || target > 728) {
        state.halted = true;
        return { halted: true, trap: 'OUT_OF_BOUNDS' };
      }
      if (state.sp < 0) {
        state.halted = true;
        return { halted: true, trap: 'STACK_OVERFLOW' };
      }
      state.ram[state.sp] = state.pc + 2;
      state.sp -= 1;
      state.pc = target;
      break;
    }
    case 'RET': {
      if (state.sp >= 728) {
        state.halted = true;
        return { halted: true, trap: 'STACK_UNDERFLOW' };
      }
      state.sp += 1;
      const target = state.ram[state.sp];
      if (target < 0 || target > 728) {
        state.halted = true;
        return { halted: true, trap: 'OUT_OF_BOUNDS' };
      }
      state.pc = target;
      break;
    }
    default: {
      state.halted = true;
      return { halted: true, trap: 'INVALID_OPCODE' };
    }
  }

  state.cycles += 1;
  const trace: TraceEntry = {
    pc: pcBefore,
    instruction: disassembleInstruction(inst),
    registers: [...state.registers],
    sp: state.sp,
    sf: state.sf,
    of: state.of,
  };
  return { halted: state.halted, trace };
}

export function run(
  state: CpuState,
  maxCycles: number = 10000,
  options?: { recordTrace?: boolean }
): { halted: boolean; trap?: TrapReason; cycles: number; trace: TraceEntry[] } {
  const trace: TraceEntry[] = [];
  const recordTrace = options?.recordTrace ?? false;
  while (!state.halted && state.cycles < maxCycles) {
    const res = step(state);
    if (recordTrace && res.trace) {
      trace.push(res.trace);
    }
    if (res.trap) {
      return { halted: true, trap: res.trap, cycles: state.cycles, trace };
    }
  }
  if (!state.halted && state.cycles >= maxCycles) {
    state.halted = true;
    return { halted: true, trap: 'MAX_CYCLES', cycles: state.cycles, trace };
  }
  return { halted: state.halted, cycles: state.cycles, trace };
}
