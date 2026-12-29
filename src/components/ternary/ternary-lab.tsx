"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  decodeTernaryHash,
  type TernaryShareNotice,
} from "@/lib/ternary/share-state";
import type { System, Circuit } from "@/lib/ternary";
import { CircuitEditor } from "./circuit/circuit-editor";
import { TernaryMetricsBar } from "./workbench/metrics-bar";
import { SystemSwitcher } from "./workbench/system-switcher";
import { ModuleNav } from "./workbench/module-nav";
import { WorkbenchContextPanel } from "./workbench/context-panel";
import { TernaryKeyboardShortcuts } from "./workbench/keyboard-shortcuts";
import { type ModuleId } from "./workbench/modules";
import { useTernaryTheme, useTernaryLang, TERNARY_STRINGS, TERNARY_LIGHT_CSS } from "./workbench/preferences";
import { TERNARY_MODULE_STRINGS, type TernaryModuleStrings } from "./workbench/module-strings";

type SystemModuleProps = { system: System };
type CircuitModuleProps = SystemModuleProps & { initialCircuit?: Circuit };

/**
 * Lightweight placeholder shown while a lazily loaded module chunk downloads.
 * Uses the lab's theme tokens (bg-void-soft / border-line are repainted by the
 * light-theme overrides) and reserves height so the panel does not jump.
 */
function TernaryModuleSkeleton() {
  const { lang } = useTernaryLang();
  return (
    <div
      data-testid="ternary-module-loading"
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-[52vh] flex-col gap-3"
    >
      <span className="sr-only">{lang === "es" ? "Cargando módulo…" : "Loading module…"}</span>
      <div className="h-5 w-40 animate-pulse rounded-md bg-void-soft/80" aria-hidden="true" />
      <div className="h-3 w-2/3 animate-pulse rounded bg-void-soft/60" aria-hidden="true" />
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <div className="h-32 animate-pulse rounded-lg border border-line bg-void-soft/50" aria-hidden="true" />
        <div className="h-32 animate-pulse rounded-lg border border-line bg-void-soft/50" aria-hidden="true" />
      </div>
      <div className="h-24 animate-pulse rounded-lg border border-line bg-void-soft/40" aria-hidden="true" />
    </div>
  );
}

const loadingModule = () => <TernaryModuleSkeleton />;

// The Circuits editor is the module active on first paint (SSR, plain /ternary
// and shared-circuit links), so it stays statically imported. The other nine
// modules live in their own async chunks, fetched the first time a tab (click
// or number key) activates them.
const LazyConverter = dynamic<SystemModuleProps>(
  () => import("./converter").then((m) => m.Converter),
  { loading: loadingModule },
);
const LazySequentialWorkbench = dynamic<SystemModuleProps>(
  () => import("./sequential-workbench").then((m) => m.SequentialWorkbench),
  { loading: loadingModule },
);
const LazyLogicalWaveform = dynamic<SystemModuleProps>(
  () => import("./logical-waveform").then((m) => m.LogicalWaveform),
  { loading: loadingModule },
);
const LazyGateExplorer = dynamic<SystemModuleProps>(
  () => import("./gate-explorer").then((m) => m.GateExplorer),
  { loading: loadingModule },
);
const LazyTruthTableExplorer = dynamic<SystemModuleProps>(
  () => import("./truth-table-explorer").then((m) => m.TruthTableExplorer),
  { loading: loadingModule },
);
const LazyTryteInspector = dynamic<SystemModuleProps>(
  () => import("./tryte-inspector").then((m) => m.TryteInspector),
  { loading: loadingModule },
);
const LazyArithmeticTrace = dynamic<Record<string, never>>(
  () => import("./arithmetic-trace").then((m) => m.ArithmeticTrace),
  { loading: loadingModule },
);
const LazyMultiTritArith = dynamic<SystemModuleProps>(
  () => import("./multi-trit-arith").then((m) => m.MultiTritArith),
  { loading: loadingModule },
);
const LazyResearchWorkbench = dynamic<SystemModuleProps>(
  () => import("./research-workbench").then((m) => m.ResearchWorkbench),
  { loading: loadingModule },
);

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
      return <CircuitEditor system={system} initialCircuit={initialCircuit} key={initialCircuit ? "shared-" + initialCircuit.system : system} />;
    case "sequential":
      return <LazySequentialWorkbench system={system} />;
    case "waveform":
      return <LazyLogicalWaveform system={system} />;
    case "gates":
      return <LazyGateExplorer system={system} />;
    case "truth-table":
      return <LazyTruthTableExplorer system={system} />;
    case "converter":
      return <LazyConverter system={system} />;
    case "tryte":
      return <LazyTryteInspector system={system} />;
    case "arithmetic":
      return <LazyArithmeticTrace />;
    case "multi-trit":
      return <LazyMultiTritArith system={system} />;
    case "research":
      return <LazyResearchWorkbench system={system} />;
    default:
      return <CircuitEditor system={system} initialCircuit={initialCircuit} />;
  }
}

const DEFAULT_TERNARY_HASH_STATE: TernaryLabHashState = {
  system: "balanced",
  module: "circuits",
  initialCircuit: undefined,
  notice: null,
  hasFragment: false,
};

interface TernaryLabHashState {
  system: System;
  module: ModuleId;
  initialCircuit: Circuit | undefined;
  notice: TernaryShareNotice | null;
  /** False when the URL carries no share fragment (plain /ternary). */
  hasFragment: boolean;
}

let cachedTernaryRawHash: string | null = null;
let cachedTernaryState: TernaryLabHashState | null = null;

function getTernaryHashState(): TernaryLabHashState {
  if (typeof window === "undefined") return DEFAULT_TERNARY_HASH_STATE;
  const hash = window.location.hash;
  if (hash === cachedTernaryRawHash && cachedTernaryState) {
    return cachedTernaryState;
  }
  cachedTernaryRawHash = hash;
  const decoded = decodeTernaryHash(hash);
  cachedTernaryState = decoded
    ? {
        system: decoded.system,
        module: decoded.module,
        initialCircuit: decoded.initialCircuit,
        notice: decoded.notice,
        hasFragment: decoded.hasFragment,
      }
    : DEFAULT_TERNARY_HASH_STATE;
  return cachedTernaryState;
}

function subscribeTernaryHash(callback: () => void): () => void {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getTernaryServerHashState(): TernaryLabHashState {
  return DEFAULT_TERNARY_HASH_STATE;
}

function shareNoticeTone(notice: TernaryShareNotice): "ok" | "error" {
  return notice.kind === "loaded" ? "ok" : "error";
}

function shareNoticeText(
  notice: TernaryShareNotice,
  s: TernaryModuleStrings["share"],
): string {
  switch (notice.kind) {
    case "loaded":
      return s.loaded;
    case "loaded-with-cycle":
      return s.loadedWithCycle;
    case "loaded-invalid":
      return s.loadedInvalid;
    case "invalid-circuit":
      return s.invalidCircuit;
    case "invalid-link":
      return notice.reason === "empty" ? s.emptyLink : s.unreadableLink;
    default: {
      const exhaustive: never = notice;
      return exhaustive;
    }
  }
}

export function TernaryLab() {
  const { theme, toggleTheme } = useTernaryTheme();
  const { lang, toggleLang } = useTernaryLang();
  const t = TERNARY_STRINGS[lang];
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = lang;
    return () => {
      if (root.lang === lang) root.lang = previous;
    };
  }, [lang]);
  const shared = useSyncExternalStore(
    subscribeTernaryHash,
    getTernaryHashState,
    getTernaryServerHashState,
  );
  // Circuit, system, module and notice actually applied from share links. The
  // initial page load takes them from the URL; later same-tab hash changes are
  // applied only when the hash snapshot itself changes, so re-renders (language,
  // theme, edits) never re-apply a stale hash over the user's work.
  const [hashTrack, setHashTrack] = useState<{
    seen: TernaryLabHashState;
    applied: {
      system: System;
      module: ModuleId;
      initialCircuit: Circuit | undefined;
      notice: TernaryShareNotice | null;
      revision: number;
    } | null;
    resetLocal: boolean;
  }>(() => ({ seen: shared, applied: null, resetLocal: false }));
  if (hashTrack.seen !== shared) {
    const previous = hashTrack.applied ?? {
      system: hashTrack.seen.system,
      module: hashTrack.seen.module,
      initialCircuit: hashTrack.seen.initialCircuit,
      notice: hashTrack.seen.notice,
      revision: 0,
    };
    if (!shared.hasFragment) {
      // Hash cleared or no share payload: keep the current circuit.
      setHashTrack({ seen: shared, applied: hashTrack.applied, resetLocal: false });
    } else if (!shared.initialCircuit) {
      // Invalid link: keep the current circuit and only show the error.
      setHashTrack({
        seen: shared,
        applied: { ...previous, notice: shared.notice },
        resetLocal: false,
      });
    } else {
      setHashTrack({
        seen: shared,
        applied: {
          system: shared.system,
          module: shared.module,
          initialCircuit: shared.initialCircuit,
          notice: shared.notice,
          revision: previous.revision + 1,
        },
        resetLocal: true,
      });
    }
  }
  const applied = hashTrack.applied;
  const [localSystem, setLocalSystem] = useState<System | null>(null);
  const [localModule, setLocalModule] = useState<ModuleId | null>(null);

  const localSystemActive = hashTrack.resetLocal ? null : localSystem;
  const localModuleActive = hashTrack.resetLocal ? null : localModule;
  const system = localSystemActive ?? applied?.system ?? shared.system;
  const currentModule = localModuleActive ?? applied?.module ?? shared.module;
  const setSystem = (s: System | ((prev: System) => System)) => {
    if (hashTrack.resetLocal) setHashTrack((track) => ({ ...track, resetLocal: false }));
    setLocalSystem(typeof s === "function" ? s(system) : s);
  };
  const setCurrentModule = (m: ModuleId | ((prev: ModuleId) => ModuleId)) => {
    if (hashTrack.resetLocal) setHashTrack((track) => ({ ...track, resetLocal: false }));
    setLocalModule(typeof m === "function" ? m(currentModule) : m);
  };
  const initialCircuit = applied ? applied.initialCircuit : shared.initialCircuit;
  const shareNotice = applied ? applied.notice : shared.notice;
  const shareRevision = applied?.revision ?? 0;

  return (
    <div
      data-testid="ternary-workbench"
      data-ternary-theme={theme}
      lang={lang}
      className={(theme === "dark" ? "dark " : "") + "flex min-h-screen w-full flex-col bg-void text-ink"}
    >
      <style>{TERNARY_LIGHT_CSS}</style>
      <header
        data-testid="ternary-header"
        className="z-25 border-b border-line bg-gradient-to-b from-void/95 to-void-soft/90 backdrop-blur lg:sticky lg:top-0"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 px-3 py-1.5 sm:flex sm:flex-wrap sm:justify-between sm:gap-3 sm:px-6 sm:py-3 lg:flex-nowrap">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/simulator"
              className="focusable inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-line bg-void-soft/70 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 shadow-sm"
            >
              <span aria-hidden="true">←</span>
              {t.backToSimulator}
            </a>
            <span className="h-6 w-px bg-line" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="font-display text-lg leading-tight tracking-tight text-ink">
                Ternary Lab
              </h1>
              <p className="hidden text-[10px] uppercase tracking-[0.18em] text-graphite/80 sm:block lg:whitespace-nowrap">
                {t.subtitle}
              </p>
            </div>
          </div>

          <div className="contents sm:flex sm:flex-wrap sm:items-center sm:gap-2 lg:flex-nowrap">
            <div className="col-span-2 row-start-2 sm:contents">
              <SystemSwitcher system={system} onChange={setSystem} />
            </div>
            <div className="col-start-2 row-start-1 flex items-center gap-1.5 sm:contents">
            <button
              type="button"
              data-testid="ternary-theme-toggle"
              onClick={toggleTheme}
              aria-pressed={theme === "light"}
              aria-label={theme === "dark" ? t.themeToggleToLight : t.themeToggleToDark}
              title={theme === "dark" ? t.themeToggleToLight : t.themeToggleToDark}
              className="focusable inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 items-center justify-center gap-1 rounded-lg border border-line bg-void-soft/80 px-2.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 shadow-sm"
            >
              {theme === "dark" ? (
                <svg viewBox="0 0 16 16" width="14" height="14" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                  <circle cx="8" cy="8" r="3" />
                  <path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3.05 3.05l1.27 1.27M11.68 11.68l1.27 1.27M3.05 12.95l1.27-1.27M11.68 4.32l1.27-1.27" />
                </svg>
              ) : (
                <svg viewBox="0 0 16 16" width="14" height="14" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
                  <path d="M13.5 9.8A5.8 5.8 0 0 1 6.2 2.5a5.8 5.8 0 1 0 7.3 7.3z" />
                </svg>
              )}
              <span className="hidden sm:inline">{theme === "dark" ? t.themeLight : t.themeDark}</span>
            </button>
            <button
              type="button"
              data-testid="ternary-lang-toggle"
              onClick={toggleLang}
              aria-label={lang === "en" ? "Switch language to Spanish" : "Cambiar idioma a inglés"}
              className="focusable inline-flex min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 sm:h-8 items-center justify-center gap-1 rounded-lg border border-line bg-void-soft/80 px-2.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 shadow-sm"
            >
              {lang.toUpperCase()}
            </button>
            <span
              data-testid="workbench-status"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-line bg-void-soft/80 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite shadow-sm"
            >
              <span
                className="size-1.5 animate-pulse rounded-full bg-teal-400"
                aria-hidden="true"
              />
              {t.live}
              <span className="text-graphite/60">·</span>
              {lang === "en" ? system : system === "balanced" ? t.balanced : t.unbalanced}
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
        </div>

        <div className="hidden border-t border-line/70 px-3 py-2.5 sm:block sm:px-6">
          <TernaryMetricsBar system={system} activeModule={currentModule} />
        </div>
      </header>

      <div className="border-b border-line bg-void-soft/25 px-3 py-3 sm:px-6 space-y-3">
        <ModuleNav active={currentModule} onSelect={setCurrentModule} />
        {shareNotice && (
          <div
            data-testid="ternary-share-notice"
            role="status"
            data-status={shareNoticeTone(shareNotice)}
            className={`rounded-lg border px-3 py-2 font-mono text-[10px] shadow-sm ${
              shareNoticeTone(shareNotice) === "ok"
                ? "border-teal-500/30 bg-teal-500/10 text-teal-300"
                : "border-vermilion-500/30 bg-vermilion-500/10 text-vermilion-300"
            }`}
          >
            {shareNoticeText(shareNotice, TERNARY_MODULE_STRINGS[lang].share)}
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
                    {t.moduleLabelLabel}
                  </span>
                  <span className="font-display text-lg text-ink">
                    {t.moduleLabels[currentModule]}
                  </span>
                </div>
                <p className="text-xs text-graphite">
                  {t.moduleDescriptions[currentModule]}
                </p>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-graphite/70">
                {lang === "en" ? system : system === "balanced" ? t.balanced : t.unbalanced} · {t.classical}
              </span>
            </div>
            <ModuleWorkspace module={currentModule} system={system} initialCircuit={initialCircuit} key={`share-${shareRevision}-${initialCircuit ? `shared-${initialCircuit.system}` : system}`} />
          </div>
        </main>

        <WorkbenchContextPanel system={system} />
      </div>
    </div>
  );
}
