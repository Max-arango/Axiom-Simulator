"use client";

import { useMemo, useState } from "react";
import {
  buildCircuitMathDerivation,
  formatKet,
  type CircuitMathDerivation,
  type MathDerivationStep,
  type NumQutrits,
  type QutritCircuit,
  type QutritCircuitResult,
} from "@/lib/qutrit";
import { QutritMathText, QutritTex } from "./qutrit-katex";

type Lang = "en" | "es";

interface MathCopy {
  readonly title: string;
  readonly lead: string;
  readonly symbolic: string;
  readonly polar: string;
  readonly toggleAria: string;
  readonly empty: string;
  readonly overviewTitle: string;
  readonly initialProduct: string;
  readonly initialState: string;
  readonly operatorChain: string;
  readonly totalUnitary: string;
  readonly unitaryOk: string;
  readonly unitaryWarn: string;
  readonly unityBadgeAria: string;
  readonly stepWord: string;
  readonly normLabel: string;
  readonly probabilitiesAria: string;
  readonly actionsTitle: string;
  readonly matrixHidden: string;
  readonly resultingState: string;
  readonly omittedMore: (count: number) => string;
  readonly finalTitle: string;
  readonly finalCombination: string;
  readonly normOk: string;
  readonly normWarn: string;
  readonly outcomesTitle: string;
  readonly errorTitle: string;
  readonly errorNote: string;
}

const COPY: Record<Lang, MathCopy> = {
  en: {
    title: "Symbolic derivation",
    lead: "Exact gate-by-gate mathematics in $\\mathbb{C}^3$: initial state, operator chain, each term action, and the final amplitudes.",
    symbolic: "Symbolic",
    polar: "Polar",
    toggleAria: "Choose how state vectors are written",
    empty: "Add a gate to see the derivation",
    overviewTitle: "Initial state and operator",
    initialProduct: "Initial product state",
    initialState: "Initial state",
    operatorChain: "Operator chain",
    totalUnitary: "Total unitary",
    unitaryOk: "Unitary",
    unitaryWarn: "Not unitary",
    unityBadgeAria: "Total unitary verification",
    stepWord: "Step",
    normLabel: "Norm",
    probabilitiesAria: "Top outcome probabilities at this step",
    actionsTitle: "Term-by-term action",
    matrixHidden: "Matrix omitted: too large to display compactly.",
    resultingState: "Resulting state",
    omittedMore: (count) => `+${count} more terms`,
    finalTitle: "Final state",
    finalCombination: "Final linear combination",
    normOk: "Normalized",
    normWarn: "Not normalized",
    outcomesTitle: "Outcome probabilities",
    errorTitle: "Derivation unavailable",
    errorNote: "The circuit could not be turned into a derivation.",
  },
  es: {
    title: "Derivación simbólica",
    lead: "Matemática compuerta por compuerta en $\\mathbb{C}^3$: estado inicial, cadena de operadores, acción por término y amplitudes finales.",
    symbolic: "Simbólica",
    polar: "Polar",
    toggleAria: "Elegir cómo se escriben los vectores de estado",
    empty: "Agrega una compuerta para ver la derivación",
    overviewTitle: "Estado inicial y operador",
    initialProduct: "Estado producto inicial",
    initialState: "Estado inicial",
    operatorChain: "Cadena de operadores",
    totalUnitary: "Unitaria total",
    unitaryOk: "Unitaria",
    unitaryWarn: "No unitaria",
    unityBadgeAria: "Verificación de unitariedad total",
    stepWord: "Paso",
    normLabel: "Norma",
    probabilitiesAria: "Probabilidades principales en este paso",
    actionsTitle: "Acción término a término",
    matrixHidden: "Matriz omitida: demasiado grande para mostrarla completa.",
    resultingState: "Estado resultante",
    omittedMore: (count) => `+${count} términos más`,
    finalTitle: "Estado final",
    finalCombination: "Combinación lineal final",
    normOk: "Normalizada",
    normWarn: "No normalizada",
    outcomesTitle: "Probabilidades de resultado",
    errorTitle: "Derivación no disponible",
    errorNote: "No se pudo construir la derivación del circuito.",
  },
};

export interface TopProbability {
  readonly index: number;
  readonly ket: string;
  readonly probability: number;
}

export function topProbabilities(
  probabilities: readonly number[],
  numQutrits: NumQutrits,
  k: number,
): TopProbability[] {
  if (!Number.isFinite(k) || k <= 0) return [];
  const limit = Math.floor(k);
  const rows: TopProbability[] = [];
  for (let index = 0; index < probabilities.length; index++) {
    const probability = probabilities[index];
    if (!(probability > 1e-9)) continue;
    rows.push({ index, ket: formatKet(index, numQutrits), probability });
  }
  rows.sort((a, b) => b.probability - a.probability || a.index - b.index);
  return rows.slice(0, limit);
}

type StateSource =
  | Pick<MathDerivationStep, "outputStateLatex" | "outputPolarLatex">
  | Pick<CircuitMathDerivation, "finalLinearCombinationLatex" | "finalPolarLatex">;

export function selectStateLatex(source: StateSource, polar: boolean): string {
  if ("outputStateLatex" in source) {
    return polar ? source.outputPolarLatex : source.outputStateLatex;
  }
  return polar ? source.finalPolarLatex : source.finalLinearCombinationLatex;
}

export function isExpanded(
  index: number,
  spec: readonly number[] | "all" | undefined,
  total: number,
): boolean {
  if (total <= 0 || index < 0 || index >= total) return false;
  if (spec === "all") return true;
  if (spec === undefined) return index === 0 || index === total - 1;
  return spec.includes(index);
}

function formatPercent(probability: number): string {
  return `${(probability * 100).toFixed(1)}%`;
}

function ProbabilityBars({
  probabilities,
  numQutrits,
  ariaLabel,
}: {
  probabilities: readonly number[];
  numQutrits: NumQutrits;
  ariaLabel: string;
}) {
  const top = topProbabilities(probabilities, numQutrits, 3);
  if (top.length === 0) return null;
  return (
    <div
      className="grid gap-1"
      role="list"
      aria-label={ariaLabel}
      data-testid="math-prob-bars"
    >
      {top.map((entry) => (
        <div
          key={entry.index}
          role="listitem"
          className="grid grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 font-mono text-[10px]"
        >
          <span className="text-graphite">{entry.ket}</span>
          <span className="qutrit-prob-bar">
            <span
              style={{
                width: `${Math.max(0, Math.min(100, entry.probability * 100)).toFixed(2)}%`,
              }}
            />
          </span>
          <span className="text-right text-ink tabular-nums">
            {formatPercent(entry.probability)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function MathPanel({
  circuit,
  result,
  lang,
  initialPolar = false,
  initialExpandedSteps,
}: {
  circuit: QutritCircuit;
  result?: QutritCircuitResult;
  lang: Lang;
  initialPolar?: boolean;
  initialExpandedSteps?: readonly number[] | "all";
}) {
  const copy = COPY[lang];
  const [polar, setPolar] = useState<boolean>(initialPolar);
  // Steps the user opened/closed by hand. Bodies of closed steps are not
  // mounted, so long circuits (up to the import cap) do not build thousands of
  // hidden KaTeX subtrees.
  const [stepOverrides, setStepOverrides] = useState<ReadonlyMap<number, boolean>>(new Map());

  const derivationState = useMemo(() => {
    try {
      return { derivation: buildCircuitMathDerivation(circuit, result), error: null };
    } catch {
      return { derivation: null, error: true };
    }
  }, [circuit, result]);

  const derivation = derivationState.derivation;

  if (derivation === null) {
    return (
      <div data-testid="qutrit-math-panel" className="qutrit-panel">
        <section className="qutrit-panel-card" data-testid="math-error">
          <h3 className="qutrit-panel-title">{copy.errorTitle}</h3>
          <p className="qutrit-panel-lead">{copy.errorNote}</p>
        </section>
      </div>
    );
  }

  const totalSteps = derivation.steps.length;
  const finalNormOk = Math.abs(derivation.finalNorm2 - 1) < 1e-9;

  return (
    <div data-testid="qutrit-math-panel" className="qutrit-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base text-ink">{copy.title}</h2>
          <p className="qutrit-panel-lead">
            <QutritMathText text={copy.lead} />
          </p>
        </div>
        <div
          role="group"
          aria-label={copy.toggleAria}
          className="flex items-center gap-1.5"
        >
          <button
            type="button"
            data-testid="math-toggle-symbolic"
            className="qutrit-pill"
            aria-pressed={!polar}
            onClick={() => setPolar(false)}
          >
            {copy.symbolic}
          </button>
          <button
            type="button"
            data-testid="math-toggle-polar"
            className="qutrit-pill"
            aria-pressed={polar}
            onClick={() => setPolar(true)}
          >
            {copy.polar}
          </button>
        </div>
      </div>

      <section className="qutrit-panel-card" data-testid="math-overview">
        <h3 className="qutrit-panel-title">{copy.overviewTitle}</h3>
        <p className="font-mono text-[10px] text-graphite">{copy.initialProduct}</p>
        <div data-testid="math-initial-product">
          <QutritTex tex={derivation.initialProductLatex} display />
        </div>
        <p className="font-mono text-[10px] text-graphite">{copy.initialState}</p>
        <div data-testid="math-initial-state">
          <QutritTex tex={derivation.initialStateLatex} display />
        </div>
        <p className="font-mono text-[10px] text-graphite">{copy.operatorChain}</p>
        <div data-testid="math-operator-chain">
          <QutritTex tex={derivation.operatorChainLatex} display />
        </div>
        {derivation.totalUnitary !== null ? (
          <div
            data-testid="math-total-unitary"
            className="mt-3 flex flex-col gap-2 border-t border-line/50 pt-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-graphite">
                {copy.totalUnitary}
              </span>
              <span
                data-testid="math-unitary-badge"
                className="qutrit-badge"
                data-tone={derivation.totalUnitary.unitary ? "ok" : "warn"}
                aria-label={copy.unityBadgeAria}
              >
                {derivation.totalUnitary.unitary ? copy.unitaryOk : copy.unitaryWarn} · ‖U†U−I‖ ={" "}
                {derivation.totalUnitary.error.toExponential(1)}
              </span>
            </div>
            <QutritTex
              tex={`U_{\\text{total}} = ${derivation.totalUnitary.latex}`}
              display
            />
          </div>
        ) : null}
      </section>

      {totalSteps === 0 ? (
        <section className="qutrit-panel-card" data-testid="math-empty">
          <p className="qutrit-panel-lead">{copy.empty}</p>
        </section>
      ) : null}

      {derivation.steps.map((step, index) => {
        const open =
          stepOverrides.get(index) ?? isExpanded(index, initialExpandedSteps, totalSteps);
        const stateLatex = selectStateLatex(step, polar);
        const hideMatrix = step.isTwoQutrit && step.matrixLatex.length > 4000;
        return (
          <details
            key={step.stepIndex}
            className="qutrit-step"
            data-testid={`math-step-${index}`}
            open={open}
            onToggle={(event) => {
              const next = event.currentTarget.open;
              if (next === open) return;
              setStepOverrides((prev) => {
                const map = new Map(prev);
                map.set(index, next);
                return map;
              });
            }}
          >
            <summary>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-graphite">
                  {copy.stepWord} {step.stepIndex}
                </span>
                <span className="font-display text-sm text-ink">{step.label}</span>
                <span className="qutrit-badge">
                  {copy.normLabel} ‖ψ‖² = {step.norm2.toFixed(6)}
                </span>
                <span data-testid={`math-step-operator-${index}`}>
                  <QutritTex tex={step.operatorLatex} />
                </span>
              </div>
              <div className="mt-2 max-w-sm">
                <ProbabilityBars
                  probabilities={step.probabilities}
                  numQutrits={circuit.numQutrits}
                  ariaLabel={copy.probabilitiesAria}
                />
              </div>
            </summary>
            {open ? (
            <div className="flex flex-col gap-3 p-3">
              <div>
                <p className="font-mono text-[10px] text-graphite">
                  {copy.actionsTitle}
                </p>
                <div
                  data-testid={`math-step-actions-${index}`}
                  className="overflow-x-auto"
                >
                  <table className="qutrit-term-table">
                    <tbody>
                      {step.termActions.map((action, actionIndex) => (
                        <tr key={actionIndex}>
                          <td className="whitespace-nowrap">
                            <QutritTex tex={action.inputAmpLatex} />{" "}
                            <QutritTex tex={action.inputKet} />{" "}
                            <span aria-hidden="true">↦</span>{" "}
                            <QutritTex tex={action.outputTermsLatex} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {step.omittedActions > 0 ? (
                  <p className="font-mono text-[10px] text-graphite">
                    {copy.omittedMore(step.omittedActions)}
                  </p>
                ) : null}
              </div>
              {hideMatrix ? (
                <p className="qutrit-panel-lead" data-testid={`math-matrix-hidden-${index}`}>
                  {copy.matrixHidden}
                </p>
              ) : (
                <div data-testid={`math-matrix-${index}`}>
                  <QutritTex tex={step.matrixLatex} display />
                </div>
              )}
              <div>
                <p className="font-mono text-[10px] text-graphite">
                  {copy.resultingState}
                </p>
                <div data-testid={`math-step-state-${index}`}>
                  <QutritTex tex={stateLatex} display />
                </div>
              </div>
            </div>
            ) : null}
          </details>
        );
      })}

      <section className="qutrit-panel-card" data-testid="math-final">
        <h3 className="qutrit-panel-title">{copy.finalTitle}</h3>
        <p className="font-mono text-[10px] text-graphite">
          {copy.finalCombination}
        </p>
        <div data-testid="math-final-state">
          <QutritTex tex={selectStateLatex(derivation, polar)} display />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] text-graphite">
            ‖ψ‖² = {derivation.finalNorm2.toFixed(6)}
          </span>
          <span
            className="qutrit-badge"
            data-tone={finalNormOk ? "ok" : "warn"}
            data-testid="math-final-norm-badge"
          >
            {finalNormOk ? copy.normOk : copy.normWarn}
          </span>
        </div>
        <div className="mt-3">
          <p className="font-mono text-[10px] text-graphite">
            {copy.outcomesTitle}
          </p>
          <ul className="mt-1 flex flex-col gap-1">
            {derivation.finalTerms.map((term) => (
              <li
                key={term.index}
                data-testid={`math-outcome-${term.index}`}
                className="flex items-center justify-between gap-3 font-mono text-[10px]"
              >
                <span className="text-ink">
                  <QutritTex tex={term.ketLatex} />
                </span>
                <span className="text-graphite tabular-nums">
                  {formatPercent(term.prob)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
