import { CALC_LIMITS, calcError, capSteps, type CalcResult, type CalcStep, type Localized } from "./types";
import { normalizeQuery } from "./normalize";
import { combineProofConjunction, splitProofConjunction } from "./proof-combine";
import {
  RAT_ONE,
  RAT_ZERO,
  isInteger,
  isZero,
  rat,
  ratAdd,
  ratDiv,
  ratEq,
  ratFromDecimalString,
  ratMul,
  ratNeg,
  ratPowInt,
  ratSub,
  ratToLatex,
  ratToPlainString,
  type Rational,
} from "./rational";

const MAX_VARS = 4;
const MAX_TERMS = 600;
const MAX_T_TERMS = 256;
const MAX_COUNTEREXAMPLE_ABS = 8;

type ErrKind = "syntax" | "limit" | "unsupported" | "div0";

class ProofError extends Error {
  readonly kind: ErrKind;
  readonly detail: Localized;
  constructor(kind: ErrKind, en: string, es: string) {
    super(en);
    this.kind = kind;
    this.detail = { en, es };
  }
}

function limitErr(en: string, es: string): ProofError {
  return new ProofError("limit", en, es);
}

function div0Err(): ProofError {
  return new ProofError("div0", "Division by zero.", "División por cero.");
}

function unsupportedErr(): ProofError {
  return new ProofError(
    "unsupported",
    "This expression is not a supported polynomial or rational identity.",
    "Esta expresión no es una identidad polinómica o racional soportada.",
  );
}

function syntaxErr(): ProofError {
  return new ProofError("syntax", "Could not parse the expression.", "No se pudo analizar la expresión.");
}

// ---- AST ----

type Ast =
  | { readonly kind: "num"; readonly value: Rational }
  | { readonly kind: "var"; readonly name: string }
  | { readonly kind: "func"; readonly name: "sqrt" | "abs"; readonly arg: Ast }
  | { readonly kind: "neg"; readonly arg: Ast }
  | { readonly kind: "bin"; readonly op: "+" | "-" | "*" | "/" | "^"; readonly left: Ast; readonly right: Ast };

type Token =
  | { readonly kind: "num"; readonly text: string }
  | { readonly kind: "var"; readonly text: string }
  | { readonly kind: "op"; readonly text: string }
  | { readonly kind: "lpar" }
  | { readonly kind: "rpar" }
  | { readonly kind: "eof" };

function tokenize(input: string): Token[] {
  const toks: Token[] = [];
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
      if (!/^\d*\.?\d+$/.test(raw) && !/^\d+\.\d*$/.test(raw)) throw syntaxErr();
      toks.push({ kind: "num", text: raw });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < input.length && /[A-Za-z0-9_]/.test(input[j])) j++;
      toks.push({ kind: "var", text: input.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === "(") {
      toks.push({ kind: "lpar" });
      i++;
      continue;
    }
    if (ch === ")") {
      toks.push({ kind: "rpar" });
      i++;
      continue;
    }
    if (ch === "*") {
      if (input[i + 1] === "*") {
        toks.push({ kind: "op", text: "^" });
        i += 2;
        continue;
      }
      toks.push({ kind: "op", text: "*" });
      i++;
      continue;
    }
    if (ch === "+" || ch === "-" || ch === "/" || ch === "^") {
      toks.push({ kind: "op", text: ch });
      i++;
      continue;
    }
    throw syntaxErr();
  }
  toks.push({ kind: "eof" });
  return toks;
}

function parseNumber(text: string): Rational {
  if (text.includes(".")) return ratFromDecimalString(text);
  if (!/^\d+$/.test(text)) throw syntaxErr();
  return rat(BigInt(text), 1n);
}

class AstParser {
  private readonly toks: Token[];
  private pos = 0;
  private depth = 0;

  constructor(toks: Token[]) {
    this.toks = toks;
  }

  private peek(): Token {
    return this.toks[this.pos];
  }

  private peekNext(): Token | undefined {
    return this.toks[this.pos + 1];
  }

  private take(): Token {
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

  parse(): Ast {
    const node = this.parseAdd();
    if (this.peek().kind !== "eof") throw syntaxErr();
    return node;
  }

  private parseAdd(): Ast {
    let node = this.parseMul();
    while (true) {
      const t = this.peek();
      if (t.kind === "op" && (t.text === "+" || t.text === "-")) {
        this.take();
        const rhs = this.parseMul();
        node = { kind: "bin", op: t.text, left: node, right: rhs };
        continue;
      }
      break;
    }
    return node;
  }

  private parseMul(): Ast {
    let node = this.parseUnary();
    while (true) {
      const t = this.peek();
      if (t.kind === "op" && (t.text === "*" || t.text === "/")) {
        this.take();
        const rhs = this.parseUnary();
        node = { kind: "bin", op: t.text, left: node, right: rhs };
        continue;
      }
      if (t.kind === "var" || t.kind === "lpar") {
        const rhs = this.parseUnary();
        node = { kind: "bin", op: "*", left: node, right: rhs };
        continue;
      }
      break;
    }
    return node;
  }

  private parseUnary(): Ast {
    const t = this.peek();
    if (t.kind === "op" && (t.text === "+" || t.text === "-")) {
      this.take();
      const inner = this.parseUnary();
      return t.text === "-" ? { kind: "neg", arg: inner } : inner;
    }
    return this.parsePow();
  }

  private parsePow(): Ast {
    const base = this.parsePrimary();
    const t = this.peek();
    if (t.kind === "op" && t.text === "^") {
      this.take();
      const exp = this.parseUnary();
      return { kind: "bin", op: "^", left: base, right: exp };
    }
    return base;
  }

  private parsePrimary(): Ast {
    const t = this.peek();
    if (t.kind === "num") {
      this.take();
      return { kind: "num", value: parseNumber(t.text) };
    }
    if (t.kind === "var") {
      const lower = t.text.toLowerCase();
      if ((lower === "sqrt" || lower === "abs") && this.peekNext()?.kind === "lpar") {
        this.take();
        this.take();
        this.enter();
        const arg = this.parseAdd();
        this.leave();
        if (this.peek().kind !== "rpar") throw syntaxErr();
        this.take();
        return { kind: "func", name: lower, arg };
      }
      if (t.text.length !== 1) {
        throw new ProofError(
          "unsupported",
          `Unsupported identifier "${t.text}"; only single-letter variables and sqrt/abs are supported.`,
          `Identificador no admitido "${t.text}"; solo se admiten variables de una letra y sqrt/abs.`,
        );
      }
      this.take();
      return { kind: "var", name: t.text };
    }
    if (t.kind === "lpar") {
      this.take();
      this.enter();
      const inner = this.parseAdd();
      this.leave();
      if (this.peek().kind !== "rpar") throw syntaxErr();
      this.take();
      return inner;
    }
    throw syntaxErr();
  }
}

function parseAst(input: string): Ast {
  const trimmed = input.trim();
  if (trimmed.length === 0) throw syntaxErr();
  return new AstParser(tokenize(trimmed)).parse();
}

function bigintSqrt(n: bigint): bigint | null {
  if (n < 0n) return null;
  if (n === 0n) return 0n;
  let x = n;
  let y = (x + 1n) / 2n;
  while (y < x) {
    x = y;
    y = (x + n / x) / 2n;
  }
  return x * x === n ? x : null;
}

function rationalSqrt(r: Rational): Rational | null {
  if (r.n < 0n) return null;
  const sn = bigintSqrt(r.n);
  const sd = bigintSqrt(r.d);
  if (sn === null || sd === null) return null;
  return rat(sn, sd);
}

function sqrtUnsupportedErr(): ProofError {
  return new ProofError(
    "unsupported",
    "Only square roots of exact rational perfect squares are supported in proof identities.",
    "En las identidades solo se admiten raíces cuadradas exactas de cuadrados racionales perfectos.",
  );
}

function collectVars(ast: Ast, out: Set<string>): void {
  switch (ast.kind) {
    case "num":
      return;
    case "var":
      out.add(ast.name);
      return;
    case "func":
      collectVars(ast.arg, out);
      return;
    case "neg":
      collectVars(ast.arg, out);
      return;
    case "bin":
      collectVars(ast.left, out);
      collectVars(ast.right, out);
      return;
  }
}

function substituteVar(ast: Ast, name: string, replacement: Ast): Ast {
  switch (ast.kind) {
    case "num":
      return ast;
    case "var":
      return ast.name === name ? replacement : ast;
    case "func":
      return { kind: "func", name: ast.name, arg: substituteVar(ast.arg, name, replacement) };
    case "neg":
      return { kind: "neg", arg: substituteVar(ast.arg, name, replacement) };
    case "bin":
      return {
        kind: "bin",
        op: ast.op,
        left: substituteVar(ast.left, name, replacement),
        right: substituteVar(ast.right, name, replacement),
      };
  }
}

function evalConstAst(ast: Ast): Rational | null {
  switch (ast.kind) {
    case "num":
      return ast.value;
    case "var":
      return null;
    case "func": {
      const v = evalConstAst(ast.arg);
      if (v === null) return null;
      if (ast.name === "abs") return v.n < 0n ? ratNeg(v) : v;
      return rationalSqrt(v);
    }
    case "neg": {
      const v = evalConstAst(ast.arg);
      return v === null ? null : ratNeg(v);
    }
    case "bin": {
      const l = evalConstAst(ast.left);
      if (l === null) return null;
      if (ast.op === "^") {
        const e = evalConstAst(ast.right);
        if (e === null || !isInteger(e)) return null;
        try {
          if (e.n > BigInt(CALC_LIMITS.maxExponent) || e.n < -BigInt(CALC_LIMITS.maxExponent)) {
            throw limitErr(
              `Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`,
              `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`,
            );
          }
          return ratPowInt(l, e.n);
        } catch (err) {
          if (err instanceof ProofError) throw err;
          if (err instanceof Error && err.message === "DIV0") throw div0Err();
          if (err instanceof Error && err.message === "EXPLIMIT") {
            throw limitErr(
              `Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`,
              `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`,
            );
          }
          return null;
        }
      }
      const r = evalConstAst(ast.right);
      if (r === null) return null;
      try {
        if (ast.op === "+") return ratAdd(l, r);
        if (ast.op === "-") return ratSub(l, r);
        if (ast.op === "*") return ratMul(l, r);
        return ratDiv(l, r);
      } catch {
        throw div0Err();
      }
    }
  }
}

function constIntAst(ast: Ast): bigint | null {
  const v = evalConstAst(ast);
  if (v === null || !isInteger(v)) return null;
  return v.n;
}

function linearInVar(ast: Ast, varName: string): { a: bigint; b: bigint } | null {
  switch (ast.kind) {
    case "num":
      return isInteger(ast.value) ? { a: 0n, b: ast.value.n } : null;
    case "var":
      return ast.name === varName ? { a: 1n, b: 0n } : null;
    case "func": {
      const v = evalConstAst(ast);
      if (v === null || !isInteger(v)) return null;
      return { a: 0n, b: v.n };
    }
    case "neg": {
      const v = linearInVar(ast.arg, varName);
      return v === null ? null : { a: -v.a, b: -v.b };
    }
    case "bin": {
      if (ast.op === "+" || ast.op === "-") {
        const l = linearInVar(ast.left, varName);
        const r = linearInVar(ast.right, varName);
        if (l === null || r === null) return null;
        if (ast.op === "+") return { a: l.a + r.a, b: l.b + r.b };
        return { a: l.a - r.a, b: l.b - r.b };
      }
      if (ast.op === "*") {
        const l = linearInVar(ast.left, varName);
        const r = linearInVar(ast.right, varName);
        if (l === null || r === null) return null;
        if (l.a === 0n) return { a: l.b * r.a, b: l.b * r.b };
        if (r.a === 0n) return { a: r.b * l.a, b: r.b * l.b };
        return null;
      }
      if (ast.op === "/") {
        const l = linearInVar(ast.left, varName);
        const r = linearInVar(ast.right, varName);
        if (l === null || r === null || r.a !== 0n || r.b === 0n) return null;
        if (l.a % r.b !== 0n || l.b % r.b !== 0n) return null;
        return { a: l.a / r.b, b: l.b / r.b };
      }
      return null;
    }
  }
}

function evalAst(ast: Ast, env: ReadonlyMap<string, Rational>): Rational | null {
  switch (ast.kind) {
    case "num":
      return ast.value;
    case "var":
      return env.get(ast.name) ?? null;
    case "func": {
      const v = evalAst(ast.arg, env);
      if (v === null) return null;
      if (ast.name === "abs") return v.n < 0n ? ratNeg(v) : v;
      return rationalSqrt(v);
    }
    case "neg": {
      const v = evalAst(ast.arg, env);
      return v === null ? null : ratNeg(v);
    }
    case "bin": {
      const l = evalAst(ast.left, env);
      if (l === null) return null;
      if (ast.op === "^") {
        const e = evalAst(ast.right, env);
        if (e === null || !isInteger(e)) return null;
        try {
          return ratPowInt(l, e.n);
        } catch {
          return null;
        }
      }
      const r = evalAst(ast.right, env);
      if (r === null) return null;
      try {
        if (ast.op === "+") return ratAdd(l, r);
        if (ast.op === "-") return ratSub(l, r);
        if (ast.op === "*") return ratMul(l, r);
        return ratDiv(l, r);
      } catch {
        return null;
      }
    }
  }
}

function astToLatex(ast: Ast): string {
  switch (ast.kind) {
    case "num":
      return ratToLatex(ast.value);
    case "var":
      return ast.name;
    case "func":
      return ast.name === "sqrt"
        ? `\\sqrt{${astToLatex(ast.arg)}}`
        : `\\left|${astToLatex(ast.arg)}\\right|`;
    case "neg":
      return `-${astToLatex(ast.arg)}`;
    case "bin": {
      const l = astToLatex(ast.left);
      const r = astToLatex(ast.right);
      if (ast.op === "+") return `${l} + ${r}`;
      if (ast.op === "-") return `${l} - ${r}`;
      if (ast.op === "*") return `${l} \\cdot ${r}`;
      if (ast.op === "^") return `${l}^{${r}}`;
      return `\\frac{${l}}{${r}}`;
    }
  }
}

// ---- Multivariate polynomial arithmetic ----

interface PolyTerm {
  readonly exps: readonly number[];
  readonly c: Rational;
}

interface Poly {
  readonly vars: readonly string[];
  readonly terms: Map<string, PolyTerm>;
}

function expsKey(exps: readonly number[]): string {
  return exps.join(",");
}

function makePoly(vars: readonly string[], terms: Map<string, PolyTerm>): Poly {
  return { vars, terms };
}

function polyZero(vars: readonly string[]): Poly {
  return makePoly(vars, new Map());
}

function polyConst(vars: readonly string[], c: Rational): Poly {
  if (isZero(c)) return polyZero(vars);
  const exps = vars.map(() => 0);
  return makePoly(vars, new Map([[expsKey(exps), { exps, c }]]));
}

function polyVar(vars: readonly string[], name: string): Poly {
  const idx = vars.indexOf(name);
  if (idx < 0) throw new Error("unknown variable");
  const exps = vars.map((_, i) => (i === idx ? 1 : 0));
  return makePoly(vars, new Map([[expsKey(exps), { exps, c: RAT_ONE }]]));
}

function polyIsZero(a: Poly): boolean {
  return a.terms.size === 0;
}

function polyAdd(a: Poly, b: Poly, scaleB: Rational = RAT_ONE): Poly {
  const out = new Map<string, PolyTerm>(a.terms);
  for (const [key, term] of b.terms) {
    const scaled = ratMul(term.c, scaleB);
    const prev = out.get(key);
    if (prev) {
      const c = ratAdd(prev.c, scaled);
      if (isZero(c)) out.delete(key);
      else out.set(key, { exps: prev.exps, c });
    } else if (!isZero(scaled)) {
      out.set(key, { exps: term.exps, c: scaled });
    }
  }
  if (out.size > MAX_TERMS) {
    throw limitErr(
      `Polynomial term count exceeds limit (${MAX_TERMS}).`,
      `El número de términos del polinomio supera el límite (${MAX_TERMS}).`,
    );
  }
  return makePoly(a.vars, out);
}

function polySub(a: Poly, b: Poly): Poly {
  return polyAdd(a, b, rat(-1n, 1n));
}

function polyNeg(a: Poly): Poly {
  return polyAdd(polyZero(a.vars), a, rat(-1n, 1n));
}

function polyScale(a: Poly, c: Rational): Poly {
  if (isZero(c) || polyIsZero(a)) return polyZero(a.vars);
  const out = new Map<string, PolyTerm>();
  for (const [key, term] of a.terms) {
    out.set(key, { exps: term.exps, c: ratMul(term.c, c) });
  }
  return makePoly(a.vars, out);
}

function polyMul(a: Poly, b: Poly): Poly {
  if (polyIsZero(a) || polyIsZero(b)) return polyZero(a.vars);
  const out = new Map<string, PolyTerm>();
  for (const ta of a.terms.values()) {
    for (const tb of b.terms.values()) {
      const exps = ta.exps.map((v, i) => v + tb.exps[i]);
      const key = expsKey(exps);
      const coeff = ratMul(ta.c, tb.c);
      const prev = out.get(key);
      if (prev) {
        const c = ratAdd(prev.c, coeff);
        if (isZero(c)) out.delete(key);
        else out.set(key, { exps: prev.exps, c });
      } else if (!isZero(coeff)) {
        out.set(key, { exps, c: coeff });
        if (out.size > MAX_TERMS) {
          throw limitErr(
            `Polynomial term count exceeds limit (${MAX_TERMS}).`,
            `El número de términos del polinomio supera el límite (${MAX_TERMS}).`,
          );
        }
      }
    }
  }
  return makePoly(a.vars, out);
}

function polyDegree(a: Poly): number {
  let max = -1;
  for (const term of a.terms.values()) {
    let d = 0;
    for (const e of term.exps) d += e;
    if (d > max) max = d;
  }
  return max;
}

function polyPowInt(base: Poly, exp: number, maxDegree: number): Poly {
  if (exp < 0) throw new Error("negative poly exponent");
  if (exp === 0) return polyConst(base.vars, RAT_ONE);
  const deg = polyDegree(base);
  if (deg > 0 && deg * exp > maxDegree) {
    throw limitErr(
      `Polynomial degree exceeds limit (${maxDegree}).`,
      `El grado del polinomio supera el límite (${maxDegree}).`,
    );
  }
  let result = polyConst(base.vars, RAT_ONE);
  let cur = base;
  let e = exp;
  while (e > 0) {
    if (e & 1) result = polyMul(result, cur);
    e = Math.floor(e / 2);
    if (e > 0) cur = polyMul(cur, cur);
  }
  return result;
}

function polyEval(a: Poly, values: readonly Rational[]): Rational {
  let sum = RAT_ZERO;
  for (const term of a.terms.values()) {
    let prod = term.c;
    for (let i = 0; i < term.exps.length; i++) {
      const e = term.exps[i];
      if (e > 0) {
        try {
          prod = ratMul(prod, ratPowInt(values[i], BigInt(e)));
        } catch {
          throw div0Err();
        }
      }
    }
    sum = ratAdd(sum, prod);
  }
  return sum;
}

function sortedPolyTerms(a: Poly): PolyTerm[] {
  const terms = Array.from(a.terms.values());
  terms.sort((x, y) => {
    let dx = 0;
    let dy = 0;
    for (const e of x.exps) dx += e;
    for (const e of y.exps) dy += e;
    if (dx !== dy) return dy - dx;
    for (let i = 0; i < x.exps.length; i++) {
      if (x.exps[i] !== y.exps[i]) return y.exps[i] - x.exps[i];
    }
    return 0;
  });
  return terms;
}

function monoPlain(a: Poly, exps: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < a.vars.length; i++) {
    const e = exps[i];
    if (e > 0) parts.push(e === 1 ? a.vars[i] : `${a.vars[i]}^${e}`);
  }
  return parts.join("*");
}

function monoLatex(a: Poly, exps: readonly number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < a.vars.length; i++) {
    const e = exps[i];
    if (e > 0) parts.push(e === 1 ? a.vars[i] : `${a.vars[i]}^{${e}}`);
  }
  return parts.join("");
}

function polyToPlain(a: Poly): string {
  if (polyIsZero(a)) return "0";
  let out = "";
  for (const term of sortedPolyTerms(a)) {
    const neg = term.c.n < 0n;
    const abs = neg ? ratNeg(term.c) : term.c;
    const mono = monoPlain(a, term.exps);
    let body: string;
    if (mono.length === 0) {
      body = ratToPlainString(abs);
    } else if (ratEq(abs, RAT_ONE)) {
      body = mono;
    } else {
      const cs = ratToPlainString(abs);
      body = (cs.includes("/") ? `(${cs})` : cs) + "*" + mono;
    }
    if (out.length === 0) out = neg ? `-${body}` : body;
    else out += neg ? ` - ${body}` : ` + ${body}`;
  }
  return out;
}

function polyToLatex(a: Poly): string {
  if (polyIsZero(a)) return "0";
  let out = "";
  for (const term of sortedPolyTerms(a)) {
    const neg = term.c.n < 0n;
    const abs = neg ? ratNeg(term.c) : term.c;
    const mono = monoLatex(a, term.exps);
    let body: string;
    if (mono.length === 0) {
      body = ratToLatex(abs);
    } else if (ratEq(abs, RAT_ONE)) {
      body = mono;
    } else {
      body = `${ratToLatex(abs)}${mono}`;
    }
    if (out.length === 0) out = neg ? `-${body}` : body;
    else out += neg ? ` - ${body}` : ` + ${body}`;
  }
  return out;
}

// ---- Rational expressions ----

interface RatPoly {
  readonly num: Poly;
  readonly den: Poly;
}

function ratPolyConst(vars: readonly string[], c: Rational): RatPoly {
  return { num: polyConst(vars, c), den: polyConst(vars, RAT_ONE) };
}

function ratPolyFromPoly(a: Poly): RatPoly {
  return { num: a, den: polyConst(a.vars, RAT_ONE) };
}

function ratPolyNeg(a: RatPoly): RatPoly {
  return { num: polyNeg(a.num), den: a.den };
}

function ratPolyAdd(a: RatPoly, b: RatPoly): RatPoly {
  return {
    num: polyAdd(polyMul(a.num, b.den), polyMul(b.num, a.den)),
    den: polyMul(a.den, b.den),
  };
}

function ratPolySub(a: RatPoly, b: RatPoly): RatPoly {
  return ratPolyAdd(a, ratPolyNeg(b));
}

function ratPolyMul(a: RatPoly, b: RatPoly): RatPoly {
  return { num: polyMul(a.num, b.num), den: polyMul(a.den, b.den) };
}

function ratPolyInv(a: RatPoly): RatPoly {
  if (polyIsZero(a.num)) throw div0Err();
  return { num: a.den, den: a.num };
}

function ratPolyDiv(a: RatPoly, b: RatPoly): RatPoly {
  return ratPolyMul(a, ratPolyInv(b));
}

function ratPolyPow(a: RatPoly, exp: bigint): RatPoly {
  if (exp === 0n) return ratPolyConst(a.num.vars, RAT_ONE);
  const e = exp < 0n ? -exp : exp;
  if (e > BigInt(CALC_LIMITS.maxExponent)) {
    throw limitErr(
      `Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`,
      `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`,
    );
  }
  const maxDeg = CALC_LIMITS.maxPolyDegree;
  const numDeg = polyDegree(a.num);
  const denDeg = polyDegree(a.den);
  if ((numDeg > 0 && numDeg * Number(e) > maxDeg) || (denDeg > 0 && denDeg * Number(e) > maxDeg)) {
    throw limitErr(
      `Polynomial degree exceeds limit (${maxDeg}).`,
      `El grado del polinomio supera el límite (${maxDeg}).`,
    );
  }
  let result = ratPolyConst(a.num.vars, RAT_ONE);
  let cur = exp < 0n ? ratPolyInv(a) : a;
  let n = e;
  while (n > 0n) {
    if (n & 1n) result = ratPolyMul(result, cur);
    n = n >> 1n;
    if (n > 0n) cur = ratPolyMul(cur, cur);
  }
  return result;
}

function astToRatPoly(ast: Ast, vars: readonly string[]): RatPoly {
  switch (ast.kind) {
    case "num":
      return ratPolyConst(vars, ast.value);
    case "var":
      return ratPolyFromPoly(polyVar(vars, ast.name));
    case "func": {
      const v = evalConstAst(ast);
      if (v === null) throw sqrtUnsupportedErr();
      return ratPolyConst(vars, v);
    }
    case "neg":
      return ratPolyNeg(astToRatPoly(ast.arg, vars));
    case "bin": {
      if (ast.op === "^") {
        const exp = constIntAst(ast.right);
        if (exp === null) throw unsupportedErr();
        return ratPolyPow(astToRatPoly(ast.left, vars), exp);
      }
      const left = astToRatPoly(ast.left, vars);
      const right = astToRatPoly(ast.right, vars);
      if (ast.op === "+") return ratPolyAdd(left, right);
      if (ast.op === "-") return ratPolySub(left, right);
      if (ast.op === "*") return ratPolyMul(left, right);
      return ratPolyDiv(left, right);
    }
  }
}

function ratPolyEqual(a: RatPoly, b: RatPoly): boolean {
  const diff = polySub(polyMul(a.num, b.den), polyMul(b.num, a.den));
  return polyIsZero(diff);
}

function ratPolyToPlain(a: RatPoly): string {
  const n = polyToPlain(a.num);
  const d = polyToPlain(a.den);
  if (d === "1") return n;
  return `(${n})/(${d})`;
}

function ratPolyToLatex(a: RatPoly): string {
  const n = polyToLatex(a.num);
  const d = polyToLatex(a.den);
  if (d === "1") return n;
  return `\\frac{${n}}{${d}}`;
}

function assertDegreeLimit(a: RatPoly): void {
  const maxDeg = CALC_LIMITS.maxPolyDegree;
  if (polyDegree(a.num) > maxDeg || polyDegree(a.den) > maxDeg) {
    throw limitErr(
      `Polynomial degree exceeds limit (${maxDeg}).`,
      `El grado del polinomio supera el límite (${maxDeg}).`,
    );
  }
}

function evalRatPolyAt(a: RatPoly, values: readonly Rational[]): Rational | null {
  const den = polyEval(a.den, values);
  if (isZero(den)) return null;
  const num = polyEval(a.num, values);
  return ratDiv(num, den);
}

// ---- Counterexample search ----

interface Counterexample {
  readonly values: readonly Rational[];
  readonly left: Rational;
  readonly right: Rational;
}

function niceValues(k: number): Rational[] {
  const out: Rational[] = [RAT_ZERO, RAT_ONE, rat(-1n, 1n)];
  for (let i = 2; i <= k; i++) {
    out.push(rat(BigInt(i), 1n));
    out.push(rat(BigInt(-i), 1n));
  }
  return out;
}

function findCounterexample(left: RatPoly, right: RatPoly, nVars: number): Counterexample | null {
  if (nVars === 0) {
    const lv = evalRatPolyAt(left, []);
    const rv = evalRatPolyAt(right, []);
    if (lv !== null && rv !== null && !ratEq(lv, rv)) return { values: [], left: lv, right: rv };
    return null;
  }
  for (let k = 1; k <= MAX_COUNTEREXAMPLE_ABS; k++) {
    const choices = niceValues(k);
    const values: Rational[] = new Array<Rational>(nVars);
    const pick = (level: number): Counterexample | null => {
      if (level === nVars) {
        const lv = evalRatPolyAt(left, values);
        if (lv === null) return null;
        const rv = evalRatPolyAt(right, values);
        if (rv === null) return null;
        if (!ratEq(lv, rv)) return { values: values.slice(), left: lv, right: rv };
        return null;
      }
      for (const v of choices) {
        values[level] = v;
        const found = pick(level + 1);
        if (found) return found;
      }
      return null;
    };
    const found = pick(0);
    if (found) return found;
  }
  return null;
}

function assignmentFromValues(vars: readonly string[], values: readonly Rational[]): string {
  const parts: string[] = [];
  for (let i = 0; i < vars.length; i++) {
    parts.push(`${vars[i]} = ${ratToPlainString(values[i])}`);
  }
  return parts.join(", ");
}

// ---- Identity solving ----

function isRationalExpression(a: RatPoly): boolean {
  return polyDegree(a.den) > 0;
}

function splitEqualitySides(statement: string): string[] | null {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < statement.length; i++) {
    const ch = statement[i];
    if (ch === "(") depth++;
    else if (ch === ")") {
      depth--;
      if (depth < 0) return null;
    } else if (depth === 0 && (ch === "=" || ch === "≡")) {
      if (ch === "=" && statement[i - 1] === "!") return null;
      parts.push(statement.slice(start, i).trim());
      if (ch === "=" && statement[i + 1] === "=") i++;
      start = i + 1;
    }
  }
  if (depth !== 0) return null;
  parts.push(statement.slice(start).trim());
  if (parts.length < 2 || parts.some((part) => part.length === 0)) return null;
  return parts;
}

function containsNonConstFunc(ast: Ast): boolean {
  switch (ast.kind) {
    case "num":
    case "var":
      return false;
    case "func":
      return evalConstAst(ast.arg) === null || containsNonConstFunc(ast.arg);
    case "neg":
      return containsNonConstFunc(ast.arg);
    case "bin":
      return containsNonConstFunc(ast.left) || containsNonConstFunc(ast.right);
  }
}

function solveRadicalIdentity(
  raw: string,
  asts: readonly Ast[],
): CalcResult | null {
  const varSet = new Set<string>();
  for (const ast of asts) collectVars(ast, varSet);
  if (varSet.size > MAX_VARS) {
    throw limitErr(
      `Too many variables (max ${MAX_VARS}).`,
      `Demasiadas variables (máximo ${MAX_VARS}).`,
    );
  }
  const vars = Array.from(varSet).sort();
  const samples = [-3, -2, -1, 0, 1, 2, 3].map((n) => rat(BigInt(n), 1n));
  const method: Localized = {
    en: "Radical counterexample check",
    es: "Comprobación de contraejemplo con radicales",
  };
  let mismatch: { values: Rational[]; left: Rational; right: Rational } | null = null;
  const check = (index: number, values: Rational[]): void => {
    if (mismatch) return;
    if (index === vars.length) {
      const env = new Map<string, Rational>();
      vars.forEach((name, i) => env.set(name, values[i]));
      const lhs = evalAst(asts[0], env);
      const rhs = evalAst(asts[1], env);
      if (lhs !== null && rhs !== null && !ratEq(lhs, rhs)) {
        mismatch = { values: [...values], left: lhs, right: rhs };
      }
      return;
    }
    for (const sample of samples) {
      check(index + 1, [...values, sample]);
      if (mismatch) return;
    }
  };
  if (asts.length === 2) check(0, []);
  if (mismatch) {
    const found = mismatch as { values: Rational[]; left: Rational; right: Rational };
    const assignment = vars
      .map((name, i) => `${name} = ${ratToPlainString(found.values[i])}`)
      .join(", ");
    const counterexample: Localized = {
      en: `${assignment || "values"}: left = ${ratToPlainString(found.left)}, right = ${ratToPlainString(found.right)}.`,
      es: `${assignment || "valores"}: izquierdo = ${ratToPlainString(found.left)}, derecho = ${ratToPlainString(found.right)}.`,
    };
    const result: Localized = {
      en: `False: the radical identity fails with ${counterexample.en}`,
      es: `Falso: la identidad con radicales falla con ${counterexample.es}`,
    };
    return {
      ok: true,
      domain: "proof",
      query: raw,
      interpretation: {
        en: "Radical identity counterexample check: evaluating both sides at sample values.",
        es: "Comprobación de contraejemplo con radicales: se evalúan ambos lados con valores de muestra.",
      },
      result,
      steps: capSteps([
        {
          title: { en: "Counterexample", es: "Contraejemplo" },
          detail: counterexample,
        },
      ]),
      proof: { verdict: "false", method, counterexample },
      copyText: result.en,
    };
  }
  return {
    ok: true,
    domain: "proof",
    query: raw,
    interpretation: {
      en: "Radical identity check: no counterexample was found at the sampled values.",
      es: "Comprobación de identidad con radicales: no se encontró contraejemplo en los valores de muestra.",
    },
    result: {
      en: "Not proved within limits.",
      es: "No demostrado dentro de los límites.",
    },
    steps: capSteps([]),
    proof: { verdict: "unproved", method },
    copyText: "Not proved within limits.",
  };
}

function solveIdentity(statement: string, raw: string): CalcResult | null {
  const sides = splitEqualitySides(statement);
  if (!sides) return null;

  const asts = sides.map(parseAst);
  if (asts.some(containsNonConstFunc)) {
    return solveRadicalIdentity(raw, asts);
  }
  const varSet = new Set<string>();
  for (const ast of asts) collectVars(ast, varSet);
  if (varSet.size > MAX_VARS) {
    throw limitErr(
      `Too many variables (max ${MAX_VARS}).`,
      `Demasiadas variables (máximo ${MAX_VARS}).`,
    );
  }
  const vars = Array.from(varSet).sort();
  const polys = asts.map((ast) => astToRatPoly(ast, vars));
  for (const poly of polys) assertDegreeLimit(poly);

  const rational = polys.some(isRationalExpression);
  const plains = polys.map(ratPolyToPlain);
  const latexs = polys.map(ratPolyToLatex);
  const whereEn =
    vars.length > 0
      ? ` for all ${vars.join(", ")} where the denominators are nonzero`
      : " where the denominators are nonzero";
  const whereEs =
    vars.length > 0
      ? ` para todo ${vars.join(", ")} donde los denominadores sean distintos de cero`
      : " donde los denominadores sean distintos de cero";

  const interpretation: Localized = rational
    ? {
        en: `Rational identity check${whereEn}.`,
        es: `Comprobación de identidad racional${whereEs}.`,
      }
    : { en: "Polynomial identity check.", es: "Comprobación de identidad polinómica." };

  const expandSteps: CalcStep[] = [];
  if (sides.length === 2) {
    expandSteps.push(
      {
        title: { en: "Expand left-hand side", es: "Expandir el lado izquierdo" },
        detail: {
          en: `Left-hand side in canonical form: ${plains[0]}`,
          es: `Lado izquierdo en forma canónica: ${plains[0]}`,
        },
        latex: latexs[0],
      },
      {
        title: { en: "Expand right-hand side", es: "Expandir el lado derecho" },
        detail: {
          en: `Right-hand side in canonical form: ${plains[1]}`,
          es: `Lado derecho en forma canónica: ${plains[1]}`,
        },
        latex: latexs[1],
      },
    );
  } else {
    for (let i = 0; i < sides.length; i++) {
      expandSteps.push({
        title:
          i === 0
            ? { en: "Expand left-hand side", es: "Expandir el lado izquierdo" }
            : { en: `Expand side ${i + 1}`, es: `Expandir el lado ${i + 1}` },
        detail: {
          en: `Side ${i + 1} in canonical form: ${plains[i]}`,
          es: `Lado ${i + 1} en forma canónica: ${plains[i]}`,
        },
        latex: latexs[i],
      });
    }
  }

  let firstMismatch = -1;
  for (let i = 0; i < polys.length - 1; i++) {
    if (!ratPolyEqual(polys[i], polys[i + 1])) {
      firstMismatch = i;
      break;
    }
  }

  if (firstMismatch === -1) {
    const compareDetail: Localized = rational
      ? {
          en: `Cross-multiplying the denominators and subtracting gives 0, so the rational identity holds${whereEn}.`,
          es: `Al multiplicar en cruz los denominadores y restar se obtiene 0, así que la identidad racional se cumple${whereEs}.`,
        }
      : {
          en: "Subtracting each right-hand side from the left gives 0, so the identity holds for all values.",
          es: "Al restar cada lado derecho del izquierdo se obtiene 0, así que la identidad se cumple para todos los valores.",
        };
    const steps: CalcStep[] = [
      ...expandSteps,
      {
        title: { en: "Compare both sides", es: "Comparar ambos lados" },
        detail: compareDetail,
        latex: "0 = 0",
      },
    ];
    const method: Localized = rational
      ? { en: "Rational identity", es: "Identidad racional" }
      : { en: "Polynomial identity", es: "Identidad polinómica" };
    const result: Localized = rational
      ? {
          en: `Proved: both sides are identical${whereEn}.`,
          es: `Demostrado: ambos lados son idénticos${whereEs}.`,
        }
      : {
          en: "Proved: both sides are identical.",
          es: "Demostrado: ambos lados son idénticos.",
        };
    return {
      ok: true,
      domain: "proof",
      query: raw,
      interpretation,
      result,
      steps: capSteps(steps),
      proof: { verdict: "proved", method },
      copyText: `Proved: both sides are identical${whereEn}. (${plains.join(" = ")})`,
    };
  }

  const left = polys[firstMismatch];
  const right = polys[firstMismatch + 1];
  const cex = findCounterexample(left, right, vars.length);
  if (!cex) {
    return {
      ok: true,
      domain: "proof",
      query: raw,
      interpretation,
      result: {
        en: "Not proved within limits.",
        es: "No demostrado dentro de los límites.",
      },
      steps: capSteps(expandSteps),
      proof: {
        verdict: "unproved",
        method: rational
          ? { en: "Rational identity", es: "Identidad racional" }
          : { en: "Polynomial identity", es: "Identidad polinómica" },
      },
      copyText: "Not proved within limits.",
    };
  }

  const leftVal = ratToPlainString(cex.left);
  const rightVal = ratToPlainString(cex.right);
  const assign = assignmentFromValues(vars, cex.values);
  const pairNote =
    sides.length > 2
      ? {
          en: ` Between sides ${firstMismatch + 1} and ${firstMismatch + 2}:`,
          es: ` Entre los lados ${firstMismatch + 1} y ${firstMismatch + 2}:`,
        }
      : { en: "", es: "" };
  const cexDetail: Localized =
    vars.length > 0
      ? {
          en: `At ${assign}: left = ${leftVal}, right = ${rightVal}.`,
          es: `En ${assign}: izquierda = ${leftVal}, derecha = ${rightVal}.`,
        }
      : {
          en: `Left = ${leftVal}, right = ${rightVal}.`,
          es: `Izquierda = ${leftVal}, derecha = ${rightVal}.`,
        };
  const counterexample: Localized =
    vars.length > 0
      ? {
          en: `Does not hold for all values.${pairNote.en} Counterexample: ${assign}; left = ${leftVal}, right = ${rightVal}.`,
          es: `No se cumple para todos los valores.${pairNote.es} Contraejemplo: ${assign}; izquierda = ${leftVal}, derecha = ${rightVal}.`,
        }
      : {
          en: `The two sides are not equal${pairNote.en}: left = ${leftVal}, right = ${rightVal}.`,
          es: `Los dos lados no son iguales${pairNote.es}: izquierda = ${leftVal}, derecha = ${rightVal}.`,
        };
  const solveSuggestion: Localized | null =
    vars.length > 0
      ? {
          en: `If you want to find the values of ${vars.join(", ")} that satisfy it, use: solve ${statement}`,
          es: `Si quieres encontrar los valores de ${vars.join(", ")} que la satisfacen, usa: resuelve ${statement}`,
        }
      : null;
  const result: Localized = solveSuggestion
    ? {
        en: `False: the equality is not an identity (it does not hold for all values). ${solveSuggestion.en}`,
        es: `Falso: la igualdad no es una identidad (no se cumple para todos los valores). ${solveSuggestion.es}`,
      }
    : {
        en: "False: the equality is not an identity (it does not hold for all values).",
        es: "Falso: la igualdad no es una identidad (no se cumple para todos los valores).",
      };
  const steps: CalcStep[] = [
    ...expandSteps,
    {
      title: { en: "Counterexample", es: "Contraejemplo" },
      detail: cexDetail,
    },
  ];
  if (solveSuggestion) {
    steps.push({
      title: { en: "Solve the equation", es: "Resolver la ecuación" },
      detail: solveSuggestion,
    });
  }
  return {
    ok: true,
    domain: "proof",
    query: raw,
    interpretation,
    result,
    steps: capSteps(steps),
    proof: { verdict: "false", method: { en: "Counterexample", es: "Contraejemplo" }, counterexample },
    copyText: `False: ${counterexample.en}${solveSuggestion ? ` ${solveSuggestion.en}` : ""}`,
  };
}

// ---- Induction ----

type SumBase = { readonly kind: "rational"; readonly q: Rational } | { readonly kind: "symbolic"; readonly name: string };

interface PowerSumSpec {
  readonly kind: "power";
  readonly indexVar: string;
  readonly upperVar: string;
  readonly lower: number;
  readonly p: number;
  readonly closedAst: Ast;
  readonly closedText: string;
}

interface GeometricSumSpec {
  readonly kind: "geometric";
  readonly indexVar: string;
  readonly upperVar: string;
  readonly lower: number;
  readonly base: SumBase;
  readonly closedAst: Ast;
  readonly closedText: string;
}

type SumSpec = PowerSumSpec | GeometricSumSpec;

function looksLikeSumProof(statement: string): boolean {
  return /^(?:la\s+)?(?:suma\b|sum\b|sigma\b|sumatoria\b)/i.test(statement) || /^(?:Σ|∑)/.test(statement) || /^sum_/.test(statement);
}

function inferSummand(
  ast: Ast,
  indexHint: string | null,
): { kind: "power"; indexVar: string; p: number } | { kind: "geometric"; indexVar: string; base: SumBase } | null {
  if (ast.kind === "var") {
    if (indexHint && ast.name !== indexHint) return null;
    return { kind: "power", indexVar: ast.name, p: 1 };
  }
  if (ast.kind === "bin" && ast.op === "^") {
    if (ast.left.kind === "var") {
      const expInt = constIntAst(ast.right);
      if (expInt !== null) {
        if (expInt < 1n || expInt > BigInt(CALC_LIMITS.maxPolyDegree)) return null;
        if (indexHint && ast.left.name !== indexHint) return null;
        return { kind: "power", indexVar: ast.left.name, p: Number(expInt) };
      }
    }
    if (ast.right.kind === "var") {
      if (indexHint && ast.right.name !== indexHint) return null;
      const indexVar = ast.right.name;
      if (ast.left.kind === "var") {
        return {
          kind: "geometric",
          indexVar,
          base: { kind: "symbolic", name: ast.left.name },
        };
      }
      const baseVars = new Set<string>();
      collectVars(ast.left, baseVars);
      if (baseVars.has(indexVar)) return null;
      if (baseVars.size > 0) return null;
      const q = evalConstAst(ast.left);
      if (q === null || isZero(q)) return null;
      return { kind: "geometric", indexVar, base: { kind: "rational", q } };
    }
  }
  return null;
}

function parseSumStatement(statement: string): SumSpec | null {
  const eqIdx = statement.lastIndexOf("=");
  if (eqIdx < 0) return null;
  const lhs = statement.slice(0, eqIdx).trim();
  const rhs = statement.slice(eqIdx + 1).trim();
  if (lhs.length === 0 || rhs.length === 0) return null;

  let summandText: string | null = null;
  let lowerText: string | null = null;
  let upperText: string | null = null;
  let indexHint: string | null = null;

  const bracket = /^(?:sum|Σ|∑)_\{?\s*([A-Za-z])\s*=\s*(-?[0-9]+)\s*\}?\s*(?:\^\s*\{?\s*([A-Za-z])\s*\}?)?\s+(.+)$/i.exec(lhs);
  if (bracket) {
    indexHint = bracket[1];
    lowerText = bracket[2];
    upperText = bracket[3] ?? null;
    summandText = bracket[4];
  } else {
    const textual = /^(?:(?:la\s+)?(?:suma(?:\s+de)?|sum|sigma|sumatoria)\s+)(.+?)\s+(?:from|desde)\s+(-?[0-9]+)\s+(?:to|hasta|a)\s+([A-Za-z])\s*$/i.exec(lhs);
    if (textual) {
      summandText = textual[1];
      lowerText = textual[2];
      upperText = textual[3];
    } else {
      const noBounds = /^(?:(?:la\s+)?(?:suma(?:\s+de)?|sum|sigma|sumatoria)\s+)(.+)$/i.exec(lhs);
      if (noBounds) summandText = noBounds[1];
    }
  }
  if (summandText === null) return null;
  const summandAst = parseAst(summandText.trim());
  const inferred = inferSummand(summandAst, indexHint);
  if (!inferred) return null;
  const upperVar = upperText ?? "n";
  if (inferred.indexVar === upperVar) return null;
  let lower: number;
  if (lowerText !== null) {
    const n = Number(lowerText);
    if (!Number.isSafeInteger(n)) return null;
    lower = n;
  } else {
    lower = inferred.kind === "power" ? 1 : 0;
  }
  const closedAst = parseAst(rhs.trim());
  if (inferred.kind === "power") {
    return {
      kind: "power",
      indexVar: inferred.indexVar,
      upperVar,
      lower,
      p: inferred.p,
      closedAst,
      closedText: rhs.trim(),
    };
  }
  if (inferred.base.kind === "symbolic" && inferred.base.name === upperVar) return null;
  return {
    kind: "geometric",
    indexVar: inferred.indexVar,
    upperVar,
    lower,
    base: inferred.base,
    closedAst,
    closedText: rhs.trim(),
  };
}

function bigIntPow(base: bigint, exp: number): bigint {
  let result = 1n;
  let b = base;
  let e = exp;
  while (e > 0) {
    if (e & 1) result *= b;
    e = Math.floor(e / 2);
    if (e > 0) b *= b;
  }
  return result;
}

function sumPowerValue(lower: number, upper: number, p: number): Rational {
  if (upper < lower) return RAT_ZERO;
  let total = 0n;
  for (let k = lower; k <= upper; k++) {
    total += bigIntPow(BigInt(k), p);
  }
  return rat(total, 1n);
}

function sumGeomValue(q: Rational, lower: number, upper: number): Rational | null {
  if (upper < lower) return RAT_ZERO;
  let total = RAT_ZERO;
  for (let k = lower; k <= upper; k++) {
    try {
      total = ratAdd(total, ratPowInt(q, BigInt(k)));
    } catch {
      return null;
    }
  }
  return total;
}

function formatInductionBase(spec: SumSpec, baseLhs: Rational, baseRhs: Rational): CalcStep {
  const n = spec.lower;
  return {
    title: { en: "Base case", es: "Caso base" },
    detail: {
      en: `For n = ${n}: left-hand side = ${ratToPlainString(baseLhs)}, right-hand side = ${ratToPlainString(baseRhs)}.`,
      es: `Para n = ${n}: lado izquierdo = ${ratToPlainString(baseLhs)}, lado derecho = ${ratToPlainString(baseRhs)}.`,
    },
    latex: `${ratToLatex(baseLhs)} = ${ratToLatex(baseRhs)}`,
  };
}

function findPowerCounterexample(
  spec: PowerSumSpec,
  closedAt: (n: number) => Rational | null,
): { n: number; lhs: Rational; rhs: Rational } | null {
  for (let n = spec.lower; n <= spec.lower + 60; n++) {
    const rhs = closedAt(n);
    if (rhs === null) continue;
    const lhs = sumPowerValue(spec.lower, n, spec.p);
    if (!ratEq(lhs, rhs)) return { n, lhs, rhs };
  }
  return null;
}

function solvePowerInduction(spec: PowerSumSpec, raw: string): CalcResult {
  const vars = [spec.upperVar];
  const closed = astToRatPoly(spec.closedAst, vars);
  assertDegreeLimit(closed);

  const summandAtN1 = polyPowInt(
    polyAdd(polyVar(vars, spec.upperVar), polyConst(vars, RAT_ONE)),
    spec.p,
    CALC_LIMITS.maxPolyDegree,
  );
  const shiftedAst = substituteVar(
    spec.closedAst,
    spec.upperVar,
    { kind: "bin", op: "+", left: { kind: "var", name: spec.upperVar }, right: { kind: "num", value: RAT_ONE } },
  );
  const shifted = astToRatPoly(shiftedAst, vars);
  assertDegreeLimit(shifted);
  const rhs = ratPolyAdd(closed, ratPolyFromPoly(summandAtN1));
  const stepHolds = ratPolyEqual(shifted, rhs);

  const closedAt = (n: number): Rational | null => evalRatPolyAt(closed, [rat(BigInt(n), 1n)]);
  const baseVal = sumPowerValue(spec.lower, spec.lower, spec.p);
  const baseClosed = closedAt(spec.lower);
  const baseHolds = baseClosed !== null && ratEq(baseVal, baseClosed);

  if (baseHolds && stepHolds) {
    const summandLatex = spec.p === 1 ? spec.indexVar : `${spec.indexVar}^{${spec.p}}`;
    const closedLatex = ratPolyToLatex(closed);
    const closedPlain = ratPolyToPlain(closed);
    const shiftedLatex = ratPolyToLatex(shifted);
    const summandNextLatex = `(${spec.upperVar} + 1)^{${spec.p}}`;
    const steps: CalcStep[] = [
      formatInductionBase(spec, baseVal, baseClosed ?? RAT_ZERO),
      {
        title: { en: "Inductive hypothesis", es: "Hipótesis inductiva" },
        detail: {
          en: `Assume the formula holds for n: sum from k = ${spec.lower} to n of ${spec.indexVar}^${spec.p} = ${closedPlain}.`,
          es: `Supongamos que la fórmula se cumple para n: suma desde k = ${spec.lower} hasta n de ${spec.indexVar}^${spec.p} = ${closedPlain}.`,
        },
        latex: `\\sum_{k=${spec.lower}}^{${spec.upperVar}} ${summandLatex} = ${closedLatex}`,
      },
      {
        title: { en: "Inductive step", es: "Paso inductivo" },
        detail: {
          en: `Using the hypothesis, the sum for n+1 is ${closedPlain} + (n+1)^${spec.p}; subtracting the right-hand side for n+1 gives 0, so the polynomial identity holds for all n.`,
          es: `Usando la hipótesis, la suma para n+1 es ${closedPlain} + (n+1)^${spec.p}; al restar el lado derecho para n+1 se obtiene 0, así que la identidad polinómica se cumple para todo n.`,
        },
        latex: `\\sum_{k=${spec.lower}}^{${spec.upperVar}+1} ${summandLatex} = ${closedLatex} + ${summandNextLatex} = ${shiftedLatex}`,
      },
    ];
    return {
      ok: true,
      domain: "proof",
      query: raw,
      interpretation: {
        en: `Induction for the sum of ${spec.indexVar}^${spec.p} from k = ${spec.lower} to n.`,
        es: `Inducción para la suma de ${spec.indexVar}^${spec.p} desde k = ${spec.lower} hasta n.`,
      },
      result: {
        en: `Proved: the formula holds for all n ≥ ${spec.lower}.`,
        es: `Demostrado: la fórmula se cumple para todo n ≥ ${spec.lower}.`,
      },
      steps: capSteps(steps),
      proof: { verdict: "proved", method: { en: "Induction", es: "Inducción" } },
      copyText: `Proved by induction: sum from k=${spec.lower} to n of ${spec.indexVar}^${spec.p} = ${closedPlain}.`,
    };
  }

  const cex = findPowerCounterexample(spec, closedAt);
  if (!cex) {
    return {
      ok: true,
      domain: "proof",
      query: raw,
      interpretation: {
        en: `Induction for the sum of ${spec.indexVar}^${spec.p} from k = ${spec.lower} to n.`,
        es: `Inducción para la suma de ${spec.indexVar}^${spec.p} desde k = ${spec.lower} hasta n.`,
      },
      result: { en: "Not proved within limits.", es: "No demostrado dentro de los límites." },
      steps: capSteps([]),
      proof: { verdict: "unproved", method: { en: "Induction", es: "Inducción" } },
      copyText: "Not proved within limits.",
    };
  }

  const lhsStr = ratToPlainString(cex.lhs);
  const rhsStr = ratToPlainString(cex.rhs);
  const counterexample: Localized = {
    en: `Fails at n = ${cex.n}: sum = ${lhsStr}, closed form = ${rhsStr}.`,
    es: `Falla en n = ${cex.n}: suma = ${lhsStr}, forma cerrada = ${rhsStr}.`,
  };
  const steps: CalcStep[] = [
    {
      title: { en: "Counterexample", es: "Contraejemplo" },
      detail: counterexample,
    },
  ];
  return {
    ok: true,
    domain: "proof",
    query: raw,
    interpretation: {
      en: `Induction for the sum of ${spec.indexVar}^${spec.p} from k = ${spec.lower} to n.`,
      es: `Inducción para la suma de ${spec.indexVar}^${spec.p} desde k = ${spec.lower} hasta n.`,
    },
    result: {
      en: `False: the closed form fails at n = ${cex.n}.`,
      es: `Falso: la forma cerrada falla en n = ${cex.n}.`,
    },
    steps: capSteps(steps),
    proof: { verdict: "false", method: { en: "Induction", es: "Inducción" }, counterexample },
    copyText: `False: ${counterexample.en}`,
  };
}

// ---- Geometric induction ----

interface ExpPoly {
  readonly vars: readonly string[];
  readonly terms: Map<number, Poly>;
}

interface RatOverT {
  readonly num: ExpPoly;
  readonly den: ExpPoly;
}

function expPolyZero(vars: readonly string[]): ExpPoly {
  return { vars, terms: new Map() };
}

function expPolyFromPoly(a: Poly, tExp: number): ExpPoly {
  const terms = new Map<number, Poly>();
  if (!polyIsZero(a)) terms.set(tExp, a);
  return { vars: a.vars, terms };
}

function expPolyIsZero(a: ExpPoly): boolean {
  for (const p of a.terms.values()) {
    if (!polyIsZero(p)) return false;
  }
  return true;
}

function expPolyAdd(a: ExpPoly, b: ExpPoly, scaleB: Rational = RAT_ONE): ExpPoly {
  const out = new Map<number, Poly>();
  for (const [k, p] of a.terms) {
    if (!polyIsZero(p)) out.set(k, p);
  }
  for (const [k, p] of b.terms) {
    if (polyIsZero(p)) continue;
    const scaled = polyScale(p, scaleB);
    const prev = out.get(k);
    if (prev) {
      const sum = polyAdd(prev, scaled);
      if (polyIsZero(sum)) out.delete(k);
      else out.set(k, sum);
    } else if (!polyIsZero(scaled)) {
      out.set(k, scaled);
    }
  }
  if (out.size > MAX_T_TERMS) {
    throw limitErr(
      `Expression term count exceeds limit (${MAX_T_TERMS}).`,
      `El número de términos de la expresión supera el límite (${MAX_T_TERMS}).`,
    );
  }
  return { vars: a.vars, terms: out };
}

function expPolyNeg(a: ExpPoly): ExpPoly {
  return expPolyAdd(expPolyZero(a.vars), a, rat(-1n, 1n));
}

function expPolySub(a: ExpPoly, b: ExpPoly): ExpPoly {
  return expPolyAdd(a, b, rat(-1n, 1n));
}

function expPolyMul(a: ExpPoly, b: ExpPoly): ExpPoly {
  if (expPolyIsZero(a) || expPolyIsZero(b)) return expPolyZero(a.vars);
  const out = new Map<number, Poly>();
  for (const [ka, pa] of a.terms) {
    if (polyIsZero(pa)) continue;
    for (const [kb, pb] of b.terms) {
      if (polyIsZero(pb)) continue;
      const key = ka + kb;
      const prod = polyMul(pa, pb);
      const prev = out.get(key);
      if (prev) {
        const sum = polyAdd(prev, prod);
        if (polyIsZero(sum)) out.delete(key);
        else out.set(key, sum);
      } else if (!polyIsZero(prod)) {
        out.set(key, prod);
        if (out.size > MAX_T_TERMS) {
          throw limitErr(
            `Expression term count exceeds limit (${MAX_T_TERMS}).`,
            `El número de términos de la expresión supera el límite (${MAX_T_TERMS}).`,
          );
        }
      }
    }
  }
  return { vars: a.vars, terms: out };
}

function ratOverTConst(vars: readonly string[], c: Rational): RatOverT {
  const one = expPolyFromPoly(polyConst(vars, RAT_ONE), 0);
  return { num: expPolyFromPoly(polyConst(vars, c), 0), den: one };
}

function ratOverTNeg(a: RatOverT): RatOverT {
  return { num: expPolyNeg(a.num), den: a.den };
}

function ratOverTAdd(a: RatOverT, b: RatOverT): RatOverT {
  return {
    num: expPolyAdd(expPolyMul(a.num, b.den), expPolyMul(b.num, a.den)),
    den: expPolyMul(a.den, b.den),
  };
}

function ratOverTSub(a: RatOverT, b: RatOverT): RatOverT {
  return ratOverTAdd(a, ratOverTNeg(b));
}

function ratOverTMul(a: RatOverT, b: RatOverT): RatOverT {
  return { num: expPolyMul(a.num, b.num), den: expPolyMul(a.den, b.den) };
}

function ratOverTInv(a: RatOverT): RatOverT {
  if (expPolyIsZero(a.num)) throw div0Err();
  return { num: a.den, den: a.num };
}

function ratOverTDiv(a: RatOverT, b: RatOverT): RatOverT {
  return ratOverTMul(a, ratOverTInv(b));
}

function ratOverTPow(a: RatOverT, exp: bigint): RatOverT {
  if (exp === 0n) return ratOverTConst(a.num.vars, RAT_ONE);
  const e = exp < 0n ? -exp : exp;
  if (e > BigInt(CALC_LIMITS.maxExponent)) {
    throw limitErr(
      `Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`,
      `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`,
    );
  }
  let result = ratOverTConst(a.num.vars, RAT_ONE);
  let cur = exp < 0n ? ratOverTInv(a) : a;
  let n = e;
  while (n > 0n) {
    if (n & 1n) result = ratOverTMul(result, cur);
    n = n >> 1n;
    if (n > 0n) cur = ratOverTMul(cur, cur);
  }
  return result;
}

function ratOverTEqual(a: RatOverT, b: RatOverT): boolean {
  const diff = expPolySub(
    expPolyMul(a.num, b.den),
    expPolyMul(b.num, a.den),
  );
  return expPolyIsZero(diff);
}

interface GeomCtx {
  readonly indexVar: string;
  readonly upperVar: string;
  readonly base: SumBase;
  readonly coeffVars: readonly string[];
  readonly baseIndex: number;
  readonly upperIndex: number;
}

function ratioBaseScale(baseQ: Rational, ratioQ: Rational): bigint | null {
  if (ratEq(baseQ, ratioQ)) return 1n;
  for (let k = 1n; k <= 6n; k++) {
    if (ratEq(ratPowInt(ratioQ, k), baseQ)) return k;
    if (ratEq(ratPowInt(ratioQ, -k), baseQ)) return -k;
  }
  return null;
}

function baseValuePower(ctx: GeomCtx, b: bigint): Poly {
  if (ctx.base.kind === "rational") {
    let qp: Rational;
    try {
      qp = ratPowInt(ctx.base.q, b);
    } catch (err) {
      if (err instanceof Error && err.message === "EXPLIMIT") {
        throw limitErr(
          `Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`,
          `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`,
        );
      }
      throw div0Err();
    }
    return polyConst(ctx.coeffVars, qp);
  }
  if (b < 0n) throw unsupportedErr();
  if (b > BigInt(CALC_LIMITS.maxPolyDegree)) {
    throw limitErr(
      `Polynomial degree exceeds limit (${CALC_LIMITS.maxPolyDegree}).`,
      `El grado del polinomio supera el límite (${CALC_LIMITS.maxPolyDegree}).`,
    );
  }
  const bNum = Number(b);
  if (bNum === 0) return polyConst(ctx.coeffVars, RAT_ONE);
  const basePoly = polyVar(ctx.coeffVars, ctx.base.name);
  return polyPowInt(basePoly, bNum, CALC_LIMITS.maxPolyDegree);
}

function basePowerExpr(ctx: GeomCtx, a: bigint, b: bigint): ExpPoly {
  if (a > 64n || a < -64n || b > 64n || b < -64n) {
    throw limitErr(
      `Exponent exceeds limit (${CALC_LIMITS.maxExponent}).`,
      `El exponente supera el límite (${CALC_LIMITS.maxExponent}).`,
    );
  }
  const coeff = baseValuePower(ctx, b);
  if (ctx.base.kind === "rational" && ratEq(ctx.base.q, RAT_ONE)) {
    return expPolyFromPoly(coeff, 0);
  }
  return expPolyFromPoly(coeff, Number(a));
}

function matchesRatioBase(ast: Ast, ctx: GeomCtx): bigint | null {
  if (ctx.base.kind === "rational") {
    const v = evalConstAst(ast);
    if (v === null) return null;
    return ratioBaseScale(v, ctx.base.q);
  }
  return ast.kind === "var" && ast.name === ctx.base.name ? 1n : null;
}

function normalizeGeomAst(ast: Ast, ctx: GeomCtx): RatOverT {
  switch (ast.kind) {
    case "num":
      return ratOverTConst(ctx.coeffVars, ast.value);
    case "var": {
      const idx = ctx.coeffVars.indexOf(ast.name);
      if (idx < 0) throw unsupportedErr();
      return {
        num: expPolyFromPoly(polyVar(ctx.coeffVars, ast.name), 0),
        den: expPolyFromPoly(polyConst(ctx.coeffVars, RAT_ONE), 0),
      };
    }
    case "func": {
      const v = evalConstAst(ast);
      if (v === null) throw sqrtUnsupportedErr();
      return ratOverTConst(ctx.coeffVars, v);
    }
    case "neg":
      return ratOverTNeg(normalizeGeomAst(ast.arg, ctx));
    case "bin": {
      if (ast.op === "^") {
        const scale = matchesRatioBase(ast.left, ctx);
        if (scale !== null) {
          const lin = linearInVar(ast.right, ctx.upperVar);
          if (lin !== null) {
            const a = lin.a * scale;
            const b = lin.b * scale;
            const monomial = basePowerExpr(ctx, a, b);
            const den = expPolyFromPoly(polyConst(ctx.coeffVars, RAT_ONE), 0);
            return { num: monomial, den };
          }
        }
        const exp = constIntAst(ast.right);
        if (exp === null) throw unsupportedErr();
        return ratOverTPow(normalizeGeomAst(ast.left, ctx), exp);
      }
      const left = normalizeGeomAst(ast.left, ctx);
      const right = normalizeGeomAst(ast.right, ctx);
      if (ast.op === "+") return ratOverTAdd(left, right);
      if (ast.op === "-") return ratOverTSub(left, right);
      if (ast.op === "*") return ratOverTMul(left, right);
      return ratOverTDiv(left, right);
    }
  }
}

function geometricCounterexample(
  spec: GeometricSumSpec,
  ctx: GeomCtx,
  closedAst: Ast,
): { n: number; baseVal: Rational; lhs: Rational; rhs: Rational } | null {
  const baseCandidates: Rational[] =
    spec.base.kind === "rational"
      ? [spec.base.q]
      : [rat(2n, 1n), rat(3n, 1n), rat(1n, 2n), rat(3n, 2n), rat(-1n, 1n), rat(1n, 3n)];
  for (let n = spec.lower; n <= spec.lower + 60; n++) {
    for (const q of baseCandidates) {
      const env = new Map<string, Rational>();
      env.set(spec.upperVar, rat(BigInt(n), 1n));
      if (spec.base.kind === "symbolic") env.set(spec.base.name, q);
      const rhs = evalAst(closedAst, env);
      if (rhs === null) continue;
      const lhs = sumGeomValue(q, spec.lower, n);
      if (lhs === null) continue;
      if (!ratEq(lhs, rhs)) return { n, baseVal: q, lhs, rhs };
    }
  }
  return null;
}

function solveGeometricInduction(spec: GeometricSumSpec, raw: string): CalcResult {
  const vars = new Set<string>();
  collectVars(spec.closedAst, vars);
  if (vars.size > MAX_VARS) {
    throw limitErr(
      `Too many variables (max ${MAX_VARS}).`,
      `Demasiadas variables (máximo ${MAX_VARS}).`,
    );
  }
  const allowed = new Set<string>([spec.upperVar]);
  if (spec.base.kind === "symbolic") allowed.add(spec.base.name);
  for (const name of vars) {
    if (!allowed.has(name)) throw unsupportedErr();
  }
  const coeffVars: readonly string[] =
    spec.base.kind === "symbolic" ? [spec.base.name, spec.upperVar] : [spec.upperVar];
  const ctx: GeomCtx = {
    indexVar: spec.indexVar,
    upperVar: spec.upperVar,
    base: spec.base,
    coeffVars,
    baseIndex: spec.base.kind === "symbolic" ? coeffVars.indexOf(spec.base.name) : -1,
    upperIndex: coeffVars.indexOf(spec.upperVar),
  };

  const closed = normalizeGeomAst(spec.closedAst, ctx);
  if (expPolyIsZero(closed.den)) throw div0Err();

  const shiftedAst = substituteVar(
    spec.closedAst,
    spec.upperVar,
    { kind: "bin", op: "+", left: { kind: "var", name: spec.upperVar }, right: { kind: "num", value: RAT_ONE } },
  );
  const shifted = normalizeGeomAst(shiftedAst, ctx);
  if (expPolyIsZero(shifted.den)) throw div0Err();

  const lowerConst = { kind: "num", value: rat(BigInt(spec.lower), 1n) } as const;
  const closedAtBaseAst = substituteVar(spec.closedAst, spec.upperVar, lowerConst);
  const closedAtBase = normalizeGeomAst(closedAtBaseAst, ctx);
  if (expPolyIsZero(closedAtBase.den)) throw div0Err();

  const expectedBaseNum = basePowerExpr(ctx, 0n, BigInt(spec.lower));
  const expectedBase: RatOverT = {
    num: expectedBaseNum,
    den: expPolyFromPoly(polyConst(coeffVars, RAT_ONE), 0),
  };
  const baseHolds = ratOverTEqual(closedAtBase, expectedBase);

  const nextTerm = basePowerExpr(ctx, 1n, 1n);
  const nextTermRT: RatOverT = {
    num: nextTerm,
    den: expPolyFromPoly(polyConst(coeffVars, RAT_ONE), 0),
  };
  const rhs = ratOverTAdd(closed, nextTermRT);
  const stepHolds = ratOverTEqual(shifted, rhs);

  const basePlain = spec.base.kind === "rational" ? ratToPlainString(spec.base.q) : spec.base.name;
  const baseDisplay = spec.base.kind === "rational" && spec.base.q.d !== 1n ? `(${basePlain})` : basePlain;
  const indexVar = spec.indexVar;
  const numericBaseIsOne = spec.base.kind === "rational" && ratEq(spec.base.q, RAT_ONE);

  if (baseHolds && stepHolds) {
    const closedLatex = astToLatex(spec.closedAst);
    const closedPlain = spec.closedText;
    const baseVal = sumGeomValue(
      spec.base.kind === "rational" ? spec.base.q : rat(2n, 1n),
      spec.lower,
      spec.lower,
    );
    const baseRhsVal = baseVal ?? RAT_ZERO;
    const conditionStep: CalcStep = {
      title: { en: "Condition", es: "Condición" },
      detail: {
        en: `The ratio must satisfy ${baseDisplay} ≠ 1; otherwise the closed form has denominator 0.`,
        es: `La razón debe cumplir ${baseDisplay} ≠ 1; de lo contrario la forma cerrada tiene denominador 0.`,
      },
      latex: `${baseDisplay} \\neq 1`,
    };
    const steps: CalcStep[] = [
      ...(numericBaseIsOne ? [] : [conditionStep]),
      {
        title: { en: "Base case", es: "Caso base" },
        detail: {
          en: spec.base.kind === "symbolic"
            ? `For n = ${spec.lower}: both sides reduce to the same expression in ${spec.base.name} (checking n = ${spec.lower} gives ${ratToPlainString(baseRhsVal)} for ${spec.base.name} = 2).`
            : `For n = ${spec.lower}: left-hand side = ${ratToPlainString(baseRhsVal)}, right-hand side = ${ratToPlainString(baseRhsVal)}.`,
          es: spec.base.kind === "symbolic"
            ? `Para n = ${spec.lower}: ambos lados se reducen a la misma expresión en ${spec.base.name} (con n = ${spec.lower} da ${ratToPlainString(baseRhsVal)} para ${spec.base.name} = 2).`
            : `Para n = ${spec.lower}: lado izquierdo = ${ratToPlainString(baseRhsVal)}, lado derecho = ${ratToPlainString(baseRhsVal)}.`,
        },
        latex: `${ratToLatex(baseRhsVal)} = ${ratToLatex(baseRhsVal)}`,
      },
      {
        title: { en: "Inductive hypothesis", es: "Hipótesis inductiva" },
        detail: {
          en: `Assume the formula holds for n: sum from k = ${spec.lower} to n of ${baseDisplay}^${indexVar} = ${closedPlain}.`,
          es: `Supongamos que la fórmula se cumple para n: suma desde k = ${spec.lower} hasta n de ${baseDisplay}^${indexVar} = ${closedPlain}.`,
        },
        latex: `\\sum_{k=${spec.lower}}^{${spec.upperVar}} ${baseDisplay}^{${indexVar}} = ${closedLatex}`,
      },
      {
        title: { en: "Inductive step", es: "Paso inductivo" },
        detail: {
          en: `Using the hypothesis, the sum for n+1 is the closed form for n plus ${baseDisplay}^(n+1). Treating ${spec.base.kind === "symbolic" ? spec.base.name : baseDisplay}^n as a formal symbol, the difference from the closed form for n+1 simplifies to 0.`,
          es: `Usando la hipótesis, la suma para n+1 es la forma cerrada para n más ${baseDisplay}^(n+1). Tratando ${spec.base.kind === "symbolic" ? spec.base.name : baseDisplay}^n como símbolo formal, la diferencia con la forma cerrada para n+1 se simplifica a 0.`,
        },
        latex: `\\sum_{k=${spec.lower}}^{${spec.upperVar}+1} ${baseDisplay}^{${indexVar}} = ${closedLatex} + ${baseDisplay}^{${spec.upperVar}+1} = ${closedLatex}\\big|_{${spec.upperVar}\\to ${spec.upperVar}+1}`,
      },
    ];
    return {
      ok: true,
      domain: "proof",
      query: raw,
      interpretation: {
        en: numericBaseIsOne
          ? `Induction for the constant sum of ${baseDisplay}^${indexVar} from k = ${spec.lower} to n.`
          : `Induction for the geometric sum of ${baseDisplay}^${indexVar} from k = ${spec.lower} to n, with ratio ${baseDisplay} ≠ 1.`,
        es: numericBaseIsOne
          ? `Inducción para la suma constante de ${baseDisplay}^${indexVar} desde k = ${spec.lower} hasta n.`
          : `Inducción para la suma geométrica de ${baseDisplay}^${indexVar} desde k = ${spec.lower} hasta n, con razón ${baseDisplay} ≠ 1.`,
      },
      result: {
        en: numericBaseIsOne
          ? `Proved: the formula holds for all n ≥ ${spec.lower}.`
          : `Proved: the formula holds for all n ≥ ${spec.lower} and ratio ${baseDisplay} ≠ 1.`,
        es: numericBaseIsOne
          ? `Demostrado: la fórmula se cumple para todo n ≥ ${spec.lower}.`
          : `Demostrado: la fórmula se cumple para todo n ≥ ${spec.lower} y razón ${baseDisplay} ≠ 1.`,
      },
      steps: capSteps(steps),
      proof: { verdict: "proved", method: { en: "Induction", es: "Inducción" } },
      copyText: `Proved by induction: sum from k=${spec.lower} to n of ${baseDisplay}^${indexVar} = ${closedPlain}.`,
    };
  }

  const cex = geometricCounterexample(spec, ctx, spec.closedAst);
  if (!cex) {
    return {
      ok: true,
      domain: "proof",
      query: raw,
      interpretation: {
        en: `Induction for the geometric sum of ${baseDisplay}^${indexVar} from k = ${spec.lower} to n.`,
        es: `Inducción para la suma geométrica de ${baseDisplay}^${indexVar} desde k = ${spec.lower} hasta n.`,
      },
      result: { en: "Not proved within limits.", es: "No demostrado dentro de los límites." },
      steps: capSteps([]),
      proof: { verdict: "unproved", method: { en: "Induction", es: "Inducción" } },
      copyText: "Not proved within limits.",
    };
  }

  const lhsStr = ratToPlainString(cex.lhs);
  const rhsStr = ratToPlainString(cex.rhs);
  const baseTag = spec.base.kind === "symbolic"
    ? ` with ${spec.base.name} = ${ratToPlainString(cex.baseVal)}`
    : "";
  const counterexample: Localized = {
    en: `Fails at n = ${cex.n}${baseTag}: sum = ${lhsStr}, closed form = ${rhsStr}.`,
    es: `Falla en n = ${cex.n}${baseTag}: suma = ${lhsStr}, forma cerrada = ${rhsStr}.`,
  };
  const steps: CalcStep[] = [
    {
      title: { en: "Counterexample", es: "Contraejemplo" },
      detail: counterexample,
    },
  ];
  return {
    ok: true,
    domain: "proof",
    query: raw,
    interpretation: {
      en: `Induction for the geometric sum of ${baseDisplay}^${indexVar} from k = ${spec.lower} to n.`,
      es: `Inducción para la suma geométrica de ${baseDisplay}^${indexVar} desde k = ${spec.lower} hasta n.`,
    },
    result: {
      en: `False: the closed form fails at n = ${cex.n}.`,
      es: `Falso: la forma cerrada falla en n = ${cex.n}.`,
    },
    steps: capSteps(steps),
    proof: { verdict: "false", method: { en: "Induction", es: "Inducción" }, counterexample },
    copyText: `False: ${counterexample.en}`,
  };
}

function solveInduction(spec: SumSpec, raw: string): CalcResult {
  if (spec.kind === "power") return solvePowerInduction(spec, raw);
  return solveGeometricInduction(spec, raw);
}

// ---- Scope guard ----

function isOutOfScope(statement: string): boolean {
  if (/[|†ωΩ]/.test(statement)) return true;
  return /\b(?:trit|trits|t9|ternary|ternario|ternaria|ternarios|ternarias|qutrit|qutrits|qudit|qudits|ldi|halt|add|sub|cpu|register|registro|registros|balanced|balanceado|balanceada|neg|min|max|h3|x3|z3|omega|unitary|unitaria|unitario|matrix|matriz|matrices|circuit|circuito|compuerta|gate)\b/i.test(statement) || /\br\d+\b/i.test(statement);
}

const PROOF_TRIGGER = /^(?:demuestra\s+que|demuestra|demostrar\s+que|demostrar|prueba\s+que|prueba|prove\s+that|prove|show\s+that|verify\s+that|verify|verifica\s+que|verifica)\b[\s:]*/i;

export function solveProofAlgebra(statement: string, raw: string): CalcResult | null {
  const normalized = normalizeQuery(statement).trim();
  const text = normalized.replace(PROOF_TRIGGER, "").trim();
  if (text.length === 0) return null;
  if (isOutOfScope(text)) return null;
  try {
    const parts = splitProofConjunction(text);
    if (parts) {
      const results = parts.map((part) => solveProofAlgebra(part, raw));
      if (results.some((result) => result === null)) return null;
      return combineProofConjunction(raw, parts, results as CalcResult[]);
    }
    if (looksLikeSumProof(text)) {
      const spec = parseSumStatement(text);
      if (!spec) return null;
      return solveInduction(spec, raw);
    }
    if (!text.includes("=")) return null;
    return solveIdentity(text, raw);
  } catch (err) {
    if (err instanceof ProofError) {
      if (err.kind === "limit") return calcError(raw, "limit", err.detail);
      if (err.kind === "div0") return calcError(raw, "division-by-zero", err.detail);
      if (err.kind === "unsupported") return calcError(raw, "unsupported", err.detail);
      return calcError(raw, "syntax", err.detail);
    }
    return null;
  }
}
