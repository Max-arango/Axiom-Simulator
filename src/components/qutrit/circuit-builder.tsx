"use client";

import { useState } from "react";
import type { QutritGateStep, SingleGateName, TwoQutritGateName, NoiseChannel } from "@/lib/qutrit";
import { basisLabel, formatAngle, gateStepLabel } from "./format";
import {
  SINGLE_GATES,
  TWO_QUTRIT_GATES,
  type QutritMode,
} from "./qutrit-model";

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
      {children}
    </h2>
  );
}

function QutritSelect({
  label,
  value,
  onChange,
  testId,
}: {
  label: string;
  value: 0 | 1;
  onChange: (value: 0 | 1) => void;
  testId: string;
}) {
  return (
    <label className="flex items-center justify-between gap-2 font-mono text-[11px] text-graphite">
      <span>{label}</span>
      <select
        data-testid={testId}
        value={value}
        onChange={(event) => onChange(event.target.value === "1" ? 1 : 0)}
        className="focusable rounded border border-line bg-void px-1.5 py-1 text-[11px] text-ink"
      >
        <option value="0">q0</option>
        <option value="1">q1</option>
      </select>
    </label>
  );
}

export function QutritCircuitBuilder({
  mode,
  initial,
  steps,
  noise,
  stepIndex,
  maxStep,
  onStepChange,
  onInitialChange,
  onNoiseChannelChange,
  onNoisePChange,
  onAddSingle,
  onAddTwo,
  onMoveStep,
  onInsertStep,
  onRemove,
  onClear,
}: {
  mode: QutritMode;
  initial: 0 | 1 | 2;
  steps: readonly QutritGateStep[];
  noise: { readonly channel: NoiseChannel; readonly p: number };
  stepIndex: number;
  maxStep: number;
  onStepChange: (index: number) => void;
  onInitialChange: (initial: 0 | 1 | 2) => void;
  onNoiseChannelChange: (channel: NoiseChannel) => void;
  onNoisePChange: (p: number) => void;
  onAddSingle: (gate: SingleGateName, target: 0 | 1, angle: number) => void;
  onAddTwo: (gate: TwoQutritGateName, control: 0 | 1, target: 0 | 1) => void;
  onMoveStep: (index: number, direction: "up" | "down") => void;
  onInsertStep: (index: number, step: QutritGateStep) => void;
  onRemove: (index: number) => void;
  onClear: () => void;
}) {
  const [angle, setAngle] = useState(Math.PI / 2);
  const [target, setTarget] = useState<0 | 1>(0);
  const [control, setControl] = useState<0 | 1>(0);
  const [twoTarget, setTwoTarget] = useState<0 | 1>(1);
  const twoValid = control !== twoTarget;

  return (
    <aside
      aria-label="Qutrit circuit builder"
      className="overflow-hidden rounded-lg border border-line bg-void-soft/45"
    >
      <section className="border-b border-line px-3 py-3">
        <SectionTitle>Initial state</SectionTitle>
        <div className="flex gap-1">
          {([0, 1, 2] as const).map((val) => (
            <button
              key={val}
              type="button"
              data-testid={`qutrit-initial-${val}`}
              onClick={() => onInitialChange(val)}
              className={`focusable flex-1 rounded border px-2 py-1.5 font-mono text-[11px] transition ${
                initial === val
                  ? "border-vermilion-400/50 bg-vermilion-500/15 text-vermilion-100"
                  : "border-line bg-void text-graphite hover:text-ink"
              }`}
            >
              {basisLabel(val, mode)}
            </button>
          ))}
        </div>
      </section>

      <section className="border-b border-line px-3 py-3">
        <SectionTitle>Noise model</SectionTitle>
        <div className="flex flex-col gap-2">
          <label className="flex items-center justify-between gap-2 font-mono text-[11px] text-graphite">
            <span>Channel</span>
            <select
              data-testid="qutrit-noise-channel"
              value={noise.channel}
              onChange={(e) => onNoiseChannelChange(e.target.value as NoiseChannel)}
              className="focusable rounded border border-line bg-void px-1.5 py-1 text-[11px] text-ink"
            >
              <option value="none">None</option>
              <option value="depolarizing">Depolarizing</option>
              <option value="dephasing">Dephasing</option>
              <option value="amplitude-damping">Amplitude Damping</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 font-mono text-[11px] text-graphite">
            <span className="flex items-center justify-between">
              <span>Strength p</span>
              <span className="text-ink tabular-nums">{noise.p.toFixed(2)}</span>
            </span>
            <input
              type="number"
              data-testid="qutrit-noise-p"
              min={0}
              max={1}
              step={0.01}
              value={noise.p}
              onChange={(e) => onNoisePChange(Number(e.target.value))}
              className="focusable rounded border border-line bg-void px-2 py-1 font-mono text-[11px] text-ink tabular-nums"
            />
          </label>
        </div>
      </section>

      <section className="border-b border-line px-3 py-3">
        <SectionTitle>Gate palette</SectionTitle>

        {mode === 2 ? (
          <div className="mb-2 flex flex-col gap-1.5">
            <QutritSelect
              label="Single target"
              value={target}
              onChange={setTarget}
              testId="qutrit-single-target"
            />
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-1">
          {SINGLE_GATES.map((gate) => (
            <button
              key={gate.name}
              type="button"
              data-testid={`qutrit-gate-${gate.name}`}
              onClick={() => onAddSingle(gate.name, mode === 1 ? 0 : target, angle)}
              className="focusable rounded border border-line bg-void px-1 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200"
            >
              {gate.label}
            </button>
          ))}
        </div>

        <label className="mt-2 block font-mono text-[11px] text-graphite">
          <span className="flex items-center justify-between">
            <span>Angle θ / φ</span>
            <span data-testid="qutrit-angle-value" className="text-ink tabular-nums">
              {formatAngle(angle)}
            </span>
          </span>
          <input
            type="range"
            data-testid="qutrit-angle"
            min={0}
            max={2 * Math.PI}
            step={Math.PI / 12}
            value={angle}
            onChange={(event) => setAngle(Number(event.target.value))}
            className="mt-1 w-full accent-vermilion-400"
          />
        </label>
        <p className="mt-1 text-[10px] leading-snug text-graphite/70">
          θ drives R gates; φ drives phase gates.
        </p>
      </section>

      {mode === 2 ? (
        <section className="border-b border-line px-3 py-3">
          <SectionTitle>Two-qutrit gates</SectionTitle>
          <div className="mb-2 flex flex-col gap-1.5">
            <QutritSelect
              label="Control"
              value={control}
              onChange={setControl}
              testId="qutrit-control"
            />
            <QutritSelect
              label="Target"
              value={twoTarget}
              onChange={setTwoTarget}
              testId="qutrit-two-target"
            />
          </div>
          <div className="grid grid-cols-2 gap-1">
            {TWO_QUTRIT_GATES.map((gate) => (
              <button
                key={gate.name}
                type="button"
                data-testid={`qutrit-gate-${gate.name}`}
                disabled={!twoValid}
                onClick={() => onAddTwo(gate.name, control, twoTarget)}
                className="focusable rounded border border-line bg-void px-1 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {gate.label}
              </button>
            ))}
          </div>
          {!twoValid ? (
            <p className="mt-1 text-[10px] text-vermilion-300">
              Control and target must differ.
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="border-b border-line px-3 py-3">
        <div className="mb-2 flex items-center justify-between">
          <SectionTitle>Circuit</SectionTitle>
          <button
            type="button"
            data-testid="qutrit-clear"
            onClick={onClear}
            className="focusable rounded border border-line px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200"
          >
            Clear
          </button>
        </div>
        <ol data-testid="qutrit-circuit-steps" className="flex flex-col gap-1">
          {steps.length === 0 ? (
            <li className="rounded border border-dashed border-line px-2 py-2 text-center font-mono text-[10px] text-graphite/70">
              No gates yet
            </li>
          ) : null}
          {steps.map((step, index) => (
            <li
              key={`${index}-${gateStepLabel(step)}`}
              data-testid="qutrit-step"
              className="flex flex-col gap-1 rounded border border-line/70 bg-void/40 p-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate font-mono text-[11px] text-ink">
                  <span className="mr-1.5 text-graphite/60">{index + 1}</span>
                  {gateStepLabel(step)}
                  {step.kind === "single" && step.theta !== undefined ? (
                    <span className="ml-1 text-graphite">({formatAngle(step.theta)})</span>
                  ) : null}
                  {step.kind === "single" && step.phi !== undefined ? (
                    <span className="ml-1 text-graphite">({formatAngle(step.phi)})</span>
                  ) : null}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={index === 0}
                    data-testid={`qutrit-move-up-${index}`}
                    onClick={() => onMoveStep(index, "up")}
                    className="focusable rounded px-1 py-0.5 text-[10px] text-graphite hover:text-vermilion-200 disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={index === steps.length - 1}
                    data-testid={`qutrit-move-down-${index}`}
                    onClick={() => onMoveStep(index, "down")}
                    className="focusable rounded px-1 py-0.5 text-[10px] text-graphite hover:text-vermilion-200 disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label="Insert before"
                    data-testid={`qutrit-insert-${index}`}
                    onClick={() => onInsertStep(index, step)}
                    className="focusable rounded px-1 py-0.5 text-[10px] text-graphite hover:text-vermilion-200"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove step ${index + 1}`}
                    data-testid={`qutrit-remove-${index}`}
                    onClick={() => onRemove(index)}
                    className="focusable rounded px-1 py-0.5 text-[11px] text-graphite hover:text-vermilion-200"
                  >
                    ×
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="px-3 py-3">
        <SectionTitle>Step scrubber</SectionTitle>
        <label className="block font-mono text-[11px] text-graphite">
          <span className="flex items-center justify-between">
            <span>Snapshot</span>
            <span className="text-ink tabular-nums">
              {stepIndex} / {maxStep}
            </span>
          </span>
          <input
            type="range"
            data-testid="qutrit-scrubber"
            min={0}
            max={maxStep}
            step={1}
            value={stepIndex}
            onChange={(event) => onStepChange(Number(event.target.value))}
            className="mt-1 w-full accent-vermilion-400"
          />
        </label>
      </section>
    </aside>
  );
}
