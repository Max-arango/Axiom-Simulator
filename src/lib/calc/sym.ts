// Shared symbolic expression core for /calc v2.
// Pure, deterministic, SSR-safe: no random, no clocks, no I/O.

import {
  RAT_ONE,
  RAT_ZERO,
  rat,
  ratAbs,
  ratAdd,
  ratDiv,
  ratEq,
  ratFromDecimalString,
  ratMul,
  ratNeg,
  ratCmp,
  ratPowInt,
  ratSub,
  ratToLatex,
  ratToPlainString,
  isZero,
  type Rational,
} from "./rational";
import { CALC_LIMITS, type CalcErrorCode, type Localized } from "./types";

export type SymConstName = "pi" | "e";

export interface SymNum {
  readonly kind: "num";
  readonly value: Rational;
}

export interface SymConst {
  readonly kind: "const";
  readonly name: SymConstName;
}

export interface SymVar {
  readonly kind: "var";
  readonly name: string;
}

export interface SymAdd {
  readonly kind: "add";
  readonly args: readonly Sym[];
}

export interface SymMul {
  readonly kind: "mul";
  readonly args: readonly Sym[];
}

export interface SymDiv {
  readonly kind: "div";
  readonly left: Sym;
  readonly right: Sym;
}

export interface SymPow {
  readonly kind: "pow";
  readonly base: Sym;
  readonly exp: Sym;
}

export interface SymNeg {
  readonly kind: "neg";
  readonly arg: Sym;
}

export interface SymCall {
  readonly kind: "call";
  readonly name: string;
  readonly args: readonly Sym[];
}

export type Sym =
  | SymNum
  | SymConst
  | SymVar
  | SymAdd
  | SymMul
  | SymDiv
  | SymPow
  | SymNeg
  | SymCall;

export interface SymParseOk {
  readonly ok: true;
  readonly expr: Sym;
}

export interface SymParseError {
  readonly ok: false;
  readonly code: CalcErrorCode;
  readonly error: Localized;
}

export type SymParseResult = SymParseOk | SymParseError;

const ERROR_TEXT: Record<"empty" | "too-long" | "syntax" | "limit", Localized> = {
  empty: { en: "Enter an expression.", es: "Escribe una expresión." },
  "too-long": { en: "Expression is too long.", es: "La expresión es demasiado larga." },
  syntax: { en: "Could not parse the expression.", es: "No se pudo interpretar la expresión." },
  limit: {
    en: "Expression exceeds the allowed size.",
    es: "La expresión supera el tamaño permitido.",
  },
};

function errorText(code: CalcErrorCode): Localized {
  if (code === "empty" || code === "too-long" || code === "syntax" || code === "limit") {
    return ERROR_TEXT[code];
  }
  return ERROR_TEXT.syntax;
}

class SymParseFailure extends Error {
  readonly code: CalcErrorCode;

  constructor(code: CalcErrorCode) {
    super(code);
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Constructors
// ---------------------------------------------------------------------------

function rationalFromNumber(x: number): Rational {
  if (!Number.isFinite(x)) throw new Error("NONFINITE");
  if (Number.isInteger(x)) return rat(BigInt(x), 1n);
  const s = String(x);
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(s);
  if (!m) throw new Error("SYNTAX");
  const digits = (m[2] ?? "") + (m[3] ?? "");
  const exp = Number(m[4] ?? "0") - (m[3]?.length ?? 0);
  if (Math.abs(exp) > 1000) throw new Error("EXPLIMIT");
  let n = BigInt(digits || "0");
  if (m[1] === "-") n = -n;
  if (exp >= 0) return rat(n * 10n ** BigInt(exp), 1n);
  return rat(n, 10n ** BigInt(-exp));
}

export function symNum(value: Rational | number | bigint): Sym {
  if (typeof value === "number") return { kind: "num", value: rationalFromNumber(value) };
  if (typeof value === "bigint") return { kind: "num", value: rat(value, 1n) };
  return { kind: "num", value };
}

export function symConst(name: SymConstName): Sym {
  return { kind: "const", name };
}

export function symVar(name: string): Sym {
  return { kind: "var", name };
}

export function symAdd(...args: Sym[]): Sym {
  if (args.length === 0) return symNum(RAT_ZERO);
  if (args.length === 1) return args[0];
  return { kind: "add", args };
}

export function symMul(...args: Sym[]): Sym {
  if (args.length === 0) return symNum(RAT_ONE);
  if (args.length === 1) return args[0];
  return { kind: "mul", args };
}

export function symDiv(left: Sym, right: Sym): Sym {
  return { kind: "div", left, right };
}

export function symPow(base: Sym, exp: Sym): Sym {
  return { kind: "pow", base, exp };
}

export function symNeg(arg: Sym): Sym {
  return { kind: "neg", arg };
}

export function symCall(name: string, ...args: Sym[]): Sym {
  return { kind: "call", name, args };
}

export function countNodes(expr: Sym): number {
  switch (expr.kind) {
    case "num":
    case "const":
    case "var":
      return 1;
    case "neg":
      return 1 + countNodes(expr.arg);
    case "add":
    case "mul":
    case "call":
      return 1 + expr.args.reduce((acc, a) => acc + countNodes(a), 0);
    case "div":
      return 1 + countNodes(expr.left) + countNodes(expr.right);
    case "pow":
      return 1 + countNodes(expr.base) + countNodes(expr.exp);
  }
}

export function symDepth(expr: Sym): number {
  switch (expr.kind) {
    case "num":
    case "const":
    case "var":
      return 1;
    case "neg":
      return 1 + symDepth(expr.arg);
    case "add":
    case "mul":
    case "call": {
      let max = 0;
      for (const a of expr.args) {
        const d = symDepth(a);
        if (d > max) max = d;
      }
      return 1 + max;
    }
    case "div":
      return 1 + Math.max(symDepth(expr.left), symDepth(expr.right));
    case "pow":
      return 1 + Math.max(symDepth(expr.base), symDepth(expr.exp));
  }
}

// ---------------------------------------------------------------------------
// Tokenizer
// ---------------------------------------------------------------------------

type TokenType = "num" | "ident" | "op" | "lparen" | "rparen" | "comma" | "deg";

interface Token {
  readonly type: TokenType;
  readonly value: string;
  readonly pos: number;
}

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  "⁻": "-",
};

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function isLetter(ch: string): boolean {
  return (
    (ch >= "a" && ch <= "z") ||
    (ch >= "A" && ch <= "Z") ||
    (ch >= "\u0370" && ch <= "\u03ff")
  );
}

function isIdentPart(ch: string): boolean {
  return isLetter(ch) || isDigit(ch) || ch === "_";
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      i++;
      continue;
    }
    if (isDigit(ch) || (ch === "." && i + 1 < text.length && isDigit(text[i + 1]))) {
      const start = i;
      while (i < text.length && isDigit(text[i])) i++;
      if (i < text.length && text[i] === ".") {
        i++;
        while (i < text.length && isDigit(text[i])) i++;
      }
      const value = text.slice(start, i);
      if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) throw new SymParseFailure("syntax");
      tokens.push({ type: "num", value, pos: start });
      continue;
    }
    if (isLetter(ch)) {
      const start = i;
      while (i < text.length && isIdentPart(text[i])) i++;
      const raw = text.slice(start, i);
      const lower = raw.toLowerCase();
      if (raw === "π" || raw === "Π" || lower === "pi") {
        tokens.push({ type: "ident", value: "pi", pos: start });
      } else if (
        lower === "deg" ||
        lower === "degree" ||
        lower === "degrees" ||
        lower === "grado" ||
        lower === "grados"
      ) {
        tokens.push({ type: "deg", value: raw, pos: start });
      } else {
        tokens.push({ type: "ident", value: raw, pos: start });
      }
      continue;
    }
    if (ch === "√") {
      tokens.push({ type: "ident", value: "sqrt", pos: i });
      i++;
      continue;
    }
    if (ch === "°") {
      tokens.push({ type: "deg", value: ch, pos: i });
      i++;
      continue;
    }
    if (SUPERSCRIPT_DIGITS[ch] !== undefined) {
      const start = i;
      let digits = "";
      while (i < text.length && SUPERSCRIPT_DIGITS[text[i]] !== undefined) {
        digits += SUPERSCRIPT_DIGITS[text[i]];
        i++;
      }
      if (digits === "" || digits === "-") throw new SymParseFailure("syntax");
      tokens.push({ type: "op", value: "^", pos: start });
      if (digits.startsWith("-")) {
        tokens.push({ type: "op", value: "-", pos: start });
        tokens.push({ type: "num", value: digits.slice(1), pos: start });
      } else {
        tokens.push({ type: "num", value: digits, pos: start });
      }
      continue;
    }
    if (ch === "·" || ch === "×" || ch === "⋅") {
      tokens.push({ type: "op", value: "*", pos: i });
      i++;
      continue;
    }
    if (ch === "÷") {
      tokens.push({ type: "op", value: "/", pos: i });
      i++;
      continue;
    }
    if (ch === "−" || ch === "–") {
      tokens.push({ type: "op", value: "-", pos: i });
      i++;
      continue;
    }
    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
      tokens.push({ type: "op", value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === "(") {
      tokens.push({ type: "lparen", value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "rparen", value: ch, pos: i });
      i++;
      continue;
    }
    if (ch === ",") {
      tokens.push({ type: "comma", value: ch, pos: i });
      i++;
      continue;
    }
    throw new SymParseFailure("syntax");
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

const BUILTIN_FUNCTIONS = new Set([
  "sin",
  "cos",
  "tan",
  "cot",
  "sec",
  "csc",
  "asin",
  "acos",
  "atan",
  "atan2",
  "sinh",
  "cosh",
  "tanh",
  "asinh",
  "acosh",
  "atanh",
  "exp",
  "ln",
  "log",
  "log10",
  "logb",
  "sqrt",
  "root",
  "abs",
  "cbrt",
  "deg",
]);

const FUNCTION_ALIASES: Record<string, string> = {
  arcsin: "asin",
  arccos: "acos",
  arctan: "atan",
  arsinh: "asinh",
  arcosh: "acosh",
  artanh: "atanh",
};

function canonicalFnName(lower: string): string | null {
  if (BUILTIN_FUNCTIONS.has(lower)) return lower;
  const alias = FUNCTION_ALIASES[lower];
  return alias ?? null;
}

function checkArity(name: string, args: readonly Sym[]): void {
  const twoArg = name === "atan2" || name === "root" || name === "logb";
  if (twoArg && args.length !== 2) throw new SymParseFailure("syntax");
  if (name === "log") {
    if (args.length < 1 || args.length > 2) throw new SymParseFailure("syntax");
    return;
  }
  if (!twoArg && name !== "log" && args.length !== 1) throw new SymParseFailure("syntax");
}

const MAX_PARSE_DEPTH = CALC_LIMITS.maxDepth * 2 + 8;

class Parser {
  private readonly tokens: readonly Token[];
  private pos = 0;
  private depth = 0;

  constructor(tokens: readonly Token[]) {
    this.tokens = tokens;
  }

  parse(): Sym {
    if (this.tokens.length === 0) throw new SymParseFailure("empty");
    const expr = this.parseAdd();
    if (this.pos < this.tokens.length) throw new SymParseFailure("syntax");
    return expr;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private next(): Token | undefined {
    const t = this.tokens[this.pos];
    if (t !== undefined) this.pos++;
    return t;
  }

  private enter(): void {
    this.depth++;
    if (this.depth > MAX_PARSE_DEPTH) throw new SymParseFailure("limit");
  }

  private leave(): void {
    this.depth--;
  }

  private isToken(type: TokenType): boolean {
    const t = this.peek();
    return t !== undefined && t.type === type;
  }

  private isOp(value: string): boolean {
    const t = this.peek();
    return t !== undefined && t.type === "op" && t.value === value;
  }

  private parseAdd(): Sym {
    let left = this.parseMul();
    for (;;) {
      if (this.isOp("+")) {
        this.next();
        left = symAdd(left, this.parseMul());
      } else if (this.isOp("-")) {
        this.next();
        left = symAdd(left, symNeg(this.parseMul()));
      } else {
        break;
      }
    }
    return left;
  }

  private startsImplicitFactor(t: Token | undefined): boolean {
    if (t === undefined) return false;
    return t.type === "num" || t.type === "ident" || t.type === "lparen";
  }

  private parseMul(): Sym {
    let left = this.parseUnary();
    for (;;) {
      if (this.isOp("*")) {
        this.next();
        left = symMul(left, this.parseUnary());
      } else if (this.isOp("/")) {
        this.next();
        left = symDiv(left, this.parseUnary());
      } else if (this.startsImplicitFactor(this.peek())) {
        left = symMul(left, this.parseUnary());
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): Sym {
    this.enter();
    try {
      if (this.isOp("-")) {
        this.next();
        return symNeg(this.parseUnary());
      }
      if (this.isOp("+")) {
        this.next();
        return this.parseUnary();
      }
      return this.parsePower();
    } finally {
      this.leave();
    }
  }

  private parsePower(): Sym {
    const base = this.parsePostfix();
    if (this.isOp("^")) {
      this.next();
      const exp = this.parseUnary();
      return symPow(base, exp);
    }
    return base;
  }

  private parsePostfix(): Sym {
    let expr = this.parsePrimary();
    while (this.isToken("deg")) {
      this.next();
      expr = symCall("deg", expr);
    }
    return expr;
  }

  private parseCallArgs(): Sym[] {
    const open = this.next();
    if (open === undefined || open.type !== "lparen") throw new SymParseFailure("syntax");
    const args: Sym[] = [];
    if (this.isToken("rparen")) {
      this.next();
      return args;
    }
    args.push(this.parseAdd());
    while (this.isToken("comma")) {
      this.next();
      args.push(this.parseAdd());
    }
    const close = this.next();
    if (close === undefined || close.type !== "rparen") throw new SymParseFailure("syntax");
    return args;
  }

  private parsePrimary(): Sym {
    const tk = this.peek();
    if (tk === undefined) throw new SymParseFailure("syntax");
    if (tk.type === "num") {
      this.next();
      try {
        return symNum(ratFromDecimalString(tk.value));
      } catch {
        throw new SymParseFailure("syntax");
      }
    }
    if (tk.type === "lparen") {
      this.next();
      const inner = this.parseAdd();
      const close = this.next();
      if (close === undefined || close.type !== "rparen") throw new SymParseFailure("syntax");
      return inner;
    }
    if (tk.type === "ident") {
      this.next();
      const raw = tk.value;
      const lower = raw.toLowerCase();
      if (lower === "pi") return symConst("pi");
      if (lower === "e") return symConst("e");

      const logBaseMatch = /^log_(\d+)$/i.exec(raw);
      if (logBaseMatch) {
        const baseValue = BigInt(logBaseMatch[1]);
        const baseSym = symNum(rat(baseValue, 1n));
        if (this.isToken("lparen")) {
          const args = this.parseCallArgs();
          if (args.length !== 1) throw new SymParseFailure("syntax");
          return symCall("logb", baseSym, args[0]);
        }
        const arg = this.parseUnary();
        return symCall("logb", baseSym, arg);
      }

      const fn = canonicalFnName(lower);
      if (fn !== null && this.isOp("^")) {
        // sin^2(x) notation
        this.next();
        const exp = this.parseUnary();
        if (!this.isToken("lparen")) throw new SymParseFailure("syntax");
        const args = this.parseCallArgs();
        checkArity(fn, args);
        return symPow(symCall(fn, ...args), exp);
      }
      if (fn !== null) {
        if (this.isToken("lparen")) {
          const args = this.parseCallArgs();
          checkArity(fn, args);
          return symCall(fn, ...args);
        }
        const arg = this.parseUnary();
        checkArity(fn, [arg]);
        return symCall(fn, arg);
      }
      if (this.isToken("lparen")) {
        const args = this.parseCallArgs();
        return symCall(raw, ...args);
      }
      return symVar(raw);
    }
    throw new SymParseFailure("syntax");
  }
}

export function parseSym(text: string): SymParseResult {
  if (text.trim().length === 0) {
    return { ok: false, code: "empty", error: errorText("empty") };
  }
  if (text.length > CALC_LIMITS.maxInputChars) {
    return { ok: false, code: "too-long", error: errorText("too-long") };
  }
  try {
    const tokens = tokenize(text);
    if (tokens.length === 0) throw new SymParseFailure("empty");
    const parser = new Parser(tokens);
    const expr = parser.parse();
    if (countNodes(expr) > CALC_LIMITS.maxExprNodes || symDepth(expr) > CALC_LIMITS.maxDepth) {
      throw new SymParseFailure("limit");
    }
    return { ok: true, expr };
  } catch (err) {
    if (err instanceof SymParseFailure) {
      return { ok: false, code: err.code, error: errorText(err.code) };
    }
    return { ok: false, code: "syntax", error: errorText("syntax") };
  }
}

// ---------------------------------------------------------------------------
// Evaluator
// ---------------------------------------------------------------------------

export function evalSym(expr: Sym, env?: Readonly<Record<string, number>>): number {
  switch (expr.kind) {
    case "num":
      return Number(expr.value.n) / Number(expr.value.d);
    case "const":
      return expr.name === "pi" ? Math.PI : Math.E;
    case "var":
      return env !== undefined && Object.prototype.hasOwnProperty.call(env, expr.name)
        ? env[expr.name]
        : NaN;
    case "add": {
      let sum = 0;
      for (const a of expr.args) sum += evalSym(a, env);
      return sum;
    }
    case "mul": {
      let product = 1;
      for (const a of expr.args) product *= evalSym(a, env);
      return product;
    }
    case "div":
      return evalSym(expr.left, env) / evalSym(expr.right, env);
    case "pow":
      return Math.pow(evalSym(expr.base, env), evalSym(expr.exp, env));
    case "neg":
      return -evalSym(expr.arg, env);
    case "call": {
      const name = expr.name.toLowerCase();
      const args = expr.args.map((a) => evalSym(a, env));
      switch (name) {
        case "sin":
          return Math.sin(args[0]);
        case "cos":
          return Math.cos(args[0]);
        case "tan":
          return Math.tan(args[0]);
        case "cot":
          return 1 / Math.tan(args[0]);
        case "sec":
          return 1 / Math.cos(args[0]);
        case "csc":
          return 1 / Math.sin(args[0]);
        case "asin":
          return Math.asin(args[0]);
        case "acos":
          return Math.acos(args[0]);
        case "atan":
          return Math.atan(args[0]);
        case "atan2":
          return Math.atan2(args[0], args[1]);
        case "sinh":
          return Math.sinh(args[0]);
        case "cosh":
          return Math.cosh(args[0]);
        case "tanh":
          return Math.tanh(args[0]);
        case "asinh":
          return Math.asinh(args[0]);
        case "acosh":
          return Math.acosh(args[0]);
        case "atanh":
          return Math.atanh(args[0]);
        case "exp":
          return Math.exp(args[0]);
        case "ln":
          return Math.log(args[0]);
        case "log":
          if (args.length === 1) return Math.log10(args[0]);
          if (args.length === 2) return Math.log(args[0]) / Math.log(args[1]);
          return NaN;
        case "log10":
          return Math.log10(args[0]);
        case "logb":
          if (args.length === 2) return Math.log(args[1]) / Math.log(args[0]);
          return NaN;
        case "sqrt":
          return Math.sqrt(args[0]);
        case "root": {
          if (args.length !== 2) return NaN;
          const x = args[0];
          const n = args[1];
          if (n === 0) return NaN;
          if (x < 0 && Math.abs(n % 2) === 1) return -Math.pow(-x, 1 / n);
          if (x < 0) return NaN;
          return Math.pow(x, 1 / n);
        }
        case "cbrt":
          return Math.cbrt(args[0]);
        case "abs":
          return Math.abs(args[0]);
        case "deg":
          return (args[0] * Math.PI) / 180;
        default:
          return NaN;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Simplifier helpers
// ---------------------------------------------------------------------------

function rawAdd(args: readonly Sym[]): Sym {
  if (args.length === 0) return symNum(RAT_ZERO);
  if (args.length === 1) return args[0];
  return { kind: "add", args };
}

function rawMul(args: readonly Sym[]): Sym {
  if (args.length === 0) return symNum(RAT_ONE);
  if (args.length === 1) return args[0];
  return { kind: "mul", args };
}

function symKey(expr: Sym): string {
  switch (expr.kind) {
    case "num":
      return `#${expr.value.n.toString()}/${expr.value.d.toString()}`;
    case "const":
      return `c:${expr.name}`;
    case "var":
      return `v:${expr.name}`;
    case "neg":
      return `n(${symKey(expr.arg)})`;
    case "add":
      return `a(${expr.args.map(symKey).sort().join(",")})`;
    case "mul":
      return `m(${expr.args.map(symKey).sort().join(",")})`;
    case "div":
      return `d(${symKey(expr.left)},${symKey(expr.right)})`;
    case "pow":
      return `p(${symKey(expr.base)},${symKey(expr.exp)})`;
    case "call":
      return `f:${expr.name}(${expr.args.map(symKey).join(",")})`;
  }
}

function negateNode(e: Sym): Sym {
  switch (e.kind) {
    case "num":
      return symNum(ratNeg(e.value));
    case "neg":
      return e.arg;
    case "add":
      return rawAdd(e.args.map(negateNode));
    case "mul": {
      if (e.args.length === 0) return symNum(-1);
      const first = e.args[0];
      if (first.kind === "num") {
        return { kind: "mul", args: [symNum(ratNeg(first.value)), ...e.args.slice(1)] };
      }
      return { kind: "mul", args: [symNum(-1), ...e.args] };
    }
    case "div":
      return { kind: "div", left: negateNode(e.left), right: e.right };
    default:
      return { kind: "neg", arg: e };
  }
}

interface CoeffCore {
  readonly coeff: Rational;
  readonly core: Sym | null;
}

function splitCoeff(e: Sym): CoeffCore {
  switch (e.kind) {
    case "num":
      return { coeff: e.value, core: null };
    case "neg": {
      const s = splitCoeff(e.arg);
      return { coeff: ratNeg(s.coeff), core: s.core };
    }
    case "mul": {
      let coeff = RAT_ONE;
      const cores: Sym[] = [];
      for (const a of e.args) {
        const s = splitCoeff(a);
        coeff = ratMul(coeff, s.coeff);
        if (s.core !== null) cores.push(s.core);
      }
      return { coeff, core: cores.length === 0 ? null : rawMul(cores) };
    }
    case "div": {
      if (e.right.kind === "num" && !isZero(e.right.value)) {
        const s = splitCoeff(e.left);
        return { coeff: ratDiv(s.coeff, e.right.value), core: s.core };
      }
      return { coeff: RAT_ONE, core: e };
    }
    default:
      return { coeff: RAT_ONE, core: e };
  }
}

function withCoeff(coeff: Rational, factors: readonly Sym[]): Sym {
  if (isZero(coeff)) return symNum(RAT_ZERO);
  if (factors.length === 0) return symNum(coeff);
  const negative = coeff.n < 0n;
  const abs = ratAbs(coeff);
  let body: Sym;
  if (abs.n === 1n && abs.d === 1n) {
    body = rawMul(factors);
  } else if (abs.d === 1n) {
    body = rawMul([symNum(abs), ...factors]);
  } else if (abs.n === 1n) {
    body = { kind: "div", left: rawMul(factors), right: symNum(rat(abs.d, 1n)) };
  } else {
    body = {
      kind: "div",
      left: rawMul([symNum(rat(abs.n, 1n)), ...factors]),
      right: symNum(rat(abs.d, 1n)),
    };
  }
  return negative ? negateNode(body) : body;
}

function extractSquare(n: bigint): readonly [bigint, bigint] {
  if (n <= 0n || n > 10_000_000_000n) return [1n, n];
  let out = 1n;
  let rest = n;
  let p = 2n;
  let steps = 0;
  while (p * p <= rest && p <= 100_000n && steps < 60_000) {
    const sq = p * p;
    while (rest % sq === 0n) {
      rest = rest / sq;
      out *= p;
    }
    p = p === 2n ? 3n : p + 2n;
    steps++;
  }
  return [out, rest];
}

function sqrtRational(r: Rational): Sym {
  if (r.n < 0n) return { kind: "call", name: "sqrt", args: [symNum(r)] };
  if (r.n === 0n) return symNum(RAT_ZERO);
  const [a, nf] = extractSquare(r.n);
  const [b, df] = extractSquare(r.d);
  const inside = nf * df;
  if (inside === 1n) return symNum(rat(a, b));
  const rad: Sym = { kind: "call", name: "sqrt", args: [symNum(rat(inside, 1n))] };
  return withCoeff(rat(a, b * df), [rad]);
}

function simplifySqrt(arg: Sym): Sym {
  if (arg.kind === "num") return sqrtRational(arg.value);
  return { kind: "call", name: "sqrt", args: [arg] };
}

function powBig(base: bigint, exp: number): bigint {
  let r = 1n;
  for (let i = 0; i < exp; i++) r *= base;
  return r;
}

function exactNthRootBig(v: bigint, n: number): bigint | null {
  if (v < 0n || n < 1) return null;
  if (v === 0n) return 0n;
  if (n === 1) return v;
  if (v > 1_000_000_000_000n) return null;
  let lo = 1n;
  let hi = v < 1_000_001n ? v : 1_000_001n;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1n;
    const p = powBig(mid, n);
    if (p === v) return mid;
    if (p < v) lo = mid + 1n;
    else hi = mid - 1n;
  }
  return null;
}

function exactRoot(r: Rational, n: number): Rational | null {
  if (n <= 0) return null;
  if (r.n < 0n && n % 2 === 0) return null;
  const sign = r.n < 0n ? -1n : 1n;
  const rn = exactNthRootBig(r.n < 0n ? -r.n : r.n, n);
  const rd = exactNthRootBig(r.d, n);
  if (rn === null || rd === null) return null;
  return rat(sign * rn, rd);
}

function exactLogBase(x: Rational, base: Rational): Rational | null {
  if (x.n <= 0n || base.n <= 0n) return null;
  if (base.n === base.d) return null;
  if (x.n === x.d) return RAT_ZERO;
  const baseGtOne = base.n > base.d;
  const max = CALC_LIMITS.maxExponent;
  let cur = RAT_ONE;
  for (let k = 1; k <= max; k++) {
    cur = ratMul(cur, base);
    if (ratEq(cur, x)) return rat(BigInt(k), 1n);
    if (baseGtOne ? ratCmp(cur, x) > 0 : ratCmp(cur, x) < 0) break;
  }
  cur = RAT_ONE;
  for (let k = 1; k <= max; k++) {
    cur = ratDiv(cur, base);
    if (ratEq(cur, x)) return rat(-BigInt(k), 1n);
    if (baseGtOne ? ratCmp(cur, x) < 0 : ratCmp(cur, x) > 0) break;
  }
  return null;
}

interface ExactRef {
  readonly sin: Sym;
  readonly cos: Sym;
  readonly tan: Sym | null;
}

function ratKey(r: Rational): string {
  return `${r.n.toString()}/${r.d.toString()}`;
}

let exactTable: Map<string, ExactRef> | null = null;

function getExactTable(): Map<string, ExactRef> {
  if (exactTable !== null) return exactTable;
  const n = (v: bigint | number): Sym => symNum(v);
  const f = (a: bigint, b: bigint): Sym => symNum(rat(a, b));
  const sq = (x: Sym): Sym => symCall("sqrt", x);
  const prod = (...xs: Sym[]): Sym => symMul(...xs);
  const sum = (...xs: Sym[]): Sym => symAdd(...xs);
  const sub = (a: Sym, b: Sym): Sym => symAdd(a, symNeg(b));
  const div = (a: Sym, b: Sym): Sym => symDiv(a, b);
  const table = new Map<string, ExactRef>();
  const put = (num: bigint, den: bigint, ref: ExactRef): void => {
    table.set(ratKey(rat(num, den)), ref);
  };

  const sqrt2 = sq(n(2n));
  const sqrt3 = sq(n(3n));
  const sqrt5 = sq(n(5n));
  const sqrt6 = sq(n(6n));

  put(0n, 1n, { sin: n(0n), cos: n(1n), tan: n(0n) });
  put(1n, 12n, {
    sin: div(sub(sqrt6, sqrt2), n(4n)),
    cos: div(sum(sqrt6, sqrt2), n(4n)),
    tan: sub(n(2n), sqrt3),
  });
  put(1n, 10n, {
    sin: div(sub(sqrt5, n(1n)), n(4n)),
    cos: div(sq(sum(n(10n), prod(n(2n), sqrt5))), n(4n)),
    tan: div(sq(sub(n(5n), prod(n(2n), sqrt5))), sqrt5),
  });
  put(1n, 8n, {
    sin: div(sq(sub(n(2n), sqrt2)), n(2n)),
    cos: div(sq(sum(n(2n), sqrt2)), n(2n)),
    tan: sub(sqrt2, n(1n)),
  });
  put(1n, 6n, {
    sin: f(1n, 2n),
    cos: div(sqrt3, n(2n)),
    tan: div(sqrt3, n(3n)),
  });
  put(1n, 5n, {
    sin: div(sq(sub(n(10n), prod(n(2n), sqrt5))), n(4n)),
    cos: div(sum(sqrt5, n(1n)), n(4n)),
    tan: sq(sub(n(5n), prod(n(2n), sqrt5))),
  });
  put(1n, 4n, {
    sin: div(sqrt2, n(2n)),
    cos: div(sqrt2, n(2n)),
    tan: n(1n),
  });
  put(3n, 10n, {
    sin: div(sum(sqrt5, n(1n)), n(4n)),
    cos: div(sq(sub(n(10n), prod(n(2n), sqrt5))), n(4n)),
    tan: div(sq(sum(n(5n), prod(n(2n), sqrt5))), sqrt5),
  });
  put(1n, 3n, {
    sin: div(sqrt3, n(2n)),
    cos: f(1n, 2n),
    tan: sqrt3,
  });
  put(3n, 8n, {
    sin: div(sq(sum(n(2n), sqrt2)), n(2n)),
    cos: div(sq(sub(n(2n), sqrt2)), n(2n)),
    tan: sum(sqrt2, n(1n)),
  });
  put(2n, 5n, {
    sin: div(sq(sum(n(10n), prod(n(2n), sqrt5))), n(4n)),
    cos: div(sub(sqrt5, n(1n)), n(4n)),
    tan: sq(sum(n(5n), prod(n(2n), sqrt5))),
  });
  put(5n, 12n, {
    sin: div(sum(sqrt6, sqrt2), n(4n)),
    cos: div(sub(sqrt6, sqrt2), n(4n)),
    tan: sum(n(2n), sqrt3),
  });
  put(1n, 2n, { sin: n(1n), cos: n(0n), tan: null });

  exactTable = table;
  return table;
}

function asRational(e: Sym): Rational | null {
  switch (e.kind) {
    case "num":
      return e.value;
    case "neg": {
      const c = asRational(e.arg);
      return c === null ? null : ratNeg(c);
    }
    case "add": {
      let sum = RAT_ZERO;
      for (const a of e.args) {
        const c = asRational(a);
        if (c === null) return null;
        sum = ratAdd(sum, c);
      }
      return sum;
    }
    case "mul": {
      let product = RAT_ONE;
      for (const a of e.args) {
        const c = asRational(a);
        if (c === null) return null;
        product = ratMul(product, c);
      }
      return product;
    }
    case "div": {
      const l = asRational(e.left);
      const r = asRational(e.right);
      if (l === null || r === null || isZero(r)) return null;
      return ratDiv(l, r);
    }
    case "pow": {
      const b = asRational(e.base);
      if (b === null) return null;
      const exp = asRational(e.exp);
      if (exp === null || exp.d !== 1n) return null;
      const absExp = exp.n < 0n ? -exp.n : exp.n;
      if (absExp > BigInt(CALC_LIMITS.maxExponent)) return null;
      if (isZero(b) && exp.n < 0n) return null;
      try {
        return ratPowInt(b, exp.n);
      } catch {
        return null;
      }
    }
    default:
      return null;
  }
}

function piCoeff(e: Sym): Rational | null {
  if (e.kind === undefined) return null;
  switch (e.kind) {
    case "num":
      return isZero(e.value) ? RAT_ZERO : null;
    case "const":
      return e.name === "pi" ? RAT_ONE : null;
    case "var":
      return null;
    case "neg": {
      const c = piCoeff(e.arg);
      return c === null ? null : ratNeg(c);
    }
    case "add": {
      let sum = RAT_ZERO;
      for (const a of e.args) {
        const c = piCoeff(a);
        if (c === null) return null;
        sum = ratAdd(sum, c);
      }
      return sum;
    }
    case "mul": {
      let rational = RAT_ONE;
      let piCount = 0;
      const stack: Sym[] = [...e.args];
      let guard = 0;
      while (stack.length > 0 && guard < 1000) {
        guard++;
        const f = stack.pop();
        if (f === undefined) break;
        if (f.kind === "num") {
          rational = ratMul(rational, f.value);
        } else if (f.kind === "const" && f.name === "pi") {
          piCount++;
        } else if (f.kind === "neg") {
          rational = ratNeg(rational);
          stack.push(f.arg);
        } else if (f.kind === "mul") {
          for (const x of f.args) stack.push(x);
        } else if (f.kind === "div" && f.right.kind === "num" && !isZero(f.right.value)) {
          rational = ratDiv(rational, f.right.value);
          stack.push(f.left);
        } else {
          return null;
        }
      }
      if (piCount === 0) return isZero(rational) ? RAT_ZERO : null;
      if (piCount === 1) return rational;
      return null;
    }
    case "div": {
      const c = piCoeff(e.left);
      if (c === null) return null;
      if (e.right.kind === "num" && !isZero(e.right.value)) {
        return ratDiv(c, e.right.value);
      }
      return null;
    }
    case "pow": {
      if (
        e.base.kind === "const" &&
        e.base.name === "pi" &&
        e.exp.kind === "num" &&
        ratEq(e.exp.value, RAT_ONE)
      ) {
        return RAT_ONE;
      }
      return null;
    }
    case "call": {
      if (e.name.toLowerCase() === "deg" && e.args.length === 1) {
        const r = asRational(e.args[0]);
        if (r !== null) return ratDiv(r, rat(180n, 1n));
      }
      return null;
    }
  }
}

export function exactTrig(fn: string, arg: Sym): Sym | null {
  const f = fn.toLowerCase();
  const coeff = piCoeff(arg);
  if (coeff === null) return null;

  const two = rat(2n, 1n);
  const d = coeff.d;
  const period = 2n * d;
  let modN = coeff.n % period;
  if (modN < 0n) modN += period;
  const q = rat(modN, d);
  const half = rat(1n, 2n);
  const one = rat(1n, 1n);
  const threeHalf = rat(3n, 2n);

  let ref: Rational;
  let sinSign = 1;
  let cosSign = 1;
  if (ratCmp(q, half) < 0) {
    ref = q;
  } else if (ratCmp(q, one) < 0) {
    ref = ratSub(one, q);
    cosSign = -1;
  } else if (ratCmp(q, threeHalf) < 0) {
    ref = ratSub(q, one);
    sinSign = -1;
    cosSign = -1;
  } else {
    ref = ratSub(two, q);
    sinSign = -1;
  }

  const entry = getExactTable().get(ratKey(ref));
  if (entry === undefined) return null;
  const signed = (value: Sym, sign: number): Sym => (sign < 0 ? negateNode(value) : value);

  if (f === "sin") return signed(entry.sin, sinSign);
  if (f === "cos") return signed(entry.cos, cosSign);
  if (f === "tan") {
    if (entry.tan === null) return null;
    return signed(entry.tan, sinSign * cosSign);
  }
  if (f === "sec") {
    if (entry.cos.kind === "num" && isZero(entry.cos.value)) return null;
    return symDiv(symNum(RAT_ONE), signed(entry.cos, cosSign));
  }
  if (f === "csc") {
    if (entry.sin.kind === "num" && isZero(entry.sin.value)) return null;
    return symDiv(symNum(RAT_ONE), signed(entry.sin, sinSign));
  }
  if (f === "cot") {
    if (entry.sin.kind === "num" && isZero(entry.sin.value)) return null;
    if (entry.tan === null) return symNum(RAT_ZERO);
    return symDiv(signed(entry.cos, cosSign), signed(entry.sin, sinSign));
  }
  return null;
}

interface AddEntry {
  coeff: Rational;
  core: Sym | null;
}

function combineEntries(terms: readonly Sym[]): AddEntry[] {
  const map = new Map<string, AddEntry>();
  for (const term of terms) {
    const s = splitCoeff(term);
    if (isZero(s.coeff)) continue;
    const key = s.core === null ? "const" : symKey(s.core);
    const prev = map.get(key);
    if (prev !== undefined) {
      prev.coeff = ratAdd(prev.coeff, s.coeff);
    } else {
      map.set(key, { coeff: s.coeff, core: s.core });
    }
  }
  return [...map.values()].filter((e) => !isZero(e.coeff));
}

function squareCallInfo(core: Sym | null): { name: string; arg: Sym; argKey: string } | null {
  if (core === null || core.kind !== "pow") return null;
  if (core.exp.kind !== "num" || !ratEq(core.exp.value, rat(2n, 1n))) return null;
  const base = core.base;
  if (base.kind !== "call" || base.args.length !== 1) return null;
  return { name: base.name.toLowerCase(), arg: base.args[0], argKey: symKey(base.args[0]) };
}

function applyIdentities(entries: AddEntry[]): AddEntry[] {
  let list = entries;
  for (let iter = 0; iter < 8; iter++) {
    let changed = false;

    outerSinCos: for (let i = 0; i < list.length; i++) {
      const si = squareCallInfo(list[i].core);
      if (si === null || (si.name !== "sin" && si.name !== "cos")) continue;
      for (let j = i + 1; j < list.length; j++) {
        const sj = squareCallInfo(list[j].core);
        if (sj === null || sj.argKey !== si.argKey) continue;
        const pair =
          (si.name === "sin" && sj.name === "cos") || (si.name === "cos" && sj.name === "sin");
        if (!pair || !ratEq(list[i].coeff, list[j].coeff)) continue;
        const next = list.filter((_, idx) => idx !== i && idx !== j);
        next.push({ coeff: list[i].coeff, core: null });
        list = next;
        changed = true;
        break outerSinCos;
      }
    }
    if (changed) continue;

    outerTan: for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.core !== null || isZero(c.coeff)) continue;
      for (let j = 0; j < list.length; j++) {
        if (j === i) continue;
        const sj = squareCallInfo(list[j].core);
        if (sj === null || sj.name !== "tan") continue;
        if (!ratEq(list[j].coeff, c.coeff)) continue;
        const next = list.filter((_, idx) => idx !== i && idx !== j);
        next.push({
          coeff: c.coeff,
          core: symPow(symCall("sec", sj.arg), symNum(2)),
        });
        list = next;
        changed = true;
        break outerTan;
      }
    }
    if (changed) continue;

    outerCosh: for (let i = 0; i < list.length; i++) {
      const ci = squareCallInfo(list[i].core);
      if (ci === null || ci.name !== "cosh") continue;
      for (let j = 0; j < list.length; j++) {
        if (j === i) continue;
        const sj = squareCallInfo(list[j].core);
        if (sj === null || sj.name !== "sinh" || sj.argKey !== ci.argKey) continue;
        if (!ratEq(list[i].coeff, ratNeg(list[j].coeff))) continue;
        const next = list.filter((_, idx) => idx !== i && idx !== j);
        next.push({ coeff: list[i].coeff, core: null });
        list = next;
        changed = true;
        break outerCosh;
      }
    }
    if (!changed) break;
  }
  return list;
}

function simpNeg(a: Sym): Sym {
  if (a.kind === "num") return symNum(ratNeg(a.value));
  if (a.kind === "neg") return a.arg;
  if (a.kind === "add") return simpAdd(a.args.map(simpNeg));
  if (a.kind === "mul" && a.args.length > 0 && a.args[0].kind === "num") {
    return rawMul([symNum(ratNeg(a.args[0].value)), ...a.args.slice(1)]);
  }
  if (a.kind === "div") return simpDiv(simpNeg(a.left), a.right);
  return { kind: "neg", arg: a };
}

function simpAdd(args: readonly Sym[]): Sym {
  const flat: Sym[] = [];
  const push = (x: Sym): void => {
    if (x.kind === "add") {
      for (const a of x.args) push(a);
    } else {
      flat.push(x);
    }
  };
  for (const a of args) push(a);

  let entries = combineEntries(flat);
  if (entries.length === 0) return symNum(RAT_ZERO);
  entries = applyIdentities(entries);
  entries = combineEntries(
    entries.map((e) => (e.core === null ? symNum(e.coeff) : withCoeff(e.coeff, [e.core]))),
  );
  if (entries.length === 0) return symNum(RAT_ZERO);

  const nonConst = entries
    .filter((e) => e.core !== null)
    .sort((a, b) => symKey(a.core as Sym).localeCompare(symKey(b.core as Sym)));
  const constEntry = entries.find((e) => e.core === null);
  const ordered: AddEntry[] = constEntry === undefined ? nonConst : [...nonConst, constEntry];
  const terms = ordered.map((e) =>
    e.core === null ? symNum(e.coeff) : withCoeff(e.coeff, [e.core]),
  );
  if (terms.length === 1) return terms[0];
  return rawAdd(terms);
}

function simpMul(args: readonly Sym[]): Sym {
  let coeff = RAT_ONE;
  const factors: Sym[] = [];
  const stack: Sym[] = [...args];
  let guard = 0;
  while (stack.length > 0 && guard < 1000) {
    guard++;
    const a = stack.pop();
    if (a === undefined) break;
    if (a.kind === "num") {
      coeff = ratMul(coeff, a.value);
    } else if (a.kind === "neg") {
      coeff = ratNeg(coeff);
      stack.push(a.arg);
    } else if (a.kind === "mul") {
      for (const x of a.args) stack.push(x);
    } else if (a.kind === "div" && a.right.kind === "num" && !isZero(a.right.value)) {
      coeff = ratDiv(coeff, a.right.value);
      stack.push(a.left);
    } else {
      factors.push(a);
    }
  }
  if (isZero(coeff)) return symNum(RAT_ZERO);
  if (factors.length === 0) return symNum(coeff);

  const grouped = new Map<string, { base: Sym; exp: Rational }>();
  for (const f of factors) {
    let base: Sym = f;
    let exp = RAT_ONE;
    if (f.kind === "pow" && f.exp.kind === "num") {
      base = f.base;
      exp = f.exp.value;
    }
    const key = symKey(base);
    const prev = grouped.get(key);
    if (prev !== undefined) prev.exp = ratAdd(prev.exp, exp);
    else grouped.set(key, { base, exp });
  }

  const built: Sym[] = [];
  for (const { base, exp } of grouped.values()) {
    if (isZero(exp)) continue;
    if (ratEq(exp, RAT_ONE)) built.push(base);
    else built.push({ kind: "pow", base, exp: symNum(exp) });
  }
  built.sort((a, b) => symKey(a).localeCompare(symKey(b)));
  return withCoeff(coeff, built);
}

function simpDiv(left: Sym, right: Sym): Sym {
  if (right.kind === "num") {
    if (isZero(right.value)) return { kind: "div", left, right };
    if (ratEq(right.value, RAT_ONE)) return left;
    if (ratEq(right.value, rat(-1n, 1n))) return simpNeg(left);
    if (left.kind === "num") return symNum(ratDiv(left.value, right.value));
    const s = splitCoeff(left);
    return withCoeff(ratDiv(s.coeff, right.value), s.core === null ? [] : [s.core]);
  }
  if (symKey(left) === symKey(right)) return symNum(RAT_ONE);
  if (left.kind === "mul" && right.kind !== "add") {
    const rKey = symKey(right);
    const idx = left.args.findIndex((a) => symKey(a) === rKey);
    if (idx >= 0) {
      const remaining = left.args.filter((_, i) => i !== idx);
      if (remaining.length === 0) return symNum(RAT_ONE);
      return rawMul(remaining);
    }
  }
  return { kind: "div", left, right };
}

function simpPow(base: Sym, exp: Sym): Sym {
  if (exp.kind === "num") {
    const e = exp.value;
    if (isZero(e)) return symNum(RAT_ONE);
    if (ratEq(e, RAT_ONE)) return base;
    if (base.kind === "num") {
      if (e.d === 1n) {
        const absExp = e.n < 0n ? -e.n : e.n;
        if (absExp <= BigInt(CALC_LIMITS.maxExponent)) {
          if (isZero(base.value) && e.n < 0n) return { kind: "pow", base, exp };
          try {
            return symNum(ratPowInt(base.value, e.n));
          } catch {
            return { kind: "pow", base, exp };
          }
        }
        return { kind: "pow", base, exp };
      }
      if (ratEq(e, rat(1n, 2n))) return simplifySqrt(base);
      if (ratEq(e, rat(-1n, 2n))) return simpDiv(symNum(RAT_ONE), simplifySqrt(base));
      return { kind: "pow", base, exp };
    }
    if (
      base.kind === "call" &&
      base.name === "sqrt" &&
      base.args.length === 1 &&
      ratEq(e, rat(2n, 1n))
    ) {
      return base.args[0];
    }
    if (base.kind === "neg" && e.d === 1n && e.n % 2n === 0n) {
      return simpPow(base.arg, exp);
    }
    return { kind: "pow", base, exp };
  }
  return { kind: "pow", base, exp };
}

function simpCall(name: string, args: readonly Sym[]): Sym {
  const lower = name.toLowerCase();
  const canonical = canonicalFnName(lower);
  const builtin = canonical !== null;
  const fn = canonical ?? name;
  if (builtin) {
    switch (fn) {
      case "sqrt":
        if (args.length === 1) return simplifySqrt(args[0]);
        break;
      case "abs":
        if (args.length === 1) {
          const a = args[0];
          if (a.kind === "num") return symNum(ratAbs(a.value));
          if (a.kind === "neg") return simpCall("abs", [a.arg]);
        }
        break;
      case "cbrt":
        if (args.length === 1 && args[0].kind === "num") {
          const r = exactRoot(args[0].value, 3);
          if (r !== null) return symNum(r);
        }
        break;
      case "root":
        if (
          args.length === 2 &&
          args[0].kind === "num" &&
          args[1].kind === "num" &&
          args[1].value.d === 1n
        ) {
          const n = args[1].value.n;
          if (n > 0n && n <= 64n) {
            const r = exactRoot(args[0].value, Number(n));
            if (r !== null) return symNum(r);
          }
        }
        break;
      case "sin":
      case "cos":
      case "tan":
      case "cot":
      case "sec":
      case "csc":
        if (args.length === 1) {
          const v = exactTrig(fn, args[0]);
          if (v !== null) return v;
        }
        break;
      case "ln":
        if (args.length === 1) {
          const a = args[0];
          if (a.kind === "num" && ratEq(a.value, RAT_ONE)) return symNum(RAT_ZERO);
          if (a.kind === "const" && a.name === "e") return symNum(RAT_ONE);
          if (a.kind === "pow" && a.base.kind === "const" && a.base.name === "e") return a.exp;
          if (a.kind === "call" && a.name.toLowerCase() === "exp" && a.args.length === 1) {
            return a.args[0];
          }
        }
        break;
      case "log10":
        if (args.length === 1 && args[0].kind === "num") {
          const r = exactLogBase(args[0].value, rat(10n, 1n));
          if (r !== null) return symNum(r);
        }
        break;
      case "log":
        if (args.length === 1 && args[0].kind === "num") {
          const r = exactLogBase(args[0].value, rat(10n, 1n));
          if (r !== null) return symNum(r);
        } else if (args.length === 2) {
          const x = args[0];
          const b = args[1];
          if (x.kind === "num" && b.kind === "num") {
            const r = exactLogBase(x.value, b.value);
            if (r !== null) return symNum(r);
          } else if (symKey(x) === symKey(b)) {
            return symNum(RAT_ONE);
          } else if (x.kind === "num" && ratEq(x.value, RAT_ONE)) {
            return symNum(RAT_ZERO);
          }
        }
        break;
      case "logb":
        if (args.length === 2) {
          const b = args[0];
          const x = args[1];
          if (b.kind === "num" && x.kind === "num") {
            const r = exactLogBase(x.value, b.value);
            if (r !== null) return symNum(r);
          } else if (symKey(b) === symKey(x)) {
            return symNum(RAT_ONE);
          } else if (x.kind === "num" && ratEq(x.value, RAT_ONE)) {
            return symNum(RAT_ZERO);
          }
        }
        break;
      case "exp":
        if (args.length === 1) {
          const a = args[0];
          if (a.kind === "num" && isZero(a.value)) return symNum(RAT_ONE);
          if (a.kind === "call" && a.name.toLowerCase() === "ln" && a.args.length === 1) {
            return a.args[0];
          }
        }
        break;
      case "sinh":
        if (args.length === 1 && args[0].kind === "num" && isZero(args[0].value)) {
          return symNum(RAT_ZERO);
        }
        break;
      case "cosh":
        if (args.length === 1 && args[0].kind === "num" && isZero(args[0].value)) {
          return symNum(RAT_ONE);
        }
        break;
      case "tanh":
        if (args.length === 1 && args[0].kind === "num" && isZero(args[0].value)) {
          return symNum(RAT_ZERO);
        }
        break;
      default:
        break;
    }
  }
  return { kind: "call", name: fn, args };
}

function simp(expr: Sym): Sym {
  switch (expr.kind) {
    case "num":
    case "const":
    case "var":
      return expr;
    case "neg":
      return simpNeg(simp(expr.arg));
    case "add":
      return simpAdd(expr.args.map(simp));
    case "mul":
      return simpMul(expr.args.map(simp));
    case "div":
      return simpDiv(simp(expr.left), simp(expr.right));
    case "pow":
      return simpPow(simp(expr.base), simp(expr.exp));
    case "call":
      return simpCall(expr.name, expr.args.map(simp));
  }
}

export function simplifySym(expr: Sym): Sym {
  return simp(expr);
}

// ---------------------------------------------------------------------------
// Degree conversion, free vars, substitution, predicates
// ---------------------------------------------------------------------------

export function degreesToRadians(expr: Sym): Sym {
  const convert = (e: Sym): Sym => {
    switch (e.kind) {
      case "call":
        if (e.name.toLowerCase() === "deg" && e.args.length === 1) {
          const inner = convert(e.args[0]);
          return simplifySym(rawMul([inner, symNum(rat(1n, 180n)), symConst("pi")]));
        }
        return { kind: "call", name: e.name, args: e.args.map(convert) };
      case "add":
        return { kind: "add", args: e.args.map(convert) };
      case "mul":
        return { kind: "mul", args: e.args.map(convert) };
      case "div":
        return { kind: "div", left: convert(e.left), right: convert(e.right) };
      case "pow":
        return { kind: "pow", base: convert(e.base), exp: convert(e.exp) };
      case "neg":
        return { kind: "neg", arg: convert(e.arg) };
      default:
        return e;
    }
  };
  return convert(expr);
}

export function freeVars(expr: Sym): readonly string[] {
  const vars = new Set<string>();
  const walk = (e: Sym): void => {
    switch (e.kind) {
      case "var":
        vars.add(e.name);
        break;
      case "neg":
        walk(e.arg);
        break;
      case "add":
      case "mul":
      case "call":
        for (const a of e.args) walk(a);
        break;
      case "div":
        walk(e.left);
        walk(e.right);
        break;
      case "pow":
        walk(e.base);
        walk(e.exp);
        break;
      default:
        break;
    }
  };
  walk(expr);
  return [...vars].sort();
}

export function substitute(expr: Sym, bindings: Readonly<Record<string, Sym>>): Sym {
  switch (expr.kind) {
    case "var": {
      const replacement = bindings[expr.name];
      return replacement !== undefined ? replacement : expr;
    }
    case "neg":
      return { kind: "neg", arg: substitute(expr.arg, bindings) };
    case "add":
      return { kind: "add", args: expr.args.map((a) => substitute(a, bindings)) };
    case "mul":
      return { kind: "mul", args: expr.args.map((a) => substitute(a, bindings)) };
    case "call":
      return { kind: "call", name: expr.name, args: expr.args.map((a) => substitute(a, bindings)) };
    case "div":
      return {
        kind: "div",
        left: substitute(expr.left, bindings),
        right: substitute(expr.right, bindings),
      };
    case "pow":
      return {
        kind: "pow",
        base: substitute(expr.base, bindings),
        exp: substitute(expr.exp, bindings),
      };
    default:
      return expr;
  }
}

export function containsCall(expr: Sym, name?: string): boolean {
  switch (expr.kind) {
    case "call":
      if (name === undefined || expr.name === name) return true;
      return expr.args.some((a) => containsCall(a, name));
    case "neg":
      return containsCall(expr.arg, name);
    case "add":
    case "mul":
      return expr.args.some((a) => containsCall(a, name));
    case "div":
      return containsCall(expr.left, name) || containsCall(expr.right, name);
    case "pow":
      return containsCall(expr.base, name) || containsCall(expr.exp, name);
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// Plain and LaTeX printers
// ---------------------------------------------------------------------------

function isSimpleDenominator(e: Sym): boolean {
  if (e.kind === "num") return e.value.d === 1n;
  if (e.kind === "const" || e.kind === "var") return true;
  if (e.kind === "call") {
    const lower = e.name.toLowerCase();
    if (lower === "deg") return false;
    return true;
  }
  if (e.kind === "pow") return true;
  return false;
}

function isSimpleExponent(e: Sym): boolean {
  if (e.kind === "num") return e.value.d === 1n && e.value.n >= 0n;
  return e.kind === "const" || e.kind === "var";
}

function splitSign(term: Sym): { negative: boolean; positive: Sym } {
  if (term.kind === "neg") return { negative: true, positive: term.arg };
  if (term.kind === "num" && term.value.n < 0n) {
    return { negative: true, positive: symNum(ratNeg(term.value)) };
  }
  if (
    term.kind === "mul" &&
    term.args.length > 0 &&
    term.args[0].kind === "num" &&
    term.args[0].value.n < 0n
  ) {
    const rest: Sym[] = [...term.args];
    rest[0] = symNum(ratNeg(term.args[0].value));
    return { negative: true, positive: rawMul(rest) };
  }
  if (term.kind === "div" && term.left.kind === "num" && term.left.value.n < 0n) {
    return {
      negative: true,
      positive: { kind: "div", left: symNum(ratNeg(term.left.value)), right: term.right },
    };
  }
  if (
    term.kind === "div" &&
    term.left.kind === "mul" &&
    term.left.args.length > 0 &&
    term.left.args[0].kind === "num" &&
    term.left.args[0].value.n < 0n
  ) {
    const rest: Sym[] = [...term.left.args];
    rest[0] = symNum(ratNeg(term.left.args[0].value));
    return {
      negative: true,
      positive: { kind: "div", left: rawMul(rest), right: term.right },
    };
  }
  return { negative: false, positive: term };
}

function wrapPlain(e: Sym, condition: boolean): string {
  const s = symToPlain(e);
  return condition ? `(${s})` : s;
}

function plainMul(e: SymMul): string {
  let args: Sym[] = [...e.args];
  let prefix = "";
  if (args.length > 0 && args[0].kind === "num") {
    const r = args[0].value;
    if (r.n < 0n) {
      prefix = "-";
      const abs = ratAbs(r);
      if (abs.n === 1n && abs.d === 1n) {
        args = args.slice(1);
      } else {
        args[0] = symNum(abs);
      }
    } else if (r.n === 1n && r.d === 1n) {
      args = args.slice(1);
    }
  }
  if (args.length === 0) return prefix === "" ? "1" : `${prefix}1`;
  const parts = args.map((a) => {
    const s = symToPlain(a);
    const needs = a.kind === "add" || a.kind === "neg";
    return needs ? `(${s})` : s;
  });
  return prefix + parts.join("*");
}

function plainAdd(e: SymAdd): string {
  let out = "";
  for (let i = 0; i < e.args.length; i++) {
    const { negative, positive } = splitSign(e.args[i]);
    const s = symToPlain(positive);
    if (i === 0) {
      out += negative ? `-${s}` : s;
    } else {
      out += negative ? ` - ${s}` : ` + ${s}`;
    }
  }
  return out;
}

function plainDiv(e: SymDiv): string {
  const sign = splitSign(e.left);
  const leftBase = symToPlain(sign.positive);
  const leftNeedsParen = sign.positive.kind === "add" || sign.positive.kind === "div";
  const left = leftNeedsParen ? `(${leftBase})` : leftBase;
  const rightNeedsParen = !isSimpleDenominator(e.right);
  const right = rightNeedsParen ? `(${symToPlain(e.right)})` : symToPlain(e.right);
  return `${sign.negative ? "-" : ""}${left}/${right}`;
}

function plainCall(e: SymCall): string {
  const lower = e.name.toLowerCase();
  if (lower === "deg" && e.args.length === 1) {
    const arg = e.args[0];
    const needs =
      arg.kind === "add" || arg.kind === "mul" || arg.kind === "div" || arg.kind === "neg";
    return `${wrapPlain(arg, needs)}°`;
  }
  if (lower === "logb" && e.args.length === 2) {
    const base = e.args[0];
    const x = symToPlain(e.args[1]);
    if (base.kind === "num" && base.value.d === 1n) return `log_${base.value.n.toString()}(${x})`;
    return `logb(${symToPlain(base)}, ${x})`;
  }
  if (lower === "log" && e.args.length === 2) {
    return `log(${symToPlain(e.args[0])}, ${symToPlain(e.args[1])})`;
  }
  const args = e.args.map((a) => symToPlain(a)).join(", ");
  return `${e.name}(${args})`;
}

export function symToPlain(expr: Sym): string {
  switch (expr.kind) {
    case "num":
      return ratToPlainString(expr.value);
    case "const":
      return expr.name;
    case "var":
      return expr.name;
    case "neg": {
      const inner = symToPlain(expr.arg);
      const needs = expr.arg.kind === "add" || expr.arg.kind === "neg";
      return `-${needs ? `(${inner})` : inner}`;
    }
    case "add":
      return plainAdd(expr);
    case "mul":
      return plainMul(expr);
    case "div":
      return plainDiv(expr);
    case "pow": {
      const baseStr = symToPlain(expr.base);
      const baseNeeds =
        (expr.base.kind === "num" && expr.base.value.d !== 1n) ||
        expr.base.kind === "add" ||
        expr.base.kind === "mul" ||
        expr.base.kind === "div" ||
        expr.base.kind === "neg";
      const base = baseNeeds ? `(${baseStr})` : baseStr;
      const expStr = symToPlain(expr.exp);
      const exp = isSimpleExponent(expr.exp) ? expStr : `(${expStr})`;
      return `${base}^${exp}`;
    }
    case "call":
      return plainCall(expr);
  }
}

function latexMul(e: SymMul): string {
  let args: Sym[] = [...e.args];
  let prefix = "";
  if (args.length > 0 && args[0].kind === "num") {
    const r = args[0].value;
    if (r.n < 0n) {
      prefix = "-";
      const abs = ratAbs(r);
      if (abs.n === 1n && abs.d === 1n) {
        args = args.slice(1);
      } else {
        args[0] = symNum(abs);
      }
    } else if (r.n === 1n && r.d === 1n) {
      args = args.slice(1);
    }
  }
  if (args.length === 0) return prefix === "" ? "1" : `${prefix}1`;
  const parts = args.map((a) => {
    const s = symToLatex(a);
    const needs = a.kind === "add" || a.kind === "neg";
    return needs ? `(${s})` : s;
  });
  let out = prefix + (parts[0] ?? "");
  for (let i = 1; i < parts.length; i++) {
    const prev = parts[i - 1] ?? "";
    const cur = parts[i] ?? "";
    const prevNumeric = /^-?\d+$/.test(prev);
    const curNumeric = /^\d+$/.test(cur);
    out += prevNumeric && !curNumeric ? cur : ` \\cdot ${cur}`;
  }
  return out;
}

function latexAdd(e: SymAdd): string {
  let out = "";
  for (let i = 0; i < e.args.length; i++) {
    const { negative, positive } = splitSign(e.args[i]);
    const s = symToLatex(positive);
    if (i === 0) {
      out += negative ? `-${s}` : s;
    } else {
      out += negative ? ` - ${s}` : ` + ${s}`;
    }
  }
  return out;
}

function latexDiv(e: SymDiv): string {
  const sign = splitSign(e.left);
  return `${sign.negative ? "-" : ""}\\frac{${symToLatex(sign.positive)}}{${symToLatex(e.right)}}`;
}

const LATEX_FUNCTIONS: Record<string, string> = {
  sin: "\\sin",
  cos: "\\cos",
  tan: "\\tan",
  cot: "\\cot",
  sec: "\\sec",
  csc: "\\csc",
  asin: "\\arcsin",
  acos: "\\arccos",
  atan: "\\arctan",
  sinh: "\\sinh",
  cosh: "\\cosh",
  tanh: "\\tanh",
  exp: "\\exp",
  ln: "\\ln",
};

function latexCall(e: SymCall): string {
  const lower = e.name.toLowerCase();
  if (lower === "deg" && e.args.length === 1) {
    const arg = e.args[0];
    const s = symToLatex(arg);
    const needs =
      arg.kind === "add" || arg.kind === "mul" || arg.kind === "div" || arg.kind === "neg";
    return `${needs ? `(${s})` : s}^{\\circ}`;
  }
  if (lower === "sqrt" && e.args.length === 1) return `\\sqrt{${symToLatex(e.args[0])}}`;
  if (lower === "cbrt" && e.args.length === 1) return `\\sqrt[3]{${symToLatex(e.args[0])}}`;
  if (lower === "root" && e.args.length === 2) {
    return `\\sqrt[${symToLatex(e.args[1])}]{${symToLatex(e.args[0])}}`;
  }
  if (lower === "abs" && e.args.length === 1) return `\\left|${symToLatex(e.args[0])}\\right|`;
  if (lower === "log10" && e.args.length === 1) return `\\log_{10}(${symToLatex(e.args[0])})`;
  if (lower === "log" && e.args.length === 1) return `\\log(${symToLatex(e.args[0])})`;
  if (lower === "log" && e.args.length === 2) {
    return `\\log_{${symToLatex(e.args[1])}}(${symToLatex(e.args[0])})`;
  }
  if (lower === "logb" && e.args.length === 2) {
    return `\\log_{${symToLatex(e.args[0])}}(${symToLatex(e.args[1])})`;
  }
  if (lower === "atan2" && e.args.length === 2) {
    return `\\operatorname{atan2}(${e.args.map(symToLatex).join(", ")})`;
  }
  const mapped = LATEX_FUNCTIONS[lower];
  if (mapped !== undefined) return `${mapped}(${e.args.map(symToLatex).join(", ")})`;
  if (lower === "asinh" || lower === "acosh" || lower === "atanh") {
    return `\\operatorname{${lower}}(${e.args.map(symToLatex).join(", ")})`;
  }
  const args = e.args.map(symToLatex).join(", ");
  return /^[A-Za-z]$/.test(e.name)
    ? `${e.name}(${args})`
    : `\\operatorname{${e.name}}(${args})`;
}

export function symToLatex(expr: Sym): string {
  switch (expr.kind) {
    case "num":
      return ratToLatex(expr.value);
    case "const":
      return expr.name === "pi" ? "\\pi" : "e";
    case "var":
      return expr.name;
    case "neg": {
      const inner = symToLatex(expr.arg);
      const needs = expr.arg.kind === "add";
      return `-${needs ? `(${inner})` : inner}`;
    }
    case "add":
      return latexAdd(expr);
    case "mul":
      return latexMul(expr);
    case "div":
      return latexDiv(expr);
    case "pow": {
      const baseStr = symToLatex(expr.base);
      const baseNeeds =
        (expr.base.kind === "num" && expr.base.value.d !== 1n) ||
        expr.base.kind === "add" ||
        expr.base.kind === "mul" ||
        expr.base.kind === "div" ||
        expr.base.kind === "neg";
      const base = baseNeeds ? `\\left(${baseStr}\\right)` : baseStr;
      return `${base}^{${symToLatex(expr.exp)}}`;
    }
    case "call":
      return latexCall(expr);
  }
}
