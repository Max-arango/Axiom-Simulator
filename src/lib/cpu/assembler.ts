import { parseTrits9, MIN_WORD, MAX_WORD } from './trit-word';
import { OPCODE_METADATA, encodeInstruction, Instruction, OpcodeMeta } from './isa';

export interface AssemblerError {
  line: number;
  message: string;
  source?: string;
}

export type AssemblerResult =
  | {
      ok: true;
      words: number[];
      labels: Record<string, number>;
      sourceMap: Record<number, { line: number; source: string }>;
      origin: number;
    }
  | {
      ok: false;
      errors: AssemblerError[];
    };

interface LineMetadata {
  lineNo: number;
  raw: string;
  instruction?: {
    mnemonic: string;
    operands: string[];
    meta: OpcodeMeta;
  };
  directive?: {
    name: string;
    args: string[];
  };
  wordsCount: number;
}

function parseValue(token: string, labels: Record<string, number>): { value?: number; error?: string } {
  const trimmed = token.trim();
  if (!trimmed) return { error: 'Empty value' };
  
  if (/^[+-]?\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    if (num < MIN_WORD || num > MAX_WORD) {
      return { error: `Value ${num} out of range [${MIN_WORD}, ${MAX_WORD}]` };
    }
    return { value: num };
  }

  if (/^0t[+-T01]{1,9}$/i.test(trimmed)) {
    try {
      const cleaned = trimmed.slice(2);
      const val = parseTrits9(cleaned);
      return { value: val };
    } catch {
      return { error: `Invalid balanced ternary literal: ${trimmed}` };
    }
  }

  if (labels[trimmed] !== undefined) {
    return { value: labels[trimmed] };
  }

  return { error: `Undefined label or invalid value: ${trimmed}` };
}

function parseRegister(token: string): { reg?: number; error?: string } {
  const trimmed = token.trim().toUpperCase();
  const match = trimmed.match(/^R([0-8])$/);
  if (!match) {
    return { error: `Invalid register: ${token}` };
  }
  const reg = Number(match[1]);
  if (reg < 0 || reg > 8) {
    return { error: `Register out of range R0-R8: ${token}` };
  }
  return { reg };
}

function tokenizeOperands(opStr: string): string[] {
  if (!opStr.trim()) return [];
  const parts: string[] = [];
  let current = '';
  let inString = false;
  for (let i = 0; i < opStr.length; i++) {
    const char = opStr[i];
    if (char === ',' && !inString) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) {
    parts.push(current.trim());
  }
  return parts;
}

export function assemble(source: string, origin: number = 0): AssemblerResult {
  const lines = source.split(/\r?\n/);
  const labels: Record<string, number> = {};
  const errors: AssemblerError[] = [];

  let pc = origin;
  const lineMeta: LineMetadata[] = [];

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i];
    const commentIdx = raw.indexOf(';');
    const lineWithoutComment = commentIdx >= 0 ? raw.slice(0, commentIdx) : raw;
    let trimmed = lineWithoutComment.trim();
    if (!trimmed) {
      lineMeta.push({ lineNo, raw, wordsCount: 0 });
      continue;
    }

    let labelName: string | undefined;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx >= 0) {
      labelName = trimmed.slice(0, colonIdx).trim();
      trimmed = trimmed.slice(colonIdx + 1).trim();
      if (labelName) {
        if (labels[labelName] !== undefined) {
          errors.push({ line: lineNo, message: `Duplicate label: ${labelName}`, source: raw });
        } else {
          labels[labelName] = pc;
        }
      }
    }

    if (!trimmed) {
      lineMeta.push({ lineNo, raw, wordsCount: 0 });
      continue;
    }

    if (trimmed.startsWith('.')) {
      const parts = trimmed.split(/\s+/);
      const dirName = parts[0].toLowerCase();
      const argsStr = trimmed.slice(parts[0].length).trim();
      const args = tokenizeOperands(argsStr);

      if (dirName === '.org') {
        if (args.length !== 1) {
          errors.push({ line: lineNo, message: '.org requires exactly 1 argument', source: raw });
        } else {
          const res = parseValue(args[0], labels);
          if (res.error || res.value === undefined || res.value < 0 || res.value > 728) {
            errors.push({ line: lineNo, message: res.error ?? 'Invalid .org address (must be 0..728)', source: raw });
          } else if (res.value < pc) {
            errors.push({ line: lineNo, message: `.org address ${res.value} moves backwards behind PC ${pc}`, source: raw });
          } else {
            pc = res.value;
          }
        }
        lineMeta.push({ lineNo, raw, directive: { name: '.org', args }, wordsCount: 0 });
      } else if (dirName === '.word') {
        const wordsCount = args.length;
        if (wordsCount === 0) {
          errors.push({ line: lineNo, message: '.word requires at least 1 value', source: raw });
        }
        lineMeta.push({ lineNo, raw, directive: { name: '.word', args }, wordsCount });
        pc += wordsCount;
      } else if (dirName === '.data' || dirName === '.text') {
        lineMeta.push({ lineNo, raw, directive: { name: dirName, args }, wordsCount: 0 });
      } else {
        errors.push({ line: lineNo, message: `Unknown directive: ${dirName}`, source: raw });
        lineMeta.push({ lineNo, raw, wordsCount: 0 });
      }
      continue;
    }

    const parts = trimmed.split(/\s+/);
    const mnemonic = parts[0].toUpperCase();
    const opStr = trimmed.slice(parts[0].length).trim();
    const operands = tokenizeOperands(opStr);

    let meta: OpcodeMeta | undefined = undefined;
    for (const key of Object.keys(OPCODE_METADATA)) {
      const m = OPCODE_METADATA[Number(key)];
      if (m.mnemonic === mnemonic) {
        meta = m;
        break;
      }
    }

    if (!meta || mnemonic === 'RESERVED') {
      errors.push({ line: lineNo, message: `Unknown mnemonic: ${mnemonic}`, source: raw });
      lineMeta.push({ lineNo, raw, wordsCount: 1 });
      pc += 1;
    } else {
      lineMeta.push({ lineNo, raw, instruction: { mnemonic, operands, meta }, wordsCount: meta.wordCount });
      pc += meta.wordCount;
    }
  }

  // Keep going into the second pass even after first-pass errors so operand
  // errors are reported together instead of being hidden behind them.
  const firstPassFailed = errors.length > 0;

  const words: number[] = [];
  const sourceMap: Record<number, { line: number; source: string }> = {};
  let currentPc = origin;

  for (const item of lineMeta) {
    if (item.wordsCount === 0) {
      if (item.directive && item.directive.name === '.org') {
        const res = parseValue(item.directive.args[0], labels);
        if (res.value !== undefined) {
          while (currentPc < res.value) {
            words.push(0);
            currentPc += 1;
          }
        }
      }
      continue;
    }

    if (item.directive && item.directive.name === '.word') {
      for (const arg of item.directive.args) {
        const res = parseValue(arg, labels);
        if (res.error || res.value === undefined) {
          errors.push({ line: item.lineNo, message: res.error ?? `Invalid .word argument: ${arg}`, source: item.raw });
          words.push(0);
        } else {
          words.push(res.value);
        }
        sourceMap[currentPc] = { line: item.lineNo, source: item.raw };
        currentPc += 1;
      }
      continue;
    }

    if (item.instruction) {
      const { mnemonic, operands, meta } = item.instruction;
      const instObj: Instruction = { mnemonic };

      try {
        switch (meta.format) {
          case 'R': {
            if (mnemonic === 'NOP' || mnemonic === 'HALT' || mnemonic === 'RET') {
              if (operands.length !== 0) throw new Error(`${mnemonic} takes 0 operands`);
            } else if (mnemonic === 'PUSH') {
              if (operands.length !== 1) throw new Error('PUSH requires 1 register operand');
              const r = parseRegister(operands[0]);
              if (r.error) throw new Error(r.error);
              instObj.ra = r.reg;
            } else if (mnemonic === 'POP') {
              if (operands.length !== 1) throw new Error('POP requires 1 register operand');
              const r = parseRegister(operands[0]);
              if (r.error) throw new Error(r.error);
              instObj.rd = r.reg;
            } else if (mnemonic === 'MOV' || mnemonic === 'NEG' || mnemonic === 'SHL' || mnemonic === 'SHR') {
              if (operands.length !== 2) throw new Error(`${mnemonic} requires 2 operands`);
              const r1 = parseRegister(operands[0]);
              const r2 = parseRegister(operands[1]);
              if (r1.error) throw new Error(r1.error);
              if (r2.error) throw new Error(r2.error);
              instObj.rd = r1.reg;
              instObj.ra = r2.reg;
            } else if (mnemonic === 'CMP') {
              if (operands.length !== 2) throw new Error('CMP requires 2 operands');
              const r1 = parseRegister(operands[0]);
              const r2 = parseRegister(operands[1]);
              if (r1.error) throw new Error(r1.error);
              if (r2.error) throw new Error(r2.error);
              instObj.ra = r1.reg;
              instObj.rb = r2.reg;
            } else {
              if (operands.length !== 3) throw new Error(`${mnemonic} requires 3 operands`);
              const r1 = parseRegister(operands[0]);
              const r2 = parseRegister(operands[1]);
              const r3 = parseRegister(operands[2]);
              if (r1.error) throw new Error(r1.error);
              if (r2.error) throw new Error(r2.error);
              if (r3.error) throw new Error(r3.error);
              instObj.rd = r1.reg;
              instObj.ra = r2.reg;
              instObj.rb = r3.reg;
            }
            break;
          }
          case 'I': {
            if (operands.length !== 2) throw new Error(`${mnemonic} requires 2 operands (register, imm4)`);
            const r = parseRegister(operands[0]);
            if (r.error) throw new Error(r.error);
            instObj.rd = r.reg;
            const valRes = parseValue(operands[1], labels);
            if (valRes.error || valRes.value === undefined) throw new Error(valRes.error ?? 'Invalid immediate');
            if (valRes.value < -40 || valRes.value > 40) {
              throw new Error(`imm4 ${valRes.value} out of range [-40, 40]`);
            }
            instObj.imm4 = valRes.value;
            break;
          }
          case 'Ext2': {
            if (mnemonic === 'JMP' || mnemonic === 'JZ' || mnemonic === 'JNEG' || mnemonic === 'JPOS' || mnemonic === 'CALL') {
              if (operands.length !== 1) throw new Error(`${mnemonic} requires 1 target operand`);
              const valRes = parseValue(operands[0], labels);
              if (valRes.error || valRes.value === undefined) throw new Error(valRes.error ?? 'Invalid target');
              instObj.imm9 = valRes.value;
              break;
            }
            if (operands.length !== 2) {
              throw new Error(`${mnemonic} requires 2 operands`);
            }
            const r = parseRegister(operands[0]);
            if (r.error) {
              throw new Error(r.error);
            }
            instObj.rd = r.reg;
            const valRes = parseValue(operands[1], labels);
            if (valRes.error || valRes.value === undefined) throw new Error(valRes.error ?? 'Invalid immediate/label');
            if (valRes.value < MIN_WORD || valRes.value > MAX_WORD) {
              throw new Error(`imm9 ${valRes.value} out of range [${MIN_WORD}, ${MAX_WORD}]`);
            }
            instObj.imm9 = valRes.value;
            break;
          }
          case 'Ext4': {
            if (mnemonic === 'BR3') {
              if (operands.length !== 3) throw new Error('BR3 requires 3 label/address operands');
              const v1 = parseValue(operands[0], labels);
              const v2 = parseValue(operands[1], labels);
              const v3 = parseValue(operands[2], labels);
              if (v1.error || v1.value === undefined) throw new Error(v1.error ?? 'Invalid BR3 operand 1');
              if (v2.error || v2.value === undefined) throw new Error(v2.error ?? 'Invalid BR3 operand 2');
              if (v3.error || v3.value === undefined) throw new Error(v3.error ?? 'Invalid BR3 operand 3');
              instObj.imm9_1 = v1.value;
              instObj.imm9_2 = v2.value;
              instObj.imm9_3 = v3.value;
            } else {
              throw new Error(`Unsupported Ext4 instruction: ${mnemonic}`);
            }
            break;
          }
        }

        const encodedWords = encodeInstruction(instObj);
        for (let wIdx = 0; wIdx < encodedWords.length; wIdx++) {
          words.push(encodedWords[wIdx]);
          sourceMap[currentPc + wIdx] = { line: item.lineNo, source: item.raw };
        }
        currentPc += meta.wordCount;
      } catch (e) {
        errors.push({
          line: item.lineNo,
          message: e instanceof Error ? e.message : 'Assembly error',
          source: item.raw,
        });
        for (let w = 0; w < meta.wordCount; w++) {
          words.push(0);
          sourceMap[currentPc + w] = { line: item.lineNo, source: item.raw };
        }
        currentPc += meta.wordCount;
      }
    }
  }

  if (errors.length === 0 && words.length === 0) {
    errors.push({ line: 1, message: 'Program is empty: add at least one instruction or .word' });
  }

  if (errors.length > 0 || firstPassFailed) {
    errors.sort((a, b) => a.line - b.line);
    return { ok: false, errors };
  }

  return {
    ok: true,
    words,
    labels,
    sourceMap,
    origin,
  };
}
