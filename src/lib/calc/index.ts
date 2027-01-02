import { CALC_LIMITS, calcError, type CalcDomain, type CalcOptions, type CalcResult, type Localized } from "./types";
import { normalizeQuery } from "./normalize";
import { solveCpu } from "./cpu";
import { solveQutrit } from "./qutrit";
import { solveTernary } from "./ternary";
import { solveAlgebra } from "./algebra";
import { solveProof } from "./proof";
import { solveFunctions } from "./functions";
import { solveTrig } from "./trig";
import { solveCalculus } from "./calculus";
import { solveConics } from "./conics";
import { solveGeometry } from "./geometry";
import { solvePlot } from "./plot";
import { solveSeries } from "./series";
import { translateNaturalLanguage, type NlResult } from "./nl";

export * from "./types";
export { normalizeQuery } from "./normalize";

const HISTORY_KEY = "axiom-calc-history";

const HINT: Localized = {
  en: "Try: 2 + 3 * 4, solve 2x + 3 = 7, -5 to balanced ternary, 1T0 + 11, H3|0>, 55 to t9, explain LDI, prove (x+1)^2 = x^2+2x+1, or run an Axiom-T9 snippet.",
  es: "Prueba: 2 + 3 * 4, solve 2x + 3 = 7, -5 a ternario balanceado, 1T0 + 11, H3|0>, 55 a t9, explain LDI, demuestra que (x+1)^2 = x^2+2x+1, o ejecuta un fragmento Axiom-T9.",
};

export const CALC_EXAMPLES: readonly { domain: CalcDomain; query: string; label: Localized }[] = [
  { domain: "arithmetic", query: "2 + 3 * 4", label: { en: "Order of operations", es: "Orden de operaciones" } },
  { domain: "arithmetic", query: "(1/3) + 1/6", label: { en: "Exact fractions", es: "Fracciones exactas" } },
  { domain: "arithmetic", query: "2^10", label: { en: "Power", es: "Potencia" } },
  { domain: "algebra", query: "solve 2x + 3 = 7", label: { en: "Linear equation", es: "Ecuación lineal" } },
  { domain: "algebra", query: "resolver x^2 - 5x + 6 = 0", label: { en: "Quadratic equation", es: "Ecuación cuadrática" } },
  { domain: "algebra", query: "simplify (x+1)^2", label: { en: "Simplify polynomial", es: "Simplificar polinomio" } },
  { domain: "ternary", query: "-5 to balanced ternary", label: { en: "Decimal to balanced ternary", es: "Decimal a ternario balanceado" } },
  { domain: "ternary", query: "1T0 to decimal", label: { en: "Balanced ternary to decimal", es: "Ternario balanceado a decimal" } },
  { domain: "ternary", query: "MIN(1, T)", label: { en: "Ternary gate", es: "Compuerta ternaria" } },
  { domain: "qutrit", query: "H3|0>", label: { en: "Hadamard on |0>", es: "Hadamard sobre |0>" } },
  { domain: "qutrit", query: "X3|1>", label: { en: "Shift gate", es: "Compuerta de desplazamiento" } },
  { domain: "qutrit", query: "normalize (1, 1, 1)", label: { en: "Normalize state", es: "Normalizar estado" } },
  { domain: "cpu", query: "55 to t9", label: { en: "Encode in T9", es: "Codificar en T9" } },
  { domain: "cpu", query: "explain LDI", label: { en: "Explain instruction", es: "Explicar instrucción" } },
  { domain: "cpu", query: "run\nLDI R0, 5\nLDI R1, 3\nADD R0, R0, R1\nHALT", label: { en: "Run CPU program", es: "Ejecutar programa CPU" } },
  { domain: "trig", query: "sin(pi/6)", label: { en: "Exact trig value", es: "Valor trigonométrico exacto" } },
  { domain: "trig", query: "solve sin(x) = 1/2", label: { en: "Trig equation", es: "Ecuación trigonométrica" } },
  { domain: "functions", query: "f(x) = x^2 + 1", label: { en: "Define function f", es: "Definir función f" } },
  { domain: "functions", query: "g(x, y) = x^2 + y^2", label: { en: "Define function g", es: "Definir función g" } },
  { domain: "calculus", query: "derivative of x^3 sin(x)", label: { en: "Derivative", es: "Derivada" } },
  { domain: "calculus", query: "integrate sin(x) dx from 0 to pi", label: { en: "Definite integral", es: "Integral definida" } },
  { domain: "calculus", query: "limit of sin(x)/x as x -> 0", label: { en: "Limit", es: "Límite" } },
  { domain: "conics", query: "x^2 + y^2 - 4x + 6y - 3 = 0", label: { en: "Circle from equation", es: "Circunferencia por ecuación" } },
  { domain: "conics", query: "x^2 - 2y^2 = 1", label: { en: "Hyperbola", es: "Hipérbola" } },
  { domain: "geometry", query: "distance between (0,0) and (3,4)", label: { en: "Distance", es: "Distancia" } },
  { domain: "geometry", query: "line through (1,2) and (3,6)", label: { en: "Line through points", es: "Recta por dos puntos" } },
  { domain: "geometry", query: "midpoint between (1,2) and (4,6)", label: { en: "Midpoint", es: "Punto medio" } },
  { domain: "plot", query: "plot sin(x)", label: { en: "Plot sine", es: "Gráfica del seno" } },
  { domain: "plot", query: "graph x^3 - 6x^2 + 4x + 12", label: { en: "Plot polynomial", es: "Gráfica de polinomio" } },
  { domain: "series", query: "series sin(x) to order 7", label: { en: "Taylor series", es: "Serie de Taylor" } },
  { domain: "series", query: "sum k^2 from k=1 to 10", label: { en: "Finite sum", es: "Suma finita" } },
  { domain: "series", query: "sum 1/n^2 from n=1 to infinity", label: { en: "Infinite sum", es: "Suma infinita" } },
  { domain: "series", query: "does sum 1/n converge", label: { en: "Convergence test", es: "Prueba de convergencia" } },
];

function unknown(query: string): CalcResult {
  return calcError(
    query,
    "unknown",
    { en: "I couldn't understand this expression.", es: "No pude entender esta expresión." },
    HINT,
  );
}

function looksLikePlainProse(q: string): boolean {
  // no digits, no math operators/syntax, no lab-ish tokens -> prose
  if (/[0-9]/.test(q)) return false;
  if (/[+\-*/^=()%,[\]|<>]/.test(q)) return false;
  // tokens that indicate lab/math intent even without digits/operators
  if (/\b(?:t9|trit|ternary|ternario|qutrit|qudit|truth|tabla|gate|compuerta|cpu|asm|run|ejecuta|ejecutar|solve|resolver|resuelve|resuelva|simplify|simplifica|expand|expande|expandir|sqrt|abs|pi|omega|decode|encode|explain|explica|normalize|normaliza)\b/i.test(q)) {
    return false;
  }
  // must contain at least one letter
  return /[A-Za-zÀ-ÿ]/.test(q);
}

function safeCall(
  fn: (q: string, opts?: CalcOptions) => CalcResult | null,
  q: string,
  opts?: CalcOptions,
): CalcResult | null {
  try {
    return fn(q, opts);
  } catch {
    return calcError(
      q,
      "syntax",
      { en: "The calculation could not be completed.", es: "No se pudo completar el cálculo." },
      HINT,
    );
  }
}

function safeAlgebra(q: string): CalcResult | null {
  try {
    return solveAlgebra(q);
  } catch {
    return calcError(
      q,
      "syntax",
      { en: "The calculation could not be completed.", es: "No se pudo completar el cálculo." },
      HINT,
    );
  }
}

const EXPLICIT_DEFINITION = /^(?:define|sea|let)\s+[A-Za-z_][A-Za-z0-9_]*\s*\([^)]*\)\s*(?:as|como|=)\s*\S/i;
const DELETE_DEFINITION = /^(?:delete|borra)\s+[A-Za-z_][A-Za-z0-9_]*$/i;
const CLEAR_DEFINITIONS = /^(?:clear\s+definitions|borrar\s+definiciones)$/i;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function referencesDefinedFunction(q: string, opts?: CalcOptions): boolean {
  const defs = opts?.definitions;
  if (!defs || defs.length === 0) return false;
  return defs.some((def) => {
    if (def.name.length === 0) return false;
    return new RegExp(`(^|[^A-Za-z0-9_])${escapeRegExp(def.name)}\\s*(?:\\(|')`).test(q);
  });
}

function functionsResult(
  q: string,
  opts: CalcOptions | undefined,
): CalcResult | null {
  const result = safeCall(solveFunctions, q, opts);
  if (result === null) return null;
  if (result.ok) return result;
  if (EXPLICIT_DEFINITION.test(q) || DELETE_DEFINITION.test(q) || CLEAR_DEFINITIONS.test(q)) {
    return result;
  }
  if (referencesDefinedFunction(q, opts)) return result;
  return null;
}

function isCalculusQuery(q: string): boolean {
  return /^\s*(?:(?:first|second|third|fourth|higher|partial|segunda|tercera|cuarta|parcial)\s+)*(?:derivative|derivada|integral|integrate|integrar|limit|limite|l[ií]mite|lim|d\/d[a-z]|diff|derive|differentiate|deriva)\b/i.test(
    q,
  );
}

function isSeriesQuery(q: string): boolean {
  return /\b(?:series|taylor|maclaurin|serie|sum|suma|sumatoria|converge|converges|diverge|diverges|harmonic|armonic|ratio\s+test|root\s+test|p\.series|prueba\s+de)\b/i.test(q);
}

function dispatchQuery(q: string, opts?: CalcOptions): CalcResult | null {
  const proof = safeCall(solveProof, q);
  if (proof) return proof;

  const cpu = safeCall(solveCpu, q);
  if (cpu) return cpu;

  const qutrit = safeCall(solveQutrit, q);
  if (qutrit) return qutrit;

  const ternary = safeCall(solveTernary, q);
  if (ternary) return ternary;

  // Existing algebra/arithmetic succeeds on the original query first so new
  // domains cannot swallow queries it already owns (e.g. sqrt(2)).
  const algebra = safeAlgebra(q);
  if (algebra?.ok) return algebra;

  const functions = functionsResult(q, opts);
  if (functions) return functions;

  if (!isCalculusQuery(q)) {
    const trig = safeCall(solveTrig, q, opts);
    if (trig) return trig;
  }

  const calculus = safeCall(solveCalculus, q, opts);
  if (calculus) return calculus;

  const series = safeCall(solveSeries, q, opts);
  if (series && (series.ok || isSeriesQuery(q))) return series;

  const conics = safeCall(solveConics, q, opts);
  if (conics) return conics;

  const geometry = safeCall(solveGeometry, q, opts);
  if (geometry) return geometry;

  const plot = safeCall(solvePlot, q, opts);
  if (plot) return plot;

  if (algebra) {
    if (!algebra.ok && algebra.code === "syntax" && looksLikePlainProse(q)) {
      return unknown(q);
    }
    return algebra;
  }

  return unknown(q);
}

function withNaturalLanguage(result: CalcResult, nl: NlResult): CalcResult {
  if (!result.ok) return result;
  const interpretation: Localized = {
    en: `Interpreted as: ${nl.formal}`,
    es: `Interpretado como: ${nl.formalEs}`,
  };
  const alternatives = [...(result.alternatives ?? []), ...nl.alternatives];
  let pods = result.pods;
  if (pods !== undefined && pods.length > 0) {
    pods = [
      {
        id: "natural-language",
        title: { en: "Natural-language interpretation", es: "Interpretación en lenguaje natural" },
        text: interpretation,
      },
      ...pods,
    ];
  }
  return {
    ...result,
    interpretation,
    ...(alternatives.length > 0 ? { alternatives } : {}),
    ...(pods !== undefined ? { pods } : {}),
  };
}

function shouldTryNaturalLanguage(result: CalcResult | null): boolean {
  if (result === null) return true;
  if (result.ok) return false;
  return result.code !== "empty" && result.code !== "too-long";
}

export function evaluateQuery(raw: string, opts?: CalcOptions): CalcResult {
  try {
    if (typeof raw !== "string") {
      return calcError(
        "",
        "empty",
        { en: "Enter an expression to calculate.", es: "Escribe una expresión para calcular." },
        HINT,
      );
    }
    if (raw.trim().length === 0) {
      return calcError(
        raw,
        "empty",
        { en: "Enter an expression to calculate.", es: "Escribe una expresión para calcular." },
        HINT,
      );
    }
    if (raw.length > CALC_LIMITS.maxInputChars) {
      return calcError(
        raw,
        "too-long",
        {
          en: `Input is too long (max ${CALC_LIMITS.maxInputChars} characters).`,
          es: `La entrada es demasiado larga (máximo ${CALC_LIMITS.maxInputChars} caracteres).`,
        },
      );
    }

    const q = normalizeQuery(raw);
    if (q.length === 0) {
      return calcError(
        raw,
        "empty",
        { en: "Enter an expression to calculate.", es: "Escribe una expresión para calcular." },
        HINT,
      );
    }

    const primary = dispatchQuery(q, opts);
    if (!shouldTryNaturalLanguage(primary)) {
      return primary ?? unknown(q);
    }

    const nl = translateNaturalLanguage(q);
    if (nl.changed && nl.formal.trim().length > 0) {
      const formal = normalizeQuery(nl.formal);
      if (formal.length > 0 && formal !== q) {
        const translated = dispatchQuery(formal, opts);
        if (translated) return withNaturalLanguage(translated, nl);
      }
    }

    if (primary) return primary;
    return unknown(q);
  } catch {
    return calcError(
      typeof raw === "string" ? raw.slice(0, 120) : "",
      "syntax",
      { en: "The calculation could not be completed.", es: "No se pudo completar el cálculo." },
      HINT,
    );
  }
}

export function encodeCalcQuery(query: string): string {
  const encoded = encodeURIComponent(query);
  const fragment = `#q=${encoded}`;
  if (fragment.length <= CALC_LIMITS.maxShareChars) return fragment;
  // If too long, return empty string so UI can skip updating URL.
  return "";
}

export function decodeCalcHash(hash: string): string | null {
  if (!hash) return null;
  const fragment = hash.startsWith("#") ? hash.slice(1) : hash;
  for (const part of fragment.split("&")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq) !== "q") continue;
    try {
      const value = decodeURIComponent(part.slice(eq + 1));
      if (value.trim().length === 0) return null;
      // Keep over-limit queries over the limit so the engine reports "too long"
      // instead of silently evaluating a truncated prefix; bound memory regardless.
      if (value.length > CALC_LIMITS.maxInputChars) {
        return value.slice(0, CALC_LIMITS.maxInputChars + 1);
      }
      return value;
    } catch {
      return null;
    }
  }
  return null;
}

export function loadCalcHistory(): string[] {
  if (typeof window === "undefined") return [];
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(HISTORY_KEY);
  } catch {
    return [];
  }
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string" || item.trim().length === 0 || out.includes(item)) continue;
      out.push(item);
      if (out.length >= CALC_LIMITS.maxHistory) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function saveCalcHistory(items: readonly string[]): void {
  if (typeof window === "undefined") return;
  const clean = items
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .slice(0, CALC_LIMITS.maxHistory);
  try {
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(clean));
  } catch {
    // Storage unavailable: history stays in memory for this session.
  }
}
