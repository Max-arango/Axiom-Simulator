"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  QUTRIT_PRESETS,
  type SingleGateName,
  type TwoQutritGateName,
  type QutritGateStep,
  parseCircuitDocument,
  serializeCircuit,
  type QutritCircuitDocument,
} from "@/lib/qutrit";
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
  setInitialState,
  moveStep,
  insertStep,
  toQutritCircuit,
  type QutritLabState,
  type QutritMode,
} from "./qutrit-model";
import { useQutritShortcuts, type QutritTab } from "./use-qutrit-shortcuts";

const TABS: readonly { id: QutritTab; label: string }[] = [
  { id: "statevector", label: "Statevector" },
  { id: "density", label: "Density Matrix" },
  { id: "gellmann", label: "Gell-Mann" },
];

const PRESET_LABELS: Record<string, string> = {
  "equal-superposition": "Equal 3-Level Superposition H₃|0⟩",
  "generalized-bell": "Generalized 2-Qutrit Bell State (|00⟩+|11⟩+|22⟩)/√3",
  "phase-interference": "Qutrit Phase Interference",
  "weyl-heisenberg": "Weyl-Heisenberg Shift-Clock Commutation",
};

const STORAGE_PREFIX = "axiom.qutrit.";

const storageAvailable = (() => {
  try {
    localStorage.setItem("test", "test");
    localStorage.removeItem("test");
    return true;
  } catch {
    return false;
  }
})();

export function QutritLab() {
  const [state, setState] = useState<QutritLabState>(EMPTY_QUTRIT_STATE);
  const [tab, setTab] = useState<QutritTab>("statevector");
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNames, setSavedNames] = useState<string[]>(() => {
    if (!storageAvailable) return [];
    try {
      return Object.keys(localStorage)
        .filter((k) => k.startsWith(STORAGE_PREFIX))
        .map((k) => k.replace(STORAGE_PREFIX, ""));
    } catch {
      return [];
    }
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshSaved = useCallback(() => {
    if (!storageAvailable) return;
    try {
      const names = Object.keys(localStorage)
        .filter((k) => k.startsWith(STORAGE_PREFIX))
        .map((k) => k.replace(STORAGE_PREFIX, ""));
      setSavedNames(names);
    } catch {
      // ignore
    }
  }, []);

  const result = useMemo(() => runQutritState(state), [state]);
  const maxStep = result.snapshots.length - 1;
  const stepIndex = activeStep === null ? maxStep : Math.min(activeStep, maxStep);
  const snapshot = result.snapshots[stepIndex];

  const reset = useCallback(() => {
    setState((current) => clearGates(current));
    setActiveStep(null);
    setError(null);
  }, []);

  useQutritShortcuts({ onSelectTab: setTab, onReset: reset });

  const changeMode = (mode: QutritMode) => {
    setState(emptyQutritState(mode));
    setActiveStep(null);
    setError(null);
  };

  const choosePreset = (id: string) => {
    setState(loadPreset(id));
    setActiveStep(null);
    setError(null);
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

  const handleMoveStep = (index: number, direction: "up" | "down") => {
    setState((current) => moveStep(current, index, direction));
  };

  const handleInsertStep = (index: number, step: QutritGateStep) => {
    setState((current) => insertStep(current, index, step));
  };

  const handleInitialChange = (initial: 0 | 1 | 2) => {
    setState((current) => setInitialState(current, initial));
  };

  const saveToStorage = () => {
    if (!storageAvailable) return;
    const name = prompt("Save as:", "My Circuit");
    if (!name) return;
    const doc: QutritCircuitDocument = {
      schemaVersion: 1,
      name,
      initial: state.initial,
      steps: [...state.steps],
      createdAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_PREFIX + name, serializeCircuit(doc));
    refreshSaved();
  };

  const loadFromStorage = (name: string) => {
    const raw = localStorage.getItem(STORAGE_PREFIX + name);
    if (!raw) return;
    const res = parseCircuitDocument(raw);
    if (res.ok) {
      setState({
        mode: (res.document.steps.some(s => s.kind === 'two' || (s.kind === 'single' && s.target === 1))) ? 2 : 1,
        initial: res.document.initial,
        steps: [...res.document.steps],
      });
      setError(null);
    } else {
      setError(res.error);
    }
  };

  const deleteFromStorage = (name: string) => {
    localStorage.removeItem(STORAGE_PREFIX + name);
    refreshSaved();
  };

  const exportJSON = () => {
    const doc: QutritCircuitDocument = {
      schemaVersion: 1,
      name: "Qutrit Circuit",
      initial: state.initial,
      steps: [...state.steps],
      createdAt: new Date().toISOString(),
    };
    const blob = new Blob([serializeCircuit(doc)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "qutrit-circuit.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const res = parseCircuitDocument(text);
      if (res.ok) {
        setState({
          mode: (res.document.steps.some(s => s.kind === 'two' || (s.kind === 'single' && s.target === 1))) ? 2 : 1,
          initial: res.document.initial,
          steps: [...res.document.steps],
        });
        setError(null);
      } else {
        setError(res.error);
      }
    };
    reader.readAsText(file);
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
            <div className="flex gap-1 mr-2">
              <button
                type="button"
                data-testid="qutrit-save"
                onClick={saveToStorage}
                className="focusable rounded border border-line bg-void-soft/70 px-2 py-1 font-mono text-[10px] text-graphite hover:text-ink"
              >
                Save
              </button>
              <button
                type="button"
                data-testid="qutrit-export"
                onClick={exportJSON}
                className="focusable rounded border border-line bg-void-soft/70 px-2 py-1 font-mono text-[10px] text-graphite hover:text-ink"
              >
                Export
              </button>
              <button
                type="button"
                data-testid="qutrit-import-trigger"
                onClick={() => fileInputRef.current?.click()}
                className="focusable rounded border border-line bg-void-soft/70 px-2 py-1 font-mono text-[10px] text-graphite hover:text-ink"
              >
                Import
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={importJSON}
                className="hidden"
              />
            </div>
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
        <div className="flex flex-col gap-2.5">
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

          {savedNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mono-label mr-1 text-[10px] text-graphite/70">Saved</span>
              {savedNames.map((name) => (
                <div key={name} className="flex items-center overflow-hidden rounded border border-line bg-void-soft/50">
                  <button
                    type="button"
                    data-testid={`qutrit-load-${name}`}
                    onClick={() => loadFromStorage(name)}
                    className="focusable px-2 py-1 text-left font-mono text-[10px] text-graphite transition hover:text-vermilion-200"
                  >
                    {name}
                  </button>
                  <button
                    type="button"
                    data-testid={`qutrit-delete-${name}`}
                    aria-label={`Delete ${name}`}
                    onClick={() => deleteFromStorage(name)}
                    className="focusable border-l border-line px-1.5 py-1 font-mono text-[10px] text-graphite hover:text-vermilion-400"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div
              data-testid="qutrit-error"
              className="rounded border border-vermilion-500/30 bg-vermilion-500/10 px-3 py-1.5 font-mono text-[10px] text-vermilion-300"
            >
              Error: {error}
            </div>
          )}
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
          initial={state.initial}
          steps={state.steps}
          stepIndex={stepIndex}
          maxStep={maxStep}
          onStepChange={setActiveStep}
          onInitialChange={handleInitialChange}
          onAddSingle={addSingle}
          onAddTwo={addTwo}
          onMoveStep={handleMoveStep}
          onInsertStep={handleInsertStep}
          onRemove={remove}
          onClear={reset}
        />
      </div>
    </div>
  );
}
