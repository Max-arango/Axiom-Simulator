import { buildShareUrl, type SafeParseSchema } from "@/lib/share-url";
import {
  addTrace,
  balancedGates,
  balancedToDecimal,
  decimalToBalanced,
  decimalToUnbalanced,
  enumerate,
  fromFunction,
  GATE_ARITY,
  isGateName,
  mul,
  neg,
  normalize as normalizeTrits,
  parseCircuit,
  truthTableFor,
  unbalancedToDecimal,
  validate,
  type Circuit,
  type GateName,
  type Trit,
  type TritVector,
} from "@/lib/ternary";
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

type BalancedTrit = -1 | 0 | 1;
type TernaryOp = GateName | "NEG" | "STI" | "PTI" | "NTI" | "CONSENSUS";

const bi = (en: string, es: string): Localized => ({ en, es });
const MAX_TERNARY_MAGNITUDE = 1e12;

const GATE_ALIASES: Record<string, TernaryOp> = {
  NOT: "NOT",
  NEG: "NOT",
  STI: "NOT",
  PTI: "PTI",
  NTI: "NTI",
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
  CONSENSUS: "CONSENSUS",
};

const GATE_HINT: Localized = bi(
  "Available gates: NOT, NEG, STI, PTI, NTI, AND, OR, NAND, NOR, XOR, XNOR, MIN, MAX, SUM, CARRY, COMPARE, CONSENSUS.",
  "Compuertas disponibles: NOT, NEG, STI, PTI, NTI, AND, OR, NAND, NOR, XOR, XNOR, MIN, MAX, SUM, CARRY, COMPARE, CONSENSUS.",
);

const circuitShareSchema: SafeParseSchema<unknown> = {
  safeParse(input: unknown) {
    const res = parseCircuit(input);
    return res.ok
      ? { success: true, data: res.circuit }
      : { success: false, error: { message: res.errors.join("; ") } };
  },
};

function tritT01(t: number): string {
  return t === -1 ? "T" : t === 1 ? "1" : "0";
}

function tritSigned(t: number): string {
  return t === -1 ? "-" : t === 1 ? "+" : "0";
}

function formatBalanced(trits: readonly BalancedTrit[], style: "T01" | "-0+" = "T01"): string {
  const v = normalizeTrits([...trits] as TritVector);
  if (v.length === 0) return "0";
  const f = style === "T01" ? tritT01 : tritSigned;
  return [...v].reverse().map((t) => f(t)).join("");
}

function formatUnbalanced(trits: readonly number[]): string {
  const v = normalizeTrits([...trits] as TritVector);
  return v.length === 0 ? "0" : [...v].reverse().join("");
}

function parseBalancedLiteral(s: string): BalancedTrit[] | null {
  if (!/^[Tt01+\-]{1,32}$/.test(s)) return null;
  const trits: BalancedTrit[] = [];
  for (let i = s.length - 1; i >= 0; i--) {
    const c = s[i];
    const t: BalancedTrit =
      c === "T" || c === "t" || c === "-" ? -1 : c === "+" ? 1 : (Number(c) as BalancedTrit);
    trits.push(t);
  }
  return normalizeTrits(trits) as BalancedTrit[];
}

function parseTritToken(s: string): BalancedTrit | null {
  const t = s.trim();
  if (t === "T" || t === "t" || t === "-" || t === "-1") return -1;
  if (t === "0") return 0;
  if (t === "1" || t === "+" || t === "+1") return 1;
  return null;
}

function arityOf(op: TernaryOp): 1 | 2 {
  if (op === "CONSENSUS") return 2;
  if (op === "PTI" || op === "NTI") return 1;
  return GATE_ARITY[op];
}

function evalOp(op: TernaryOp, a: BalancedTrit, b: BalancedTrit): BalancedTrit {
  if (op === "PTI") return a === 1 ? 0 : 1;
  if (op === "NTI") return a === -1 ? 0 : -1;
  if (op === "CONSENSUS") return a === b ? a : 0;
  return balancedGates[op](a, b) as BalancedTrit;
}

function gateMeaning(op: TernaryOp): Localized {
  switch (op) {
    case "NOT":
    case "NEG":
    case "STI":
      return bi("NOT is the balanced complement: -x.", "NOT es el complemento balanceado: -x.");
    case "PTI":
      return bi("PTI (positive ternary inverter): +1 -> 0, otherwise +1.", "PTI (inversor ternario positivo): +1 -> 0, en los demás casos +1.");
    case "NTI":
      return bi("NTI (negative ternary inverter): -1 -> 0, otherwise -1.", "NTI (inversor ternario negativo): -1 -> 0, en los demás casos -1.");
    case "CONSENSUS":
      return bi("CONSENSUS(a, b) = a if a = b, else 0.", "CONSENSUS(a, b) = a si a = b, si no 0.");
    case "MIN":
      return bi("MIN(a, b) = the smaller trit.", "MIN(a, b) = el trit menor.");
    case "MAX":
      return bi("MAX(a, b) = the larger trit.", "MAX(a, b) = el trit mayor.");
    case "AND":
      return bi("AND = MIN (strong conjunction).", "AND = MIN (conjunción fuerte).");
    case "OR":
      return bi("OR = MAX (strong disjunction).", "OR = MAX (disyunción fuerte).");
    case "NAND":
      return bi("NAND = NOT(MIN(a, b)).", "NAND = NOT(MIN(a, b)).");
    case "NOR":
      return bi("NOR = NOT(MAX(a, b)).", "NOR = NOT(MAX(a, b)).");
    case "XOR":
      return bi("XOR = -a·b (AXIOM definition).", "XOR = -a·b (definición AXIOM).");
    case "XNOR":
      return bi("XNOR = a·b (equality on the two-valued subset).", "XNOR = a·b (igualdad en el subconjunto de dos valores).");
    case "SUM":
      return bi("SUM is the half-adder sum digit.", "SUM es el dígito de suma del medio sumador.");
    case "CARRY":
      return bi("CARRY is the half-adder carry trit.", "CARRY es el trit de acarreo del medio sumador.");
    case "COMPARE":
      return bi("COMPARE(a, b) = sign(a - b).", "COMPARE(a, b) = signo(a - b).");
  }
}

function plainTernaryLink(): LabLink {
  return { lab: "ternary", href: "/ternary" };
}

function ternaryLabLink(op?: TernaryOp, inputs?: readonly BalancedTrit[]): LabLink {
  if (!op || op === "CONSENSUS" || !(op in GATE_ARITY)) return plainTernaryLink();
  const gate = op as GateName;
  const arity = GATE_ARITY[gate];
  const ids = ["a", "b"];
  const nodes: Circuit["nodes"] = [];
  const edges: Circuit["edges"] = [];
  const circuitInputs: Record<string, Trit> = {};
  for (let i = 0; i < arity; i++) {
    nodes.push({ id: ids[i], kind: "input", label: ids[i].toUpperCase() });
    circuitInputs[ids[i]] = inputs?.[i] ?? 0;
  }
  nodes.push({ id: "g", kind: "gate", gate, label: gate });
  nodes.push({ id: "o", kind: "output", label: "Y" });
  for (let i = 0; i < arity; i++) edges.push({ from: ids[i], to: "g", port: i });
  edges.push({ from: "g", to: "o", port: 0 });
  const circuit: Circuit = { system: "balanced", nodes, edges, inputs: circuitInputs };
  if (!validate(circuit).ok) return plainTernaryLink();
  const built = buildShareUrl({
    baseUrl: "/ternary",
    lab: "ternary",
    data: { version: 1, circuit },
    schema: circuitShareSchema,
    maxLength: CALC_LIMITS.maxShareChars,
  });
  return built.ok ? { lab: "ternary", href: built.url } : plainTernaryLink();
}

function success(
  query: string,
  interpretation: Localized,
  result: Localized,
  steps: readonly CalcStep[],
  lab: LabLink,
  extra?: { latex?: string; table?: CalcTable; copyText?: string },
): CalcSuccess {
  return {
    ok: true,
    domain: "ternary",
    query,
    interpretation,
    result,
    steps: capSteps(steps),
    lab,
    copyText: extra?.copyText ?? result.en,
    ...(extra?.latex ? { latex: extra.latex } : {}),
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

function placeTable(trits: readonly number[], signed: boolean): CalcTable {
  const fmt = signed ? tritSigned : tritT01;
  const rows: string[][] = [];
  for (let i = 0; i < trits.length; i++) {
    const power = 3 ** i;
    rows.push([`3^${i} = ${power}`, fmt(trits[i]), String(trits[i] * power)]);
  }
  return {
    caption: bi("Place-value expansion (least significant trit first)", "Expansión por posiciones (primer trit el menos significativo)"),
    headers: [bi("Place", "Posición"), bi("Trit", "Trit"), bi("Contribution", "Contribución")],
    rows,
  };
}

function fall(query: string): CalcResult | null {
  const q = query.trim();
  if (!q) return null;

  const ttMatch =
    /^(?:truth\s+table|tabla\s+de\s+verdad)(?:\s+(?:de|of|for|del|la))?\s+([a-z_]+)$/i.exec(q) ??
    /^([a-z_]+)\s+(?:truth\s+table|tabla\s+de\s+verdad)$/i.exec(q);
  if (ttMatch) {
    const op = GATE_ALIASES[ttMatch[1].toUpperCase()];
    if (!op) return failure(query, "domain", `Unknown ternary gate: ${ttMatch[1]}.`, `Compuerta ternaria desconocida: ${ttMatch[1]}.`, GATE_HINT);
    const arity = arityOf(op);
    const rows = isGateName(op)
      ? truthTableFor("balanced", op as GateName).map((r) => [...r.inputs.map(tritT01), tritT01(r.output)])
      : enumerate(
          fromFunction("balanced", arity, 1, (inputs) => [
            evalOp(op, inputs[0] as BalancedTrit, (inputs[1] ?? 0) as BalancedTrit),
          ]),
        ).map((r) => [...r.inputs.map(tritT01), ...r.outputs.map(tritT01)]);
    const headers: Localized[] =
      arity === 1
        ? [bi("A", "A"), bi("Y", "Y")]
        : [bi("A", "A"), bi("B", "B"), bi("Y", "Y")];
    const table: CalcTable = {
      caption: bi(`Truth table for ${op} (T = -1, 1 = +1)`, `Tabla de verdad de ${op} (T = -1, 1 = +1)`),
      headers,
      rows,
    };
    return success(
      query,
      bi(`Interpreted as: truth table for ternary gate ${op}.`, `Interpretado como: tabla de verdad de la compuerta ternaria ${op}.`),
      bi(`Truth table for ${op} (${rows.length} rows).`, `Tabla de verdad de ${op} (${rows.length} filas).`),
      [
        { title: bi("Gate", "Compuerta"), detail: gateMeaning(op) },
        {
          title: bi("Enumerate all input combinations", "Enumerar todas las combinaciones de entrada"),
          detail: bi(
            "Balanced trits: T = -1, 0, 1 = +1.",
            "Trits balanceados: T = -1, 0, 1 = +1.",
          ),
        },
      ],
      ternaryLabLink(op),
      { table },
    );
  }

  const call2 = /^([a-z_]+)\s*\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)$/i.exec(q);
  const call1 = /^([a-z_]+)\s*\(\s*([^()]+?)\s*\)$/i.exec(q);
  const space2 = /^([a-z_]+)\s+([+-]?1|[Tt01+\-])\s*,\s*([+-]?1|[Tt01+\-])$/i.exec(q);
  const space1 = /^(NOT|NEG|STI|PTI|NTI)\s+([+-]?1|[Tt01+\-])$/i.exec(q);
  if (call2 || call1 || space2 || space1) {
    const name = (call2 ?? call1 ?? space2 ?? space1)![1].toUpperCase();
    const op = GATE_ALIASES[name];
    if (!op) {
      if (call2 && (parseTritToken(call2[2]) !== null || parseTritToken(call2[3]) !== null)) {
        return failure(query, "domain", `Unknown ternary gate: ${name}.`, `Compuerta ternaria desconocida: ${name}.`, GATE_HINT);
      }
      return null;
    } else {
      const tokenA = call2?.[2] ?? call1?.[2] ?? space2?.[2] ?? space1?.[2];
      const tokenB = call2?.[3] ?? space2?.[3];
      const arity = arityOf(op);
      if ((arity === 1 && tokenB !== undefined) || (arity === 2 && tokenB === undefined)) {
        return failure(
          query,
          "syntax",
          `${name} expects ${arity} trit operand(s).`,
          `${name} espera ${arity} operando(s) trit.`,
          GATE_HINT,
        );
      }
      const tokA = tokenA ?? "";
      const a = parseTritToken(tokA);
      const b = tokenB === undefined ? 0 : parseTritToken(tokenB);
      if (a === null || b === null) {
        return failure(
          query,
          "domain",
          `Invalid trit operand in ${q}. Use T or - for -1, 0, 1 or + for +1.`,
          `Operando trit no válido en ${q}. Use T o - para -1, 0, 1 o + para +1.`,
        );
      }
      const y = evalOp(op, a, b);
      const expr = tokenB === undefined ? `${name}(${tokA.trim()})` : `${name}(${tokA.trim()}, ${tokenB.trim()})`;
      const steps: CalcStep[] = [
        { title: bi("Interpretation", "Interpretación"), detail: bi(`Gate expression: ${expr}.`, `Expresión de compuerta: ${expr}.`) },
        { title: bi("Semantics", "Semántica"), detail: gateMeaning(op) },
        {
          title: bi("Evaluate", "Evaluar"),
          detail: bi(
            `T = -1, 0 = 0, 1 = +1; ${expr} = ${tritT01(y)} (signed: ${tritSigned(y)}, decimal: ${y}).`,
            `T = -1, 0 = 0, 1 = +1; ${expr} = ${tritT01(y)} (con signo: ${tritSigned(y)}, decimal: ${y}).`,
          ),
        },
      ];
      return success(
        query,
        bi(`Interpreted as: balanced ternary gate ${name}.`, `Interpretado como: compuerta ternaria balanceada ${name}.`),
        bi(`${expr} = ${tritT01(y)} (signed notation: ${tritSigned(y)})`, `${expr} = ${tritT01(y)} (notación con signo: ${tritSigned(y)})`),
        steps,
        ternaryLabLink(op, tokenB === undefined ? [a] : [a, b]),
        { latex: `\\mathrm{${name}} = ${y}` },
      );
    }
  }

  const namedCall = /^([a-z_]+)\s*\(/i.exec(q);
  if (namedCall && GATE_ALIASES[namedCall[1].toUpperCase()] && !call2 && !call1) {
    return failure(query, "syntax", `Invalid ternary gate expression: ${q}.`, `Expresión de compuerta ternaria no válida: ${q}.`, GATE_HINT);
  }

  const arithMatch = /^(?:(balanced|ternary|ternario)\s+)?([Tt01+\-]{1,32})\s+([+\-*])\s+([Tt01+\-]{1,32})$/.exec(q);
  if (arithMatch) {
    const prefixed = Boolean(arithMatch[1]);
    const hasTritLetter = /[Tt]/.test(arithMatch[2] + arithMatch[4]);
    if (prefixed || hasTritLetter) {
      const a = parseBalancedLiteral(arithMatch[2]);
      const b = parseBalancedLiteral(arithMatch[4]);
      if (!a || !b) {
        return failure(
          query,
          "domain",
          "Ternary operands must use balanced trit symbols T (or -), 0, 1 (or +).",
          "Los operandos ternarios deben usar trits balanceados T (o -), 0, 1 (o +).",
        );
      }
      const op = arithMatch[3];
      const trace = op === "*" ? null : addTrace(a, op === "-" ? (neg(b) as BalancedTrit[]) : b);
      const resTrits = op === "*" ? (mul(a, b) as BalancedTrit[]) : (trace!.result as BalancedTrit[]);
      const aDec = balancedToDecimal(a);
      const bDec = balancedToDecimal(b);
      const resDec = balancedToDecimal(resTrits);
      const steps: CalcStep[] = [
        {
          title: bi("Interpretation", "Interpretación"),
          detail: bi(
            `Balanced ternary arithmetic: ${formatBalanced(a)} (${aDec}) ${op} ${formatBalanced(b)} (${bDec}).`,
            `Aritmética ternaria balanceada: ${formatBalanced(a)} (${aDec}) ${op} ${formatBalanced(b)} (${bDec}).`,
          ),
        },
      ];
      if (trace) {
        const rows = trace.steps.map((s) => [
          `3^${s.index}`,
          tritT01(s.a),
          tritT01(s.b),
          tritSigned(s.carryIn),
          String(s.sum),
          tritT01(s.digit),
          tritSigned(s.carryOut),
        ]);
        steps.push({
          title: bi("Column-wise addition with carries", "Suma por columnas con acarreos"),
          mono: trace.steps
            .map((s) => `3^${s.index}: ${tritSigned(s.a)} + ${tritSigned(s.b)} + carry ${tritSigned(s.carryIn)} = ${s.sum} -> ${tritSigned(s.digit)}, carry ${tritSigned(s.carryOut)}`)
            .join("\n"),
        });
        steps.push({
          title: bi("Result", "Resultado"),
          detail: bi(
            `${formatBalanced(resTrits)} in T01 notation, ${formatBalanced(resTrits, "-0+")} with signs = ${resDec} in decimal.`,
            `${formatBalanced(resTrits)} en notación T01, ${formatBalanced(resTrits, "-0+")} con signos = ${resDec} en decimal.`,
          ),
        });
        const table: CalcTable = {
          caption: bi("Trit-wise carry trace", "Trazas de acarreo por trit"),
          headers: [
            bi("Place", "Posición"),
            bi("A", "A"),
            bi("B", "B"),
            bi("Carry in", "Acarreo entrada"),
            bi("Sum", "Suma"),
            bi("Digit", "Dígito"),
            bi("Carry out", "Acarreo salida"),
          ],
          rows,
        };
        return success(
          query,
          bi(`Interpreted as: balanced ternary arithmetic ${arithMatch[2]} ${op} ${arithMatch[4]}.`, `Interpretado como: aritmética ternaria balanceada ${arithMatch[2]} ${op} ${arithMatch[4]}.`),
          bi(`${formatBalanced(a)} ${op} ${formatBalanced(b)} = ${formatBalanced(resTrits)} (decimal ${resDec})`, `${formatBalanced(a)} ${op} ${formatBalanced(b)} = ${formatBalanced(resTrits)} (decimal ${resDec})`),
          steps,
          plainTernaryLink(),
          { table },
        );
      }
      let acc: BalancedTrit[] = [];
      for (let j = 0; j < b.length; j++) {
        if (b[j] === 0) continue;
        const partial = [...(Array(j).fill(0) as BalancedTrit[]), ...a.map((t) => (b[j] === 1 ? t : ((0 - t) as BalancedTrit)))]
        const added = addTrace(acc, partial);
        steps.push({
          title: bi(`Partial product for 3^${j}`, `Producto parcial para 3^${j}`),
          detail: bi(`${formatBalanced(partial)} = ${balancedToDecimal(partial)}`, `${formatBalanced(partial)} = ${balancedToDecimal(partial)}`),
        });
        acc = added.result as BalancedTrit[];
      }
      steps.push({
        title: bi("Result", "Resultado"),
        detail: bi(
          `${formatBalanced(resTrits)} in T01 notation, ${formatBalanced(resTrits, "-0+")} with signs = ${resDec} in decimal.`,
          `${formatBalanced(resTrits)} en notación T01, ${formatBalanced(resTrits, "-0+")} con signos = ${resDec} en decimal.`,
        ),
      });
      return success(
        query,
          bi(`Interpreted as: balanced ternary multiplication ${arithMatch[2]} * ${arithMatch[4]}.`, `Interpretado como: multiplicación ternaria balanceada ${arithMatch[2]} * ${arithMatch[4]}.`),
        bi(`${formatBalanced(a)} * ${formatBalanced(b)} = ${formatBalanced(resTrits)} (decimal ${resDec})`, `${formatBalanced(a)} * ${formatBalanced(b)} = ${formatBalanced(resTrits)} (decimal ${resDec})`),
        steps,
        plainTernaryLink(),
      );
    }
  }

  if (/^(?:(?:balanced|ternary|ternario)\s+)?[Tt01+\-]{1,32}(?:\s+[+\-*]\s+[Tt01+\-]{1,32}){2,}$/.test(q)) {
    return failure(
      query,
      "syntax",
      "Ternary arithmetic expects exactly two operands and one operator.",
      "La aritmética ternaria espera exactamente dos operandos y un operador.",
    );
  }

  const ubLiteral = /^(?:unbalanced|desbalanceado)\s+([012]{1,32})(?:\s+(?:to|a|en)\s+decimal)?$/i.exec(q);
  if (ubLiteral) {
    const raw = ubLiteral[1];
    const trits = [...raw].reverse().map(Number) as TritVector;
    const value = unbalancedToDecimal(trits);
    return success(
      query,
      bi(`Interpreted as: unbalanced ternary ${raw} to decimal.`, `Interpretado como: ternario desbalanceado ${raw} a decimal.`),
      bi(`${raw} = ${value}`, `${raw} = ${value}`),
      [{ title: bi("Place-value expansion", "Expansión por posiciones"), detail: bi(`${raw} = ${value}`, `${raw} = ${value}`) }],
      plainTernaryLink(),
      { table: placeTable(trits, false), copyText: `${raw} = ${value}` },
    );
  }

  const d2t1 = /^(?:decimal\s+)?(?:convierte\s+|convert\s+)?(-?\d+)\s+(?:to|a|en|convert(?:ir)?\s+(?:a|to))\s+(?:(balanced|unbalanced|balanceado|desbalanceado)\s+)?(ternary|ternario)(?:\s+(balanced|unbalanced|balanceado|desbalanceado))?$/i.exec(q);
  const d2t2 = /^(?:to|convert(?:ir)?\s+to|a|en)\s+(?:(balanced|unbalanced)\s+)?(ternary|ternario)\s+(-?\d+)$/i.exec(q);
  if (d2t1 || d2t2) {
    const raw = d2t1 ? d2t1[1] : d2t2![3];
    const n = Number(raw);
    const systemText = d2t1
      ? `${d2t1[2] ?? ""} ${d2t1[3]} ${d2t1[4] ?? ""}`
      : `${d2t2![1] ?? ""} ${d2t2![2]}`;
    const unbalanced = /unbalanced|desbalanceado/i.test(systemText);
    if (!Number.isSafeInteger(n) || Math.abs(n) > MAX_TERNARY_MAGNITUDE) {
      return failure(query, "limit", `Decimal value ${raw} is outside the supported range (±${MAX_TERNARY_MAGNITUDE}).`, `El valor decimal ${raw} está fuera del rango admitido (±${MAX_TERNARY_MAGNITUDE}).`);
    }
    if (unbalanced && n < 0) {
      return failure(
        query,
        "domain",
        "Unbalanced ternary is unsigned and cannot represent negative numbers.",
        "El ternario desbalanceado no tiene signo y no puede representar números negativos.",
      );
    }
    const trits = unbalanced ? decimalToUnbalanced(n) : decimalToBalanced(n);
    const digits = unbalanced ? formatUnbalanced(trits) : formatBalanced(trits as BalancedTrit[]);
    const signedDigits = unbalanced ? digits : formatBalanced(trits as BalancedTrit[], "-0+");
    const systemName = unbalanced
      ? bi("unbalanced ternary", "ternario desbalanceado")
      : bi("balanced ternary", "ternario balanceado");
    const back = unbalanced ? unbalancedToDecimal(trits) : balancedToDecimal(trits);
    return success(
      query,
      bi(`Interpreted as: convert decimal ${n} to ${systemName.en}.`, `Interpretado como: convertir el decimal ${n} a ${systemName.es}.`),
      bi(`${n} = ${digits} (${systemName.en}; signed notation: ${signedDigits})`, `${n} = ${digits} (${systemName.es}; notación con signos: ${signedDigits})`),
      [
        {
          title: bi("Repeated division by 3", "Divisiones sucesivas entre 3"),
          detail: bi(
            unbalanced
              ? "Remainders 0, 1, 2 give the base-3 trits from least to most significant."
              : "Remainder 2 becomes trit -1 and borrows 1 into the next quotient; remainders 0 and 1 stay as trits 0 and 1.",
            unbalanced
              ? "Los restos 0, 1, 2 dan los trits base 3 de menos a más significativo."
              : "El resto 2 se convierte en trit -1 y añade 1 al cociente siguiente; los restos 0 y 1 quedan como trits 0 y 1.",
          ),
        },
        {
          title: bi("Place-value expansion", "Expansión por posiciones"),
          detail: bi(`${digits} = ${n}`, `${digits} = ${n}`),
        },
        {
          title: bi("Verification", "Verificación"),
          detail: bi(`Decoding ${digits} returns ${back}.`, `Decodificar ${digits} devuelve ${back}.`),
        },
      ],
      plainTernaryLink(),
      { table: placeTable(trits, !unbalanced), copyText: `${n} = ${digits}` },
    );
  }

  const t2d1 = /^(?:(balanced|unbalanced|ternary|ternario|ternario balanceado)\s+)?([Tt01+\-]{1,32})\s+(?:to|a|en)\s+decimal$/i.exec(q);
  const t2d2 = /^(balanced|unbalanced|ternary|ternario|ternario balanceado)\s+([Tt01+\-]{1,32})$/i.exec(q);
  if (t2d1 || t2d2) {
    const prefix = ((t2d1?.[1] ?? t2d2?.[1]) ?? "").toLowerCase();
    const raw = t2d1 ? t2d1[2] : t2d2![2];
    if (/unbalanced|desbalanceado/.test(prefix)) {
      if (!/^[012]{1,32}$/.test(raw)) {
        return failure(query, "domain", "Unbalanced trits must be 0, 1 or 2.", "Los trits desbalanceados deben ser 0, 1 o 2.");
      }
      const trits = [...raw].reverse().map(Number) as TritVector;
      const value = unbalancedToDecimal(trits);
      return success(
        query,
        bi(`Interpreted as: unbalanced ternary ${raw} to decimal.`, `Interpretado como: ternario desbalanceado ${raw} a decimal.`),
        bi(`${raw} = ${value}`, `${raw} = ${value}`),
        [
          { title: bi("Place-value expansion", "Expansión por posiciones"), detail: bi(`${raw} = ${value}`, `${raw} = ${value}`) },
        ],
        plainTernaryLink(),
        { table: placeTable(trits, false), copyText: `${raw} = ${value}` },
      );
    }
    const trits = parseBalancedLiteral(raw);
    if (!trits) {
      return failure(
        query,
        "domain",
        "Balanced trits must be T (or -), 0, 1 (or +).",
        "Los trits balanceados deben ser T (o -), 0, 1 (o +).",
      );
    }
    const value = balancedToDecimal(trits);
    return success(
      query,
      bi(`Interpreted as: balanced ternary ${raw} to decimal.`, `Interpretado como: ternario balanceado ${raw} a decimal.`),
      bi(`${formatBalanced(trits)} = ${value} (signed notation: ${formatBalanced(trits, "-0+")})`, `${formatBalanced(trits)} = ${value} (notación con signos: ${formatBalanced(trits, "-0+")})`),
      [
        { title: bi("Place-value expansion", "Expansión por posiciones"), detail: bi(`${formatBalanced(trits)} = ${value}`, `${formatBalanced(trits)} = ${value}`) },
      ],
      plainTernaryLink(),
      { table: placeTable(trits, true), copyText: `${formatBalanced(trits)} = ${value}` },
    );
  }

  if (/^[Tt01+\-]{33,}$/.test(q)) {
    return failure(query, "limit", "Balanced ternary literal is too long (max 32 trits).", "El literal ternario balanceado es demasiado largo (máximo 32 trits).");
  }

  if (/^[Tt01]{2,32}$/.test(q) && /[Tt]/.test(q)) {
    const trits = parseBalancedLiteral(q);
    if (!trits) return null;
    const value = balancedToDecimal(trits);
    return success(
      query,
      bi(`Interpreted as: balanced ternary literal ${q} to decimal.`, `Interpretado como: literal ternario balanceado ${q} a decimal.`),
      bi(`${formatBalanced(trits)} = ${value} (signed notation: ${formatBalanced(trits, "-0+")})`, `${formatBalanced(trits)} = ${value} (notación con signos: ${formatBalanced(trits, "-0+")})`),
      [
        { title: bi("Place-value expansion", "Expansión por posiciones"), detail: bi(`${formatBalanced(trits)} = ${value}`, `${formatBalanced(trits)} = ${value}`) },
      ],
      plainTernaryLink(),
      { table: placeTable(trits, true), copyText: `${formatBalanced(trits)} = ${value}` },
    );
  }

  return null;
}

export function solveTernary(q: string): CalcResult | null {
  try {
    if (typeof q !== "string") return null;
    return fall(q);
  } catch {
    return calcError(
      typeof q === "string" ? q : "",
      "syntax",
      bi("Invalid ternary expression.", "Expresión ternaria no válida."),
    );
  }
}
