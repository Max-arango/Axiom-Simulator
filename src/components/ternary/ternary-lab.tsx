"use client";

import { useState } from "react";
import { type System } from "@/lib/ternary";
import { Converter } from "./converter";
import { GateExplorer } from "./gate-explorer";
import { ArithmeticTrace } from "./arithmetic-trace";
import { CircuitEditor } from "./circuit/circuit-editor";
import { TryteInspector } from "./tryte-inspector";
import { TruthTableExplorer } from "./truth-table-explorer";
import { MultiTritArith } from "./multi-trit-arith";
import { LogicalWaveform } from "./logical-waveform";
import { SequentialWorkbench } from "./sequential-workbench";
import { ResearchWorkbench } from "./research-workbench";
import { TernaryMetricsBar } from "./workbench/metrics-bar";
import { SystemSwitcher } from "./workbench/system-switcher";
import { ModuleNav } from "./workbench/module-nav";
import { WorkbenchContextPanel } from "./workbench/context-panel";
import { TernaryKeyboardShortcuts } from "./workbench/keyboard-shortcuts";
import { moduleLabel, type ModuleId } from "./workbench/modules";

function ModuleWorkspace({
  module,
  system,
}: {
  module: ModuleId;
  system: System;
}) {
  switch (module) {
    case "circuits":
      return <CircuitEditor system={system} />;
    case "sequential":
      return <SequentialWorkbench system={system} />;
    case "waveform":
      return <LogicalWaveform system={system} />;
    case "gates":
      return <GateExplorer system={system} />;
    case "truth-table":
      return <TruthTableExplorer system={system} />;
    case "converter":
      return <Converter system={system} />;
    case "tryte":
      return <TryteInspector system={system} />;
    case "arithmetic":
      return <ArithmeticTrace />;
    case "multi-trit":
      return <MultiTritArith system={system} />;
    case "research":
      return <ResearchWorkbench system={system} />;
    default:
      return <Converter system={system} />;
  }
}

export function TernaryLab() {
  // Shared across modules. Switching system keeps the conceptual value; the
  // converter re-encodes the same decimal in the new system.
  const [system, setSystem] = useState<System>("balanced");
  const [module, setModule] = useState<ModuleId>("converter");

  return (
    <div
      data-testid="ternary-workbench"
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
                Ternary Lab
              </h1>
              <p className="text-[10px] uppercase tracking-[0.18em] text-graphite/80">
                Classical ternary logic workbench
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SystemSwitcher system={system} onChange={setSystem} />
            <span
              data-testid="workbench-status"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-void-soft/80 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite"
            >
              <span
                className="size-1.5 animate-pulse rounded-full bg-teal-400"
                aria-hidden="true"
              />
              Live
              <span className="text-graphite/60">·</span>
              {system}
            </span>
            <TernaryKeyboardShortcuts
              onSelectModule={setModule}
              onToggleSystem={() =>
                setSystem((previous) =>
                  previous === "balanced" ? "unbalanced" : "balanced",
                )
              }
            />
          </div>
        </div>

        <div className="border-t border-line/70 px-4 py-2">
          <TernaryMetricsBar system={system} activeModule={module} />
        </div>
      </header>

      <div className="border-b border-line bg-void-soft/25 px-4 py-2.5">
        <ModuleNav active={module} onSelect={setModule} />
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <main className="min-w-0">
          <div
            role="tabpanel"
            id={`ternary-panel-${module}`}
            aria-labelledby={`ternary-tab-${module}`}
            tabIndex={0}
            className="focusable min-h-[60vh] rounded-lg border border-line bg-void-soft/35 p-4 lg:p-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <div className="flex items-baseline gap-2">
                <span className="mono-label text-[10px] text-graphite/70">
                  Module
                </span>
                <span className="font-display text-base text-ink">
                  {moduleLabel(module)}
                </span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-graphite/70">
                {system} · classical
              </span>
            </div>
            <ModuleWorkspace module={module} system={system} />
          </div>
        </main>

        <WorkbenchContextPanel system={system} />
      </div>
    </div>
  );
}
