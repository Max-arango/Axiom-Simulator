"use client";

import { useCallback, useMemo, useState } from "react";
import { QUTRIT_PRESETS, type SingleGateName, type TwoQutritGateName } from "@/lib/qutrit";
import { QutritMetricsBar } from "./metrics-bar";
import { QutritCircuitBuilder } from "./circuit-builder";
import { StatevectorPanel } from "./statevector-panel";
import { DensityPanel } from "./density-panel";
import { GellMannPanel } from "./gellmann-panel";
import {
  addSingleGate,
  addTwoQutritGate,
  clearGates,
  EMPTY_QUTRIT_STATE,
  emptyQutritState,
  loadPreset,
  removeGate,
  runQutritState,
  type QutritLabState,
  type QutritMode,
} from "./qutrit-model";
import { useQutritShortcuts, type QutritTab } from "./use-qutrit-shortcuts";

const PRESET_LABELS: Record<string, string> = {
  "equal-superposition": "Equal 3-Level Superposition H₃|0⟩",
  "generalized-bell": "Generalized 2-Qutrit Bell State (|00⟩+|11⟩+|22⟩)/√3",
  "phase-interference": "Qutrit Phase Interference",
  "weyl-heisenberg": "Weyl-Heisenberg Shift-Clock Commutation",
};

const TABS: readonly { id: QutritTab; label: string }[] = [
  { id: "statevector", label: "Statevector" },
  { id: "density", label: "Density Matrix" },
  { id: "gellmann", label: "Gell-Mann" },
];

export function QutritLab() {
  const [state, setState] = useState<QutritLabState>(EMPTY_QUTRIT_STATE);
  const [tab, setTab] = useState<QutritTab>("statevector");
  const [activeStep, setActiveStep] = useState<number | null>(null);

  const result = useMemo(() => runQutritState(state), [state]);
  const maxStep = result.snapshots.length - 1;
  const stepIndex = activeStep === null ? maxStep : Math.min(activeStep, maxStep);
  const snapshot = result.snapshots[stepIndex];

  const reset = useCallback(() => {
    setState((current) => clearGates(current));
    setActiveStep(null);
  }, []);

  useQutritShortcuts({ onSelectTab: setTab, onReset: reset });

  const changeMode = (mode: QutritMode) => {
    setState(emptyQutritState(mode));
    setActiveStep(null);
  };

  const choosePreset = (id: string) => {
    setState(loadPreset(id));
    setActiveStep(null);
  };

  const addSingle = (gate: SingleGateName, target: 0 | 1, angle: number) => {
    setState((current) => addSingleGate(current, gate, target, angle));
    setActiveStep(null);
  };

  const addTwo = (gate: TwoQutritGateName, control: 0 | 1, target: 0 | 1) => {
    setState((current) => addTwoQutritGate(current, gate, control, target));
    setActiveStep(null);
  };

  const remove = (index: number) => {
    setState((current) => removeGate(current, index));
    setActiveStep(null);
  };

  const runSelectedTab = () => {
    switch (tab) {
      case "density":
        return <DensityPanel mode={state.mode} snapshot={snapshot} />;
      case "gellmann":
        return <GellMannPanel mode={state.mode} snapshot={snapshot} />;
      default:
        return <StatevectorPanel mode={state.mode} snapshot={snapshot} />;
    }
  };

  return (
    <div
      data-testid="qutrit-workbench"
      className="dark flex min-h-screen w-full flex-col bg-void text-ink"
    >
      <header className="sticky top-0 z-20 border-b border-line bg-void/95 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/simulator"
              className="focusable inline-flex items-center gap-1.5 rounded border border-line bg-void-soft/70 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200"
            >
              <span aria-hidden="true">←</span>
              Simulator
            </a>
            <span className="h-6 w-px bg-line" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="font-display text-lg leading-tight tracking-tight text-ink">
                Qutrit Lab
              </h1>
              <p className="text-[10px] uppercase tracking-[0.18em] text-graphite/80">
                3-level quantum state workbench
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Qutrit count"
              className="inline-flex overflow-hidden rounded border border-line bg-void-soft/70"
            >
              {([1, 2] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={state.mode === mode}
                  onClick={() => changeMode(mode)}
                  className={`focusable px-2.5 py-1.5 font-mono text-[11px] transition ${
                    state.mode === mode
                      ? "bg-vermilion-500/20 text-vermilion-100"
                      : "text-graphite hover:bg-white/5 hover:text-ink"
                  }`}
                >
                  {mode}-Qutrit
                </button>
              ))}
            </div>
            <span
              data-testid="qutrit-workbench-status"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-void-soft/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite"
            >
              <span className="size-1.5 animate-pulse rounded-full bg-teal-400" aria-hidden="true" />
              Live
              <span className="text-graphite/60">·</span>
              {state.mode === 1 ? "1 qutrit" : "2 qutrits"}
            </span>
          </div>
        </div>

        <div className="border-t border-line/70 px-4 py-2">
          <QutritMetricsBar mode={state.mode} snapshot={snapshot} depth={state.steps.length} />
        </div>
      </header>

      <div className="border-b border-line bg-void-soft/25 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mono-label mr-1 text-[10px] text-graphite/70">Presets</span>
          {QUTRIT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              data-testid={`qutrit-preset-${preset.id}`}
              onClick={() => choosePreset(preset.id)}
              className="focusable rounded border border-line bg-void-soft/50 px-2 py-1 text-left font-mono text-[10px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200"
            >
              {PRESET_LABELS[preset.id] ?? preset.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <main className="min-w-0">
          <div
            role="tablist"
            aria-label="Qutrit visualizers"
            className="mb-3 flex flex-wrap items-center gap-1 rounded border border-line bg-void-soft/35 p-1"
          >
            {TABS.map((entry) => {
              const selected = entry.id === tab;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  id={`qutrit-tab-${entry.id}`}
                  aria-selected={selected}
                  aria-controls={`qutrit-panel-${entry.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setTab(entry.id)}
                  className={`focusable rounded px-3 py-1.5 text-[11px] font-medium transition ${
                    selected
                      ? "bg-vermilion-500/15 text-vermilion-100 ring-1 ring-vermilion-400/40"
                      : "text-graphite hover:bg-white/5 hover:text-ink"
                  }`}
                >
                  {entry.label}
                </button>
              );
            })}
            <span className="ml-auto px-2 font-mono text-[9px] uppercase tracking-[0.14em] text-graphite/60">
              keys 1 · 2 · 3 / r
            </span>
          </div>

          <div
            role="tabpanel"
            id={`qutrit-panel-${tab}`}
            aria-labelledby={`qutrit-tab-${tab}`}
            tabIndex={0}
            className="focusable min-h-[60vh] rounded-lg border border-line bg-void-soft/35 p-4 lg:p-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div className="flex items-baseline gap-2">
                <span className="mono-label text-[10px] text-graphite/70">View</span>
                <span className="font-display text-base text-ink">
                  {TABS.find((entry) => entry.id === tab)?.label}
                </span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-graphite/70">
                step {stepIndex} / {maxStep} · {state.mode === 1 ? "ℂ³" : "ℂ⁹"}
              </span>
            </div>
            {runSelectedTab()}
          </div>
        </main>

        <QutritCircuitBuilder
          mode={state.mode}
          steps={state.steps}
          stepIndex={stepIndex}
          maxStep={maxStep}
          onStepChange={setActiveStep}
          onAddSingle={addSingle}
          onAddTwo={addTwo}
          onRemove={remove}
          onClear={reset}
        />
      </div>
    </div>
  );
}
