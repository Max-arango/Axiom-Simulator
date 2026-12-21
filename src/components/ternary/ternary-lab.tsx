"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { z } from "zod";
import { readShareFragment, decodeSharePayload } from "@/lib/share-url";
import { parseCircuit, type System, type Circuit } from "@/lib/ternary";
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
import { moduleLabel, moduleDescription, type ModuleId } from "./workbench/modules";

function ModuleWorkspace({
  module,
  system,
  initialCircuit,
}: {
  module: ModuleId;
  system: System;
  initialCircuit?: Circuit;
}) {
  switch (module) {
    case "circuits":
      return <CircuitEditor system={system} initialCircuit={initialCircuit} key={initialCircuit ? `shared-${initialCircuit.system}` : system} />;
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

let cachedTernaryRawHash: string | null = null;
let cachedTernaryState: {
  system: System;
  module: ModuleId;
  initialCircuit: Circuit | undefined;
  notice: { text: string; type: "ok" | "error" } | null;
} | null = null;

function getTernaryHashState() {
  if (typeof window === "undefined") {
    return {
      system: "balanced" as System,
      module: "converter" as ModuleId,
      initialCircuit: undefined as Circuit | undefined,
      notice: null as { text: string; type: "ok" | "error" } | null,
    };
  }
  const hash = window.location.hash;
  if (hash === cachedTernaryRawHash && cachedTernaryState) {
    return cachedTernaryState;
  }
  cachedTernaryRawHash = hash;
  const fragment = readShareFragment(hash);
  if (!fragment) {
    cachedTernaryState = {
      system: "balanced" as System,
      module: "converter" as ModuleId,
      initialCircuit: undefined,
      notice: null,
    };
    return cachedTernaryState;
  }

  const decodeRes = decodeSharePayload(fragment, {
    lab: "ternary",
    schema: z.object({ version: z.unknown().optional(), circuit: z.unknown().optional() }).passthrough(),
  });

  if (decodeRes.ok) {
    const parseRes = parseCircuit(decodeRes.data);
    if (parseRes.ok) {
      cachedTernaryState = {
        system: parseRes.circuit.system,
        module: "circuits" as ModuleId,
        initialCircuit: parseRes.circuit,
        notice: { text: "Shared circuit loaded", type: "ok" as const },
      };
    } else {
      cachedTernaryState = {
        system: "balanced" as System,
        module: "converter" as ModuleId,
        initialCircuit: undefined,
        notice: { text: `Invalid shared circuit: ${parseRes.errors.join("; ")}`, type: "error" as const },
      };
    }
  } else {
    cachedTernaryState = {
      system: "balanced" as System,
      module: "converter" as ModuleId,
      initialCircuit: undefined,
      notice: { text: `Invalid share link: ${decodeRes.error}`, type: "error" as const },
    };
  }
  return cachedTernaryState;
}

function getTernaryServerHashState() {
  return {
    system: "balanced" as System,
    module: "converter" as ModuleId,
    initialCircuit: undefined as Circuit | undefined,
    notice: null as { text: string; type: "ok" | "error" } | null,
  };
}

export function TernaryLab() {
  const shared = useSyncExternalStore(
    () => () => {},
    getTernaryHashState,
    getTernaryServerHashState,
  );
  const [localSystem, setLocalSystem] = useState<System | null>(null);
  const [localModule, setLocalModule] = useState<ModuleId | null>(null);

  const system = localSystem ?? shared.system;
  const currentModule = localModule ?? shared.module;
  const setSystem = (s: System | ((prev: System) => System)) => {
    setLocalSystem(typeof s === "function" ? s(system) : s);
  };
  const setCurrentModule = (m: ModuleId | ((prev: ModuleId) => ModuleId)) => {
    setLocalModule(typeof m === "function" ? m(currentModule) : m);
  };
  const initialCircuit = shared.initialCircuit;
  const shareNotice = shared.notice;

  return (
    <div
      data-testid="ternary-workbench"
      className="dark flex min-h-screen w-full flex-col bg-void text-ink"
    >
      <header className="sticky top-0 z-25 border-b border-line bg-gradient-to-b from-void/95 to-void-soft/90 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/simulator"
              className="focusable inline-flex items-center gap-1.5 rounded-lg border border-line bg-void-soft/70 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 shadow-sm"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-void-soft/80 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite shadow-sm"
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
              onSelectModule={setCurrentModule}
              onToggleSystem={() =>
                setSystem((previous) =>
                  previous === "balanced" ? "unbalanced" : "balanced",
                )
              }
            />
          </div>
        </div>

        <div className="border-t border-line/70 px-3 py-2.5 sm:px-6">
          <TernaryMetricsBar system={system} activeModule={currentModule} />
        </div>
      </header>

      <div className="border-b border-line bg-void-soft/25 px-3 py-3 sm:px-6 space-y-3">
        <ModuleNav active={currentModule} onSelect={setCurrentModule} />
        {shareNotice && (
          <div
            data-testid="ternary-share-notice"
            role="status"
            data-status={shareNotice.type}
            className={`rounded-lg border px-3 py-2 font-mono text-[10px] shadow-sm ${
              shareNotice.type === "ok"
                ? "border-teal-500/30 bg-teal-500/10 text-teal-300"
                : "border-vermilion-500/30 bg-vermilion-500/10 text-vermilion-300"
            }`}
          >
            {shareNotice.text}
          </div>
        )}
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 px-3 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <main className="min-w-0">
          <div
            role="tabpanel"
            id={`ternary-panel-${currentModule}`}
            aria-labelledby={`ternary-tab-${currentModule}`}
            tabIndex={0}
            className="focusable min-h-[60vh] rounded-xl border border-line bg-gradient-to-b from-void-soft/60 to-void-soft/30 p-4 shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_8px_24px_-16px_rgba(0,0,0,0.8)] lg:p-6"
          >
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="mono-label text-[10px] text-graphite/70">
                    Module
                  </span>
                  <span className="font-display text-lg text-ink">
                    {moduleLabel(currentModule)}
                  </span>
                </div>
                <p className="text-xs text-graphite">
                  {moduleDescription(currentModule)}
                </p>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-graphite/70">
                {system} · classical
              </span>
            </div>
            <ModuleWorkspace module={currentModule} system={system} initialCircuit={initialCircuit} key={initialCircuit ? `shared-${initialCircuit.system}` : system} />
          </div>
        </main>

        <WorkbenchContextPanel system={system} />
      </div>
    </div>
  );
}
