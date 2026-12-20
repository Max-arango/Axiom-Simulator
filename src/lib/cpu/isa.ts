import { intToTritsN, tritsNToInt, trits9ToInt, intToTrits9 } from './trit-word';

export type InstructionFormat = 'R' | 'I' | 'Ext2' | 'Ext4';

export interface OpcodeMeta {
  code: number;
  mnemonic: string;
  format: InstructionFormat;
  wordCount: number;
  description: string;
}

export const OPCODES = {
  NOP: -13,
  HALT: -12,
  LDI: -11,
  ADDI: -10,
  MOV: -9,
  LOAD: -8,
  STORE: -7,
  PUSH: -6,
  POP: -5,
  ADD: -4,
  SUB: -3,
  NEG: -2,
  MUL: -1,
  MIN: 0,
  MAX: 1,
  SHL: 2,
  SHR: 3,
  CMP: 4,
  JMP: 5,
  JZ: 6,
  JNEG: 7,
  JPOS: 8,
  BR3: 9,
  CALL: 10,
  RET: 11,
  RESERVED_12: 12,
  RESERVED_13: 13,
} as const;

export const OPCODE_METADATA: Record<number, OpcodeMeta> = {
  [-13]: { code: -13, mnemonic: 'NOP', format: 'R', wordCount: 1, description: 'No operation.' },
  [-12]: { code: -12, mnemonic: 'HALT', format: 'R', wordCount: 1, description: 'Stop execution.' },
  [-11]: { code: -11, mnemonic: 'LDI', format: 'Ext2', wordCount: 2, description: 'rd = imm9.' },
  [-10]: { code: -10, mnemonic: 'ADDI', format: 'I', wordCount: 1, description: 'rd = wrap9(rd + imm4).' },
  [-9]: { code: -9, mnemonic: 'MOV', format: 'R', wordCount: 1, description: 'rd = ra.' },
  [-8]: { code: -8, mnemonic: 'LOAD', format: 'R', wordCount: 1, description: 'addr = ra + rb; rd = RAM[addr].' },
  [-7]: { code: -7, mnemonic: 'STORE', format: 'R', wordCount: 1, description: 'addr = ra + rb; RAM[addr] = rd.' },
  [-6]: { code: -6, mnemonic: 'PUSH', format: 'R', wordCount: 1, description: 'RAM[SP] = ra; SP--.' },
  [-5]: { code: -5, mnemonic: 'POP', format: 'R', wordCount: 1, description: 'SP++; rd = RAM[SP].' },
  [-4]: { code: -4, mnemonic: 'ADD', format: 'R', wordCount: 1, description: 'rd = wrap9(ra + rb).' },
  [-3]: { code: -3, mnemonic: 'SUB', format: 'R', wordCount: 1, description: 'rd = wrap9(ra - rb).' },
  [-2]: { code: -2, mnemonic: 'NEG', format: 'R', wordCount: 1, description: 'rd = -ra.' },
  [-1]: { code: -1, mnemonic: 'MUL', format: 'R', wordCount: 1, description: 'rd = wrap9(ra * rb).' },
  [0]: { code: 0, mnemonic: 'MIN', format: 'R', wordCount: 1, description: 'rd = tritwise_min(ra, rb).' },
  [1]: { code: 1, mnemonic: 'MAX', format: 'R', wordCount: 1, description: 'rd = tritwise_max(ra, rb).' },
  [2]: { code: 2, mnemonic: 'SHL', format: 'R', wordCount: 1, description: 'Shift left.' },
  [3]: { code: 3, mnemonic: 'SHR', format: 'R', wordCount: 1, description: 'Shift right.' },
  [4]: { code: 4, mnemonic: 'CMP', format: 'R', wordCount: 1, description: 'SF = sign(ra - rb).' },
  [5]: { code: 5, mnemonic: 'JMP', format: 'Ext2', wordCount: 2, description: 'PC = imm9.' },
  [6]: { code: 6, mnemonic: 'JZ', format: 'Ext2', wordCount: 2, description: 'if SF == 0: PC = imm9.' },
  [7]: { code: 7, mnemonic: 'JNEG', format: 'Ext2', wordCount: 2, description: 'if SF == -1: PC = imm9.' },
  [8]: { code: 8, mnemonic: 'JPOS', format: 'Ext2', wordCount: 2, description: 'if SF == +1: PC = imm9.' },
  [9]: { code: 9, mnemonic: 'BR3', format: 'Ext4', wordCount: 4, description: 'Branch 3 ways on SF.' },
  [10]: { code: 10, mnemonic: 'CALL', format: 'Ext2', wordCount: 2, description: 'PUSH(PC+2); PC = imm9.' },
  [11]: { code: 11, mnemonic: 'RET', format: 'R', wordCount: 1, description: 'PC = POP().' },
  [12]: { code: 12, mnemonic: 'RESERVED', format: 'R', wordCount: 1, description: 'Trap INVALID_OPCODE.' },
  [13]: { code: 13, mnemonic: 'RESERVED', format: 'R', wordCount: 1, description: 'Trap INVALID_OPCODE.' },
};

export interface Instruction {
  mnemonic: string;
  rd?: number;
  ra?: number;
  rb?: number;
  imm4?: number;
  imm9?: number;
  imm9_1?: number;
  imm9_2?: number;
  imm9_3?: number;
}

export interface DecodedInstruction extends Instruction {
  code: number;
  format: InstructionFormat;
  wordsConsumed: number;
}

export function packTrits(fields: { value: number; size: number }[]): number {
  const trits: number[] = [];
  for (const f of fields) {
    const fieldTrits = intToTritsN(f.value, f.size);
    trits.push(...fieldTrits);
  }
  return trits9ToInt(trits);
}

export function unpackTrits(word: number, specs: number[]): number[] {
  const trits = intToTrits9(word);
  const results: number[] = [];
  let idx = 0;
  for (const size of specs) {
    const fieldTrits = trits.slice(idx, idx + size);
    results.push(tritsNToInt(fieldTrits));
    idx += size;
  }
  return results;
}

export function encodeInstruction(inst: Instruction): number[] {
  // Find metadata by mnemonic
  let meta: OpcodeMeta | undefined;
  for (const key of Object.keys(OPCODE_METADATA)) {
    const m = OPCODE_METADATA[Number(key)];
    if (m.mnemonic === inst.mnemonic) {
      meta = m;
      break;
    }
  }
  if (!meta) {
    throw new Error(`Unknown instruction mnemonic: ${inst.mnemonic}`);
  }

  const code = meta.code;
  switch (meta.format) {
    case 'R': {
      const rdVal = inst.rd !== undefined ? inst.rd - 4 : 0;
      const raVal = inst.ra !== undefined ? inst.ra - 4 : 0;
      const rbVal = inst.rb !== undefined ? inst.rb - 4 : 0;
      const word = packTrits([
        { value: code, size: 3 },
        { value: rdVal, size: 2 },
        { value: raVal, size: 2 },
        { value: rbVal, size: 2 },
      ]);
      return [word];
    }
    case 'I': {
      const rdVal = inst.rd !== undefined ? inst.rd - 4 : 0;
      const immVal = inst.imm4 !== undefined ? inst.imm4 : 0;
      const word = packTrits([
        { value: code, size: 3 },
        { value: rdVal, size: 2 },
        { value: immVal, size: 4 },
      ]);
      return [word];
    }
    case 'Ext2': {
      const rdVal = inst.rd !== undefined ? inst.rd - 4 : 0;
      const word0 = packTrits([
        { value: code, size: 3 },
        { value: rdVal, size: 2 },
        { value: 0, size: 4 },
      ]);
      const immVal = inst.imm9 !== undefined ? inst.imm9 : 0;
      return [word0, immVal];
    }
    case 'Ext4': {
      const word0 = packTrits([
        { value: code, size: 3 },
        { value: 0, size: 6 },
      ]);
      const imm1 = inst.imm9_1 !== undefined ? inst.imm9_1 : 0;
      const imm2 = inst.imm9_2 !== undefined ? inst.imm9_2 : 0;
      const imm3 = inst.imm9_3 !== undefined ? inst.imm9_3 : 0;
      return [word0, imm1, imm2, imm3];
    }
  }
}

export function decodeInstruction(words: number[], pc: number): DecodedInstruction {
  if (pc < 0 || pc >= words.length) {
    return {
      code: 12,
      mnemonic: 'RESERVED',
      format: 'R',
      wordsConsumed: 1,
    };
  }

  const word0 = words[pc];
  const [code] = unpackTrits(word0, [3]);
  const meta = OPCODE_METADATA[code];

  if (!meta) {
    return {
      code: 12,
      mnemonic: 'RESERVED',
      format: 'R',
      wordsConsumed: 1,
    };
  }

  switch (meta.format) {
    case 'R': {
      const [, rdTrit, raTrit, rbTrit] = unpackTrits(word0, [3, 2, 2, 2]);
      return {
        code,
        mnemonic: meta.mnemonic,
        format: 'R',
        rd: rdTrit + 4,
        ra: raTrit + 4,
        rb: rbTrit + 4,
        wordsConsumed: 1,
      };
    }
    case 'I': {
      const [, rdTrit, imm4] = unpackTrits(word0, [3, 2, 4]);
      return {
        code,
        mnemonic: meta.mnemonic,
        format: 'I',
        rd: rdTrit + 4,
        imm4,
        wordsConsumed: 1,
      };
    }
    case 'Ext2': {
      const [, rdTrit] = unpackTrits(word0, [3, 2]);
      const imm9 = pc + 1 < words.length ? words[pc + 1] : 0;
      return {
        code,
        mnemonic: meta.mnemonic,
        format: 'Ext2',
        rd: rdTrit + 4,
        imm9,
        wordsConsumed: 2,
      };
    }
    case 'Ext4': {
      const imm9_1 = pc + 1 < words.length ? words[pc + 1] : 0;
      const imm9_2 = pc + 2 < words.length ? words[pc + 2] : 0;
      const imm9_3 = pc + 3 < words.length ? words[pc + 3] : 0;
      return {
        code,
        mnemonic: meta.mnemonic,
        format: 'Ext4',
        imm9_1,
        imm9_2,
        imm9_3,
        wordsConsumed: 4,
      };
    }
  }
}

export function disassembleInstruction(inst: DecodedInstruction): string {
  switch (inst.mnemonic) {
    case 'NOP':
    case 'HALT':
    case 'RET':
    case 'RESERVED':
      return inst.mnemonic;
    case 'PUSH':
      return `PUSH R${inst.ra ?? 0}`;
    case 'POP':
      return `POP R${inst.rd ?? 0}`;
    case 'MOV':
    case 'NEG':
    case 'SHL':
    case 'SHR':
      return `${inst.mnemonic} R${inst.rd ?? 0}, R${inst.ra ?? 0}`;
    case 'CMP':
      return `CMP R${inst.ra ?? 0}, R${inst.rb ?? 0}`;
    case 'LOAD':
    case 'STORE':
    case 'ADD':
    case 'SUB':
    case 'MUL':
    case 'MIN':
    case 'MAX':
      return `${inst.mnemonic} R${inst.rd ?? 0}, R${inst.ra ?? 0}, R${inst.rb ?? 0}`;
    case 'ADDI':
      return `ADDI R${inst.rd ?? 0}, ${inst.imm4 ?? 0}`;
    case 'LDI':
      return `LDI R${inst.rd ?? 0}, ${inst.imm9 ?? 0}`;
    case 'JMP':
    case 'JZ':
    case 'JNEG':
    case 'JPOS':
    case 'CALL':
      return `${inst.mnemonic} ${inst.imm9 ?? 0}`;
    case 'BR3':
      return `BR3 ${inst.imm9_1 ?? 0}, ${inst.imm9_2 ?? 0}, ${inst.imm9_3 ?? 0}`;
    default:
      return `${inst.mnemonic}`;
  }
}
