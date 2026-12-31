import { calcError, capSteps, type CalcResult, type CalcStep, type Localized } from "./types";
import {
  RAT_ONE,
  RAT_ZERO,
  gcd,
  isInteger,
  isZero,
  rat,
  ratAbs,
  ratAdd,
  ratCmp,
  ratDiv,
  ratEq,
  ratFromDecimalString,
  ratMul,
  ratNeg,
  ratPowInt,
  ratSub,
  ratToDecimalString,
  ratToLatex,
  ratToPlainString,
  type Rational,
} from "./rational";
import { CALC_LIMITS } from "./types";

type Domain = "arithmetic" | "algebra";

interface RationalExpr {
  readonly kind: "rat";
  readonly value: Rational;
}

interface VarExpr {
  readonly kind: "var";
  readonly name: "x";
}

interface AddExpr {
  readonly kind: "add";
  readonly items: readonly Expr[];
}

interface MulExpr {
  readonly kind: "mul";
  readonly items: readonly Expr[];
}

interface PowExpr {
  readonly kind: "pow";
  readonly base: Expr;
  readonly exp: Rational; // integer rational
}

interface FuncExpr {
  readonly kind: "func";
  readonly name: "sqrt" | "abs";
  readonly arg: Expr;
}

type Expr = RationalExpr | VarExpr | AddExpr | MulExpr | PowExpr | FuncExpr;

interface Poly {
  // coeffs[i] * x^i
  readonly coeffs: readonly Rational[];
}

interface EvalResult {
  readonly expr: Expr;
  readonly domain: Domain;
}

class ParseError extends Error {
  readonly code: "syntax" | "domain" | "limit" | "division-by-zero" | "unsupported";
  readonly detail: Localized;
  constructor(code: ParseError["code"], detail: Localized) {
    super(detail.en);
    this.code = code;
    this.detail = detail;
  }
}

function syntax(en: string, es: string): ParseError {
  return new ParseError("syntax", { en, es });
}
function domainErr(en: string, es: string): ParseError {
  return new ParseError("domain", { en, es });
}
function limitErr(en: string, es: string): ParseError {
  return new ParseError("limit", { en, es });
}
function unsupported(en: string, es: string): ParseError {
  return new ParseError("unsupported", { en, es });
}

function ratExpr(value: Rational): RationalExpr {
  return { kind: "rat", value };
}

function varExpr(): VarExpr {
  return { kind: "var", name: "x" };
}

function addExpr(items: readonly Expr[]): Expr {
  const flat: Expr[] = [];
  let constSum = RAT_ZERO;
  for (const it of items) {
    if (it.kind === "add") {
      for (const inner of it.items) {
        if (inner.kind === "rat") constSum = ratAdd(constSum, inner.value);
        else flat.push(inner);
      }
    } else if (it.kind === "rat") {
      constSum = ratAdd(constSum, it.value);
    } else {
      flat.push(it);
    }
  }
  if (!isZero(constSum) || flat.length === 0) {
    flat.unshift(ratExpr(constSum));
  }
  if (flat.length === 1) return flat[0];
  // if only const sum and it was zero but others exist (shouldn't happen)
  const filtered = flat.filter((x) => !(x.kind === "rat" && isZero(x.value)) || flat.length === 1);
  if (filtered.length === 1) return filtered[0];
  return { kind: "add", items: filtered.length ? filtered : [ratExpr(RAT_ZERO)] };
}

function mulExpr(items: readonly Expr[]): Expr {
  const flat: Expr[] = [];
  let constProd = RAT_ONE;
  for (const it of items) {
    if (it.kind === "mul") {
      for (const inner of it.items) {
        if (inner.kind === "rat") constProd = ratMul(constProd, inner.value);
        else flat.push(inner);
      }
    } else if (it.kind === "rat") {
      constProd = ratMul(constProd, it.value);
    } else {
      flat.push(it);
    }
  }
  if (isZero(constProd)) return ratExpr(RAT_ZERO);
  if (!ratEq(constProd, RAT_ONE) || flat.length === 0) {
    flat.unshift(ratExpr(constProd));
  }
  if (flat.length === 1) return flat[0];
  const filtered = flat.filter((x) => !(x.kind === "rat" && ratEq(x.value, RAT_ONE)) || flat.length === 1);
  if (filtered.length === 1) return filtered[0];
  return { kind: "mul", items: filtered.length ? filtered : [ratExpr(RAT_ONE)] };
}

function powExpr(base: Expr, exp: Rational): Expr {
  if (!isInteger(exp)) {
    throw unsupported(
      "Only integer exponents are supported.",
      "Solo se admiten exponentes enteros.",
    );
  }
  if (isZero(exp)) return ratExpr(RAT_ONE);
  if (ratEq(exp, RAT_ONE)) return base;
  if (absBigInt(exp.n) > BigInt(CALC_LIMITS.maxExponent)) {
    throw limitErr(
      `Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`,
      `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`,
    );
  }
  if (base.kind === "rat") {
    try {
      return ratExpr(ratPowInt(base.value, exp.n));
    } catch (e) {
      if (e instanceof Error && e.message === "DIV0") {
        throw new ParseError("division-by-zero", {
          en: "Division by zero.",
          es: "División por cero.",
        });
      }
      if (e instanceof Error && e.message === "EXPLIMIT") {
        throw limitErr(
          `Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`,
          `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`,
        );
      }
      throw e;
    }
  }
  return { kind: "pow", base, exp };
}

function absBigInt(x: bigint): bigint {
  return x < 0n ? -x : x;
}

function funcExpr(name: "sqrt" | "abs", arg: Expr): Expr {
  if (arg.kind === "rat") {
    if (name === "abs") return ratExpr(ratAbs(arg.value));
    if (name === "sqrt") {
      const sqrt = exactSqrtRational(arg.value);
      if (sqrt) return ratExpr(sqrt);
      // keep symbolic sqrt of rational if not perfect; but only numeric? we can represent as func
    }
  }
  return { kind: "func", name, arg };
}

function exactSqrtRational(r: Rational): Rational | null {
  if (r.n < 0n) return null;
  const nn = sqrtBigInt(r.n);
  const dd = sqrtBigInt(r.d);
  if (nn === null || dd === null) return null;
  return rat(nn, dd);
}

function sqrtBigInt(n: bigint): bigint | null {
  if (n < 0n) return null;
  if (n < 2n) return n;
  // Newton's method
  let x0 = n;
  let x1 = (x0 + 1n) >> 1n;
  while (x1 < x0) {
    x0 = x1;
    x1 = (x1 + n / x1) >> 1n;
  }
  return x0 * x0 === n ? x0 : null;
}

function containsVar(expr: Expr): boolean {
  switch (expr.kind) {
    case "rat":
      return false;
    case "var":
      return true;
    case "add":
    case "mul":
      return expr.items.some(containsVar);
    case "pow":
      return containsVar(expr.base);
    case "func":
      return containsVar(expr.arg);
  }
}

function exprDomain(expr: Expr): Domain {
  return containsVar(expr) ? "algebra" : "arithmetic";
}

// ---- parser ----

type Tok =
  | { t: "num"; v: string }
  | { t: "ident"; v: string }
  | { t: "op"; v: string }
  | { t: "lpar" }
  | { t: "rpar" }
  | { t: "comma" }
  | { t: "eq" }
  | { t: "eof" };

function tokenize(input: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === " " || ch === "\t" || ch === "\n") {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i + 1;
      while (j < input.length && /[0-9.]/.test(input[j])) j++;
      const raw = input.slice(i, j);
      if (!/^\d*\.?\d+$/.test(raw) && !/^\d+\.\d*$/.test(raw)) {
        // fallback
      }
      toks.push({ t: "num", v: raw });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < input.length && /[A-Za-z_0-9]/.test(input[j])) j++;
      toks.push({ t: "ident", v: input.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === "(") { toks.push({ t: "lpar" }); i++; continue; }
    if (ch === ")") { toks.push({ t: "rpar" }); i++; continue; }
    if (ch === ",") { toks.push({ t: "comma" }); i++; continue; }
    if (ch === "=") { toks.push({ t: "eq" }); i++; continue; }
    if (ch === "*") {
      if (input[i + 1] === "*") {
        toks.push({ t: "op", v: "^" });
        i += 2;
        continue;
      }
      toks.push({ t: "op", v: "*" });
      i++;
      continue;
    }
    if (ch === "+" || ch === "-" || ch === "/" || ch === "^") {
      toks.push({ t: "op", v: ch });
      i++;
      continue;
    }
    throw syntax(`Unexpected character '${ch}'.`, `Carácter inesperado '${ch}'.`);
  }
  toks.push({ t: "eof" });
  return toks;
}

class Parser {
  private readonly toks: Tok[];
  private pos = 0;
  private depth = 0;

  constructor(toks: Tok[]) {
    this.toks = toks;
  }

  private peek(): Tok {
    return this.toks[this.pos];
  }

  private take(): Tok {
    const t = this.toks[this.pos];
    this.pos++;
    return t;
  }

  private enter(): void {
    this.depth++;
    if (this.depth > CALC_LIMITS.maxDepth) {
      throw limitErr(
        `Expression is too deeply nested (max depth ${CALC_LIMITS.maxDepth}).`,
        `La expresión tiene demasiada anidación (profundidad máxima ${CALC_LIMITS.maxDepth}).`,
      );
    }
  }

  private leave(): void {
    this.depth--;
  }

  parse(): { kind: "expr"; expr: Expr } | { kind: "eq"; left: Expr; right: Expr } {
    const left = this.parseAdd();
    if (this.peek().t === "eq") {
      this.take();
      const right = this.parseAdd();
      if (this.peek().t !== "eof") {
        throw syntax("Unexpected token after equation.", "Token inesperado después de la ecuación.");
      }
      return { kind: "eq", left, right };
    }
    if (this.peek().t !== "eof") {
      throw syntax("Unexpected token after expression.", "Token inesperado después de la expresión.");
    }
    return { kind: "expr", expr: left };
  }

  private parseAdd(): Expr {
    let node = this.parseMul();
    while (true) {
      const t = this.peek();
      if (t.t === "op" && (t.v === "+" || t.v === "-")) {
        this.take();
        const rhs = this.parseMul();
        node = t.v === "+" ? addExpr([node, rhs]) : addExpr([node, mulExpr([ratExpr(rat(-1n, 1n)), rhs])]);
        continue;
      }
      break;
    }
    return node;
  }

  private parseMul(): Expr {
    let node = this.parseUnary();
    while (true) {
      const t = this.peek();
      if (t.t === "op" && (t.v === "*" || t.v === "/")) {
        this.take();
        const rhs = this.parseUnary();
        if (t.v === "*") {
          node = mulExpr([node, rhs]);
        } else {
          // division: multiply by rhs^-1 when constant, else represent as pow -1
          if (rhs.kind === "rat") {
            if (isZero(rhs.value)) {
              throw new ParseError("division-by-zero", { en: "Division by zero.", es: "División por cero." });
            }
            node = mulExpr([node, ratExpr(ratDiv(RAT_ONE, rhs.value))]);
          } else {
            node = mulExpr([node, powExpr(rhs, rat(-1n, 1n))]);
          }
        }
        continue;
      }
      // implicit multiplication: number/)/x followed by ident/number/(
      if (this.startsImplicitMul(t, node)) {
        const rhs = this.parseUnary();
        node = mulExpr([node, rhs]);
        continue;
      }
      break;
    }
    return node;
  }

  private startsImplicitMul(t: Tok, left: Expr): boolean {
    // Only after something that can end a primary
    if (!(left.kind === "rat" || left.kind === "var" || left.kind === "pow" || left.kind === "func" || left.kind === "add" || left.kind === "mul")) {
      return false;
    }
    // don't implicit-mul after a bare number followed by '('? actually yes: 2(x+1)
    // but be careful: "sqrt(" was already handled as func call in primary
    if (t.t === "lpar") {
      // 2(x+1), x(x+1), (x+1)(x-1)
      return true;
    }
    if (t.t === "ident") {
      // 2x, 3sqrt(2) - but sqrt handled as func in primary if preceded by nothing; here left exists
      return true;
    }
    if (t.t === "num") {
      // unlikely "2 3" but not standard; avoid
      return false;
    }
    return false;
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (t.t === "op" && (t.v === "+" || t.v === "-")) {
      this.take();
      const inner = this.parseUnary();
      if (t.v === "-") {
        if (inner.kind === "rat") return ratExpr(ratNeg(inner.value));
        return mulExpr([ratExpr(rat(-1n, 1n)), inner]);
      }
      return inner;
    }
    return this.parsePow();
  }

  private parsePow(): Expr {
    const base = this.parsePrimary();
    const t = this.peek();
    if (t.t === "op" && t.v === "^") {
      this.take();
      // right-associative
      const expNode = this.parseUnary(); // allow -2^2? no, unary handles sign; but ^ should bind tighter on right via unary
      const expRat = toRationalConst(expNode);
      if (!expRat) {
        throw unsupported(
          "Only constant integer exponents are supported.",
          "Solo se admiten exponentes enteros constantes.",
        );
      }
      if (!isInteger(expRat)) {
        throw unsupported(
          "Only integer exponents are supported.",
          "Solo se admiten exponentes enteros.",
        );
      }
      return powExpr(base, expRat);
    }
    return base;
  }

  private parsePrimary(): Expr {
    const t = this.peek();
    if (t.t === "num") {
      this.take();
      return ratExpr(parseNumberToken(t.v));
    }
    if (t.t === "ident") {
      this.take();
      const name = t.v;
      const lower = name.toLowerCase();
      if (lower === "x") return varExpr();
      if (lower === "sqrt" || lower === "abs") {
        if (this.peek().t !== "lpar") {
          throw syntax(`Expected '(' after ${lower}.`, `Se esperaba '(' después de ${lower}.`);
        }
        this.take();
        this.enter();
        const arg = this.parseAdd();
        this.leave();
        if (this.peek().t !== "rpar") {
          throw syntax("Unmatched parenthesis.", "Paréntesis sin cerrar.");
        }
        this.take();
        if (lower === "sqrt") {
          // symbolic sqrt for non-perfect rational constants
          if (arg.kind === "rat") {
            if (arg.value.n < 0n) {
              throw domainErr(
                "sqrt() of a negative number is not supported in real arithmetic.",
                "sqrt() de un número negativo no está soportado en aritmética real.",
              );
            }
            const exact = exactSqrtRational(arg.value);
            if (exact) return ratExpr(exact);
            return { kind: "func", name: "sqrt", arg };
          }
          return { kind: "func", name: "sqrt", arg };
        }
        return funcExpr("abs", arg);
      }
      if (lower === "pi") {
        throw unsupported("pi is not supported.", "pi no está soportado.");
      }
      throw syntax(`Unknown identifier '${name}'.`, `Identificador desconocido '${name}'.`);
    }
    if (t.t === "lpar") {
      this.take();
      this.enter();
      const inner = this.parseAdd();
      this.leave();
      if (this.peek().t !== "rpar") {
        throw syntax("Unmatched parenthesis.", "Paréntesis sin cerrar.");
      }
      this.take();
      return inner;
    }
    if (t.t === "eof") {
      throw syntax("Unexpected end of expression.", "Final inesperado de la expresión.");
    }
    throw syntax("Unexpected token.", "Token inesperado.");
  }
}

function parseNumberToken(v: string): Rational {
  if (v === "." || v === "") {
    throw syntax("Invalid number.", "Número inválido.");
  }
  if (v.includes(".")) return ratFromDecimalString(v);
  if (!/^\d+$/.test(v)) throw syntax("Invalid number.", "Número inválido.");
  return rat(BigInt(v), 1n);
}

function toRationalConst(expr: Expr): Rational | null {
  if (expr.kind === "rat") return expr.value;
  if (expr.kind === "mul" && expr.items.length === 2) {
    const a = expr.items[0];
    const b = expr.items[1];
    if (a.kind === "rat" && b.kind === "rat") return ratMul(a.value, b.value);
  }
  if (expr.kind === "add" && expr.items.length === 1 && expr.items[0].kind === "rat") {
    return expr.items[0].value;
  }
  return null;
}

// ---- arithmetic trace (precedence reductions) ----

type RawExpr =
  | { readonly kind: "rat"; readonly value: Rational }
  | { readonly kind: "var"; readonly name: "x" }
  | { readonly kind: "add" | "sub" | "mul" | "div"; readonly left: RawExpr; readonly right: RawExpr }
  | { readonly kind: "neg"; readonly arg: RawExpr }
  | { readonly kind: "pow"; readonly base: RawExpr; readonly exp: RawExpr }
  | { readonly kind: "func"; readonly name: "sqrt" | "abs"; readonly arg: RawExpr };

class RawParser {
  private readonly toks: Tok[];
  private pos = 0;

  constructor(toks: Tok[]) {
    this.toks = toks;
  }

  private peek(): Tok {
    return this.toks[this.pos];
  }

  private take(): Tok {
    const t = this.toks[this.pos];
    this.pos++;
    return t;
  }

  private expect(t: Tok["t"]): void {
    if (this.peek().t !== t) throw new Error("raw parse");
    this.take();
  }

  parse(): RawExpr {
    const expr = this.parseAdd();
    if (this.peek().t !== "eof") throw new Error("raw parse");
    return expr;
  }

  private parseAdd(): RawExpr {
    let node = this.parseMul();
    while (true) {
      const t = this.peek();
      if (t.t === "op" && (t.v === "+" || t.v === "-")) {
        this.take();
        const rhs = this.parseMul();
        node = { kind: t.v === "+" ? "add" : "sub", left: node, right: rhs };
        continue;
      }
      break;
    }
    return node;
  }

  private parseMul(): RawExpr {
    let node = this.parseUnary();
    while (true) {
      const t = this.peek();
      if (t.t === "op" && (t.v === "*" || t.v === "/")) {
        this.take();
        const rhs = this.parseUnary();
        node = { kind: t.v === "*" ? "mul" : "div", left: node, right: rhs };
        continue;
      }
      if (t.t === "lpar" || t.t === "ident") {
        const rhs = this.parseUnary();
        node = { kind: "mul", left: node, right: rhs };
        continue;
      }
      break;
    }
    return node;
  }

  private parseUnary(): RawExpr {
    const t = this.peek();
    if (t.t === "op" && (t.v === "+" || t.v === "-")) {
      this.take();
      const inner = this.parseUnary();
      if (t.v === "+") return inner;
      if (inner.kind === "rat") return { kind: "rat", value: ratNeg(inner.value) };
      return { kind: "neg", arg: inner };
    }
    return this.parsePow();
  }

  private parsePow(): RawExpr {
    const base = this.parsePrimary();
    const t = this.peek();
    if (t.t === "op" && t.v === "^") {
      this.take();
      const exp = this.parseUnary();
      return { kind: "pow", base, exp };
    }
    return base;
  }

  private parsePrimary(): RawExpr {
    const t = this.peek();
    if (t.t === "num") {
      this.take();
      return { kind: "rat", value: parseNumberToken(t.v) };
    }
    if (t.t === "ident") {
      this.take();
      const lower = t.v.toLowerCase();
      if (lower === "x") return { kind: "var", name: "x" };
      if (lower === "sqrt" || lower === "abs") {
        this.expect("lpar");
        const arg = this.parseAdd();
        this.expect("rpar");
        return { kind: "func", name: lower, arg };
      }
      throw new Error("raw parse");
    }
    if (t.t === "lpar") {
      this.take();
      const inner = this.parseAdd();
      this.expect("rpar");
      return inner;
    }
    throw new Error("raw parse");
  }
}

function tryReduceRaw(node: RawExpr): Rational | null {
  switch (node.kind) {
    case "rat":
    case "var":
      return null;
    case "neg":
      return node.arg.kind === "rat" ? ratNeg(node.arg.value) : null;
    case "add":
    case "sub":
    case "mul":
    case "div": {
      if (node.left.kind !== "rat" || node.right.kind !== "rat") return null;
      const a = node.left.value;
      const b = node.right.value;
      if (node.kind === "add") return ratAdd(a, b);
      if (node.kind === "sub") return ratSub(a, b);
      if (node.kind === "mul") return ratMul(a, b);
      if (isZero(b)) return null;
      return ratDiv(a, b);
    }
    case "pow": {
      if (node.base.kind !== "rat" || node.exp.kind !== "rat") return null;
      if (!isInteger(node.exp.value)) return null;
      try {
        return ratPowInt(node.base.value, node.exp.value.n);
      } catch {
        return null;
      }
    }
    case "func": {
      if (node.arg.kind !== "rat") return null;
      if (node.name === "abs") return ratAbs(node.arg.value);
      if (node.arg.value.n < 0n) return null;
      return exactSqrtRational(node.arg.value);
    }
  }
}

function rawPrec(node: RawExpr): number {
  switch (node.kind) {
    case "add":
    case "sub":
      return 1;
    case "mul":
    case "div":
      return 2;
    case "neg":
      return 3;
    case "pow":
      return 4;
    case "rat":
    case "var":
    case "func":
      return 5;
  }
}

function rawIsNegative(node: RawExpr): boolean {
  return (node.kind === "rat" && node.value.n < 0n) || node.kind === "neg";
}

function rawFmtChild(node: RawExpr, minPrec: number, forRight: boolean): string {
  const text = rawToPlainString(node);
  const needsParens = rawPrec(node) < minPrec || (forRight && rawIsNegative(node));
  return needsParens ? `(${text})` : text;
}

function rawToPlainString(node: RawExpr): string {
  switch (node.kind) {
    case "rat":
      return ratToPlainString(node.value);
    case "var":
      return "x";
    case "neg": {
      const inner = rawToPlainString(node.arg);
      return rawPrec(node.arg) < 3 ? `-(${inner})` : `-${inner}`;
    }
    case "add":
    case "sub": {
      const left = rawFmtChild(node.left, 1, false);
      const right = rawFmtChild(node.right, 2, true);
      return `${left} ${node.kind === "add" ? "+" : "-"} ${right}`;
    }
    case "mul": {
      const left = rawFmtChild(node.left, 2, false);
      const right = rawFmtChild(node.right, 3, true);
      return `${left} * ${right}`;
    }
    case "div": {
      if (node.left.kind === "rat" && node.right.kind === "rat" && !isZero(node.right.value)) {
        const q = ratDiv(node.left.value, node.right.value);
        if (!isInteger(q)) return ratToPlainString(q);
      }
      const left = rawFmtChild(node.left, 2, false);
      const right = rawFmtChild(node.right, 3, true);
      return `${left} / ${right}`;
    }
    case "pow": {
      const baseText = rawToPlainString(node.base);
      const base = rawPrec(node.base) < 4 || (node.base.kind === "rat" && node.base.value.n < 0n) ? `(${baseText})` : baseText;
      const expText = rawToPlainString(node.exp);
      const exp = node.exp.kind !== "rat" && node.exp.kind !== "pow" ? `(${expText})` : expText;
      return `${base}^${exp}`;
    }
    case "func":
      return `${node.name}(${rawToPlainString(node.arg)})`;
  }
}

type RawChildKey = "left" | "right" | "base" | "exp" | "arg";

interface RawCandidate {
  readonly path: readonly RawChildKey[];
  readonly prec: number;
  readonly order: number;
  readonly value: Rational;
}

function collectRawCandidates(
  node: RawExpr,
  path: readonly RawChildKey[],
  out: RawCandidate[],
  counter: { n: number },
): void {
  const value = tryReduceRaw(node);
  if (value) {
    out.push({ path, prec: rawPrec(node), order: counter.n++, value });
    return;
  }
  switch (node.kind) {
    case "rat":
    case "var":
      return;
    case "neg":
      collectRawCandidates(node.arg, [...path, "arg"], out, counter);
      return;
    case "pow":
      collectRawCandidates(node.base, [...path, "base"], out, counter);
      collectRawCandidates(node.exp, [...path, "exp"], out, counter);
      return;
    case "func":
      collectRawCandidates(node.arg, [...path, "arg"], out, counter);
      return;
    case "add":
    case "sub":
    case "mul":
    case "div":
      collectRawCandidates(node.left, [...path, "left"], out, counter);
      collectRawCandidates(node.right, [...path, "right"], out, counter);
      return;
  }
}

function applyRawReduction(
  node: RawExpr,
  path: readonly RawChildKey[],
  index: number,
  value: Rational,
): RawExpr {
  if (index === path.length) return { kind: "rat", value };
  const key = path[index];
  switch (node.kind) {
    case "rat":
    case "var":
      return node;
    case "neg":
      return { kind: "neg", arg: applyRawReduction(node.arg, path, index + 1, value) };
    case "pow": {
      if (key === "base") {
        return { ...node, base: applyRawReduction(node.base, path, index + 1, value) };
      }
      return { ...node, exp: applyRawReduction(node.exp, path, index + 1, value) };
    }
    case "func":
      return { ...node, arg: applyRawReduction(node.arg, path, index + 1, value) };
    case "add":
    case "sub":
    case "mul":
    case "div": {
      if (key === "left") {
        return { ...node, left: applyRawReduction(node.left, path, index + 1, value) };
      }
      return { ...node, right: applyRawReduction(node.right, path, index + 1, value) };
    }
  }
}

function traceArithmeticSteps(exprText: string, expected: Rational): CalcStep[] | null {
  let root: RawExpr;
  try {
    root = new RawParser(tokenize(exprText)).parse();
  } catch {
    return null;
  }
  const initial = rawToPlainString(root);
  const steps: CalcStep[] = [
    {
      title: { en: "Precedence", es: "Precedencia" },
      detail: {
        en: "Apply operator precedence: parentheses, powers, multiplication/division, then addition/subtraction. Exact rational arithmetic.",
        es: "Aplica la precedencia: paréntesis, potencias, multiplicación/división y luego suma/resta. Aritmética racional exacta.",
      },
      mono: initial,
    },
  ];
  let last = initial;
  const maxIterations = exprText.length * 2 + 32;
  for (let guard = 0; guard < maxIterations; guard++) {
    const candidates: RawCandidate[] = [];
    collectRawCandidates(root, [], candidates, { n: 0 });
    if (candidates.length === 0) break;
    let best = candidates[0];
    for (const candidate of candidates) {
      if (
        candidate.prec > best.prec ||
        (candidate.prec === best.prec && candidate.order < best.order)
      ) {
        best = candidate;
      }
    }
    root = applyRawReduction(root, best.path, 0, best.value);
    const text = rawToPlainString(root);
    if (text !== last) {
      last = text;
      steps.push({
        title: { en: "Reduce", es: "Reducir" },
        detail: {
          en: "Reduce one operation using exact rational arithmetic.",
          es: "Reduce una operación con aritmética racional exacta.",
        },
        mono: text,
      });
    }
  }
  if (root.kind !== "rat" || !ratEq(root.value, expected)) return null;
  return steps;
}

// ---- polynomial / simplify ----

function polyZero(): Poly {
  return { coeffs: [RAT_ZERO] };
}

function polyConst(r: Rational): Poly {
  return { coeffs: [r] };
}

function polyX(): Poly {
  return { coeffs: [RAT_ZERO, RAT_ONE] };
}

function polyTrim(coeffs: Rational[]): Rational[] {
  let i = coeffs.length - 1;
  while (i > 0 && isZero(coeffs[i])) i--;
  return coeffs.slice(0, i + 1);
}

function polyAdd(a: Poly, b: Poly): Poly {
  const n = Math.max(a.coeffs.length, b.coeffs.length);
  const out: Rational[] = [];
  for (let i = 0; i < n; i++) {
    out.push(ratAdd(a.coeffs[i] ?? RAT_ZERO, b.coeffs[i] ?? RAT_ZERO));
  }
  return { coeffs: polyTrim(out) };
}

function polySub(a: Poly, b: Poly): Poly {
  const n = Math.max(a.coeffs.length, b.coeffs.length);
  const out: Rational[] = [];
  for (let i = 0; i < n; i++) {
    out.push(ratSub(a.coeffs[i] ?? RAT_ZERO, b.coeffs[i] ?? RAT_ZERO));
  }
  return { coeffs: polyTrim(out) };
}

function polyMul(a: Poly, b: Poly): Poly {
  const deg = (a.coeffs.length - 1) + (b.coeffs.length - 1);
  if (deg > CALC_LIMITS.maxPolyDegree) {
    throw limitErr(
      `Polynomial degree exceeds limit (${CALC_LIMITS.maxPolyDegree}).`,
      `El grado del polinomio supera el límite (${CALC_LIMITS.maxPolyDegree}).`,
    );
  }
  const out: Rational[] = Array.from({ length: deg + 1 }, () => RAT_ZERO);
  for (let i = 0; i < a.coeffs.length; i++) {
    const ai = a.coeffs[i];
    if (isZero(ai)) continue;
    for (let j = 0; j < b.coeffs.length; j++) {
      out[i + j] = ratAdd(out[i + j], ratMul(ai, b.coeffs[j]));
    }
  }
  return { coeffs: polyTrim(out) };
}

function polyScale(a: Poly, s: Rational): Poly {
  if (isZero(s)) return polyZero();
  return { coeffs: polyTrim(a.coeffs.map((c) => ratMul(c, s))) };
}

function polyPow(base: Poly, exp: number): Poly {
  if (exp < 0) throw unsupported("Negative polynomial exponent.", "Exponente polinómico negativo.");
  if (exp > CALC_LIMITS.maxExponent) {
    throw limitErr(`Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`, `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`);
  }
  let result = polyConst(RAT_ONE);
  let cur = base;
  let e = exp;
  while (e > 0) {
    if (e & 1) result = polyMul(result, cur);
    e = Math.floor(e / 2);
    if (e > 0) cur = polyMul(cur, cur);
  }
  return result;
}

function polyDegree(p: Poly): number {
  return p.coeffs.length - 1;
}

function exprToPoly(expr: Expr): Poly | null {
  switch (expr.kind) {
    case "rat":
      return polyConst(expr.value);
    case "var":
      return polyX();
    case "add": {
      let acc = polyZero();
      for (const it of expr.items) {
        const p = exprToPoly(it);
        if (!p) return null;
        acc = polyAdd(acc, p);
      }
      return acc;
    }
    case "mul": {
      let acc = polyConst(RAT_ONE);
      for (const it of expr.items) {
        const p = exprToPoly(it);
        if (!p) return null;
        acc = polyMul(acc, p);
      }
      return acc;
    }
    case "pow": {
      const base = exprToPoly(expr.base);
      if (!base) return null;
      if (!isInteger(expr.exp) || expr.exp.n < 0n) return null;
      const e = Number(expr.exp.n);
      if (!Number.isFinite(e)) return null;
      return polyPow(base, e);
    }
    case "func":
      // sqrt/abs of constant ok only when exact rational
      if (!containsVar(expr.arg)) {
        const v = tryEvalConst(expr);
        if (!v.ok) return null;
        return polyConst(v.value);
      }
      return null;
  }
}

function polyToExpr(p: Poly): Expr {
  const terms: Expr[] = [];
  for (let i = p.coeffs.length - 1; i >= 0; i--) {
    const c = p.coeffs[i];
    if (isZero(c)) continue;
    if (i === 0) {
      terms.push(ratExpr(c));
    } else {
      const xPow: Expr = i === 1 ? varExpr() : { kind: "pow", base: varExpr(), exp: rat(BigInt(i), 1n) };
      if (ratEq(c, RAT_ONE)) {
        terms.push(xPow);
      } else if (ratEq(c, rat(-1n, 1n))) {
        terms.push(mulExpr([ratExpr(rat(-1n, 1n)), xPow]));
      } else {
        terms.push(mulExpr([ratExpr(c), xPow]));
      }
    }
  }
  if (terms.length === 0) return ratExpr(RAT_ZERO);
  if (terms.length === 1) return terms[0];
  return { kind: "add", items: terms.reverse() }; // ascending build then reverse gave desc; keep natural order
}

function polyToLatex(p: Poly): string {
  const parts: string[] = [];
  for (let i = p.coeffs.length - 1; i >= 0; i--) {
    const c = p.coeffs[i];
    if (isZero(c)) continue;
    const sign = c.n < 0n ? "-" : "+";
    const absC = ratAbs(c);
    let term = "";
    if (i === 0) {
      term = ratToLatex(absC);
    } else {
      const varPart = i === 1 ? "x" : `x^{${i}}`;
      if (ratEq(absC, RAT_ONE)) term = varPart;
      else term = `${ratToLatex(absC)}${varPart}`;
    }
    if (parts.length === 0) {
      parts.push((sign === "-" ? "-" : "") + term);
    } else {
      parts.push(` ${sign} ${term}`);
    }
  }
  if (parts.length === 0) return "0";
  return parts.join("");
}

function polyToPlain(p: Poly): string {
  const parts: string[] = [];
  for (let i = p.coeffs.length - 1; i >= 0; i--) {
    const c = p.coeffs[i];
    if (isZero(c)) continue;
    const sign = c.n < 0n ? "-" : "+";
    const absC = ratAbs(c);
    let term = "";
    if (i === 0) {
      term = ratToPlainString(absC);
    } else {
      const varPart = i === 1 ? "x" : `x^${i}`;
      if (ratEq(absC, RAT_ONE)) term = varPart;
      else term = `${ratToPlainString(absC)}*${varPart}`;
    }
    if (parts.length === 0) parts.push((sign === "-" ? "-" : "") + term);
    else parts.push(` ${sign} ${term}`);
  }
  return parts.length === 0 ? "0" : parts.join("");
}

// ---- constant evaluation / formatting ----

function evalConst(expr: Expr): Rational {
  switch (expr.kind) {
    case "rat":
      return expr.value;
    case "var":
      throw domainErr("Unexpected variable in constant expression.", "Variable inesperada en expresión constante.");
    case "add": {
      let acc = RAT_ZERO;
      for (const it of expr.items) acc = ratAdd(acc, evalConst(it));
      return acc;
    }
    case "mul": {
      let acc = RAT_ONE;
      for (const it of expr.items) acc = ratMul(acc, evalConst(it));
      return acc;
    }
    case "pow": {
      const base = evalConst(expr.base);
      try {
        return ratPowInt(base, expr.exp.n);
      } catch (e) {
        if (e instanceof Error && e.message === "DIV0") {
          throw new ParseError("division-by-zero", { en: "Division by zero.", es: "División por cero." });
        }
        if (e instanceof Error && e.message === "EXPLIMIT") {
          throw limitErr(`Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`, `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`);
        }
        throw e;
      }
    }
    case "func": {
      const arg = evalConst(expr.arg);
      if (expr.name === "abs") return ratAbs(arg);
      if (expr.name === "sqrt") {
        if (arg.n < 0n) {
          throw domainErr("sqrt() of a negative number is not supported in real arithmetic.", "sqrt() de un número negativo no está soportado en aritmética real.");
        }
        const exact = exactSqrtRational(arg);
        if (exact) return exact;
        // non-perfect sqrt: cannot be represented as rational; signal with special handling
        throw new NonRational("sqrt");
      }
    }
  }
  throw syntax("Unsupported expression.", "Expresión no soportada.");
}

class NonRational extends Error {
  constructor(msg: string) { super(msg); }
}

function tryEvalConst(expr: Expr): { ok: true; value: Rational } | { ok: false } {
  try {
    return { ok: true, value: evalConst(expr) };
  } catch (e) {
    if (e instanceof NonRational) return { ok: false };
    throw e;
  }
}

function isSqrtFunc(expr: Expr): expr is FuncExpr {
  return expr.kind === "func" && expr.name === "sqrt";
}

// ---- simplification (symbolic sqrt for arithmetic) ----

interface SqrtTerm {
  // coeff * sqrt(radicand), radicand is positive rational not perfect square
  readonly coeff: Rational;
  readonly radicand: Rational; // 1 means plain rational
}

function simplifySqrtArg(r: Rational): SqrtTerm {
  // r = (a/b) = (a*b)/(b^2) so sqrt(r) = sqrt(a*b)/b
  if (r.n < 0n) throw domainErr("sqrt() of a negative number is not supported in real arithmetic.", "sqrt() de un número negativo no está soportado en aritmética real.");
  if (isZero(r)) return { coeff: RAT_ZERO, radicand: RAT_ONE };
  const a = r.n;
  const b = r.d;
  const rad = a * b; // sqrt(a/b)=sqrt(a*b)/b
  const { outside, inside } = simplifyRadical(rad);
  return { coeff: rat(outside, b), radicand: rat(inside, 1n) };
}

function simplifyRadical(n: bigint): { outside: bigint; inside: bigint } {
  if (n < 0n) throw new Error("negative");
  if (n === 0n) return { outside: 0n, inside: 1n };
  let outside = 1n;
  let inside = n;
  let p = 2n;
  while (p * p <= inside) {
    const p2 = p * p;
    while (inside % p2 === 0n) {
      inside = inside / p2;
      outside = outside * p;
    }
    p = p === 2n ? 3n : p + 2n;
  }
  return { outside, inside };
}

function sqrtTermToLatex(term: SqrtTerm): string {
  if (isZero(term.coeff)) return "0";
  if (ratEq(term.radicand, RAT_ONE)) return ratToLatex(term.coeff);
  const rad = term.radicand.n.toString(); // radicand is integer rational
  const sqrtPart = `\\sqrt{${rad}}`;
  if (ratEq(term.coeff, RAT_ONE)) return sqrtPart;
  if (ratEq(term.coeff, rat(-1n, 1n))) return `-${sqrtPart}`;
  return `${ratToLatex(term.coeff)}${sqrtPart}`;
}

function sqrtTermToPlain(term: SqrtTerm): string {
  if (isZero(term.coeff)) return "0";
  if (ratEq(term.radicand, RAT_ONE)) return ratToPlainString(term.coeff);
  const rad = term.radicand.n.toString();
  const sqrtPart = `sqrt(${rad})`;
  if (ratEq(term.coeff, RAT_ONE)) return sqrtPart;
  if (ratEq(term.coeff, rat(-1n, 1n))) return `-${sqrtPart}`;
  return `${ratToPlainString(term.coeff)}*${sqrtPart}`;
}

function exprToSqrtTerm(expr: Expr): SqrtTerm | null {
  if (expr.kind === "rat") return { coeff: expr.value, radicand: RAT_ONE };
  if (expr.kind === "func" && expr.name === "sqrt" && expr.arg.kind === "rat") {
    return simplifySqrtArg(expr.arg.value);
  }
  if (expr.kind === "mul") {
    // look for coeff * sqrt(rational)
    let coeff = RAT_ONE;
    let sqrt: SqrtTerm | null = null;
    for (const it of expr.items) {
      if (it.kind === "rat") {
        coeff = ratMul(coeff, it.value);
        continue;
      }
      if (it.kind === "func" && it.name === "sqrt" && it.arg.kind === "rat") {
        if (sqrt) return null;
        sqrt = simplifySqrtArg(it.arg.value);
        continue;
      }
      return null;
    }
    if (!sqrt) return { coeff, radicand: RAT_ONE };
    return { coeff: ratMul(coeff, sqrt.coeff), radicand: sqrt.radicand };
  }
  return null;
}

// ---- equation solving ----

function solveLinear(poly: Poly): CalcResult {
  // a*x + b = 0
  const b = poly.coeffs[0] ?? RAT_ZERO;
  const a = poly.coeffs[1] ?? RAT_ZERO;
  if (isZero(a)) {
    if (isZero(b)) {
      return {
        ok: true,
        domain: "algebra",
        query: "",
        interpretation: { en: "Interpreted as: linear equation", es: "Interpretado como: ecuación lineal" },
        result: { en: "Every real number is a solution.", es: "Todo número real es solución." },
        steps: [{ title: { en: "Identity", es: "Identidad" }, detail: { en: "0 = 0, so the equation is true for all x.", es: "0 = 0, por lo que la ecuación es verdadera para todo x." } }],
        copyText: "all real numbers",
      };
    }
    return calcError("", "domain", { en: "No solution.", es: "Sin solución." });
  }
  const x = ratDiv(ratNeg(b), a);
  const steps: CalcStep[] = [
    {
      title: { en: "Standard form", es: "Forma estándar" },
      detail: { en: "Move all terms to one side: a*x + b = 0.", es: "Mueve todos los términos a un lado: a*x + b = 0." },
      latex: `${polyToLatex(poly)} = 0`,
    },
    {
      title: { en: "Isolate x", es: "Despejar x" },
      detail: { en: "x = -b/a.", es: "x = -b/a." },
      latex: `x = ${ratToLatex(x)}`,
    },
  ];
  const dec = ratToDecimalString(x);
  const resultText = dec !== ratToPlainString(x) ? `x = ${ratToPlainString(x)} (${dec})` : `x = ${ratToPlainString(x)}`;
  return {
    ok: true,
    domain: "algebra",
    query: "",
    interpretation: { en: "Interpreted as: linear equation", es: "Interpretado como: ecuación lineal" },
    result: { en: resultText, es: resultText },
    latex: `x = ${ratToLatex(x)}`,
    steps: capSteps(steps),
    copyText: `x = ${ratToPlainString(x)}`,
  };
}

function solveQuadratic(poly: Poly): CalcResult {
  const c = poly.coeffs[0] ?? RAT_ZERO;
  const b = poly.coeffs[1] ?? RAT_ZERO;
  const a = poly.coeffs[2] ?? RAT_ZERO;
  // discriminant D = b^2 - 4ac
  const b2 = ratMul(b, b);
  const fourAC = ratMul(rat(4n, 1n), ratMul(a, c));
  const D = ratSub(b2, fourAC);
  const twoA = ratMul(rat(2n, 1n), a);

  const steps: CalcStep[] = [
    {
      title: { en: "Standard form", es: "Forma estándar" },
      detail: { en: "Quadratic equation a*x^2 + b*x + c = 0.", es: "Ecuación cuadrática a*x^2 + b*x + c = 0." },
      latex: `${polyToLatex(poly)} = 0`,
    },
    {
      title: { en: "Discriminant", es: "Discriminante" },
      detail: { en: "D = b^2 - 4*a*c.", es: "D = b^2 - 4*a*c." },
      latex: `D = ${ratToLatex(D)}`,
    },
  ];

  const Dcmp = ratCmp(D, RAT_ZERO);
  if (Dcmp === 0) {
    const x = ratDiv(ratNeg(b), twoA);
    steps.push({
      title: { en: "One real root", es: "Una raíz real" },
      detail: { en: "D = 0, so there is one repeated root x = -b/(2a).", es: "D = 0, hay una raíz real doble x = -b/(2a)." },
      latex: `x = ${ratToLatex(x)}`,
    });
    const dec = ratToDecimalString(x);
    const rt = ratToPlainString(x);
    const txt = dec !== rt ? `x = ${rt} (${dec})` : `x = ${rt}`;
    return {
      ok: true, domain: "algebra", query: "",
      interpretation: { en: "Interpreted as: quadratic equation", es: "Interpretado como: ecuación cuadrática" },
      result: { en: txt, es: txt }, latex: `x = ${ratToLatex(x)}`,
      steps: capSteps(steps), copyText: `x = ${rt}`,
    };
  }

  if (Dcmp > 0) {
    // real roots
    const exact = exactSqrtRational(D);
    if (exact) {
      const x1 = ratDiv(ratAdd(ratNeg(b), exact), twoA);
      const x2 = ratDiv(ratSub(ratNeg(b), exact), twoA);
      steps.push({
        title: { en: "Two rational roots", es: "Dos raíces racionales" },
        detail: { en: "D is a perfect square.", es: "D es un cuadrado perfecto." },
        latex: `x_1 = ${ratToLatex(x1)},\\; x_2 = ${ratToLatex(x2)}`,
      });
      const t1 = ratToPlainString(x1);
      const t2 = ratToPlainString(x2);
      const d1 = ratToDecimalString(x1);
      const d2 = ratToDecimalString(x2);
      const s1 = d1 !== t1 ? `${t1} (${d1})` : t1;
      const s2 = d2 !== t2 ? `${t2} (${d2})` : t2;
      return {
        ok: true, domain: "algebra", query: "",
        interpretation: { en: "Interpreted as: quadratic equation", es: "Interpretado como: ecuación cuadrática" },
        result: { en: `x1 = ${s1}, x2 = ${s2}`, es: `x1 = ${s1}, x2 = ${s2}` },
        latex: `x_1 = ${ratToLatex(x1)},\\; x_2 = ${ratToLatex(x2)}`,
        steps: capSteps(steps), copyText: `x1 = ${t1}, x2 = ${t2}`,
      };
    }
    // irrational sqrt
    const sqrtTerm = simplifySqrtArg(D); // gives coeff*sqrt(radInt)
    // sqrt(D) = sqrtTerm.coeff * sqrt(sqrtTerm.radicand.n)
    // roots = (-b ± coeff*sqrt(rad))/2a
    const coeff = sqrtTerm.coeff;
    const radInt = sqrtTerm.radicand.n;
    // simplify overall fraction: (-b/2a) ± (coeff/2a)*sqrt(radInt)
    const p = ratDiv(ratNeg(b), twoA);
    const q = ratDiv(coeff, twoA);
    // simplify q to show nicely
    const rootLatex = formatQuadraticIrrationalLatex(p, q, radInt);
    const rootPlain = formatQuadraticIrrationalPlain(p, q, radInt);
    // decimal approximations
    const sqrtD = approxSqrt(D);
    const x1d = ratToDecimalApprox(ratDiv(ratAdd(ratNeg(b), approxRatFromNumber(sqrtD)), twoA));
    const x2d = ratToDecimalApprox(ratDiv(ratSub(ratNeg(b), approxRatFromNumber(sqrtD)), twoA));
    // better decimal directly
    const dec1 = decimalQuadraticRoot(b, D, a, true);
    const dec2 = decimalQuadraticRoot(b, D, a, false);
    steps.push({
      title: { en: "Two real irrational roots", es: "Dos raíces reales irracionales" },
      detail: { en: "Simplify the square root and reduce the fraction.", es: "Simplifica la raíz cuadrada y reduce la fracción." },
      latex: rootLatex,
    });
    void x1d; void x2d;
    return {
      ok: true, domain: "algebra", query: "",
      interpretation: { en: "Interpreted as: quadratic equation", es: "Interpretado como: ecuación cuadrática" },
      result: { en: `${rootPlain}; x1 ≈ ${dec1}, x2 ≈ ${dec2}`, es: `${rootPlain}; x1 ≈ ${dec1}, x2 ≈ ${dec2}` },
      latex: rootLatex,
      steps: capSteps(steps), copyText: rootPlain.replace(/\\\\/g, "\\"),
    };
  }

  // complex roots: D < 0
  const negD = ratNeg(D);
  const exact = exactSqrtRational(negD);
  const p = ratDiv(ratNeg(b), twoA);
  if (exact) {
    const q = ratDiv(exact, twoA);
    const qAbs = ratAbs(q);
    const qLatex = ratToLatex(qAbs);
    const qPlain = ratToPlainString(qAbs);
    const pLatex = ratToLatex(p);
    const pPlain = ratToPlainString(p);
    const latex = isZero(p)
      ? `x = \\pm ${qLatex}i`
      : `x = ${pLatex} \\pm ${qLatex}i`;
    const plain = isZero(p) ? `x = ±${qPlain}i` : `x = ${pPlain} ± ${qPlain}i`;
    steps.push({
      title: { en: "Two complex roots", es: "Dos raíces complejas" },
      detail: { en: "D < 0, so roots are complex: (-b ± i*sqrt(-D)) / (2a).", es: "D < 0, las raíces son complejas: (-b ± i*sqrt(-D)) / (2a)." },
      latex,
    });
    return {
      ok: true, domain: "algebra", query: "",
      interpretation: { en: "Interpreted as: quadratic equation", es: "Interpretado como: ecuación cuadrática" },
      result: { en: plain, es: plain }, latex, steps: capSteps(steps), copyText: plain,
    };
  }
  // irrational sqrt of -D
  const sqrtTerm = simplifySqrtArg(negD);
  const coeff = sqrtTerm.coeff;
  const radInt = sqrtTerm.radicand.n;
  const q = ratDiv(coeff, twoA);
  const qAbs = ratAbs(q);
  const qPart = ratEq(qAbs, RAT_ONE) ? `\\sqrt{${radInt}}` : `${ratToLatex(qAbs)}\\sqrt{${radInt}}`;
  const qPartPlain = ratEq(qAbs, RAT_ONE) ? `sqrt(${radInt})` : `${ratToPlainString(qAbs)}*sqrt(${radInt})`;
  const latex = isZero(p) ? `x = \\pm ${qPart}i` : `x = ${ratToLatex(p)} \\pm ${qPart}i`;
  const plain = isZero(p) ? `x = ±${qPartPlain}i` : `x = ${ratToPlainString(p)} ± ${qPartPlain}i`;
  steps.push({
    title: { en: "Two complex roots", es: "Dos raíces complejas" },
    detail: { en: "D < 0, simplify sqrt(-D) and reduce.", es: "D < 0, simplifica sqrt(-D) y reduce." },
    latex,
  });
  return {
    ok: true, domain: "algebra", query: "",
    interpretation: { en: "Interpreted as: quadratic equation", es: "Interpretado como: ecuación cuadrática" },
    result: { en: plain, es: plain }, latex, steps: capSteps(steps), copyText: plain,
  };
}

function approxSqrt(r: Rational): number {
  return Math.sqrt(Number(r.n) / Number(r.d));
}

function approxRatFromNumber(x: number): Rational {
  // rough rational approx not used for final; keep simple
  const s = x.toString();
  if (s.includes("e") || s.includes("E")) return RAT_ZERO;
  return ratFromDecimalString(s.includes(".") ? s : s + ".0");
}

function ratToDecimalApprox(r: Rational): string {
  return ratToDecimalString(r);
}

function decimalQuadraticRoot(b: Rational, D: Rational, a: Rational, plus: boolean): string {
  // compute decimal approximation using floating for display only
  const bN = Number(b.n) / Number(b.d);
  const DN = Math.sqrt(Number(D.n) / Number(D.d));
  const aN = Number(a.n) / Number(a.d);
  const num = plus ? (-bN + DN) : (-bN - DN);
  const val = num / (2 * aN);
  return formatNumber(val, 10);
}

function formatNumber(x: number, sig: number): string {
  if (!Number.isFinite(x)) return String(x);
  const s = x.toPrecision(sig);
  // clean
  if (s.includes("e")) return s;
  return s.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

function formatQuadraticIrrationalLatex(p: Rational, q: Rational, radInt: bigint): string {
  // x = p ± q*sqrt(radInt)
  const sqrtPart = `\\sqrt{${radInt.toString()}}`;
  const qAbs = ratAbs(q);
  const qTerm = ratEq(qAbs, RAT_ONE) ? sqrtPart : `${ratToLatex(qAbs)}${sqrtPart}`;
  if (isZero(p)) {
    return `x = \\pm ${qTerm}`;
  }
  return `x = ${ratToLatex(p)} \\pm ${qTerm}`;
}

function formatQuadraticIrrationalPlain(p: Rational, q: Rational, radInt: bigint): string {
  const sqrtPart = `sqrt(${radInt.toString()})`;
  const qAbs = ratAbs(q);
  const qTerm = ratEq(qAbs, RAT_ONE) ? sqrtPart : `${ratToPlainString(qAbs)}*${sqrtPart}`;
  if (isZero(p)) return `x = ±${qTerm}`;
  return `x = ${ratToPlainString(p)} ± ${qTerm}`;
}

// ---- main solve ----

function stripOuterPrefix(raw: string): { mode: "auto" | "simplify" | "expand" | "solve"; text: string } {
  let mode: "auto" | "simplify" | "expand" | "solve" = "auto";
  let text = raw.trim();

  const cmd =
    /^(?:(solve|resolver|resuelve|resuelva)\b|(simplify|simplifica|simplificar)\b|(expand|expande|expandir)\b)\s*/i.exec(text);
  if (cmd) {
    if (cmd[1]) mode = "solve";
    else if (cmd[2]) mode = "simplify";
    else mode = "expand";
    text = text.slice(cmd[0].length).trim();
  }

  // natural-language lead-ins (can appear before or without command)
  let changed = true;
  while (changed) {
    changed = false;
    const next = text.replace(/^(?:what\s+is|calculate|compute|cu[aá]nto\s+es|calcula(?:r)?|cu[aá]l\s+es)\s+/i, "");
    if (next !== text) {
      text = next.trim();
      changed = true;
    }
  }

  // If command appeared after a lead-in (rare), handle once more.
  const cmd2 =
    /^(?:(solve|resolver|resuelve|resuelva)\b|(simplify|simplifica|simplificar)\b|(expand|expande|expandir)\b)\s*/i.exec(text);
  if (cmd2) {
    if (cmd2[1]) mode = "solve";
    else if (cmd2[2]) mode = "simplify";
    else mode = "expand";
    text = text.slice(cmd2[0].length).trim();
  }

  // trailing target clauses for equations
  text = text.replace(/\s+(?:for|para|en)\s+x\s*[?!.]*$/i, "").trim();
  // trailing '=' (e.g. "2+2=")
  text = text.replace(/\s*=\s*$/u, "").trim();
  // trailing question punctuation
  text = text.replace(/[?!.]+$/u, "").trim();
  // second pass for '=' if punctuation was after
  text = text.replace(/\s*=\s*$/u, "").trim();

  return { mode, text };
}

export function solveAlgebra(q: string): CalcResult | null {
  const raw = q.trim();
  if (raw.length === 0) return null;

  const { mode, text: exprText } = stripOuterPrefix(raw);

  try {
    if (exprText.length === 0) {
      return calcError(raw, "syntax", { en: "Missing expression.", es: "Falta una expresión." });
    }
    const toks = tokenize(exprText);
    const parser = new Parser(toks);
    const parsed = parser.parse();

    if (mode === "solve" || parsed.kind === "eq") {
      if (parsed.kind !== "eq") {
        // try to interpret "solve <expr>" as expr = 0
        const poly = exprToPoly(parsed.expr);
        if (!poly) {
          return calcError(raw, "unsupported", {
            en: "Only polynomial equations in x (linear or quadratic) are supported.",
            es: "Solo se admiten ecuaciones polinómicas en x (lineales o cuadráticas).",
          });
        }
        return solvePolyEquation(poly, raw, exprText);
      }
      const leftPoly = exprToPoly(parsed.left);
      const rightPoly = exprToPoly(parsed.right);
      if (!leftPoly || !rightPoly) {
        return calcError(raw, "unsupported", {
          en: "Only polynomial equations in x (linear or quadratic) are supported.",
          es: "Solo se admiten ecuaciones polinómicas en x (lineales o cuadráticas).",
        });
      }
      const poly = polySub(leftPoly, rightPoly);
      return solvePolyEquation(poly, raw, exprText);
    }

    // expression
    const expr = parsed.expr;
    const domain = exprDomain(expr);
    const steps: CalcStep[] = [];

    // polynomial simplification path
    const poly = exprToPoly(expr);
    if (poly && domain === "algebra") {
      steps.push({
        title: { en: "Simplify", es: "Simplificar" },
        detail: { en: "Expand and collect like terms.", es: "Expandir y agrupar términos semejantes." },
        latex: `${exprToLatex(expr)} = ${polyToLatex(poly)}`,
      });
      const resultLatex = polyToLatex(poly);
      const resultPlain = polyToPlain(poly);
      return {
        ok: true,
        domain,
        query: raw,
        interpretation: {
          en: `Interpreted as: ${mode === "expand" ? "polynomial expansion" : "algebraic simplification"}`,
          es: `Interpretado como: ${mode === "expand" ? "expansión polinómica" : "simplificación algebraica"}`,
        },
        result: { en: resultPlain, es: resultPlain },
        latex: resultLatex,
        steps: capSteps(steps),
        copyText: resultPlain,
      };
    }

    // constant arithmetic
    if (domain === "arithmetic") {
      return solveArithmetic(expr, raw, exprText, steps);
    }

    // algebraic but non-polynomial (e.g. sqrt(x)) -> unsupported
    return calcError(raw, "unsupported", {
      en: "Unsupported algebraic expression. Supported: arithmetic, polynomials in x, and linear/quadratic equations.",
      es: "Expresión algebraica no soportada. Se admite: aritmética, polinomios en x y ecuaciones lineales/cuadráticas.",
    });
  } catch (e) {
    if (e instanceof ParseError) {
      return calcError(raw, e.code, e.detail);
    }
    if (e instanceof Error && e.message === "DIV0") {
      return calcError(raw, "division-by-zero", { en: "Division by zero.", es: "División por cero." });
    }
    return calcError(raw, "syntax", {
      en: "Could not parse this expression.",
      es: "No se pudo interpretar esta expresión.",
    });
  }
}

function solvePolyEquation(poly: Poly, raw: string, exprText: string): CalcResult {
  const deg = polyDegree(poly);
  if (deg > 2) {
    return calcError(raw, "unsupported", {
      en: "Only linear and quadratic equations are supported.",
      es: "Solo se admiten ecuaciones lineales y cuadráticas.",
    });
  }
  if (deg < 0) {
    // should not happen
    return {
      ok: true,
      domain: "algebra",
      query: raw,
      interpretation: { en: "Interpreted as: equation", es: "Interpretado como: ecuación" },
      result: { en: "Every real number is a solution.", es: "Todo número real es solución." },
      steps: [],
      copyText: "all real numbers",
    };
  }
  void exprText;
  if (deg === 0) {
    const c = poly.coeffs[0] ?? RAT_ZERO;
    if (isZero(c)) {
      return {
        ok: true, domain: "algebra", query: raw,
        interpretation: { en: "Interpreted as: equation", es: "Interpretado como: ecuación" },
        result: { en: "Every real number is a solution.", es: "Todo número real es solución." },
        steps: [{ title: { en: "Identity", es: "Identidad" }, detail: { en: "The equation reduces to 0 = 0.", es: "La ecuación se reduce a 0 = 0." } }],
        copyText: "all real numbers",
      };
    }
    return calcError(raw, "domain", { en: "No solution.", es: "Sin solución." }, {
      en: "The equation simplifies to a contradiction.",
      es: "La ecuación se simplifica a una contradicción.",
    });
  }
  if (deg === 1) {
    const res = solveLinear(poly);
    return { ...res, query: raw };
  }
  const res = solveQuadratic(poly);
  return { ...res, query: raw };
}

function solveArithmetic(expr: Expr, raw: string, exprText: string, steps: CalcStep[]): CalcResult {
  // try exact rational
  const exact = tryEvalConst(expr);
  if (exact.ok) {
    const v = exact.value;
    const traced = traceArithmeticSteps(exprText, v);
    if (traced) {
      for (const step of traced) steps.push(step);
    } else {
      steps.push({
        title: { en: "Evaluate", es: "Evaluar" },
        detail: { en: "Apply operator precedence and exact rational arithmetic.", es: "Aplica precedencia de operadores y aritmética racional exacta." },
        latex: `${exprToLatex(expr)} = ${ratToLatex(v)}`,
      });
    }
    const plain = ratToPlainString(v);
    const dec = ratToDecimalString(v);
    const resultText = dec !== plain ? `${plain} (${dec})` : plain;
    return {
      ok: true,
      domain: "arithmetic",
      query: raw,
      interpretation: { en: "Interpreted as: arithmetic expression", es: "Interpretado como: expresión aritmética" },
      result: { en: resultText, es: resultText },
      latex: ratToLatex(v),
      steps: capSteps(steps),
      copyText: plain,
    };
  }

  // symbolic sqrt / mixed sqrt expression
  const sqrtTerm = exprToSqrtTerm(expr);
  if (sqrtTerm) {
    const latex = sqrtTermToLatex(sqrtTerm);
    const plain = sqrtTermToPlain(sqrtTerm);
    // decimal approx
    const approx = sqrtTermDecimal(sqrtTerm);
    steps.push({
      title: { en: "Simplify radical", es: "Simplificar radical" },
      detail: { en: "Extract perfect square factors from the radical.", es: "Extrae factores cuadrados perfectos del radical." },
      latex: `${exprToLatex(expr)} = ${latex}`,
    });
    return {
      ok: true,
      domain: "arithmetic",
      query: raw,
      interpretation: { en: "Interpreted as: arithmetic expression", es: "Interpretado como: expresión aritmética" },
      result: { en: approx ? `${plain} (${approx})` : plain, es: approx ? `${plain} (${approx})` : plain },
      latex,
      steps: capSteps(steps),
      copyText: plain,
    };
  }

  // handle sqrt in more complex constant expressions: evaluate numeric fallback where safe
  const numeric = tryEvalNumeric(expr);
  if (numeric !== null) {
    const plain = formatNumber(numeric, 10);
    steps.push({
      title: { en: "Evaluate", es: "Evaluar" },
      detail: { en: "Evaluate numerically (exact symbolic form not available).", es: "Evaluación numérica (no hay forma simbólica exacta disponible)." },
      latex: exprToLatex(expr),
    });
    return {
      ok: true,
      domain: "arithmetic",
      query: raw,
      interpretation: { en: "Interpreted as: arithmetic expression", es: "Interpretado como: expresión aritmética" },
      result: { en: plain, es: plain },
      latex: plain,
      steps: capSteps(steps),
      copyText: plain,
    };
  }

  return calcError(raw, "unsupported", {
    en: "Could not evaluate this expression.",
    es: "No se pudo evaluar esta expresión.",
  });
}

function sqrtTermDecimal(term: SqrtTerm): string | null {
  try {
    const coeff = Number(term.coeff.n) / Number(term.coeff.d);
    const rad = Number(term.radicand.n) / Number(term.radicand.d);
    const v = coeff * Math.sqrt(rad);
    if (!Number.isFinite(v)) return null;
    return formatNumber(v, 10);
  } catch {
    return null;
  }
}

function tryEvalNumeric(expr: Expr): number | null {
  try {
    return evalNumeric(expr);
  } catch {
    return null;
  }
}

function evalNumeric(expr: Expr): number {
  switch (expr.kind) {
    case "rat":
      return Number(expr.value.n) / Number(expr.value.d);
    case "var":
      throw new Error("var");
    case "add":
      return expr.items.reduce((acc, it) => acc + evalNumeric(it), 0);
    case "mul":
      return expr.items.reduce((acc, it) => acc * evalNumeric(it), 1);
    case "pow": {
      const b = evalNumeric(expr.base);
      const e = Number(expr.exp.n);
      const v = Math.pow(b, e);
      if (!Number.isFinite(v)) throw new Error("overflow");
      return v;
    }
    case "func": {
      const a = evalNumeric(expr.arg);
      if (expr.name === "abs") return Math.abs(a);
      if (expr.name === "sqrt") {
        if (a < 0) throw new Error("domain");
        return Math.sqrt(a);
      }
    }
  }
  throw new Error("bad");
}

// ---- LaTeX / plain formatting ----

function exprToLatex(expr: Expr): string {
  switch (expr.kind) {
    case "rat":
      return ratToLatex(expr.value);
    case "var":
      return "x";
    case "add": {
      if (expr.items.length === 0) return "0";
      let out = "";
      for (let i = 0; i < expr.items.length; i++) {
        const it = expr.items[i];
        const neg = isNegExpr(it);
        const term = neg ? exprToLatex(negateExpr(it)) : exprToLatex(it);
        if (i === 0) out += neg ? `-${term}` : term;
        else out += neg ? ` - ${term}` : ` + ${term}`;
      }
      return out;
    }
    case "mul": {
      if (expr.items.length === 0) return "1";
      // handle -1 * x
      if (expr.items.length === 2 && expr.items[0].kind === "rat" && ratEq(expr.items[0].value, rat(-1n, 1n))) {
        const inner = expr.items[1];
        if (inner.kind === "add") return `-\\left(${exprToLatex(inner)}\\right)`;
        return `-${exprToLatex(inner)}`;
      }
      const parts: string[] = [];
      for (const it of expr.items) {
        if (it.kind === "add") parts.push(`\\left(${exprToLatex(it)}\\right)`);
        else parts.push(exprToLatex(it));
      }
      // join: use \cdot between numbers, omit before x/paren/func
      return joinMulLatex(expr.items);
    }
    case "pow": {
      const base = needsParenForPowBase(expr.base) ? `\\left(${exprToLatex(expr.base)}\\right)` : exprToLatex(expr.base);
      return `${base}^{${expr.exp.n.toString()}}`;
    }
    case "func":
      if (expr.name === "sqrt") return `\\sqrt{${exprToLatex(expr.arg)}}`;
      return `\\left|${exprToLatex(expr.arg)}\\right|`;
  }
}

function joinMulLatex(items: readonly Expr[]): string {
  const parts: string[] = [];
  for (const it of items) {
    if (it.kind === "add") parts.push(`\\left(${exprToLatex(it)}\\right)`);
    else parts.push(exprToLatex(it));
  }
  // simple join with dot
  let out = parts[0] ?? "1";
  for (let i = 1; i < parts.length; i++) {
    const prev = items[i - 1];
    const cur = items[i];
    const prevIsNum = prev.kind === "rat";
    const curIsNum = cur.kind === "rat";
    if (prevIsNum && curIsNum) out += ` \\cdot ${parts[i]}`;
    else if (prevIsNum && (cur.kind === "var" || cur.kind === "func" || cur.kind === "pow" || cur.kind === "add")) out += parts[i];
    else out += ` \\cdot ${parts[i]}`;
  }
  return out;
}

function needsParenForPowBase(expr: Expr): boolean {
  return expr.kind === "add" || expr.kind === "mul" || (expr.kind === "rat" && expr.value.n < 0n) || (expr.kind === "rat" && expr.value.d !== 1n);
}

function isNegExpr(expr: Expr): boolean {
  if (expr.kind === "rat") return expr.value.n < 0n;
  if (expr.kind === "mul" && expr.items.length > 0) {
    const first = expr.items[0];
    if (first.kind === "rat") return first.value.n < 0n;
  }
  return false;
}

function negateExpr(expr: Expr): Expr {
  if (expr.kind === "rat") return ratExpr(ratNeg(expr.value));
  if (expr.kind === "mul") {
    const items = [...expr.items];
    if (items.length > 0 && items[0].kind === "rat") {
      items[0] = ratExpr(ratNeg(items[0].value));
      return items.length === 1 ? items[0] : { kind: "mul", items };
    }
    return mulExpr([ratExpr(rat(-1n, 1n)), expr]);
  }
  return mulExpr([ratExpr(rat(-1n, 1n)), expr]);
}
