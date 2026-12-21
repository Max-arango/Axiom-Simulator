"use client";

import { useState } from "react";
import type { SingleGateName, TwoQutritGateName, NoiseChannel } from "@/lib/qutrit";
import { basisLabel, formatAngle } from "./format";
import {
  SINGLE_GATES,
  TWO_QUTRIT_GATES,
  type QutritMode,
} from "./qutrit-model";
import {
  GATE_CATEGORIES,
  getGateVisual,
  type GateVisualMetadata,
} from "./gate-styles";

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
  noise,
  onInitialChange,
  onNoiseChannelChange,
  onNoisePChange,
  onAddSingle,
  onAddTwo,
}: {
  mode: QutritMode;
  initial: 0 | 1 | 2;
  noise: { readonly channel: NoiseChannel; readonly p: number };
  onInitialChange: (initial: 0 | 1 | 2) => void;
  onNoiseChannelChange: (channel: NoiseChannel) => void;
  onNoisePChange: (p: number) => void;
  onAddSingle: (gate: SingleGateName, target: 0 | 1, angle: number) => void;
  onAddTwo: (gate: TwoQutritGateName, control: 0 | 1, target: 0 | 1) => void;
}) {
  const [angle, setAngle] = useState(Math.PI / 2);
  const [target, setTarget] = useState<0 | 1>(0);
  const [control, setControl] = useState<0 | 1>(0);
  const [twoTarget, setTwoTarget] = useState<0 | 1>(1);
  const twoValid = control !== twoTarget;
  const [hoveredGate, setHoveredGate] = useState<GateVisualMetadata | null>(null);

  return (
    <aside
      aria-label="Qutrit circuit builder"
      className="overflow-hidden rounded-xl border border-line bg-gradient-to-b from-void-soft/90 to-void/95 shadow-sm ring-1 ring-white/[0.04]"
    >
      <section className="border-b border-line px-3.5 py-3.5">
        <SectionTitle>Initial state</SectionTitle>
        <div className="flex gap-1.5">
          {([0, 1, 2] as const).map((val) => (
            <button
              key={val}
              type="button"
              data-testid={`qutrit-initial-${val}`}
              onClick={() => onInitialChange(val)}
              className={`focusable flex-1 rounded-lg border px-3 py-2 font-mono text-[11px] font-medium transition shadow-xs ${
                initial === val
                  ? "border-vermilion-400/50 bg-vermilion-500/20 text-vermilion-100 shadow-sm ring-1 ring-vermilion-400/40"
                  : "border-line bg-void text-graphite hover:text-ink hover:border-line/80"
              }`}
            >
              {basisLabel(val, mode)}
            </button>
          ))}
        </div>
      </section>

      <section className="border-b border-line px-3.5 py-3.5">
        <div className="mb-2 flex items-center justify-between">
          <SectionTitle>Gate palette</SectionTitle>
          {mode === 2 ? (
            <div className="w-32">
              <QutritSelect
                label="Target"
                value={target}
                onChange={setTarget}
                testId="qutrit-single-target"
              />
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3">
          {GATE_CATEGORIES.map((category) => {
            const firstVisual = getGateVisual(category.gates[0]);
            return (
              <div key={category.title}>
                <div className="mb-1.5 flex items-center gap-1.5">
                  <span className={`inline-block h-2 w-2 rounded-full ${firstVisual.dotClass}`} />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
                    {category.title}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {category.gates.map((gateName) => {
                    const visual = getGateVisual(gateName);
                    const spec = SINGLE_GATES.find((g) => g.name === gateName);
                    const label = spec ? spec.label : visual.shortSymbol;
                    return (
                      <button
                        key={gateName}
                        type="button"
                        data-testid={`qutrit-gate-${gateName}`}
                        title={visual.description}
                        aria-label={`${label}: ${visual.description}`}
                        onClick={() => onAddSingle(gateName, mode === 1 ? 0 : target, angle)}
                        onMouseEnter={() => setHoveredGate(visual)}
                        onMouseLeave={() => setHoveredGate(null)}
                        onFocus={() => setHoveredGate(visual)}
                        onBlur={() => setHoveredGate(null)}
                        className={`focusable rounded-lg border px-2.5 py-2 font-mono text-[11px] font-medium transition shadow-xs ${visual.tileClass}`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{label}</span>
                          <span className="text-[10px] opacity-70">{visual.shortSymbol}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3.5 rounded-lg border border-line bg-void-soft/50 p-2.5">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-graphite">
            <span>Angle θ / φ</span>
            <span data-testid="qutrit-angle-value" className="text-ink tabular-nums">
              {formatAngle(angle)}
            </span>
          </div>
          <input
            type="range"
            data-testid="qutrit-angle"
            min={0}
            max={2 * Math.PI}
            step={Math.PI / 12}
            value={angle}
            onChange={(event) => setAngle(Number(event.target.value))}
            className="w-full accent-vermilion-400"
          />
          <div className="mt-2 flex items-center justify-between gap-1">
            {[
              { label: "π/6", value: Math.PI / 6 },
              { label: "π/4", value: Math.PI / 4 },
              { label: "π/3", value: Math.PI / 3 },
              { label: "π/2", value: Math.PI / 2 },
              { label: "π", value: Math.PI },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setAngle(chip.value)}
                className="focusable rounded border border-line bg-void px-1.5 py-0.5 font-mono text-[10px] text-graphite hover:border-vermilion-400/50 hover:text-vermilion-200 transition"
              >
                {chip.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] leading-snug text-graphite/70">
            θ drives R gates; φ drives phase gates.
          </p>
        </div>

        <div className="mt-3 rounded-lg border border-line bg-void-soft/80 px-2.5 py-2 font-mono text-[10px] text-graphite">
          <span className="font-semibold text-ink">
            {hoveredGate ? hoveredGate.name : "SU(3) Action"}
          </span>
          : {hoveredGate ? hoveredGate.description : "Hover a gate to see its 3-level SU(3) action"}
        </div>
      </section>

      {mode === 2 ? (
        <section className="border-b border-line px-3.5 py-3.5">
          <div className="mb-2 flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-400" />
            <SectionTitle>Two-qutrit gates</SectionTitle>
          </div>
          <div className="mb-2.5 flex flex-col gap-1.5">
            <QutritSelect
              label="Control"
              value={control}
              onChange={setControl}
              testId="qutrit-two-control"
            />
            <QutritSelect
              label="Target"
              value={twoTarget}
              onChange={setTwoTarget}
              testId="qutrit-two-target"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {TWO_QUTRIT_GATES.map((gate) => {
              const visual = getGateVisual(gate.name);
              return (
                <button
                  key={gate.name}
                  type="button"
                  data-testid={`qutrit-gate-${gate.name}`}
                  disabled={!twoValid}
                  title={visual.description}
                  aria-label={`${gate.label}: ${visual.description}`}
                  onClick={() => onAddTwo(gate.name, control, twoTarget)}
                  onMouseEnter={() => setHoveredGate(visual)}
                  onMouseLeave={() => setHoveredGate(null)}
                  onFocus={() => setHoveredGate(visual)}
                  onBlur={() => setHoveredGate(null)}
                  className={`focusable rounded-lg border px-2.5 py-2 font-mono text-[11px] font-medium transition shadow-xs ${visual.tileClass} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <div className="flex items-center justify-between">
                    <span>{gate.label}</span>
                    <span className="text-[10px] opacity-70">{visual.shortSymbol}</span>
                  </div>
                </button>
              );
            })}
          </div>
          {!twoValid ? (
            <p className="mt-1.5 text-[10px] text-vermilion-300">
              Control and target must differ.
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="px-3.5 py-3.5">
        <div className="mb-2 flex items-center justify-between">
          <SectionTitle>Noise model</SectionTitle>
          {noise.channel !== "none" && noise.p > 0 ? (
            <span className="rounded-full bg-vermilion-500/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-vermilion-200 ring-1 ring-vermilion-400/30">
              Active
            </span>
          ) : null}
        </div>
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
    </aside>
  );
}
