import { buildShareUrl, type SafeParseSchema } from "@/lib/share-url";
import {
  assemble,
  createCpu,
  CpuProgramDocumentSchema,
  formatTrits9,
  loadProgram,
  MAX_WORD,
  MIN_WORD,
  OPCODE_METADATA,
  OPCODES,
  run,
  trits9ToInt,
  type TrapReason,
} from "@/lib/cpu";
import {
  CALC_LIMITS,
  calcError,
  capSteps,
  type CalcErrorCode,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type CalcTable,
  type LabLink,
  type Localized,
} from "./types";

const bi = (en: string, es: string): Localized => ({ en, es });
const TRACE_CAP = 30;

const DESCRIPTION_ES: Record<string, string> = {
  NOP: "No hace nada.",
  HALT: "Detiene la ejecución.",
  LDI: "rd = imm9.",
  ADDI: "rd = wrap9(rd + imm4).",
  MOV: "rd = ra.",
  LOAD: "addr = ra + rb; rd = RAM[addr].",
  STORE: "addr = ra + rb; RAM[addr] = rd.",
  PUSH: "RAM[SP] = ra; SP--.",
  POP: "SP++; rd = RAM[SP].",
  ADD: "rd = wrap9(ra + rb).",
  SUB: "rd = wrap9(ra - rb).",
  NEG: "rd = -ra.",
  MUL: "rd = wrap9(ra * rb).",
  MIN: "rd = mínimo trit a trit de ra y rb.",
  MAX: "rd = máximo trit a trit de ra y rb.",
  SHL: "Desplaza a la izquierda un trit.",
  SHR: "Desplaza a la derecha un trit.",
  CMP: "SF = signo(ra - rb).",
  JMP: "PC = imm9.",
  JZ: "Si SF == 0: PC = imm9.",
  JNEG: "Si SF == -1: PC = imm9.",
  JPOS: "Si SF == +1: PC = imm9.",
  BR3: "Salto de tres vías según SF (negativo, cero, positivo).",
  CALL: "PUSH(PC+2); PC = imm9.",
  RET: "PC = POP().",
};

const TRAP_TEXT: Record<TrapReason, Localized> = {
  OUT_OF_BOUNDS: bi("Trap: OUT_OF_BOUNDS (memory or PC outside 0..728).", "Trampa: OUT_OF_BOUNDS (memoria o PC fuera de 0..728)."),
  STACK_OVERFLOW: bi("Trap: STACK_OVERFLOW.", "Trampa: STACK_OVERFLOW (desbordamiento de pila)."),
  STACK_UNDERFLOW: bi("Trap: STACK_UNDERFLOW.", "Trampa: STACK_UNDERFLOW (pila vacía)."),
  INVALID_OPCODE: bi("Trap: INVALID_OPCODE.", "Trampa: INVALID_OPCODE (código de operación no válido)."),
  MAX_CYCLES: bi(`Trap: MAX_CYCLES (cycle limit ${CALC_LIMITS.maxCpuCycles} reached).`, `Trampa: MAX_CYCLES (se alcanzó el límite de ${CALC_LIMITS.maxCpuCycles} ciclos).`),
};

const SCHEMA: SafeParseSchema<unknown> = CpuProgramDocumentSchema as SafeParseSchema<unknown>;

const MNEMONICS: string[] = Object.values(OPCODE_METADATA)
  .map((m) => m.mnemonic)
  .filter((m) => m !== "RESERVED");
const MNEMONIC_SET = new Set(MNEMONICS);

function mnemonicCode(name: string): number | undefined {
  const rec = OPCODES as Record<string, number | undefined>;
  return rec[name];
}

function plainCpuLink(): LabLink {
  return { lab: "cpu", href: "/cpu" };
}

function cpuLabLink(source?: string, name = "Calc program"): LabLink {
  if (!source || source.length > CALC_LIMITS.maxCpuSourceChars) return plainCpuLink();
  const built = buildShareUrl({
    baseUrl: "/cpu",
    lab: "cpu",
    data: { schemaVersion: 1, name, source },
    schema: SCHEMA,
    maxLength: CALC_LIMITS.maxShareChars,
  });
  return built.ok ? { lab: "cpu", href: built.url } : plainCpuLink();
}

function success(
  query: string,
  interpretation: Localized,
  result: Localized,
  steps: readonly CalcStep[],
  lab: LabLink,
  extra?: { table?: CalcTable; copyText?: string },
): CalcSuccess {
  return {
    ok: true,
    domain: "cpu",
    query,
    interpretation,
    result,
    steps: capSteps(steps),
    lab,
    copyText: extra?.copyText ?? result.en,
    ...(extra?.table ? { table: extra.table } : {}),
  };
}

function failure(
  query: string,
  code: CalcErrorCode,
  en: string,
  es: string,
  hint?: Localized,
): CalcResult {
  return calcError(query, code, bi(en, es), hint);
}

function translateAsmMessage(message: string): string {
  const patterns: Array<[RegExp, string | ((m: RegExpMatchArray) => string)]> = [
    [/^Empty value$/, "Valor vacío"],
    [/^Value (-?\d+) out of range \[(-?\d+), (-?\d+)\]$/, (m) => `Valor ${m[1]} fuera de rango [${m[2]}, ${m[3]}]`],
    [/^Invalid balanced ternary literal: (.+)$/, (m) => `Literal ternario balanceado no válido: ${m[1]}`],
    [/^Undefined label or invalid value: (.+)$/, (m) => `Etiqueta no definida o valor no válido: ${m[1]}`],
    [/^Invalid register: (.+)$/, (m) => `Registro no válido: ${m[1]}`],
    [/^Register out of range R0-R8: (.+)$/, (m) => `Registro fuera de rango R0-R8: ${m[1]}`],
    [/^Duplicate label: (.+)$/, (m) => `Etiqueta duplicada: ${m[1]}`],
    [/^\.org requires exactly 1 argument$/, ".org requiere exactamente 1 argumento"],
    [/^Invalid \.org address \(must be 0\.\.728\)$/, "Dirección .org no válida (debe ser 0..728)"],
    [/^\.org address (-?\d+) moves backwards behind PC (-?\d+)$/, (m) => `La dirección .org ${m[1]} retrocede detrás del PC ${m[2]}`],
    [/^\.word requires at least 1 value$/, ".word requiere al menos 1 valor"],
    [/^Unknown directive: (.+)$/, (m) => `Directiva desconocida: ${m[1]}`],
    [/^Unknown mnemonic: (.+)$/, (m) => `Mnemónico desconocido: ${m[1]}`],
    [/^Invalid \.word argument: (.+)$/, (m) => `Argumento .word no válido: ${m[1]}`],
    [/^([A-Z]+) takes 0 operands$/, (m) => `${m[1]} no acepta operandos`],
    [/^PUSH requires 1 register operand$/, "PUSH requiere 1 operando de registro"],
    [/^POP requires 1 register operand$/, "POP requiere 1 operando de registro"],
    [/^([A-Z]+) requires 2 operands$/, (m) => `${m[1]} requiere 2 operandos`],
    [/^([A-Z]+) requires 2 register operands$/, (m) => `${m[1]} requiere 2 operandos de registro`],
    [/^([A-Z]+) requires 3 register operands$/, (m) => `${m[1]} requiere 3 operandos de registro`],
    [/^([A-Z]+) requires 1 register and 1 immediate operand$/, (m) => `${m[1]} requiere 1 registro y 1 operando inmediato`],
    [/^([A-Z]+) requires 2 operands \(register, imm4\)$/, (m) => `${m[1]} requiere 2 operandos (registro, imm4)`],
    [/^([A-Z]+) requires 1 target operand$/, (m) => `${m[1]} requiere 1 operando destino`],
    [/^imm4 (-?\d+) out of range \[-40, 40\]$/, (m) => `imm4 ${m[1]} fuera de rango [-40, 40]`],
    [/^imm9 (-?\d+) out of range \[(-?\d+), (-?\d+)\]$/, (m) => `imm9 ${m[1]} fuera de rango [${m[2]}, ${m[3]}]`],
    [/^Invalid immediate$/, "Inmediato no válido"],
    [/^Invalid immediate\/label$/, "Inmediato/etiqueta no válido"],
    [/^Invalid target$/, "Destino no válido"],
    [/^([A-Z]+) requires 1 operand \(label or address\)$/, (m) => `${m[1]} requiere 1 operando (etiqueta o dirección)`],
    [/^([A-Z]+) requires 3 operands: reg, neg_label, pos_label$/, (m) => `${m[1]} requiere 3 operandos: registro, etiqueta_neg, etiqueta_pos`],
    [/^Expected 2 words for (.+) but got (-?\d+)$/, (m) => `Se esperaban 2 palabras para ${m[1]} pero se obtuvieron ${m[2]}`],
  ];
  for (const [re, repl] of patterns) {
    const m = message.match(re);
    if (m) return typeof repl === "function" ? repl(m) : repl;
  }
  return message;
}

function assemblyError(query: string, errors: { line: number; message: string }[]): CalcResult {
  const lines = errors.map((e) => `Line ${e.line}: ${e.message}`).join("; ");
  const lineas = errors.map((e) => `Línea ${e.line}: ${translateAsmMessage(e.message)}`).join("; ");
  return failure(
    query,
    "syntax",
    `Assembly error: ${lines}`,
    `Error de ensamblado: ${lineas}`,
  );
}

function parseWord9(token: string): number[] | null {
  if (!/^[Tt01+\-]{9}$/.test(token)) return null;
  return [...token].map((c) =>
    c === "+" || c === "1" ? 1 : c === "-" || c === "T" || c === "t" ? -1 : 0,
  );
}

const SHARED_TERNARY_GATES = new Set(["NEG", "MIN", "MAX"]);
const TRIT_LITERAL = /^(?:[Tt]|[+-]|[+-]?[01])$/;

/** True when a mnemonic shared with the ternary lab is applied to trit literals only. */
function isTernaryGateCall(mnemonic: string, operands: string): boolean {
  if (!SHARED_TERNARY_GATES.has(mnemonic)) return false;
  const parts = operands
    .trim()
    .replace(/^\(/, "")
    .replace(/\)$/, "")
    .split(",")
    .map((part) => part.trim());
  const expected = mnemonic === "NEG" ? 1 : 2;
  return parts.length === expected && parts.every((part) => TRIT_LITERAL.test(part));
}

function looksLikeInstruction(chunk: string): boolean {
  const first = chunk.split(/\s+/)[0].toUpperCase().replace(/:$/, "");
  return MNEMONIC_SET.has(first) || /^\.[A-Z]+$/.test(first) || chunk.includes(":");
}

function stripAsmComment(line: string): string {
  const idx = line.indexOf(";");
  return (idx >= 0 ? line.slice(0, idx) : line).trim();
}

function isMathLike(code: string): boolean {
  return (
    /[=+*/^%()]/.test(code) ||
    /\d\s*-\s*\d/.test(code) ||
    /^[+-]\s*\d/.test(code) ||
    /\b(?:solve|resolver|resuelve|resuelva|simplify|simplifica|expand|explay)\b/i.test(code)
  );
}

function classifyAsmLine(line: string): "asm" | "math" | "other" {
  const code = stripAsmComment(line);
  if (!code) return "other";
  const label = /^[A-Za-z_][A-Za-z0-9_]*\s*:(.*)$/.exec(code);
  const rest = label ? label[1].trim() : code;
  if (label && rest.length === 0) return "asm";
  const first = rest.split(/\s+/)[0]?.toUpperCase() ?? "";
  if (/^\.[A-Za-z]+(?:\s|$)/.test(rest)) return "asm";
  if (MNEMONIC_SET.has(first)) return "asm";
  if (isMathLike(code)) return "math";
  if (label) return "asm";
  return "other";
}

function looksLikeMultilineProgram(body: string): boolean {
  let sawAsm = false;
  for (const line of body.split(/\r?\n/)) {
    const kind = classifyAsmLine(line);
    if (kind === "math") return false;
    if (kind === "asm") sawAsm = true;
  }
  return sawAsm;
}

function extractProgram(q: string): { source: string; explicitRun: boolean } | null {
  const runPrefix = /^(?:run|ejecuta|ejecutar|asm|cpu|t9\s+program|programa\s+t9)\s+/i;
  const explicitRun = runPrefix.test(q);
  const body = explicitRun ? q.replace(runPrefix, "").trim() : q;
  if (explicitRun) {
    if (body.length === 0) return null;
    if (body.includes("\n")) return { source: body, explicitRun: true };
    if (body.includes(";")) {
      const chunks = body
        .split(";")
        .map((c) => c.trim())
        .filter((c) => c.length > 0);
      return { source: (chunks.length > 0 ? chunks : [body]).join("\n"), explicitRun: true };
    }
    return { source: body, explicitRun: true };
  }
  if (body.includes("\n")) {
    return looksLikeMultilineProgram(body) ? { source: body, explicitRun: false } : null;
  }
  if (body.includes(";")) {
    const chunks = body
      .split(";")
      .map((c) => c.trim())
      .filter((c) => c && looksLikeInstruction(c));
    if (chunks.length >= 2) {
      return { source: chunks.join("\n"), explicitRun: false };
    }
  }
  return null;
}

function wordSteps(words: number[]): CalcStep[] {
  return words.map((w, i) => ({
    title: bi(`Encoded word ${i + 1}`, `Palabra codificada ${i + 1}`),
    detail: bi(
      `Decimal ${w}, T01 ${formatTrits9(w, "T01")}, signed ${formatTrits9(w, "-0+")}`,
      `Decimal ${w}, T01 ${formatTrits9(w, "T01")}, con signo ${formatTrits9(w, "-0+")}`,
    ),
  }));
}

function explain(query: string, mnemonic: string, operandSource?: string): CalcResult | null {
  const code = mnemonicCode(mnemonic);
  if (code === undefined) return null;
  const meta = OPCODE_METADATA[code];
  const description: Localized = bi(meta.description, DESCRIPTION_ES[mnemonic] ?? meta.description);
  const steps: CalcStep[] = [
    { title: bi("Instruction", "Instrucción"), detail: description },
    {
      title: bi("Encoding", "Codificación"),
      detail: bi(
        `Opcode ${meta.code}, format ${meta.format}, ${meta.wordCount} word(s).`,
        `Código de operación ${meta.code}, formato ${meta.format}, ${meta.wordCount} palabra(s).`,
      ),
    },
  ];
  let encoded: number[] = [];
  let lab = plainCpuLink();
  if (operandSource) {
    const assembled = assemble(operandSource);
    if (!assembled.ok) return assemblyError(query, assembled.errors);
    encoded = assembled.words;
    steps.push(...wordSteps(encoded));
    lab = cpuLabLink(operandSource, `Calc: ${mnemonic}`);
  }
  const encodedSummary =
    encoded.length > 0
      ? bi(
          `Encoded words: ${encoded.join(", ")} (T01: ${encoded.map((w) => formatTrits9(w, "T01")).join(", ")})`,
          `Palabras codificadas: ${encoded.join(", ")} (T01: ${encoded.map((w) => formatTrits9(w, "T01")).join(", ")})`,
        )
      : bi(`Mnemonic ${mnemonic}: opcode ${meta.code}, ${meta.format}, ${meta.wordCount} word(s).`, `Mnemónico ${mnemonic}: opcode ${meta.code}, ${meta.format}, ${meta.wordCount} palabra(s).`);
  return success(
    query,
    bi(`Interpreted as: Axiom-T9 instruction ${mnemonic}.`, `Interpretado como: instrucción Axiom-T9 ${mnemonic}.`),
    encodedSummary,
    steps,
    lab,
    { copyText: encodedSummary.en },
  );
}

/**
 * True when OUT_OF_BOUNDS happened only because execution walked past the last
 * loaded word (no HALT) and then off the end of RAM, instead of a bad jump or access.
 */
function fellOffProgramEnd(
  trace: readonly { pc: number }[],
  origin: number,
  wordCount: number,
  finalPc: number,
): boolean {
  if (finalPc !== 729 || wordCount === 0) return false;
  const end = origin + wordCount;
  if (end > 729) return false;
  // Every executed step from the first address at/after the program end must be
  // sequential fall-through; a jump landing past the end is a real bounds error.
  let sawEnd = false;
  for (let i = 0; i < trace.length; i++) {
    const pc = trace[i].pc;
    if (pc >= end) {
      if (!sawEnd && pc !== end) return false;
      sawEnd = true;
      if (pc !== end + (i - firstIndexAtOrAfter(trace, end))) return false;
    }
  }
  if (!sawEnd) {
    // Program ends exactly at the top of RAM: the step after the last word traps.
    const last = trace[trace.length - 1];
    return end === 729 && last !== undefined && last.pc === end - 1;
  }
  return true;
}

function firstIndexAtOrAfter(trace: readonly { pc: number }[], end: number): number {
  for (let i = 0; i < trace.length; i++) {
    if (trace[i].pc >= end) return i;
  }
  return trace.length;
}

function runProgram(query: string, source: string): CalcResult {
  if (source.length > CALC_LIMITS.maxCpuSourceChars) {
    return failure(
      query,
      "limit",
      `Assembly source exceeds ${CALC_LIMITS.maxCpuSourceChars} characters.`,
      `El código ensamblador supera los ${CALC_LIMITS.maxCpuSourceChars} caracteres.`,
    );
  }
  const assembled = assemble(source);
  if (!assembled.ok) return assemblyError(query, assembled.errors);
  try {
    const cpu = createCpu();
    loadProgram(cpu, assembled.words, assembled.origin);
    const runResult = run(cpu, CALC_LIMITS.maxCpuCycles, { recordTrace: true });
    const ranPastEnd =
      runResult.trap === "OUT_OF_BOUNDS" &&
      fellOffProgramEnd(runResult.trace, assembled.origin, assembled.words.length, cpu.pc);
    const status: Localized = ranPastEnd
      ? bi(
          "Stopped: the program reached its end without a HALT instruction.",
          "Detenido: el programa llegó a su final sin una instrucción HALT.",
        )
      : runResult.trap
        ? TRAP_TEXT[runResult.trap]
        : bi("Halted normally.", "Detenido normalmente.");
    const stateDetail = bi(
      `PC=${cpu.pc}, SP=${cpu.sp}, SF=${cpu.sf}, OF=${cpu.of ? 1 : 0}, cycles=${cpu.cycles}. ${status.en}`,
      `PC=${cpu.pc}, SP=${cpu.sp}, SF=${cpu.sf}, OF=${cpu.of ? 1 : 0}, ciclos=${cpu.cycles}. ${status.es}`,
    );
    const traceRows = runResult.trace.slice(0, TRACE_CAP);
    const steps: CalcStep[] = [
      { title: bi("Assembled program", "Programa ensamblado"), detail: bi(`${assembled.words.length} word(s) loaded at origin ${assembled.origin}.`, `${assembled.words.length} palabra(s) cargadas desde ${assembled.origin}.`) },
      { title: bi("Final machine state", "Estado final de la máquina"), detail: stateDetail },
      {
        title: bi(`Execution trace (first ${traceRows.length} of ${runResult.trace.length})`, `Traza de ejecución (primeras ${traceRows.length} de ${runResult.trace.length})`),
        mono: traceRows
          .map((t) => `PC=${t.pc}  ${t.instruction}  | SP=${t.sp} SF=${t.sf} OF=${t.of ? 1 : 0}`)
          .join("\n"),
      },
    ];
    const registers: CalcTable = {
      caption: bi("Final registers R0..R8", "Registros finales R0..R8"),
      headers: [bi("Register", "Registro"), bi("Decimal", "Decimal"), bi("T9", "T9")],
      rows: cpu.registers.map((v, i) => [`R${i}`, String(v), formatTrits9(v, "T01")]),
    };
    return success(
      query,
      bi("Interpreted as: Axiom-T9 assembly program.", "Interpretado como: programa ensamblador Axiom-T9."),
      stateDetail,
      steps,
      cpuLabLink(source, "Calc program"),
      { table: registers, copyText: stateDetail.en },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "CPU execution failed";
    return failure(query, "limit", `CPU execution error: ${msg}`, `Error de ejecución de CPU: ${msg}`);
  }
}

function fall(query: string): CalcResult | null {
  const q = query.trim();
  if (!q) return null;

  const dec1 = /^(?:(decode|decodifica|convert(?:ir)?)\s+)?(?:t9|9[- ]trit(?:\s+word)?|palabra\s+de\s+9\s+trits)\s+([Tt01+\-]{1,9})$/i.exec(q);
  const decBad = /^(?:decode|decodifica|convert(?:ir)?)\s+(?:t9|9[- ]trit(?:\s+word)?|palabra\s+de\s+9\s+trits)\s+(\S+)$/i.exec(q);
  const dec2 = /^([Tt01+\-]{9})\s+(?:to|a|en)\s+decimal$/i.exec(q);
  if (dec2) {
    const trits = parseWord9(dec2[1])!;
    const value = trits9ToInt(trits);
    return success(
      query,
      bi(`Interpreted as: decode 9-trit word ${dec2[1]}.`, `Interpretado como: decodificar la palabra de 9 trits ${dec2[1]}.`),
      bi(`${dec2[1]} = ${value}`, `${dec2[1]} = ${value}`),
      [
        { title: bi("Trit weights", "Pesos de los trits"), detail: bi(`Σ trit[i]·3^(8-i) = ${value}`, `Σ trit[i]·3^(8-i) = ${value}`) },
        { title: bi("Canonical form", "Forma canónica"), detail: bi(`T01: ${formatTrits9(value, "T01")}, signed: ${formatTrits9(value, "-0+")}`, `T01: ${formatTrits9(value, "T01")}, con signo: ${formatTrits9(value, "-0+")}`) },
      ],
      cpuLabLink("", "Decode word"),
      { copyText: `${dec2[1]} = ${value}` },
    );
  }
  if (dec1) {
    const token = dec1[2];
    const explicitDecode = Boolean(dec1[1]);
    if (explicitDecode || token.length === 9 || /[Tt+\-]/.test(token)) {
      const trits = parseWord9(token);
      if (!trits) {
        return failure(
          query,
          "domain",
          "A 9-trit balanced word needs exactly 9 symbols from T, -, 0, 1, +.",
          "Una palabra balanceada de 9 trits necesita exactamente 9 símbolos de T, -, 0, 1, +.",
        );
      }
      const value = trits9ToInt(trits);
      return success(
        query,
        bi(`Interpreted as: decode 9-trit word ${token}.`, `Interpretado como: decodificar la palabra de 9 trits ${token}.`),
        bi(`${token} = ${value}`, `${token} = ${value}`),
        [
          { title: bi("Trit weights", "Pesos de los trits"), detail: bi(`Σ trit[i]·3^(8-i) = ${value}`, `Σ trit[i]·3^(8-i) = ${value}`) },
          { title: bi("Canonical form", "Forma canónica"), detail: bi(`T01: ${formatTrits9(value, "T01")}, signed: ${formatTrits9(value, "-0+")}`, `T01: ${formatTrits9(value, "T01")}, con signo: ${formatTrits9(value, "-0+")}`) },
        ],
        cpuLabLink("", "Decode word"),
        { copyText: `${token} = ${value}` },
      );
    }
  } else if (decBad) {
    return failure(
      query,
      "domain",
      "A 9-trit balanced word needs exactly 9 symbols from T, -, 0, 1, +.",
      "Una palabra balanceada de 9 trits necesita exactamente 9 símbolos de T, -, 0, 1, +.",
    );
  }

  const enc1 = /^(-?\d+)\s+(?:to|a|as|en)\s+(?:t9|9[- ]trit(?:\s+word)?|palabra\s+de\s+9\s+trits|ternario\s+de\s+9\s+trits)$/i.exec(q);
  const enc2 = /^(?:encode|codifica)\s+(-?\d+)\s+(?:as|to|a|como|en)?\s*(?:t9|9[- ]trit(?:\s+word)?|palabra\s+de\s+9\s+trits)$/i.exec(q);
  const enc3 = /^t9\s+(-?\d+)$/i.exec(q);
  if (enc1 || enc2 || enc3) {
    const raw = (enc1 ?? enc2 ?? enc3)![1];
    const n = Number(raw);
    if (!Number.isSafeInteger(n) || n < MIN_WORD || n > MAX_WORD) {
      return failure(
        query,
        "domain",
        `Value ${raw} is outside the 9-trit word range [${MIN_WORD}, ${MAX_WORD}].`,
        `El valor ${raw} está fuera del rango de palabra de 9 trits [${MIN_WORD}, ${MAX_WORD}].`,
      );
    }
    const t01 = formatTrits9(n, "T01");
    const signed = formatTrits9(n, "-0+");
    return success(
      query,
      bi(`Interpreted as: encode decimal ${n} as a 9-trit word.`, `Interpretado como: codificar el decimal ${n} como palabra de 9 trits.`),
      bi(`${n} = ${t01} (signed: ${signed})`, `${n} = ${t01} (con signo: ${signed})`),
      [
        {
          title: bi("Balanced 9-trit encoding", "Codificación balanceada de 9 trits"),
          detail: bi(`3^9 = 19683 values, range [${MIN_WORD}, ${MAX_WORD}].`, `3^9 = 19683 valores, rango [${MIN_WORD}, ${MAX_WORD}].`),
        },
        { title: bi("T01 and signed forms", "Formas T01 y con signo"), detail: bi(`T01: ${t01}; -0+: ${signed}; decode check: ${trits9ToInt(parseWord9(t01)!)}.`, `T01: ${t01}; -0+: ${signed}; verificación: ${trits9ToInt(parseWord9(t01)!)}.`) },
      ],
      cpuLabLink("", "T9 word"),
      { copyText: `${n} = ${t01}` },
    );
  }

  const explainMatch = /^(?:(?:explain|explica|describe|info)\s+)?([A-Z]{2,6})$/i.exec(q);
  if (explainMatch) {
    const mnemonic = explainMatch[1].toUpperCase();
    if (MNEMONIC_SET.has(mnemonic)) return explain(query, mnemonic);
  }

  if (/^(?:run|ejecuta|asm|cpu|t9\s+program|programa\s+t9)$/i.test(q)) {
    return runProgram(query, "");
  }

  if (/^\.[a-z]+\b/i.test(q)) return runProgram(query, q);

  const program = extractProgram(q);
  if (program) return runProgram(query, program.source);

  const single = /^([A-Z][A-Z0-9]{1,5})(?:\s+(.+))?$/i.exec(q);
  if (single && MNEMONIC_SET.has(single[1].toUpperCase())) {
    // NEG/MIN/MAX are also ternary gates: "NEG 1", "MIN 1, T" are gate calls, not instructions.
    if (single[2] && isTernaryGateCall(single[1].toUpperCase(), single[2])) return null;
    if (!single[2] || /\b(?:R[0-8]|[+-]?\d+)\b/i.test(single[2])) {
      return explain(query, single[1].toUpperCase(), single[2] ? q : undefined);
    }
  }

  return null;
}

export function solveCpu(q: string): CalcResult | null {
  try {
    if (typeof q !== "string") return null;
    return fall(q);
  } catch {
    return calcError(
      typeof q === "string" ? q : "",
      "syntax",
      bi("Invalid Axiom-T9 query.", "Consulta Axiom-T9 no válida."),
    );
  }
}
