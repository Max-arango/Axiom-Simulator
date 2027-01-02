import { CALC_LIMITS, calcError, type CalcDomain, type CalcResult, type Localized } from "./types";
import { normalizeQuery } from "./normalize";
import { solveCpu } from "./cpu";
import { solveQutrit } from "./qutrit";
import { solveTernary } from "./ternary";
import { solveAlgebra } from "./algebra";
import { solveProof } from "./proof";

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

function safeCall(fn: (q: string) => CalcResult | null, q: string): CalcResult | null {
  try {
    return fn(q);
  } catch {
    return calcError(
      q,
      "syntax",
      { en: "The calculation could not be completed.", es: "No se pudo completar el cálculo." },
      HINT,
    );
  }
}

export function evaluateQuery(raw: string): CalcResult {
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

    const proof = safeCall(solveProof, q);
    if (proof) return proof;

    const cpu = safeCall(solveCpu, q);
    if (cpu) return cpu;

    const qutrit = safeCall(solveQutrit, q);
    if (qutrit) return qutrit;

    const ternary = safeCall(solveTernary, q);
    if (ternary) return ternary;

    const algebra = safeCall(solveAlgebra, q);
    if (algebra) {
      if (!algebra.ok && algebra.code === "syntax" && looksLikePlainProse(q)) {
        return unknown(q);
      }
      return algebra;
    }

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
