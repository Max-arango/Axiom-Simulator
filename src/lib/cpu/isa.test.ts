import { describe, it, expect } from 'vitest';
import { encodeInstruction, decodeInstruction, disassembleInstruction, OPCODE_METADATA, Instruction } from './isa';

describe('ISA encoding and decoding', () => {
  it('encodes and decodes Format R instructions', () => {
    const inst = { mnemonic: 'ADD', rd: 1, ra: 2, rb: 3 };
    const encoded = encodeInstruction(inst);
    expect(encoded.length).toBe(1);
    const decoded = decodeInstruction(encoded, 0);
    expect(decoded.mnemonic).toBe('ADD');
    expect(decoded.rd).toBe(1);
    expect(decoded.ra).toBe(2);
    expect(decoded.rb).toBe(3);
    expect(decoded.wordsConsumed).toBe(1);

    const disassembled = disassembleInstruction(decoded);
    expect(disassembled).toBe('ADD R1, R2, R3');
  });

  it('encodes and decodes Format I instructions', () => {
    const inst = { mnemonic: 'ADDI', rd: 2, imm4: 5 };
    const encoded = encodeInstruction(inst);
    expect(encoded.length).toBe(1);
    const decoded = decodeInstruction(encoded, 0);
    expect(decoded.mnemonic).toBe('ADDI');
    expect(decoded.rd).toBe(2);
    expect(decoded.imm4).toBe(5);

    const disassembled = disassembleInstruction(decoded);
    expect(disassembled).toBe('ADDI R2, 5');
  });

  it('encodes and decodes Format Ext2 instructions', () => {
    const inst = { mnemonic: 'LDI', rd: 3, imm9: 100 };
    const encoded = encodeInstruction(inst);
    expect(encoded.length).toBe(2);
    const decoded = decodeInstruction(encoded, 0);
    expect(decoded.mnemonic).toBe('LDI');
    expect(decoded.rd).toBe(3);
    expect(decoded.imm9).toBe(100);
    expect(decoded.wordsConsumed).toBe(2);

    const disassembled = disassembleInstruction(decoded);
    expect(disassembled).toBe('LDI R3, 100');
  });

  it('encodes and decodes Format Ext4 instructions (BR3)', () => {
    const inst = { mnemonic: 'BR3', imm9_1: 10, imm9_2: 20, imm9_3: 30 };
    const encoded = encodeInstruction(inst);
    expect(encoded.length).toBe(4);
    const decoded = decodeInstruction(encoded, 0);
    expect(decoded.mnemonic).toBe('BR3');
    expect(decoded.imm9_1).toBe(10);
    expect(decoded.imm9_2).toBe(20);
    expect(decoded.imm9_3).toBe(30);
    expect(decoded.wordsConsumed).toBe(4);

    const disassembled = disassembleInstruction(decoded);
    expect(disassembled).toBe('BR3 10, 20, 30');
  });

  it('handles all opcodes in metadata', () => {
    const mnemonics = Object.values(OPCODE_METADATA)
      .map((m) => m.mnemonic)
      .filter((m, i, arr) => arr.indexOf(m) === i && m !== 'RESERVED');

    for (const mnemonic of mnemonics) {
      let inst: Instruction = { mnemonic };
      const meta = Object.values(OPCODE_METADATA).find((m) => m.mnemonic === mnemonic);
      if (!meta) continue;

      if (meta.format === 'R') {
        if (mnemonic === 'NOP' || mnemonic === 'HALT' || mnemonic === 'RET') {
          inst = { mnemonic };
        } else if (mnemonic === 'PUSH') {
          inst = { mnemonic, ra: 1 };
        } else if (mnemonic === 'POP') {
          inst = { mnemonic, rd: 1 };
        } else if (mnemonic === 'MOV' || mnemonic === 'NEG' || mnemonic === 'SHL' || mnemonic === 'SHR') {
          inst = { mnemonic, rd: 1, ra: 2 };
        } else if (mnemonic === 'CMP') {
          inst = { mnemonic, ra: 1, rb: 2 };
        } else {
          inst = { mnemonic, rd: 1, ra: 2, rb: 3 };
        }
      } else if (meta.format === 'I') {
        inst = { mnemonic, rd: 1, imm4: 3 };
      } else if (meta.format === 'Ext2') {
        inst = { mnemonic, rd: 1, imm9: 42 };
      } else if (meta.format === 'Ext4') {
        inst = { mnemonic, imm9_1: 1, imm9_2: 2, imm9_3: 3 };
      }

      const encoded = encodeInstruction(inst);
      expect(encoded.length).toBe(meta.wordCount);
      const decoded = decodeInstruction(encoded, 0);
      expect(decoded.mnemonic).toBe(mnemonic);
    }
  });

  it('decodes reserved opcodes or out of bounds PC as RESERVED', () => {
    const decoded = decodeInstruction([12 * 6561], -1);
    expect(decoded.mnemonic).toBe('RESERVED');
    expect(decoded.code).toBe(12);

    const decoded2 = decodeInstruction([12 * 6561], 10);
    expect(decoded2.mnemonic).toBe('RESERVED');
  });

  it('disassembles CMP and Ext2 jump/CALL instructions without spurious registers', () => {
    const cmpWords = encodeInstruction({ mnemonic: 'CMP', ra: 2, rb: 5 });
    expect(disassembleInstruction(decodeInstruction(cmpWords, 0))).toBe('CMP R2, R5');

    const jmpWords = encodeInstruction({ mnemonic: 'JMP', imm9: 120 });
    expect(disassembleInstruction(decodeInstruction(jmpWords, 0))).toBe('JMP 120');

    const callWords = encodeInstruction({ mnemonic: 'CALL', imm9: 45 });
    expect(disassembleInstruction(decodeInstruction(callWords, 0))).toBe('CALL 45');

    const ldiWords = encodeInstruction({ mnemonic: 'LDI', rd: 3, imm9: -500 });
    expect(disassembleInstruction(decodeInstruction(ldiWords, 0))).toBe('LDI R3, -500');
  });
});
