"use client";

import Link from "next/link";
import { useState, useCallback, useEffect, useSyncExternalStore, type CSSProperties } from "react";
import { ArrowLeft, Cpu } from "lucide-react";
import {
  createCpu,
  step,
  run as runVm,
  assemble,
  AssemblerError,
  CpuState,
  TraceEntry,
  TrapReason,
  CPU_PRESETS,
  cpuAssemblySync,
  cpuCanExecute,
} from "@/lib/cpu";
import { decodeCpuHash, type CpuShareDecodeResult } from "@/lib/cpu/share-state";
import { CpuEditorPanel } from "./editor-panel";
import { CpuControlsPanel } from "./controls-panel";
import { CpuMetricsBar } from "./metrics-bar";
import { RegistersPanel } from "./registers-panel";
import { RamInspector } from "./ram-inspector";
import { TracePanel } from "./trace-panel";
import { CpuLabToolbar, CpuShortcutsHelp } from "./lab-toolbar";
import { setCpuTheme, useCpuLang, useCpuThemePreference } from "./cpu-prefs";
import { cpuText } from "./cpu-i18n";

type SourceMap = Record<number, { line: number; source: string }>;

function buildAssembledState(source: string): {
  state: CpuState;
  wordCount: number;
  errors: AssemblerError[];
  sourceMap: SourceMap;
} {
  const result = assemble(source);
  const nextState = createCpu();
  if (result.ok) {
    for (let i = 0; i < result.words.length; i++) {
      nextState.ram[i] = result.words[i];
    }
    return {
      state: nextState,
      wordCount: result.words.length,
      errors: [],
      sourceMap: result.sourceMap ?? {},
    };
  }
  return { state: nextState, wordCount: 0, errors: result.errors, sourceMap: {} };
}

function cloneCpuState(s: CpuState): CpuState {
  return {
    ...s,
    registers: [...s.registers],
    ram: [...s.ram],
  };
}

/**
 * Light palette re-applied locally so an explicit "light" choice wins even when
 * the document (<html class="dark">, next-themes) is in dark mode.
 */
const LIGHT_THEME_VARS: CSSProperties & Record<`--${string}`, string> = {
  colorScheme: "light",
  "--vermilion-soft": "#f5e6de",
  "--teal-soft": "#e2eeea",
  "--background": "#faf9f5",
  "--foreground": "#1b1a16",
  "--card": "#ffffff",
  "--card-foreground": "#1b1a16",
  "--popover": "#ffffff",
  "--popover-foreground": "#1b1a16",
  "--primary": "#c2451d",
  "--primary-foreground": "#fdf9f4",
  "--secondary": "#efece3",
  "--secondary-foreground": "#2a2921",
  "--muted": "#f1efe7",
  "--muted-foreground": "#6e6b60",
  "--accent": "#f1efe7",
  "--accent-foreground": "#232219",
  "--destructive": "#b3261e",
  "--border": "#e5e2d6",
  "--input": "#e5e2d6",
  "--ring": "#c2451d",
};


/**
 * WCAG AA contrast fixes scoped to /cpu: faded graphite/teal text and vermilion
 * accents on tinted backgrounds fell below 4.5:1. Colours stay within the palette.
 */
const CPU_CONTRAST_CSS = `
[data-testid="cpu-lab-root"] [class*="text-graphite/"] {
  color: var(--muted-foreground);
}
[data-testid="cpu-lab-root"][data-cpu-theme="light"] [class*="text-teal"]:not([class*="text-teal-"]) {
  color: #115e59;
}
[data-testid="cpu-lab-root"][data-cpu-theme="light"] [class*="text-amber"]:not([class*="text-amber-"]) {
  color: #92400e;
}
[data-testid="cpu-lab-root"] [class*="text-vermilion"]:not([class*="text-vermilion-"]) {
  color: #a33715;
}
[data-testid="cpu-lab-root"][data-cpu-theme="dark"] [class*="text-vermilion"]:not([class*="text-vermilion-"]) {
  color: #f2ad8b;
}
[data-testid="cpu-lab-root"][data-cpu-theme="dark"] [class*="text-teal"]:not([class*="text-teal-"]) {
  color: #6cc0ad;
}
[data-testid="cpu-lab-root"][data-cpu-theme="dark"] [class*="text-amber"]:not([class*="text-amber-"]) {
  color: #e3b45a;
}
`;
function subscribeDocumentTheme(callback: () => void): () => void {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function documentIsDark(): boolean {
  return document.documentElement.classList.contains("dark");
}

function serverDocumentIsDark(): boolean {
  return false;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT" || target.isContentEditable;
}

function readCpuShareFromHash(hash: string): CpuShareDecodeResult | null {
  return decodeCpuHash(hash);
}

function diffRamAddresses(prevRam: number[], nextRam: number[]): number[] {
  const changed: number[] = [];
  for (let i = 0; i < nextRam.length; i++) {
    if (prevRam[i] !== nextRam[i]) {
      changed.push(i);
    }
  }
  return changed;
}

export default function CpuLab() {
  const [source, setSource] = useState(CPU_PRESETS[0].source);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(CPU_PRESETS[0].id);
  const [initial] = useState(() => buildAssembledState(CPU_PRESETS[0].source));
  const [errors, setErrors] = useState<AssemblerError[]>(initial.errors);
  const [assembledSource, setAssembledSource] = useState<string | null>(
    initial.errors.length === 0 ? CPU_PRESETS[0].source : null,
  );
  const [state, setState] = useState<CpuState>(initial.state);
  const [lastRegisters, setLastRegisters] = useState<number[] | undefined>();
  const [lastPc, setLastPc] = useState<number | undefined>();
  const [lastSp, setLastSp] = useState<number | undefined>();
  const [lastWrittenAddrs, setLastWrittenAddrs] = useState<number[]>([]);
  const [status, setStatus] = useState<"READY" | "RUNNING" | "HALTED" | "TRAP">("READY");
  const [trapReason, setTrapReason] = useState<TrapReason | null>(null);
  const [trace, setTrace] = useState<TraceEntry[]>([]);
  const [maxCycles, setMaxCycles] = useState(2000);
  const [assembledWordCount, setAssembledWordCount] = useState(initial.wordCount);
  const [sourceMap, setSourceMap] = useState<SourceMap>(initial.sourceMap);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedHz, setSpeedHz] = useState(4);
  const [helpOpen, setHelpOpen] = useState(false);
  const [errorResetKey, setErrorResetKey] = useState(0);

  const themePreference = useCpuThemePreference();
  const documentDark = useSyncExternalStore(subscribeDocumentTheme, documentIsDark, serverDocumentIsDark);
  const theme: "light" | "dark" =
    themePreference === "system" ? (documentDark ? "dark" : "light") : themePreference;
  const lang = useCpuLang();
  const t = cpuText(lang);

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = lang;
    return () => {
      if (root.lang === lang) root.lang = previous;
    };
  }, [lang]);

  const [shareNotice, setShareNotice] = useState<
    | { tone: "ok"; code: "loaded" }
    | { tone: "error"; code: "empty" | "unreadable" | "invalid-program" | "too-large" }
    | null
  >(null);

  const shareNoticeText = shareNotice
    ? shareNotice.code === "loaded"
      ? t.shareLoaded
      : shareNotice.code === "empty"
        ? t.shareInvalidEmpty
        : shareNotice.code === "unreadable"
          ? t.shareInvalidUnreadable
          : shareNotice.code === "too-large"
            ? t.shareInvalidTooLarge
            : t.shareInvalidProgram
    : null;

  const toggleTheme = useCallback(() => {
    setCpuTheme(theme === "dark" ? "light" : "dark");
  }, [theme]);
  const toggleHelp = useCallback(() => setHelpOpen((prev) => !prev), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);

  const applySharedProgram = useCallback((name: string, nextSource: string) => {
    setIsPlaying(false);
    setErrorResetKey((key) => key + 1);
    const built = buildAssembledState(nextSource);
    setSource(nextSource);
    setSelectedPresetId(null);
    setState(built.state);
    setAssembledWordCount(built.wordCount);
    setErrors(built.errors);
    setSourceMap(built.sourceMap);
    setAssembledSource(built.errors.length === 0 ? nextSource : null);
    setLastRegisters(undefined);
    setLastPc(undefined);
    setLastSp(undefined);
    setLastWrittenAddrs([]);
    setStatus("READY");
    setTrapReason(null);
    setTrace([]);
    void name;
  }, []);

  useEffect(() => {
    const applyHash = () => {
      const decoded = readCpuShareFromHash(window.location.hash);
      if (decoded === null) return;
      if (decoded.ok) {
        applySharedProgram(decoded.name, decoded.source);
        setShareNotice({ tone: "ok", code: "loaded" });
      } else {
        setShareNotice({ tone: "error", code: decoded.reason });
      }
    };

    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, [applySharedProgram]);

  const handleSourceChange = useCallback((nextSource: string) => {
    setSource(nextSource);
    const matching = CPU_PRESETS.find((p) => p.source === nextSource);
    setSelectedPresetId(matching ? matching.id : null);
    setIsPlaying(false);
    // Stale assembly errors refer to the previous text; the modified status takes over.
    setErrors([]);
  }, []);

  const handleAssemble = useCallback(() => {
    setIsPlaying(false);
    setErrorResetKey((key) => key + 1);
    const result = assemble(source);
    if (result.ok) {
      const newState = createCpu();
      for (let i = 0; i < result.words.length; i++) {
        newState.ram[i] = result.words[i];
      }
      setState(newState);
      setLastRegisters(undefined);
      setLastPc(undefined);
      setLastSp(undefined);
      setLastWrittenAddrs([]);
      setErrors([]);
      setStatus("READY");
      setTrapReason(null);
      setTrace([]);
      setAssembledWordCount(result.words.length);
      setSourceMap(result.sourceMap ?? {});
      setAssembledSource(source);
    } else {
      setErrors(result.errors);
      // The previously loaded program is no longer what the editor shows.
      setAssembledSource(null);
    }
  }, [source]);

  const assemblySync = cpuAssemblySync(source, assembledSource, errors.length);
  const canExecute = cpuCanExecute(assemblySync);

  const handleStep = useCallback(() => {
    if (!canExecute) {
      setIsPlaying(false);
      return;
    }
    if (status === "HALTED" || status === "TRAP") {
      setIsPlaying(false);
      return;
    }

    const prevRegs = [...state.registers];
    const prevRam = [...state.ram];
    const prevPc = state.pc;
    const prevSp = state.sp;
    const nextState = cloneCpuState(state);
    const res = step(nextState);
    setLastRegisters(prevRegs);
    setLastPc(prevPc);
    setLastSp(prevSp);
    setLastWrittenAddrs(diffRamAddresses(prevRam, nextState.ram));
    setState(nextState);

    if (res.trace) {
      setTrace((prev) => [...prev, res.trace!]);
    }

    if (res.trap) {
      setStatus("TRAP");
      setTrapReason(res.trap);
      setIsPlaying(false);
    } else if (res.halted) {
      setStatus("HALTED");
      setIsPlaying(false);
    } else if (isPlaying && nextState.cycles >= maxCycles) {
      // Match Run: playback stops with the MAX_CYCLES trap at the cycle limit.
      nextState.halted = true;
      setStatus("TRAP");
      setTrapReason("MAX_CYCLES");
      setIsPlaying(false);
    } else {
      setStatus("RUNNING");
    }
  }, [state, status, canExecute, isPlaying, maxCycles]);

  useEffect(() => {
    if (!isPlaying || status === "HALTED" || status === "TRAP") return;
    const delayMs = Math.max(16, Math.round(1000 / Math.max(1, speedHz)));
    const interval = setInterval(() => {
      handleStep();
    }, delayMs);
    return () => clearInterval(interval);
  }, [isPlaying, status, speedHz, handleStep]);

  const handleRun = useCallback(() => {
    setIsPlaying(false);
    if (!canExecute) return;
    if (status === "HALTED" || status === "TRAP") return;

    const prevRegs = [...state.registers];
    const prevRam = [...state.ram];
    const prevPc = state.pc;
    const prevSp = state.sp;
    const nextState = cloneCpuState(state);
    const res = runVm(nextState, maxCycles, { recordTrace: true });
    setLastRegisters(prevRegs);
    setLastPc(prevPc);
    setLastSp(prevSp);
    setLastWrittenAddrs(diffRamAddresses(prevRam, nextState.ram));
    setState(nextState);
    setTrace((prev) => [...prev, ...res.trace]);

    if (res.trap) {
      setStatus("TRAP");
      setTrapReason(res.trap);
    } else if (res.halted) {
      setStatus("HALTED");
    } else {
      setStatus("RUNNING");
    }
  }, [state, status, maxCycles, canExecute]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setErrorResetKey((key) => key + 1);
    const built = buildAssembledState(source);
    setState(built.state);
    setAssembledWordCount(built.wordCount);
    setErrors(built.errors);
    setSourceMap(built.sourceMap);
    setAssembledSource(built.errors.length === 0 ? source : null);
    setLastRegisters(undefined);
    setLastPc(undefined);
    setLastSp(undefined);
    setLastWrittenAddrs([]);
    setStatus("READY");
    setTrapReason(null);
    setTrace([]);
  }, [source]);

  const handleSelectPreset = useCallback((id: string) => {
    setIsPlaying(false);
    setErrorResetKey((key) => key + 1);
    const preset = CPU_PRESETS.find((p) => p.id === id);
    if (preset) {
      const built = buildAssembledState(preset.source);
      setSource(preset.source);
      setSelectedPresetId(id);
      setState(built.state);
      setAssembledWordCount(built.wordCount);
      setErrors(built.errors);
      setSourceMap(built.sourceMap);
      setAssembledSource(built.errors.length === 0 ? preset.source : null);
      setLastRegisters(undefined);
      setLastPc(undefined);
      setLastSp(undefined);
      setLastWrittenAddrs([]);
      setStatus("READY");
      setTrapReason(null);
      setTrace([]);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey) return;
      const mod = event.ctrlKey || event.metaKey;

      // Assemble works even while typing in the editor; other shortcuts do not.
      if (event.key === "Enter" && mod) {
        event.preventDefault();
        handleAssemble();
        return;
      }
      if (isEditableTarget(event.target)) return;
      if (mod) return;

      if (event.key === "?") {
        event.preventDefault();
        setHelpOpen((prev) => !prev);
        return;
      }
      if (helpOpen) return;

      if (event.code === "Space" || event.key === " ") {
        // Let focused buttons/links keep their native Space activation.
        if (event.target instanceof HTMLElement && event.target.closest("button, a, [role='button']")) return;
        event.preventDefault();
        if (!canExecute || status === "HALTED" || status === "TRAP") return;
        setIsPlaying((prev) => !prev);
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "s") {
        event.preventDefault();
        handleStep();
      } else if (key === "r") {
        event.preventDefault();
        handleReset();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleAssemble, handleStep, handleReset, helpOpen, status, canExecute]);

  const activeLine = sourceMap[state.pc]?.line ?? null;
  const forcedLight = themePreference === "light";

  return (
    <div
      data-testid="cpu-lab-root"
      data-cpu-theme={theme}
      lang={lang}
      className={`${theme === "dark" && !documentDark ? "dark " : ""}min-h-screen bg-paper text-ink`}
      style={forcedLight ? LIGHT_THEME_VARS : undefined}
    >
    <style>{CPU_CONTRAST_CSS}</style>
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-3 border-b border-line pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex size-8 items-center justify-center rounded-lg border border-vermilion/25 bg-vermilion-soft text-vermilion">
                <Cpu className="size-4" aria-hidden="true" />
              </span>
              <h1 className="font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
                Axiom-T9 Virtual CPU
              </h1>
              <span className="rounded-full border border-line bg-muted px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-graphite">
                {t.archBadge}
              </span>
            </div>
            <p className="max-w-2xl text-sm text-graphite">
              {t.intro}{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-ink">BR3</code>{" "}
              {t.introEnd}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
          <CpuLabToolbar
            theme={theme}
            onToggleTheme={toggleTheme}
            helpOpen={helpOpen}
            onToggleHelp={toggleHelp}
          />
          <Link
            href="/simulator"
            className="focusable inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-card px-3.5 py-2 font-mono sm:min-h-0 text-xs text-graphite shadow-xs transition hover:border-vermilion/50 hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {t.backToSimulator}
          </Link>
          </div>
        </div>
      </header>

      <CpuMetricsBar
        state={state}
        status={status}
        trapReason={trapReason}
        assembledWordCount={assembledWordCount}
      />

      {shareNotice && shareNoticeText && (
        <div
          data-testid="cpu-share-notice"
          role="status"
          className={`rounded border px-3 py-2 font-mono text-[11px] ${
            shareNotice.tone === "ok"
              ? "border-teal/30 bg-teal/10 text-teal"
              : "border-vermilion/30 bg-vermilion/10 text-vermilion"
          }`}
        >
          {shareNoticeText}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
          <CpuEditorPanel
            source={source}
            onSourceChange={handleSourceChange}
            onAssemble={handleAssemble}
            errors={errors}
            selectedPresetId={selectedPresetId}
            onSelectPreset={handleSelectPreset}
            activeLine={activeLine}
            assemblySync={assemblySync}
            errorResetKey={errorResetKey}
          />

          <CpuControlsPanel
            status={status}
            executionBlocked={!canExecute}
            onStep={handleStep}
            onRun={handleRun}
            onReset={handleReset}
            maxCycles={maxCycles}
            onMaxCyclesChange={setMaxCycles}
            isPlaying={isPlaying}
            onTogglePlay={() => {
              if (!canExecute) return;
              if (status === "HALTED" || status === "TRAP") {
                setIsPlaying(false);
                return;
              }
              setIsPlaying((prev) => !prev);
            }}
            speedHz={speedHz}
            onSpeedChange={setSpeedHz}
          />

          <TracePanel trace={trace} />
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          <RegistersPanel
            state={state}
            lastRegisters={lastRegisters}
            lastPc={lastPc}
            lastSp={lastSp}
          />

          <RamInspector state={state} lastWrittenAddr={lastWrittenAddrs} />
        </div>
      </div>
    </div>
    <CpuShortcutsHelp open={helpOpen} onClose={closeHelp} />
    </div>
  );
}
