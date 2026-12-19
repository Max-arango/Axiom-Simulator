"use client";

import { useState } from "react";
import { cAbs, type QutritCircuitSnapshot, measureWithSeed, type NoiseChannel } from "@/lib/qutrit";
import {
  basisLabel,
  formatComplex,
  formatPercent,
  formatPhaseDegrees,
  formatProbability,
} from "./format";
import { sampleSnapshot, type QutritMode } from "./qutrit-model";

export function StatevectorPanel({
  mode,
  snapshot,
  noise,
  collapsedOutcome,
  onMeasured,
  onResetMeasurement,
}: {
  mode: QutritMode;
  snapshot: QutritCircuitSnapshot;
  noise?: { readonly channel: NoiseChannel; readonly p: number };
  collapsedOutcome: number | null;
  onMeasured: (outcome: number) => void;
  onResetMeasurement: () => void;
}) {
  const [shots, setShots] = useState(1024);
  const [seed, setSeed] = useState(42);
  const [applied, setApplied] = useState<{ shots: number; seed: number } | null>(null);
  const sample = applied ? sampleSnapshot(snapshot, applied.shots, applied.seed) : null;

  const handleMeasure = () => {
    const safeSeed = Number.isFinite(seed) ? Math.floor(seed) : 0;
    onMeasured(measureWithSeed(snapshot.state, safeSeed).outcome);
  };

  const measurement = collapsedOutcome;
  const collapsedState = measurement !== null;
  const hasNoise = noise && noise.channel !== "none";

  return (
    <div className="flex flex-col gap-5">
      {hasNoise && (
        <div className="rounded border border-line bg-void/35 px-3 py-2 font-mono text-[10px] text-graphite">
          Note: Statevector tab keeps ideal statevector (|ψ⟩); noise ({noise.channel}, p={noise.p}) is active and modeled via density operator ρ in the Density Matrix tab.
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse font-mono text-[11px]">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-graphite/70">
              <th className="border-b border-line px-2 py-1.5 font-medium">Basis</th>
              <th className="border-b border-line px-2 py-1.5 font-medium">Amplitude</th>
              <th className="border-b border-line px-2 py-1.5 font-medium">|ψ|</th>
              <th className="border-b border-line px-2 py-1.5 font-medium">Phase</th>
              <th className="border-b border-line px-2 py-1.5 font-medium">Probability</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.state.map((amplitude, index) => {
              const probability = snapshot.probabilities[index] ?? 0;
              const magnitude = cAbs(amplitude);
              const isCollapsed = collapsedState && index === measurement;
              const isZeroed = collapsedState && index !== measurement;

              return (
                <tr key={index} className={`align-middle ${isZeroed ? "opacity-30" : ""}`}>
                  <td className={`border-b border-line/60 px-2 py-1.5 text-ink ${isCollapsed ? "text-vermilion-300 font-bold" : ""}`}>
                    {basisLabel(index, mode)}
                    {isCollapsed ? " (Collapsed)" : ""}
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5 text-ink tabular-nums">
                    {isZeroed ? "0.000 + 0.000i" : isCollapsed ? "1.000 + 0.000i" : formatComplex(amplitude)}
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5 text-graphite tabular-nums">
                    {isZeroed ? "0.000" : isCollapsed ? "1.000" : formatProbability(magnitude)}
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5">
                    {!isZeroed && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-void/40 px-1.5 py-0.5 text-[10px] text-graphite tabular-nums">
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-full border border-vermilion-300/60"
                          style={{
                            background: `conic-gradient(#e0673d ${isCollapsed ? "0deg" : formatPhaseDegrees(amplitude)}, #2a2925 0)`,
                          }}
                        />
                        {isCollapsed ? "0°" : formatPhaseDegrees(amplitude)}
                      </span>
                    )}
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-right text-ink tabular-nums">
                        {isZeroed ? "0.000" : isCollapsed ? "1.000" : formatProbability(probability)}
                      </span>
                      <span className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-white/5">
                        <span
                          className="block h-full rounded-full bg-vermilion-400"
                          style={{ width: `${(isZeroed ? 0 : isCollapsed ? 1 : Math.max(0, Math.min(1, probability))) * 100}%` }}
                        />
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-4">
        <section className="flex-1 rounded border border-line bg-void/35 p-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
              Projective Measurement
            </h3>
            {collapsedState && (
              <button
                type="button"
                onClick={onResetMeasurement}
                className="text-[10px] text-vermilion-300 hover:underline"
              >
                Reset
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="qutrit-measure-action"
              onClick={handleMeasure}
              className="focusable rounded border border-vermilion-400/40 bg-vermilion-500/15 px-3 py-1.5 font-mono text-[11px] text-vermilion-100 transition hover:bg-vermilion-500/25"
            >
              Measure
            </button>
            {collapsedState && (
              <span className="font-mono text-[11px] text-ink">
                Outcome: <span className="text-vermilion-300">{basisLabel(measurement, mode)}</span>
              </span>
            )}
          </div>
        </section>

        <section className="flex-[2] rounded border border-line bg-void/35 p-3">
          <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
            Seeded shot simulator
          </h3>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
              Shots
              <input
                type="number"
                min={0}
                max={100000}
                step={1}
                value={shots}
                onChange={(event) => setShots(Number(event.target.value))}
                className="focusable w-24 rounded border border-line bg-void px-2 py-1 font-mono text-[12px] text-ink tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
              Seed
              <input
                type="number"
                step={1}
                value={seed}
                onChange={(event) => setSeed(Number(event.target.value))}
                className="focusable w-24 rounded border border-line bg-void px-2 py-1 font-mono text-[12px] text-ink tabular-nums"
              />
            </label>
            <button
              type="button"
              data-testid="qutrit-run-shots"
              onClick={() => setApplied({ shots: Math.max(0, Math.floor(shots)), seed: Math.floor(seed) })}
              className="focusable rounded border border-vermilion-400/40 bg-vermilion-500/15 px-3 py-1.5 font-mono text-[11px] text-vermilion-100 transition hover:bg-vermilion-500/25"
            >
              Sample
            </button>
          </div>

          {sample ? (
            <div
              data-testid="qutrit-shot-results"
              className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-5"
            >
              {sample.counts.map((count, index) => (
                <div
                  key={index}
                  className="rounded border border-line/70 bg-void/45 px-2 py-1.5 text-center font-mono"
                >
                  <div className="text-[10px] text-graphite">{basisLabel(index, mode)}</div>
                  <div
                    data-testid={`qutrit-shot-count-${index}`}
                    className="text-[13px] text-ink tabular-nums"
                  >
                    {count}
                  </div>
                  <div className="text-[9px] text-graphite/70">
                    {formatPercent(sample.counts[index] / Math.max(1, applied?.shots ?? 1))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-3 font-mono text-[10px] text-graphite/70">
              Run the seeded sampler to see outcome counts.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
