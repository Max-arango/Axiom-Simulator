import {
  addTrace,
  balancedGates,
  balancedToDecimal,
  decimalToBalanced,
  type GateName,
  type Trit,
} from "@/lib/ternary";
import {
  assemble,
  createCpu,
  formatTrits9,
  loadProgram,
  MAX_WORD,
  MIN_WORD,
  OPCODE_METADATA,
  run,
  type CpuState,
  type TrapReason,
} from "@/lib/cpu";
import { combineProofConjunction, splitProofConjunction } from "./proof-combine";
import {
  CALC_LIMITS,
  calcError,
  capSteps,
  type CalcErrorCode,
  type CalcProof,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type CalcTable,
  type LabLink,
  type Localized,
} from "./types";

type TernaryOp = GateName | "PTI" | "NTI" | "CONSENSUS";
type TritValue = -1 | 0 | 1;
type Assignment = Record<string, TritValue>;

const bi = (en: string, es: string): Localized => ({ en, es });

const LOGIC_GATES: Record<string, TernaryOp> = {
  NOT: "NOT",
  NEG: "NOT",
  STI: "NOT",
  PTI: "PTI",
  NTI: "NTI",
  CONSENSUS: "CONSENSUS",
  AND: "AND",
  OR: "OR",
  NAND: "NAND",
  NOR: "NOR",
  XOR: "XOR",
  XNOR: "XNOR",
  MIN: "MIN",
  MAX: "MAX",
  SUM: "SUM",
  CARRY: "CARRY",
  COMPARE: "COMPARE",
};

const LOGIC_GATE_WORDS =
  /\b(?:NEG|NOT|STI|PTI|NTI|MIN|MAX|AND|OR|NAND|NOR|XOR|XNOR|SUM|CARRY|COMPARE|CONSENSUS)\s*\(/i;

const MNEMONICS = new Set(
  Object.values(OPCODE_METADATA)
    .map((m) => m.mnemonic)
    .filter((m) => m !== "RESERVED"),
);

const CLAIM_RE = /\b(R[0-8]|PC)\s*(?:==|=|\bis\b|\bes\b)\s*(-?\d+)\b/gi;
const PROGRAM_MARKER =
  /\b(?:ends?\s+(?:with|at)|terminates?\s+(?:with|at)|termina\s+con|termina\s+en|finaliza\s+con|acaba\s+con|deja|leaves?|results?\s+in|resulta\s+en)\b/i;

const TRAP_TEXT: Record<TrapReason, Localized> = {
  OUT_OF_BOUNDS: bi(
    "Trap: OUT_OF_BOUNDS.",
    "Trampa: OUT_OF_BOUNDS (fuera de límites).",
  ),
  STACK_OVERFLOW: bi(
    "Trap: STACK_OVERFLOW.",
    "Trampa: STACK_OVERFLOW (desbordamiento de pila).",
  ),
  STACK_UNDERFLOW: bi(
    "Trap: STACK_UNDERFLOW.",
    "Trampa: STACK_UNDERFLOW (pila vacía).",
  ),
  INVALID_OPCODE: bi(
    "Trap: INVALID_OPCODE.",
    "Trampa: INVALID_OPCODE (código de operación no válido).",
  ),
  MAX_CYCLES: bi(
    `Trap: MAX_CYCLES (limit ${CALC_LIMITS.maxCpuCycles}).`,
    `Trampa: MAX_CYCLES (límite ${CALC_LIMITS.maxCpuCycles}).`,
  ),
};

class ParseError extends Error {}

interface Token {
  readonly kind: "ident" | "lparen" | "rparen" | "comma";
  readonly value: string;
}

type LogicExpr =
  | { readonly kind: "var"; readonly name: string }
  | { readonly kind: "call"; readonly op: TernaryOp; readonly args: readonly LogicExpr[] };

function arityOf(op: TernaryOp): 1 | 2 {
  if (op === "PTI" || op === "NTI" || op === "NOT") return 1;
  return 2;
}

function tritName(t: number): string {
  return t === -1 ? "T" : t === 1 ? "1" : "0";
}

function gateArityLabel(op: TernaryOp): string {
  return `${op}/${arityOf(op)}`;
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "(") {
      tokens.push({ kind: "lparen", value: ch });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "rparen", value: ch });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ kind: "comma", value: ch });
      i++;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < input.length && /[A-Za-z0-9_]/.test(input[j])) j++;
      tokens.push({ kind: "ident", value: input.slice(i, j) });
      i = j;
      continue;
    }
    throw new ParseError(`Unexpected character: ${ch}`);
  }
  return tokens;
}

function parseLogicExpr(input: string): LogicExpr {
  const tokens = tokenize(input);
  if (tokens.length === 0) throw new ParseError("Empty expression");
  let pos = 0;
  const peek = (): Token | undefined => tokens[pos];
  const parseExpr = (): LogicExpr => {
    const tok = peek();
    if (!tok || tok.kind !== "ident") throw new ParseError("Expected variable or gate");
    pos++;
    const upper = tok.value.toUpperCase();
    const next = peek();
    if (next?.kind === "lparen") {
      const op = LOGIC_GATES[upper];
      if (!op) throw new ParseError(`Unknown ternary gate: ${tok.value}`);
      pos++;
      const args: LogicExpr[] = [];
      if (peek()?.kind !== "rparen") {
        args.push(parseExpr());
        while (peek()?.kind === "comma") {
          pos++;
          args.push(parseExpr());
        }
      }
      if (peek()?.kind !== "rparen") throw new ParseError("Expected )");
      pos++;
      if (args.length !== arityOf(op)) {
        throw new ParseError(`${upper} expects ${arityOf(op)} argument(s)`);
      }
      return { kind: "call", op, args };
    }
    if (LOGIC_GATES[upper]) throw new ParseError(`${upper} requires parentheses`);
    return { kind: "var", name: tok.value };
  };
  const expr = parseExpr();
  if (pos !== tokens.length) throw new ParseError("Unexpected trailing input");
  return expr;
}

function splitEquality(statement: string): readonly [string, string] | null {
  let eqIndex = -1;
  let eqLength = 0;
  for (let i = 0; i < statement.length; i++) {
    const ch = statement[i];
    if (ch === "=" || ch === "≡") {
      if (eqIndex !== -1) return null;
      eqIndex = i;
      eqLength = ch === "=" && statement[i + 1] === "=" ? 2 : 1;
      i += eqLength - 1;
    }
  }
  if (eqIndex === -1) return null;
  const left = statement.slice(0, eqIndex).trim();
  const right = statement.slice(eqIndex + eqLength).trim();
  if (!left || !right) return null;
  return [left, right];
}

function collectVariables(expr: LogicExpr, out: Set<string>): void {
  if (expr.kind === "var") out.add(expr.name);
  else for (const arg of expr.args) collectVariables(arg, out);
}

function evalLogic(expr: LogicExpr, env: Assignment): Trit {
  if (expr.kind === "var") return env[expr.name];
  const vals = expr.args.map((a) => evalLogic(a, env));
  const a = vals[0] ?? 0;
  const b = vals[1] ?? 0;
  switch (expr.op) {
    case "PTI":
      return a === 1 ? 0 : 1;
    case "NTI":
      return a === -1 ? 0 : -1;
    case "CONSENSUS":
      return a === b ? a : 0;
    default:
      return balancedGates[expr.op](a, b);
  }
}

function enumerateAssignments(vars: readonly string[]): Assignment[] {
  const out: Assignment[] = [];
  const current: Assignment = {};
  const rec = (index: number): void => {
    if (index === vars.length) {
      out.push({ ...current });
      return;
    }
    for (const v of [-1, 0, 1] as const) {
      current[vars[index]] = v;
      rec(index + 1);
    }
  };
  rec(0);
  return out;
}

function proofSuccess(
  query: string,
  interpretation: Localized,
  result: Localized,
  steps: readonly CalcStep[],
  proof: CalcProof,
  lab: LabLink,
  extra?: { table?: CalcTable; copyText?: string },
): CalcSuccess {
  return {
    ok: true,
    domain: "proof",
    query,
    interpretation,
    result,
    steps: capSteps(steps),
    lab,
    proof,
    copyText: extra?.copyText ?? result.en,
    ...(extra?.table ? { table: extra.table } : {}),
  };
}

function proofFailure(
  query: string,
  code: CalcErrorCode,
  en: string,
  es: string,
  hint?: Localized,
): CalcResult {
  return calcError(query, code, bi(en, es), hint);
}

function queryOf(statement: string, raw: string): string {
  return raw.trim().length > 0 ? raw : statement;
}

type RepPropertyKind = "flip" | "sumzero";

function repProperty(
  statement: string,
): { kind: RepPropertyKind; negated: boolean } | "unsupported" | null {
  const lower = statement.toLowerCase();
  const tritWord =
    /\btrits?\b/.test(lower) || /ternar/.test(lower) || /\bword\b/.test(lower);
  const mentionsNegation =
    /\b(?:negat(?:e|es|ed|ing|ion)|negaci[oó]n|negar|niega|opuesto|opposite)\b/.test(lower);
  if (!mentionsNegation) return null;
  const isFlip =
    /\b(?:flip|flips|flipping|invert|inverts|inverting|swap|swaps|change|changes|turn|turns|reverse|reverses|inviert\w*|voltea\w*|cambia\w*)\b/.test(
      lower,
    ) && tritWord;
  const isSumZero =
    /\b(?:sum|sums|add|adds|plus|suma\w*|a[nñ]ad\w*)\b/.test(lower) &&
    (/\b(?:zero|cero)\b/.test(lower) || /(?:=\s*0\b)/.test(lower));
  if (!isFlip && !isSumZero) return null;
  if (
    /\b(?:only|some|most|many|half|occasionally|sometimes|solo|sólo|algun[oa]s?|mitad|pocos|varios)\b/.test(
      lower,
    )
  ) {
    return "unsupported";
  }
  const negated =
    /\b(?:does\s+not|doesn't|do\s+not|don't|is\s+not|isn't|not|never|no|nunca)\b/.test(
      lower,
    );
  return { kind: isFlip ? "flip" : "sumzero", negated };
}

function padded9(n: number): TritValue[] {
  const trits = decimalToBalanced(n) as TritValue[];
  const out = [...trits];
  while (out.length < 9) out.push(0);
  return out;
}

function solveRepProperty(
  statement: string,
  raw: string,
  kind: RepPropertyKind,
  negated: boolean,
): CalcResult {
  const query = queryOf(statement, raw);
  const count = MAX_WORD - MIN_WORD + 1;
  const rangeLabel = `${MIN_WORD} to ${MAX_WORD}`;
  let counterexample: { n: number; detail: Localized } | null = null;
  for (let n = MIN_WORD; n <= MAX_WORD && !counterexample; n++) {
    const trits = padded9(n);
    const negTrits = trits.map((t) => (0 - t) as TritValue);
    if (kind === "flip") {
      const expected = padded9(-n);
      const same =
        expected.length === negTrits.length &&
        expected.every((t, i) => t === negTrits[i]);
      if (!same || balancedToDecimal(negTrits) !== -n) {
        counterexample = {
          n,
          detail: bi(
            `n = ${n}: trits ${trits.map(tritName).join("")} negate to ${negTrits.map(tritName).join("")}, not the trits of ${-n}.`,
            `n = ${n}: los trits ${trits.map(tritName).join("")} niegan a ${negTrits.map(tritName).join("")}, no a los trits de ${-n}.`,
          ),
        };
      }
    } else {
      const negTritsForValue = padded9(-n);
      const sum = addTrace(trits as Trit[], negTritsForValue as Trit[]).result;
      const isZero = sum.every((t) => t === 0);
      if (!isZero || balancedToDecimal(negTritsForValue) !== -n) {
        counterexample = {
          n,
          detail: bi(
            `n = ${n}: ${trits.map(tritName).join("")} + ${negTritsForValue.map(tritName).join("")} is not zero.`,
            `n = ${n}: ${trits.map(tritName).join("")} + ${negTritsForValue.map(tritName).join("")} no es cero.`,
          ),
        };
      }
    }
  }
  const method = bi(
    `Exhaustive check over all 9-trit words (${MIN_WORD} to ${MAX_WORD}, ${count} values)`,
    `Comprobación exhaustiva sobre todas las palabras de 9 trits (${MIN_WORD} a ${MAX_WORD}, ${count} valores)`,
  );
  const propertyEn =
    kind === "flip"
      ? negated
        ? "negation does not flip every trit"
        : "negation flips every trit"
      : negated
        ? "a number and its negation do not sum to zero"
        : "a number and its negation sum to zero";
  const propertyEs =
    kind === "flip"
      ? negated
        ? "la negación no invierte cada trit"
        : "la negación invierte cada trit"
      : negated
        ? "un número y su negación no suman cero"
        : "un número y su negación suman cero";
  const steps: CalcStep[] = [
    {
      title: bi("Interpretation", "Interpretación"),
      detail: bi(
        `Balanced ternary representation fact: ${propertyEn}.`,
        `Hecho de representación en ternario balanceado: ${propertyEs}.`,
      ),
    },
    {
      title: bi("Stated range", "Rango indicado"),
      detail: bi(
        `All 9-trit words from ${MIN_WORD} to ${MAX_WORD}: 3^9 = ${count} values.`,
        `Todas las palabras de 9 trits de ${MIN_WORD} a ${MAX_WORD}: 3^9 = ${count} valores.`,
      ),
    },
    {
      title: bi("Exhaustive check", "Comprobación exhaustiva"),
      detail: bi(
        kind === "flip"
          ? `For every n in the range, the 9 trits of -n are the tritwise negation of the 9 trits of n.`
          : `For every n in the range, adding the balanced trits of n and those of -n yields zero.`,
        kind === "flip"
          ? `Para cada n del rango, los 9 trits de -n son la negación trit a trit de los 9 trits de n.`
          : `Para cada n del rango, sumar los trits balanceados de n y los de -n da cero.`,
      ),
    },
  ];
  const baseHolds = counterexample === null;
  const holds = negated ? !baseHolds : baseHolds;
  if (!holds) {
    let ceDetail: Localized;
    if (counterexample) {
      ceDetail = counterexample.detail;
    } else {
      const witness = 1;
      const wtrits = padded9(witness);
      const wneg = wtrits.map((t) => (0 - t) as TritValue);
      if (kind === "flip") {
        ceDetail = bi(
          `n = ${witness}: trits ${wtrits.map(tritName).join("")} negate to ${wneg.map(tritName).join("")}, matching the trits of ${-witness}; negation does flip every trit.`,
          `n = ${witness}: los trits ${wtrits.map(tritName).join("")} niegan a ${wneg.map(tritName).join("")}, que coinciden con los trits de ${-witness}; la negación sí invierte cada trit.`,
        );
      } else {
        const sum = addTrace(wtrits as Trit[], padded9(-witness) as Trit[]).result;
        ceDetail = bi(
          `n = ${witness}: ${wtrits.map(tritName).join("")} + ${padded9(-witness).map(tritName).join("")} = ${sum.map(tritName).join("")} (zero); a number and its negation do sum to zero.`,
          `n = ${witness}: ${wtrits.map(tritName).join("")} + ${padded9(-witness).map(tritName).join("")} = ${sum.map(tritName).join("")} (cero); un número y su negación sí suman cero.`,
        );
      }
    }
    const result = bi(
      `False: ${propertyEn} fails. ${ceDetail.en}`,
      `Falso: ${propertyEs} falla. ${ceDetail.es}`,
    );
    return proofSuccess(
      query,
      bi(
        `Interpreted as: balanced ternary representation fact (${propertyEn}) over ${rangeLabel}.`,
        `Interpretado como: hecho de representación en ternario balanceado (${propertyEs}) sobre ${rangeLabel}.`,
      ),
      result,
      [
        ...steps,
        { title: bi("Counterexample", "Contraejemplo"), detail: ceDetail },
      ],
      { verdict: "false", method, counterexample: ceDetail },
      { lab: "ternary", href: "/ternary" },
    );
  }
  const result = bi(
    `Proved: ${propertyEn} for all ${count} 9-trit words (${rangeLabel}).`,
    `Demostrado: ${propertyEs} para todas las ${count} palabras de 9 trits (${rangeLabel}).`,
  );
  return proofSuccess(
    query,
    bi(
      `Interpreted as: balanced ternary representation fact (${propertyEn}) over ${rangeLabel}.`,
      `Interpretado como: hecho de representación en ternario balanceado (${propertyEs}) sobre ${rangeLabel}.`,
    ),
    result,
    [
      ...steps,
      {
        title: bi("Conclusion", "Conclusión"),
        detail: result,
      },
    ],
    { verdict: "proved", method },
    { lab: "ternary", href: "/ternary" },
  );
}

function solveLogicStatement(
  statement: string,
  raw: string,
  rendered: string,
): CalcResult | null {
  const eq = splitEquality(statement);
  if (!eq) return null;
  if (!LOGIC_GATE_WORDS.test(eq[0]) && !LOGIC_GATE_WORDS.test(eq[1])) return null;
  const query = queryOf(statement, raw);
  let left: LogicExpr;
  let right: LogicExpr;
  try {
    left = parseLogicExpr(eq[0]);
    right = parseLogicExpr(eq[1]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "invalid expression";
    return proofFailure(
      query,
      "syntax",
      `Ternary logic syntax error: ${msg}.`,
      `Error de sintaxis en lógica ternaria: ${msg}.`,
    );
  }
  const varSet = new Set<string>();
  collectVariables(left, varSet);
  collectVariables(right, varSet);
  if (varSet.size > 3) {
    return proofFailure(
      query,
      "limit",
      `Too many ternary variables (${varSet.size}); at most 3 are supported.`,
      `Demasiadas variables ternarias (${varSet.size}); se admiten como máximo 3.`,
    );
  }
  const vars = [...varSet].sort();
  const assignments = enumerateAssignments(vars);
  const rows: string[][] = [];
  let counter: { env: Assignment; lhs: number; rhs: number } | null = null;
  for (const env of assignments) {
    const lhs = evalLogic(left, env);
    const rhs = evalLogic(right, env);
    rows.push([...vars.map((v) => String(env[v])), String(lhs), String(rhs)]);
    if (lhs !== rhs && !counter) counter = { env: { ...env }, lhs, rhs };
  }
  const headers: Localized[] = [
    ...vars.map((v) => bi(v, v)),
    bi("LHS", "Izq."),
    bi("RHS", "Der."),
  ];
  const table: CalcTable = {
    caption: bi(
      `Case table over {-1,0,1} (${assignments.length} cases)`,
      `Tabla de casos sobre {-1,0,1} (${assignments.length} casos)`,
    ),
    headers,
    rows,
  };
  const method = bi(
    `Exhaustive case analysis (${assignments.length} cases)`,
    `Análisis exhaustivo de casos (${assignments.length} casos)`,
  );
  const steps: CalcStep[] = [
    {
      title: bi("Interpretation", "Interpretación"),
      detail: bi(
        `Balanced ternary logic over {-1, 0, 1} (T = -1): check ${rendered}.`,
        `Lógica ternaria balanceada sobre {-1, 0, 1} (T = -1): comprobar ${rendered}.`,
      ),
    },
    {
      title: bi("Enumerate cases", "Enumerar casos"),
      detail: bi(
        vars.length === 0
          ? "No variables; 1 case."
          : `Variables ${vars.join(", ")}: 3^${vars.length} = ${assignments.length} assignments.`,
        vars.length === 0
          ? "Sin variables; 1 caso."
          : `Variables ${vars.join(", ")}: 3^${vars.length} = ${assignments.length} asignaciones.`,
      ),
    },
    {
      title: bi("Evaluate both sides", "Evaluar ambos lados"),
      detail: bi(
        "Each row of the case table evaluates LHS and RHS for one assignment.",
        "Cada fila de la tabla de casos evalúa Izq. y Der. para una asignación.",
      ),
    },
  ];
  const gateDetail =
    vars.length > 0
      ? bi(
          `Gates used: ${[left, right]
            .flatMap((e) => collectOps(e))
            .filter((op, i, all) => all.indexOf(op) === i)
            .map(gateArityLabel)
            .join(", ") || "none"}.`,
          `Compuertas usadas: ${[left, right]
            .flatMap((e) => collectOps(e))
            .filter((op, i, all) => all.indexOf(op) === i)
            .map(gateArityLabel)
            .join(", ") || "ninguna"}.`,
        )
      : bi("Constant expression.", "Expresión constante.");
  steps.push({
    title: bi("Gate semantics", "Semántica de compuertas"),
    detail: gateDetail,
  });
  if (counter) {
    const ce = counter as { env: Assignment; lhs: number; rhs: number };
    const assignText = vars
      .map((v) => `${v} = ${ce.env[v]}`)
      .join(", ");
    const ceText = bi(
      `Counterexample: ${assignText}${assignText ? "; " : ""}LHS = ${ce.lhs}, RHS = ${ce.rhs}.`,
      `Contraejemplo: ${assignText}${assignText ? "; " : ""}Izq. = ${ce.lhs}, Der. = ${ce.rhs}.`,
    );
    const result = bi(
      `False: ${ceText.en}`,
      `Falso: ${ceText.es}`,
    );
    return proofSuccess(
      query,
      bi(
        `Interpreted as: ternary logic identity over {-1,0,1}: ${rendered}.`,
        `Interpretado como: identidad de lógica ternaria sobre {-1,0,1}: ${rendered}.`,
      ),
      result,
      [
        ...steps,
        { title: bi("Counterexample row", "Fila de contraejemplo"), detail: ceText },
      ],
      { verdict: "false", method, counterexample: ceText },
      { lab: "ternary", href: "/ternary" },
      { table },
    );
  }
  const result = bi(
    `Proved: identity holds for all ${assignments.length} input combination(s).`,
    `Demostrado: la identidad se cumple para las ${assignments.length} combinación(es) de entrada.`,
  );
  return proofSuccess(
    query,
    bi(
      `Interpreted as: ternary logic identity over {-1,0,1}: ${rendered}.`,
      `Interpretado como: identidad de lógica ternaria sobre {-1,0,1}: ${rendered}.`,
    ),
    result,
    [
      ...steps,
      {
        title: bi("Conclusion", "Conclusión"),
        detail: bi(
          `All ${assignments.length} rows agree: LHS = RHS for every assignment in {-1,0,1}^${vars.length}.`,
          `Las ${assignments.length} filas coinciden: Izq. = Der. para toda asignación en {-1,0,1}^${vars.length}.`,
        ),
      },
    ],
    { verdict: "proved", method },
    { lab: "ternary", href: "/ternary" },
    { table },
  );
}

function collectOps(expr: LogicExpr): TernaryOp[] {
  if (expr.kind === "var") return [];
  return [expr.op, ...expr.args.flatMap(collectOps)];
}

function mentionsT9(text: string): boolean {
  return /\bt9\b|9[-\s]?trits?\b|\b9[-\s]?trit\b|nueve\s+trits?|palabras?\s+de\s+9\s+trits?|9[-\s]?trit\s+words?/i.test(
    text,
  );
}

function solveT9Range(statement: string, raw: string): CalcResult | null {
  if (!mentionsT9(statement)) return null;
  if (!/\brange\b|\brango\b|\branges\b|\brangos\b/i.test(statement)) return null;
  const pair =
    /(-?\d+)\s*(?:\.\.|,|\bto\b|\ba\b|\bhasta\b|\bthrough\b)\s*(-?\d+)/i.exec(
      statement,
    );
  if (!pair) return null;
  const claimedMin = Number(pair[1]);
  const claimedMax = Number(pair[2]);
  if (!Number.isSafeInteger(claimedMin) || !Number.isSafeInteger(claimedMax)) {
    return proofFailure(
      queryOf(statement, raw),
      "domain",
      "T9 range endpoints must be safe integers.",
      "Los extremos del rango T9 deben ser enteros seguros.",
    );
  }
  let count = 0;
  let actualMin = Number.POSITIVE_INFINITY;
  let actualMax = Number.NEGATIVE_INFINITY;
  const total = 3 ** 9;
  for (let idx = 0; idx < total; idx++) {
    let x = idx;
    let value = 0;
    let power = 1;
    for (let place = 0; place < 9; place++) {
      const digit = (x % 3) - 1;
      x = Math.floor(x / 3);
      value += digit * power;
      power *= 3;
    }
    count++;
    if (value < actualMin) actualMin = value;
    if (value > actualMax) actualMax = value;
  }
  const query = queryOf(statement, raw);
  const method = bi(
    `Exhaustive enumeration of 3^9 = ${count} 9-trit words`,
    `Enumeración exhaustiva de 3^9 = ${count} palabras de 9 trits`,
  );
  const matches = claimedMin === actualMin && claimedMax === actualMax;
  const steps: CalcStep[] = [
    {
      title: bi("Interpretation", "Interpretación"),
      detail: bi(
        `Axiom-T9 9-trit word range claim: ${claimedMin} to ${claimedMax}.`,
        `Afirmación sobre el rango de palabras de 9 trits de Axiom-T9: ${claimedMin} a ${claimedMax}.`,
      ),
    },
    {
      title: bi("Enumerate all words", "Enumerar todas las palabras"),
      detail: bi(
        `Enumerated all 3^9 = ${count} combinations of trits in {-1,0,1}.`,
        `Se enumeraron las 3^9 = ${count} combinaciones de trits en {-1,0,1}.`,
      ),
    },
    {
      title: bi("Observed bounds", "Límites observados"),
      detail: bi(
        `Minimum ${actualMin}, maximum ${actualMax}, count ${count}.`,
        `Mínimo ${actualMin}, máximo ${actualMax}, cantidad ${count}.`,
      ),
    },
  ];
  if (!matches) {
    const ce = bi(
      `Claimed range ${claimedMin} to ${claimedMax}; actual range is ${actualMin} to ${actualMax}.`,
      `Rango afirmado ${claimedMin} a ${claimedMax}; el rango real es ${actualMin} a ${actualMax}.`,
    );
    const result = bi(
      `False: claimed range ${claimedMin} to ${claimedMax}; actual range is ${actualMin} to ${actualMax} (${count} values).`,
      `Falso: rango afirmado ${claimedMin} a ${claimedMax}; el rango real es ${actualMin} a ${actualMax} (${count} valores).`,
    );
    return proofSuccess(
      query,
      bi(
        "Interpreted as: Axiom-T9 9-trit word range.",
        "Interpretado como: rango de palabras de 9 trits de Axiom-T9.",
      ),
      result,
      [...steps, { title: bi("Counterexample", "Contraejemplo"), detail: ce }],
      { verdict: "false", method, counterexample: ce },
      { lab: "cpu", href: "/cpu" },
    );
  }
  const result = bi(
    `Proved: the T9 range is ${actualMin} to ${actualMax} (3^9 = ${count} values).`,
    `Demostrado: el rango T9 es de ${actualMin} a ${actualMax} (3^9 = ${count} valores).`,
  );
  return proofSuccess(
    query,
    bi(
      "Interpreted as: Axiom-T9 9-trit word range.",
      "Interpretado como: rango de palabras de 9 trits de Axiom-T9.",
    ),
    result,
    [
      ...steps,
      {
        title: bi("Conclusion", "Conclusión"),
        detail: result,
      },
    ],
    { verdict: "proved", method },
    { lab: "cpu", href: "/cpu" },
  );
}

function stripClaimLead(prefix: string): string {
  let body = prefix.trim();
  const suffix =
    /\s*(?:[,;:]|\b(?:ends?|ending|terminates?|termina|terminar|finaliza|acaba|deja|leaves?|results?|resulta|with|con|en|at|and|y|the|el|la|los|las|register|registro|final|value|valor|is|es)\b)\s*$/i;
  for (let i = 0; i < 32; i++) {
    const next = body.replace(suffix, "").trim();
    if (next === body) break;
    body = next;
  }
  return body;
}

function prepareSource(body: string): string {
  let src = body.trim();
  src = src.replace(
    /^(?:run|ejecuta|ejecutar|programa(?:\s+t9)?|program|cpu)\s+/i,
    "",
  );
  if (!src.includes("\n") && src.includes(";")) {
    src = src
      .split(";")
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.length > 0)
      .join("\n");
  }
  return src;
}

function looksLikeProgram(source: string): boolean {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.replace(/;.*$/, "").trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return false;
  return lines.some((line) => {
    const first = line.split(/\s+/)[0].toUpperCase().replace(/:$/, "");
    return MNEMONICS.has(first) || first.startsWith(".") || line.includes(":");
  });
}

interface Claim {
  readonly kind: "reg" | "pc";
  readonly index: number;
  readonly value: number;
}

function claimLabel(claim: Claim): string {
  return claim.kind === "pc" ? "PC" : `R${claim.index}`;
}

function claimActual(claim: Claim, cpu: CpuState): number {
  return claim.kind === "pc" ? cpu.pc : cpu.registers[claim.index];
}

function solveProgramClaim(statement: string, raw: string): CalcResult | null {
  const matches = [...statement.matchAll(CLAIM_RE)];
  if (matches.length === 0) return null;
  const first = matches[0];
  const firstIndex = first.index ?? 0;
  const marker = PROGRAM_MARKER.exec(statement);
  if (marker && (marker.index ?? 0) > firstIndex) return null;
  const body = stripClaimLead(statement.slice(0, firstIndex));
  const source = prepareSource(body);
  if (!source || !looksLikeProgram(source)) return null;
  const claims: Claim[] = [];
  for (const m of matches) {
    const value = Number(m[2]);
    if (!Number.isSafeInteger(value)) return null;
    const token = m[1].toUpperCase();
    if (token === "PC") claims.push({ kind: "pc", index: -1, value });
    else claims.push({ kind: "reg", index: Number(token.slice(1)), value });
  }
  const query = queryOf(statement, raw);
  const assembled = assemble(source);
  if (!assembled.ok) {
    const detail = assembled.errors
      .map((e) => `line ${e.line}: ${e.message}`)
      .join("; ");
    return proofFailure(
      query,
      "syntax",
      `Assembly error: ${detail}`,
      `Error de ensamblado: ${detail}`,
    );
  }
  if (source.length > CALC_LIMITS.maxCpuSourceChars) {
    return proofFailure(
      query,
      "limit",
      `Assembly source exceeds ${CALC_LIMITS.maxCpuSourceChars} characters.`,
      `El código ensamblador supera los ${CALC_LIMITS.maxCpuSourceChars} caracteres.`,
    );
  }
  const cpu = createCpu();
  try {
    loadProgram(cpu, assembled.words, assembled.origin);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "load failed";
    return proofFailure(
      query,
      "limit",
      `CPU load error: ${msg}.`,
      `Error de carga de CPU: ${msg}.`,
    );
  }
  const runResult = run(cpu, CALC_LIMITS.maxCpuCycles, { recordTrace: false });
  const claimedText = claims
    .map((c) => `${claimLabel(c)} = ${c.value}`)
    .join(", ");
  const actualText = claims.map((c) => `${claimLabel(c)} = ${claimActual(c, cpu)}`).join(", ");
  const mismatches = claims.filter((c) => claimActual(c, cpu) !== c.value);
  const status: Localized = runResult.trap
    ? TRAP_TEXT[runResult.trap]
    : bi("Halted normally.", "Detenido normalmente.");
  const method = bi("Verified by execution", "Verificado por ejecución");
  const steps: CalcStep[] = [
    {
      title: bi("Interpretation", "Interpretación"),
      detail: bi(
        `Axiom-T9 program with claimed final state: ${claimedText}.`,
        `Programa Axiom-T9 con estado final afirmado: ${claimedText}.`,
      ),
    },
    {
      title: bi("Assemble", "Ensamblar"),
      detail: bi(
        `Assembled ${assembled.words.length} word(s) at origin ${assembled.origin}: ${assembled.words.join(", ")}.`,
        `Se ensamblaron ${assembled.words.length} palabra(s) en origen ${assembled.origin}: ${assembled.words.join(", ")}.`,
      ),
    },
    {
      title: bi("Execute", "Ejecutar"),
      detail: bi(
        `PC = ${cpu.pc}, cycles = ${cpu.cycles}, ${status.en}`,
        `PC = ${cpu.pc}, ciclos = ${cpu.cycles}, ${status.es}`,
      ),
    },
  ];
  const registers: CalcTable = {
    caption: bi("Final registers R0..R8", "Registros finales R0..R8"),
    headers: [bi("Register", "Registro"), bi("Decimal", "Decimal"), bi("T9", "T9")],
    rows: cpu.registers.map((v, i) => [`R${i}`, String(v), formatTrits9(v, "T01")]),
  };
  if (runResult.trap || !runResult.halted) {
    const reason = runResult.trap
      ? status
      : bi(
          "Execution did not halt normally.",
          "La ejecución no se detuvo normalmente.",
        );
    const ce = bi(
      `Execution did not halt normally: ${reason.en} Claimed ${claimedText} is not established.`,
      `La ejecución no se detuvo normalmente: ${reason.es} No se establece ${claimedText}.`,
    );
    const result = bi(
      `False: ${reason.en} The program did not finish normally, so the claimed final state (${claimedText}) is not proved.`,
      `Falso: ${reason.es} El programa no terminó normalmente, así que el estado final afirmado (${claimedText}) no queda demostrado.`,
    );
    return proofSuccess(
      query,
      bi(
        "Interpreted as: Axiom-T9 program result checked by execution.",
        "Interpretado como: resultado de programa Axiom-T9 comprobado por ejecución.",
      ),
      result,
      [...steps, { title: bi("Trap", "Trampa"), detail: ce }],
      { verdict: "false", method, counterexample: ce },
      { lab: "cpu", href: "/cpu" },
      { table: registers },
    );
  }
  if (mismatches.length > 0) {
    const ce = bi(
      `Claimed ${claimedText}, but execution gives ${actualText}.`,
      `Se afirmó ${claimedText}, pero la ejecución da ${actualText}.`,
    );
    const result = bi(
      `False: claimed ${claimedText}; actual ${actualText} (verified by execution).`,
      `Falso: se afirmó ${claimedText}; real ${actualText} (verificado por ejecución).`,
    );
    return proofSuccess(
      query,
      bi(
        "Interpreted as: Axiom-T9 program result checked by execution.",
        "Interpretado como: resultado de programa Axiom-T9 comprobado por ejecución.",
      ),
      result,
      [...steps, { title: bi("Counterexample", "Contraejemplo"), detail: ce }],
      { verdict: "false", method, counterexample: ce },
      { lab: "cpu", href: "/cpu" },
      { table: registers },
    );
  }
  const result = bi(
    `Proved: ${actualText} (verified by execution, ${cpu.cycles} cycles, PC = ${cpu.pc}).`,
    `Demostrado: ${actualText} (verificado por ejecución, ${cpu.cycles} ciclos, PC = ${cpu.pc}).`,
  );
  return proofSuccess(
    query,
    bi(
      "Interpreted as: Axiom-T9 program result checked by execution.",
      "Interpretado como: resultado de programa Axiom-T9 comprobado por ejecución.",
    ),
    result,
    [
      ...steps,
      { title: bi("Final state", "Estado final"), detail: bi(actualText, actualText) },
      { title: bi("Conclusion", "Conclusión"), detail: result },
    ],
    { verdict: "proved", method },
    { lab: "cpu", href: "/cpu" },
    { table: registers },
  );
}

export function solveProofTernary(statement: string, raw: string): CalcResult | null {
  try {
    if (typeof statement !== "string") return null;
    const s = statement.trim();
    if (!s) return null;
    const parts = splitProofConjunction(s);
    if (parts) {
      const results = parts.map((part) => solveProofTernary(part, raw));
      if (results.some((result) => result === null)) return null;
      return combineProofConjunction(queryOf(s, raw), parts, results as CalcResult[]);
    }
    const prop = repProperty(s);
    if (prop === "unsupported") {
      return calcError(
        queryOf(s, raw),
        "unsupported",
        bi(
          "Only the statement that negation flips every trit is supported for this ternary representation fact.",
          "Para este hecho de representación ternaria solo se admite la afirmación de que la negación invierte cada trit.",
        ),
      );
    }
    if (prop) return solveRepProperty(s, raw, prop.kind, prop.negated);
    return solveLogicStatement(s, raw, s.replace(/\s+/g, " "));
  } catch {
    return calcError(
      typeof raw === "string" ? raw : typeof statement === "string" ? statement : "",
      "syntax",
      bi("Invalid ternary proof.", "Demostración ternaria no válida."),
    );
  }
}

export function solveProofCpu(statement: string, raw: string): CalcResult | null {
  try {
    if (typeof statement !== "string") return null;
    const s = statement.trim();
    if (!s) return null;
    const range = solveT9Range(s, raw);
    if (range) return range;
    return solveProgramClaim(s, raw);
  } catch {
    return calcError(
      typeof raw === "string" ? raw : typeof statement === "string" ? statement : "",
      "syntax",
      bi("Invalid Axiom-T9 proof.", "Demostración de Axiom-T9 no válida."),
    );
  }
}
