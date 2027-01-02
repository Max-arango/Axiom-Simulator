// Shared result types for the /calc calculator engine.
// Pure data only: no React, no lab imports.

export type CalcLang = "en" | "es";

export interface Localized {
  readonly en: string;
  readonly es: string;
}

export type CalcDomain = "arithmetic" | "algebra" | "ternary" | "qutrit" | "cpu" | "proof"
  | "trig" | "functions" | "calculus" | "series" | "conics" | "geometry" | "plot";

export type ProofVerdict = "proved" | "false" | "unproved";

export interface CalcProof {
  readonly verdict: ProofVerdict;
  /** How it was established, e.g. "Polynomial identity", "Induction", "Exhaustive case analysis (27 cases)", "Exact matrix arithmetic", "Numeric check (tolerance 1e-9)", "Verified by execution". */
  readonly method: Localized;
  /** Present for verdict "false": concrete counterexample, bilingual. */
  readonly counterexample?: Localized;
}

export type LabId = "ternary" | "qutrit" | "cpu";

export const CALC_LIMITS = {
  maxInputChars: 2000,
  maxDepth: 32,
  maxExponent: 64,
  maxPolyDegree: 12,
  maxSteps: 60,
  maxCpuCycles: 5000,
  maxCpuSourceChars: 2000,
  maxHistory: 20,
  maxShareChars: 4000,
  maxExprNodes: 400,
  maxSeriesOrder: 20,
  maxPlotSamples: 1200,
  maxDefinitions: 12,
  maxDefinitionDepth: 32,
  maxIntegrationIterations: 2000,
  maxSimpsonDepth: 12,
} as const;

export interface CalcStep {
  readonly title: Localized;
  readonly detail?: Localized;
  /** Engine-generated LaTeX (never raw user text passed through as HTML). */
  readonly latex?: string;
  /** Optional preformatted monospace block (traces, column arithmetic). */
  readonly mono?: string;
}

export interface CalcTable {
  readonly caption?: Localized;
  readonly headers: readonly Localized[];
  readonly rows: readonly (readonly string[])[];
  /** Optional per-language rows rendered instead of raw rows when present. */
  readonly localizedRows?: readonly (readonly Localized[])[];
}

export interface LabLink {
  readonly lab: LabId;
  readonly href: string;
}

export interface CalcPod {
  readonly id: string;
  readonly title: Localized;
  readonly text?: Localized;
  readonly latex?: string;
  readonly mono?: string;
  readonly table?: CalcTable;
  readonly plot?: CalcPlotData;
}

export interface CalcAlternative {
  readonly label: Localized;
  readonly query: string;
}

export interface CalcPlotCurve {
  readonly label: string | Localized;
  readonly segments: readonly (readonly { x: number; y: number }[])[];
  readonly dashed?: boolean;
}

export interface CalcPlotData {
  readonly xRange: readonly [number, number];
  readonly yRange: readonly [number, number];
  readonly curves: readonly CalcPlotCurve[];
  readonly implicit?: readonly { label: string; paths: readonly (readonly { x: number; y: number }[])[] }[];
  readonly points?: readonly { x: number; y: number; label?: string }[];
  readonly vAsymptotes?: readonly number[];
  readonly hAsymptotes?: readonly number[];
  readonly ariaLabel: Localized;
}

export interface CalcFunctionDef {
  readonly name: string;
  readonly params: readonly string[];
  readonly body: string;
}

export interface CalcOptions {
  readonly definitions?: readonly CalcFunctionDef[];
  /** Formal queries produced by definitions/deletions in this evaluation, applied by the UI to the session scope. */
}

export interface CalcSuccess {
  readonly ok: true;
  readonly domain: CalcDomain;
  readonly query: string;
  readonly interpretation: Localized;
  readonly result: Localized;
  readonly latex?: string;
  readonly steps: readonly CalcStep[];
  readonly table?: CalcTable;
  readonly lab?: LabLink;
  readonly proof?: CalcProof;
  /** Plain text copied by the "Copy result" button. */
  readonly copyText: string;
  readonly pods?: readonly CalcPod[];
  readonly alternatives?: readonly CalcAlternative[];
  /** Full new scope after a define/delete query. */
  readonly definitions?: readonly CalcFunctionDef[];
  readonly definitionsChanged?: boolean;
}

export type CalcErrorCode =
  | "empty"
  | "too-long"
  | "unknown"
  | "syntax"
  | "domain"
  | "limit"
  | "division-by-zero"
  | "unsupported";

export interface CalcFailure {
  readonly ok: false;
  readonly query: string;
  readonly code: CalcErrorCode;
  readonly error: Localized;
  readonly hint?: Localized;
  readonly suggestions?: readonly { readonly label: Localized; readonly query: string }[];
  readonly unparsed?: string;
}

export type CalcResult = CalcSuccess | CalcFailure;

/** Truncate a step list to CALC_LIMITS.maxSteps, appending a notice when cut. */
export function capSteps(steps: readonly CalcStep[]): CalcStep[] {
  if (steps.length <= CALC_LIMITS.maxSteps) return [...steps];
  const kept = steps.slice(0, CALC_LIMITS.maxSteps - 1);
  kept.push({
    title: { en: "Steps truncated", es: "Pasos truncados" },
    detail: {
      en: `Only the first ${CALC_LIMITS.maxSteps - 1} steps are shown.`,
      es: `Solo se muestran los primeros ${CALC_LIMITS.maxSteps - 1} pasos.`,
    },
  });
  return kept;
}

export function calcError(
  query: string,
  code: CalcErrorCode,
  error: Localized,
  hint?: Localized,
): CalcFailure {
  return hint ? { ok: false, query, code, error, hint } : { ok: false, query, code, error };
}
