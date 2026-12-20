"use client";

import Link from "next/link";
import { useState, useCallback } from "react";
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
} from "@/lib/cpu";
import { CpuEditorPanel } from "./editor-panel";
import { CpuControlsPanel } from "./controls-panel";
import { CpuMetricsBar } from "./metrics-bar";
import { RegistersPanel } from "./registers-panel";
import { RamInspector } from "./ram-inspector";
import { TracePanel } from "./trace-panel";

function buildAssembledState(source: string): {
  state: CpuState;
  wordCount: number;
  errors: AssemblerError[];
} {
  const result = assemble(source);
  const nextState = createCpu();
  if (result.ok) {
    for (let i = 0; i < result.words.length; i++) {
      nextState.ram[i] = result.words[i];
    }
    return { state: nextState, wordCount: result.words.length, errors: [] };
  }
  return { state: nextState, wordCount: 0, errors: result.errors };
}

function cloneCpuState(s: CpuState): CpuState {
  return {
    ...s,
    registers: [...s.registers],
    ram: [...s.ram],
  };
}

export default function CpuLab() {
  const [source, setSource] = useState(CPU_PRESETS[0].source);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(CPU_PRESETS[0].id);
  const [initial] = useState(() => buildAssembledState(CPU_PRESETS[0].source));
  const [errors, setErrors] = useState<AssemblerError[]>(initial.errors);
  const [state, setState] = useState<CpuState>(initial.state);
  const [lastRegisters, setLastRegisters] = useState<number[] | undefined>();
  const [status, setStatus] = useState<"READY" | "RUNNING" | "HALTED" | "TRAP">("READY");
  const [trapReason, setTrapReason] = useState<TrapReason | null>(null);
  const [trace, setTrace] = useState<TraceEntry[]>([]);
  const [maxCycles, setMaxCycles] = useState(2000);
  const [assembledWordCount, setAssembledWordCount] = useState(initial.wordCount);

  const handleSourceChange = useCallback((nextSource: string) => {
    setSource(nextSource);
    const matching = CPU_PRESETS.find((p) => p.source === nextSource);
    setSelectedPresetId(matching ? matching.id : null);
  }, []);

  const handleAssemble = useCallback(() => {
    const result = assemble(source);
    if (result.ok) {
      const newState = createCpu();
      for (let i = 0; i < result.words.length; i++) {
        newState.ram[i] = result.words[i];
      }
      setState(newState);
      setLastRegisters(undefined);
      setErrors([]);
      setStatus("READY");
      setTrapReason(null);
      setTrace([]);
      setAssembledWordCount(result.words.length);
    } else {
      setErrors(result.errors);
    }
  }, [source]);

  const handleStep = useCallback(() => {
    if (status === "HALTED" || status === "TRAP") return;

    const prevRegs = [...state.registers];
    const nextState = cloneCpuState(state);
    const res = step(nextState);
    setLastRegisters(prevRegs);
    setState(nextState);

    if (res.trace) {
      setTrace((prev) => [...prev, res.trace!]);
    }

    if (res.trap) {
      setStatus("TRAP");
      setTrapReason(res.trap);
    } else if (res.halted) {
      setStatus("HALTED");
    } else {
      setStatus("RUNNING");
    }
  }, [state, status]);

  const handleRun = useCallback(() => {
    if (status === "HALTED" || status === "TRAP") return;

    const prevRegs = [...state.registers];
    const nextState = cloneCpuState(state);
    const res = runVm(nextState, maxCycles, { recordTrace: true });
    setLastRegisters(prevRegs);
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
  }, [state, status, maxCycles]);

  const handleReset = useCallback(() => {
    const built = buildAssembledState(source);
    setState(built.state);
    setAssembledWordCount(built.wordCount);
    setErrors(built.errors);
    setLastRegisters(undefined);
    setStatus("READY");
    setTrapReason(null);
    setTrace([]);
  }, [source]);

  const handleSelectPreset = useCallback((id: string) => {
    const preset = CPU_PRESETS.find((p) => p.id === id);
    if (preset) {
      const built = buildAssembledState(preset.source);
      setSource(preset.source);
      setSelectedPresetId(id);
      setState(built.state);
      setAssembledWordCount(built.wordCount);
      setErrors(built.errors);
      setLastRegisters(undefined);
      setStatus("READY");
      setTrapReason(null);
      setTrace([]);
    }
  }, []);

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto px-4 py-8">
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Axiom-T9 Virtual CPU <span className="text-vermilion-500 font-mono text-sm ml-2">Von Neumann</span>
          </h1>
          <Link
            href="/simulator"
            className="focusable rounded border border-line bg-void-soft/60 px-3 py-1 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-ink"
          >
            ← Simulator
          </Link>
        </div>
        <p className="text-graphite text-sm max-w-2xl">
          A balanced ternary Von Neumann architecture. 9-trit words (-9,841 to +9,841), 9 registers (R0–R8), and 729 words of unified RAM.
          Assemble programs using the Axiom-T9 ISA and step through execution.
        </p>
      </header>

      <CpuMetricsBar
        state={state}
        status={status}
        trapReason={trapReason}
        assembledWordCount={assembledWordCount}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 flex flex-col gap-6">
          <CpuEditorPanel
            source={source}
            onSourceChange={handleSourceChange}
            onAssemble={handleAssemble}
            errors={errors}
            selectedPresetId={selectedPresetId}
            onSelectPreset={handleSelectPreset}
          />

          <CpuControlsPanel
            status={status}
            onStep={handleStep}
            onRun={handleRun}
            onReset={handleReset}
            maxCycles={maxCycles}
            onMaxCyclesChange={setMaxCycles}
          />

          <TracePanel trace={trace} />
        </div>

        <div className="lg:col-span-7 flex flex-col gap-6">
          <RegistersPanel
            state={state}
            lastRegisters={lastRegisters}
          />

          <RamInspector state={state} />
        </div>
      </div>
    </div>
  );
}
