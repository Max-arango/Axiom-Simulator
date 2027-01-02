import type { CalcDomain, LabId, Localized, ProofVerdict } from "@/lib/calc/types";

export type CalcUiLang = "en" | "es";

export const CALC_UI = {
  title: { en: "Calculator", es: "Calculadora" },
  backToSimulator: { en: "Simulator", es: "Simulador" },
  eyebrow: { en: "Axiom Calculator", es: "Calculadora Axiom" },
  intro: {
    en: "Evaluate arithmetic, algebra, balanced ternary, qutrit states, and Axiom-T9 programs from one input.",
    es: "Evalúa aritmética, álgebra, ternario balanceado, estados qutrit y programas Axiom-T9 desde una sola entrada.",
  },
  expression: { en: "Expression", es: "Expresión" },
  placeholder: {
    en: "e.g. 2 + 3 * 4, 1T0 + 11, H3|0>, 55 to t9",
    es: "p. ej. 2 + 3 * 4, 1T0 + 11, H3|0>, 55 a t9",
  },
  inputHint: {
    en: "Enter calculates · Shift+Enter inserts a new line",
    es: "Enter calcula · Shift+Enter inserta una línea nueva",
  },
  calculate: { en: "Calculate", es: "Calcular" },
  clear: { en: "Clear", es: "Limpiar" },
  interpretedAs: { en: "Interpreted as", es: "Interpretado como" },
  steps: { en: "Steps", es: "Pasos" },
  method: { en: "Method", es: "Método" },
  counterexample: { en: "Counterexample", es: "Contraejemplo" },
  proofsExamples: { en: "Proofs", es: "Demostraciones" },
  proofVerdicts: {
    proved: { en: "Proved", es: "Demostrado" },
    false: { en: "False", es: "Falso" },
    unproved: { en: "Not proved within limits", es: "No demostrado dentro de los límites" },
  } satisfies Record<ProofVerdict, Localized>,
  examples: { en: "Examples", es: "Ejemplos" },
  definitions: { en: "Definitions", es: "Definiciones" },
  definitionsEmpty: { en: "No definitions yet.", es: "Aún no hay definiciones." },
  edit: { en: "Edit", es: "Editar" },
  delete: { en: "Delete", es: "Eliminar" },
  assuming: { en: "Assuming", es: "Asumiendo" },
  alternatives: { en: "Alternatives", es: "Alternativas" },
  suggestions: { en: "Suggestions", es: "Sugerencias" },
  history: { en: "History", es: "Historial" },
  clearHistory: { en: "Clear history", es: "Borrar historial" },
  historyEmpty: { en: "No calculations yet.", es: "Aún no hay cálculos." },
  emptyResult: {
    en: "Enter an expression or pick an example.",
    es: "Escribe una expresión o elige un ejemplo.",
  },
  copyResult: { en: "Copy result", es: "Copiar resultado" },
  share: { en: "Share", es: "Compartir" },
  copied: { en: "Copied", es: "Copiado" },
  linkCopied: { en: "Link copied", es: "Enlace copiado" },
  copyManually: { en: "Copy manually", es: "Copiar manualmente" },
  openInLab: { en: "Open in lab", es: "Abrir en el laboratorio" },
  error: { en: "Error", es: "Error" },
  engineError: {
    en: "The calculation could not be completed.",
    es: "No se pudo completar el cálculo.",
  },
  engineErrorHint: {
    en: "Check the expression and try again.",
    es: "Revisa la expresión e inténtalo de nuevo.",
  },
  resultsRegion: { en: "Calculation results", es: "Resultados del cálculo" },
  domains: {
    arithmetic: { en: "Arithmetic", es: "Aritmética" },
    algebra: { en: "Algebra", es: "Álgebra" },
    ternary: { en: "Ternary", es: "Ternario" },
    qutrit: { en: "Qutrit", es: "Qutrit" },
    cpu: { en: "CPU", es: "CPU" },
    proof: { en: "Proof", es: "Demostración" },
    trig: { en: "Trigonometry", es: "Trigonometría" },
    functions: { en: "Functions", es: "Funciones" },
    calculus: { en: "Calculus", es: "Cálculo" },
    series: { en: "Series", es: "Series" },
    conics: { en: "Conics", es: "Cónicas" },
    geometry: { en: "Geometry", es: "Geometría" },
    plot: { en: "Plots", es: "Gráficas" },
  } satisfies Record<CalcDomain, Localized>,
  labs: {
    ternary: { en: "Ternary Lab", es: "Laboratorio Ternario" },
    qutrit: { en: "Qutrit Lab", es: "Laboratorio Qutrit" },
    cpu: { en: "Virtual CPU (Axiom-T9)", es: "CPU Virtual (Axiom-T9)" },
  } satisfies Record<LabId, Localized>,
} as const;

export function calcText(value: Localized, lang: CalcUiLang): string {
  return value[lang];
}
