export type CalcLang = "en" | "es";

export interface CalcLabCopy {
  name: string;
  blurb: string;
  tags: readonly string[];
}

export const CALC_LAB_COPY: Record<CalcLang, CalcLabCopy> = {
  en: {
    name: "Axiom Calculator",
    blurb: "Arithmetic, algebra, proofs, ternary, qutrits and T9 in one local calculator.",
    tags: ["arithmetic", "algebra", "proofs", "ternary", "qutrits", "T9"],
  },
  es: {
    name: "Calculadora Axiom",
    blurb: "Aritmética, álgebra, demostraciones, ternario, qutrits y T9 en una calculadora local.",
    tags: ["aritmética", "álgebra", "demostraciones", "ternario", "qutrits", "T9"],
  },
};

export const QUICK_CALC_COPY: Record<
  CalcLang,
  { label: string; placeholder: string; submit: string }
> = {
  en: {
    label: "Quick calculation",
    placeholder: "e.g. 2 + 3 * 4",
    submit: "Calculate",
  },
  es: {
    label: "Cálculo rápido",
    placeholder: "p. ej. 2 + 3 * 4",
    submit: "Calcular",
  },
};

export function quickCalcHref(raw: string): string | null {
  const query = raw.trim();
  if (!query) return null;
  return `/calc#q=${encodeURIComponent(query)}`;
}
