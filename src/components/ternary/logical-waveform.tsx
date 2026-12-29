"use client";

import { useId, useState } from "react";
import type { Circuit, System, Trit } from "@/lib/ternary";
import { tritValues } from "@/lib/ternary";
import {
  evaluateLogicalWaveform,
  generateExhaustiveStimulus,
  holdStimulus,
  rampStimulus,
  sweepStimulus,
  type LogicalWaveformSignal,
  type StimulusFrame,
} from "@/lib/ternary/waveform";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TritCell } from "./trit-cell";
import { useTernaryLang } from "./workbench/preferences";
import { TERNARY_MODULE_STRINGS } from "./workbench/module-strings";

export type WaveformPresetId = "half-adder" | "comparator" | "inverter-chain";
export type StimulusMode = "exhaustive" | "ramp" | "sweep" | "hold";

export interface WaveformPreset {
  readonly id: WaveformPresetId;
  readonly name: string;
  readonly description: string;
}

export const WAVEFORM_PRESETS: readonly WaveformPreset[] = [
  {
    id: "half-adder",
    name: "Half Adder",
    description: "A, B → SUM and CARRY",
  },
  {
    id: "comparator",
    name: "Comparator",
    description: "A, B → COMPARE ordering",
  },
  {
    id: "inverter-chain",
    name: "Inverter Chain",
    description: "A → NOT → NOT",
  },
];

const STIMULUS_MODES: readonly { id: StimulusMode; name: string }[] = [
  { id: "exhaustive", name: "Exhaustive" },
  { id: "ramp", name: "Ramp" },
  { id: "sweep", name: "Sweep" },
  { id: "hold", name: "Hold" },
];

const STEP_WIDTH = 34;
const LANE_HEIGHT = 44;
const LANE_PADDING = 9;
const PAD_TOP = 30;
const LABEL_WIDTH = 112;
const PAD_RIGHT = 18;
const PAD_BOTTOM = 14;

function presetValue(system: System, positive: boolean): Trit {
  if (system === "balanced") return positive ? 1 : -1;
  return positive ? 2 : 0;
}

/** Built-in circuits for the waveform view. These are plain circuit models;
 *  all evaluation still happens in circuit.ts through waveform.ts. */
export function presetCircuit(
  preset: WaveformPresetId,
  system: System,
): Circuit {
  if (preset === "comparator") {
    return {
      system,
      inputs: { A: system === "balanced" ? -1 : 0, B: system === "balanced" ? 1 : 2 },
      nodes: [
        { id: "A", kind: "input", label: "A" },
        { id: "B", kind: "input", label: "B" },
        { id: "cmp", kind: "gate", gate: "COMPARE" },
        { id: "out", kind: "output", label: "CMP" },
      ],
      edges: [
        { from: "A", to: "cmp", port: 0 },
        { from: "B", to: "cmp", port: 1 },
        { from: "cmp", to: "out", port: 0 },
      ],
    };
  }

  if (preset === "inverter-chain") {
    return {
      system,
      inputs: { A: presetValue(system, true) },
      nodes: [
        { id: "A", kind: "input", label: "A" },
        { id: "n1", kind: "gate", gate: "NOT" },
        { id: "n2", kind: "gate", gate: "NOT" },
        { id: "out", kind: "output", label: "Y" },
      ],
      edges: [
        { from: "A", to: "n1", port: 0 },
        { from: "n1", to: "n2", port: 0 },
        { from: "n2", to: "out", port: 0 },
      ],
    };
  }

  return {
    system,
    inputs: {
      A: presetValue(system, true),
      B: presetValue(system, true),
    },
    nodes: [
      { id: "A", kind: "input", label: "A" },
      { id: "B", kind: "input", label: "B" },
      { id: "sum", kind: "gate", gate: "SUM" },
      { id: "carry", kind: "gate", gate: "CARRY" },
      { id: "S", kind: "output", label: "SUM" },
      { id: "C", kind: "output", label: "CARRY" },
    ],
    edges: [
      { from: "A", to: "sum", port: 0 },
      { from: "B", to: "sum", port: 1 },
      { from: "A", to: "carry", port: 0 },
      { from: "B", to: "carry", port: 1 },
      { from: "sum", to: "S", port: 0 },
      { from: "carry", to: "C", port: 0 },
    ],
  };
}

function buildFrames(
  preset: WaveformPresetId,
  mode: StimulusMode,
  system: System,
): StimulusFrame[] {
  const circuit = presetCircuit(preset, system);
  switch (mode) {
    case "ramp":
      return rampStimulus(circuit);
    case "sweep":
      return sweepStimulus(circuit);
    case "hold":
      return holdStimulus(circuit);
    default:
      return generateExhaustiveStimulus(circuit);
  }
}

function levelY(
  value: Trit,
  laneTop: number,
  levels: readonly Trit[],
): number {
  const index = levels.indexOf(value);
  const usable = LANE_HEIGHT - LANE_PADDING * 2;
  const fraction = levels.length <= 1 ? 0.5 : Math.max(0, index) / (levels.length - 1);
  return laneTop + LANE_PADDING + (1 - fraction) * usable;
}

/** SVG path for a 3-level step waveform (horizontal/vertical segments only). */
function stepPath(
  values: readonly Trit[],
  laneTop: number,
  levels: readonly Trit[],
): string {
  if (values.length === 0) return "";
  const xAt = (index: number) => LABEL_WIDTH + index * STEP_WIDTH;
  let path = `M ${xAt(0)} ${levelY(values[0], laneTop, levels)}`;
  for (let i = 0; i < values.length; i++) {
    if (i > 0) path += ` V ${levelY(values[i], laneTop, levels)}`;
    path += ` H ${xAt(i + 1)}`;
  }
  return path;
}

function laneTone(signal: LogicalWaveformSignal): string {
  if (signal.kind === "input") return "text-chart-1";
  if (signal.kind === "gate") return "text-chart-2";
  return "text-chart-3";
}

interface WaveformState {
  system: System;
  preset: WaveformPresetId;
  mode: StimulusMode;
  frames: StimulusFrame[];
}

export function LogicalWaveform({ system }: { system: System }) {
  const { lang } = useTernaryLang();
  const w = TERNARY_MODULE_STRINGS[lang].waveform;
  const [state, setState] = useState<WaveformState>(() => ({
    system,
    preset: "half-adder",
    mode: "exhaustive",
    frames: buildFrames("half-adder", "exhaustive", system),
  }));
  const [cursor, setCursor] = useState(0);
  const titleId = useId();

  const current: WaveformState =
    state.system === system
      ? state
      : {
          ...state,
          system,
          frames: buildFrames(state.preset, state.mode, system),
        };

  const circuit = presetCircuit(current.preset, system);
  const trace = evaluateLogicalWaveform(circuit, current.frames);
  const selected = Math.min(cursor, Math.max(0, trace.stepCount - 1));
  const levels = trace.summary.levels;
  const presetInfo =
    WAVEFORM_PRESETS.find((entry) => entry.id === current.preset) ??
    WAVEFORM_PRESETS[0];

  const laneTop = (index: number) => PAD_TOP + index * LANE_HEIGHT;
  const chartWidth = LABEL_WIDTH + trace.stepCount * STEP_WIDTH + PAD_RIGHT;
  const chartHeight = PAD_TOP + trace.signals.length * LANE_HEIGHT + PAD_BOTTOM;

  const selectPreset = (preset: WaveformPresetId) => {
    setState({
      system,
      preset,
      mode: current.mode,
      frames: buildFrames(preset, current.mode, system),
    });
    setCursor(0);
  };

  const selectMode = (mode: StimulusMode) => {
    setState({
      system,
      preset: current.preset,
      mode,
      frames: buildFrames(current.preset, mode, system),
    });
    setCursor(0);
  };

  const resetStimulus = () => {
    setState({
      system,
      preset: current.preset,
      mode: current.mode,
      frames: buildFrames(current.preset, current.mode, system),
    });
    setCursor(0);
  };

  const updateInput = (signalId: string, value: Trit) => {
    const frames = current.frames.map((frame, index) =>
      index === selected ? { ...frame, [signalId]: value } : frame,
    );
    setState({ ...current, frames });
  };

  const cycleInput = (signal: LogicalWaveformSignal) => {
    const value = signal.values[selected] ?? levels[0];
    const index = levels.indexOf(value);
    const next = levels[(Math.max(0, index) + 1) % levels.length];
    updateInput(signal.signalId, next);
  };

  const inputSignals = trace.signals.filter((signal) => signal.kind === "input");
  const editableSig =
    levels.length > 0
      ? levels.map((level) => level).join(" / ")
      : "";

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-lg border border-line bg-void-soft/45 p-3">
        <h3 className="font-display text-lg text-ink">{w.title}</h3>
        <p className="text-muted-foreground text-sm">{w.intro}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{w.badge}</Badge>
          <span className="text-muted-foreground font-mono text-xs">
            {w.levels}: {editableSig}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mono-label text-muted-foreground text-xs uppercase">
          {w.circuit}
        </span>
        {WAVEFORM_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            size="sm"
            variant={current.preset === preset.id ? "default" : "outline"}
            aria-pressed={current.preset === preset.id}
            onClick={() => selectPreset(preset.id)}
          >
            {w.presetNames[preset.id] ?? preset.name}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mono-label text-muted-foreground text-xs uppercase">
          {w.stimulus}
        </span>
        {STIMULUS_MODES.map((mode) => (
          <Button
            key={mode.id}
            type="button"
            size="sm"
            variant={current.mode === mode.id ? "default" : "outline"}
            aria-pressed={current.mode === mode.id}
            onClick={() => selectMode(mode.id)}
          >
            {w.modeNames[mode.id] ?? mode.name}
          </Button>
        ))}
        <Button type="button" size="sm" variant="ghost" onClick={resetStimulus}>
          {w.reset}
        </Button>
      </div>

      <p className="text-muted-foreground text-xs">
        {`${w.presetNames[presetInfo.id] ?? presetInfo.name}: ${w.presetDescriptions[presetInfo.id] ?? presetInfo.description} · ${w.summary(trace.stepCount, trace.summary.signalCount, system)}`}
      </p>

      <div className="overflow-x-auto rounded-lg border border-line bg-void/40 p-3">
        <svg
          role="img"
          aria-labelledby={`${titleId}-title ${titleId}-desc`}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          width={chartWidth}
          height={chartHeight}
          className="min-w-full text-foreground"
        >
          <title id={`${titleId}-title`}>
            {w.svgTitle(w.presetNames[presetInfo.id] ?? presetInfo.name)}
          </title>
          <desc id={`${titleId}-desc`}>
            {w.svgDesc(system, trace.signals.map((signal) => signal.label).join(", "))}
          </desc>

          <rect
            className="text-primary"
            fill="currentColor"
            opacity="0.1"
            x={LABEL_WIDTH + selected * STEP_WIDTH}
            y={PAD_TOP - 8}
            width={STEP_WIDTH}
            height={trace.signals.length * LANE_HEIGHT}
          />
          <line
            className="text-primary"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="3 3"
            x1={LABEL_WIDTH + selected * STEP_WIDTH + STEP_WIDTH / 2}
            y1={PAD_TOP - 8}
            x2={LABEL_WIDTH + selected * STEP_WIDTH + STEP_WIDTH / 2}
            y2={PAD_TOP + trace.signals.length * LANE_HEIGHT}
          />

          {trace.signals.map((signal, lane) => {
            const top = laneTop(lane);
            const mid = top + LANE_HEIGHT / 2;
            return (
              <g key={signal.signalId} className={laneTone(signal)}>
                {levels.map((level) => (
                  <line
                    key={level}
                    stroke="currentColor"
                    opacity="0.12"
                    x1={LABEL_WIDTH}
                    y1={levelY(level, top, levels)}
                    x2={chartWidth - PAD_RIGHT}
                    y2={levelY(level, top, levels)}
                  />
                ))}
                <text
                  x={8}
                  y={mid - 3}
                  fill="currentColor"
                  fontSize="11"
                  fontFamily="ui-monospace, monospace"
                  fontWeight="600"
                >
                  {signal.label}
                </text>
                <text
                  x={8}
                  y={mid + 11}
                  fill="currentColor"
                  opacity="0.65"
                  fontSize="9"
                  fontFamily="ui-monospace, monospace"
                >
                  {w.kinds[signal.kind] ?? signal.kind} · {signal.signalId}
                </text>
                <path
                  d={stepPath(signal.values, top, levels)}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </g>
            );
          })}

          {Array.from({ length: trace.stepCount + 1 }, (_, i) => (
            <line
              key={i}
              className="text-border"
              stroke="currentColor"
              opacity="0.55"
              x1={LABEL_WIDTH + i * STEP_WIDTH}
              y1={PAD_TOP - 8}
              x2={LABEL_WIDTH + i * STEP_WIDTH}
              y2={PAD_TOP + trace.signals.length * LANE_HEIGHT}
            />
          ))}
        </svg>
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground font-mono text-xs">
            {w.stepCursor(selected + 1, trace.stepCount)}
          </span>
          <input
            type="range"
            min={0}
            max={Math.max(0, trace.stepCount - 1)}
            value={selected}
            onChange={(event) => setCursor(Number(event.target.value))}
            aria-label={w.stepCursorLabel}
            className="accent-primary w-full max-w-md"
          />
        </label>

        <div className="flex flex-wrap gap-1" aria-label={w.selectStep}>
          {Array.from({ length: trace.stepCount }, (_, step) => (
            <button
              key={step}
              type="button"
              onClick={() => setCursor(step)}
              aria-pressed={step === selected}
              className={
                step === selected
                  ? "bg-primary text-primary-foreground rounded-md px-2 py-1 font-mono text-xs"
                  : "border-border rounded-md border px-2 py-1 font-mono text-xs"
              }
            >
              {step + 1}
            </button>
          ))}
        </div>
      </div>

      <section className="space-y-2 rounded-lg border border-line bg-void/40 p-4">
        <div className="mono-label text-muted-foreground text-xs uppercase">
          {w.stimulusFrame}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {inputSignals.map((signal) => {
            const value = signal.values[selected] ?? levels[0];
            return (
              <button
                key={signal.signalId}
                type="button"
                onClick={() => cycleInput(signal)}
                aria-label={w.cycleInput(signal.label, selected + 1)}
                className="border-border hover:bg-accent flex items-center gap-2 rounded-md border px-2 py-1"
              >
                <span className="font-mono text-xs">{signal.label}</span>
                <TritCell value={value} system={system} />
              </button>
            );
          })}
          {inputSignals.length === 0 && (
            <span className="text-muted-foreground text-sm">
              {w.noInputs}
            </span>
          )}
        </div>
      </section>

      <section className="space-y-2 rounded-lg border border-line bg-void/40 p-4">
        <div className="mono-label text-muted-foreground text-xs uppercase">
          {w.levelsAt(selected + 1, system)}
        </div>
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {trace.signals.map((signal) => (
            <div
              key={signal.signalId}
              className="border-border flex items-center justify-between gap-2 rounded-md border px-2 py-1"
            >
              <span className="font-mono text-xs">
                {signal.label}
                <span className="text-muted-foreground ml-1 text-[10px]">
                  {w.kinds[signal.kind] ?? signal.kind}
                </span>
              </span>
              <TritCell
                value={signal.values[selected] ?? levels[0]}
                system={system}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
