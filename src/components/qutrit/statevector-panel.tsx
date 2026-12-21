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

const ACCENTS = [
  { from: "#818cf8", to: "#4f46e5", conic: "#818cf8" },
  { from: "#2dd4bf", to: "#0d9488", conic: "#2dd4bf" },
  { from: "#f08a5d", to: "#e0673d", conic: "#e0673d" },
] as const;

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
  const maxShotCount = sample ? Math.max(1, ...sample.counts) : 1;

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
        <div className="rounded-xl border border-line bg-void/60 px-4 py-3 font-mono text-[10px] text-graphite ring-1 ring-white/[0.04]">
          Note: Statevector tab keeps ideal statevector (|ψ⟩); noise ({noise.channel}, p={noise.p}) is active and modeled via density operator ρ in the Density Matrix tab.
        </div>
      )}

      <div className="rounded-xl border border-line bg-void/60 p-4 ring-1 ring-white/[0.04]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
            Basis States
          </h3>
          <span className="font-mono text-[10px] text-graphite/60 tabular-nums">
            {snapshot.state.length} states
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {snapshot.state.map((amplitude, index) => {
            const probability = snapshot.probabilities[index] ?? 0;
            const magnitude = cAbs(amplitude);
            const isCollapsed = collapsedState && index === measurement;
            const isZeroed = collapsedState && index !== measurement;
                  const accent = ACCENTS[index % ACCENTS.length] ?? ACCENTS[0];
            const clamped = Math.max(0, Math.min(1, isZeroed ? 0 : isCollapsed ? 1 : probability));
            const amplitudeLabel = isZeroed
              ? "0.000 + 0.000i"
              : isCollapsed
                ? "1.000 + 0.000i"
                : formatComplex(amplitude);
            const magnitudeLabel = isZeroed ? "0.000" : isCollapsed ? "1.000" : formatProbability(magnitude);

            return (
              <div
                key={index}
                className={`rounded-lg border bg-void/40 px-3 py-2.5 transition-all duration-300 ${
                  isCollapsed ? "border-vermilion-400/40" : "border-line/50"
                } ${isZeroed ? "opacity-30" : ""}`}
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span
                    className={`min-w-14 font-mono text-[13px] ${
                      isCollapsed ? "font-bold text-vermilion-300" : "text-ink"
                    }`}
                  >
                    {basisLabel(index, mode)}
                    {isCollapsed ? " (Collapsed)" : ""}
                  </span>
                  <span className="font-mono text-[11px] text-ink tabular-nums">{amplitudeLabel}</span>
                  <span className="font-mono text-[10px] text-graphite/70 tabular-nums">
                    |ψ| {magnitudeLabel}
                  </span>
                  <span className="ml-auto inline-flex items-center gap-1.5">
                    {!isZeroed && (
                      <>
                        <span
                          aria-hidden="true"
                          className="relative inline-flex size-6 items-center justify-center rounded-full border border-line bg-void/60"
                        >
                          <span
                            className="absolute inset-0 rounded-full"
                            style={{
                              background: `conic-gradient(${accent.conic} ${
                                isCollapsed ? "0deg" : formatPhaseDegrees(amplitude)
                              }, #2a2925 0)`,
                            }}
                          />
                          <span className="relative size-2 rounded-full bg-void" />
                        </span>
                        <span className="w-12 font-mono text-[10px] text-graphite tabular-nums">
                          {isCollapsed ? "0°" : formatPhaseDegrees(amplitude)}
                        </span>
                      </>
                    )}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5">
                    <span
                      className="block h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${clamped * 100}%`,
                        background: `linear-gradient(90deg, ${accent.from}, ${accent.to})`,
                      }}
                    />
                  </span>
                  <span className="w-14 text-right font-mono text-[11px] text-ink tabular-nums">
                    {formatPercent(clamped)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <section className="rounded-xl border border-line bg-void/60 p-4 ring-1 ring-white/[0.04]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
            Projective Measurement &amp; Shot Sampler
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

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="rounded-lg border border-line/60 bg-void/40 p-3">
            <h4 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
              Projective Measurement
            </h4>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-testid="qutrit-measure-action"
                onClick={handleMeasure}
                className="focusable rounded-lg bg-vermilion-500 px-4 py-2 font-mono text-[12px] font-semibold text-white shadow-lg shadow-vermilion-500/25 transition hover:bg-vermilion-400 active:scale-[0.98]"
              >
                Measure
              </button>
              {collapsedState && (
                <span className="font-mono text-[11px] text-ink">
                  Outcome: <span className="text-vermilion-300">{basisLabel(measurement, mode)}</span>
                </span>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-line/60 bg-void/40 p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
                Seeded Shot Simulator
              </h4>
              <span className="font-mono text-[10px] text-graphite/60 tabular-nums">
                {applied ? `${applied.shots} shots · seed ${applied.seed}` : "idle"}
              </span>
            </div>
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
                onClick={() =>
                  setApplied({ shots: Math.max(0, Math.floor(shots)), seed: Math.floor(seed) })
                }
                className="focusable rounded-lg border border-vermilion-400/40 bg-vermilion-500/15 px-3 py-2 font-mono text-[11px] text-vermilion-100 transition hover:bg-vermilion-500/25"
              >
                Run Shots
              </button>
            </div>

            {sample ? (
              <div
                data-testid="qutrit-shot-results"
                className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5"
              >
                {sample.counts.map((count, index) => {
            const accent = ACCENTS[index % ACCENTS.length] ?? ACCENTS[0];
                  const height = Math.max(2, (count / maxShotCount) * 100);
                  return (
                    <div key={index} className="flex flex-col items-center gap-1.5">
                      <span
                        data-testid={`qutrit-shot-count-${index}`}
                        className="font-mono text-[11px] text-ink tabular-nums"
                      >
                        {count}
                      </span>
                      <div className="flex h-24 w-full items-end overflow-hidden rounded-md bg-white/5 ring-1 ring-white/[0.04]">
                        <div
                          aria-hidden="true"
                          className="w-full rounded-t-[3px] transition-all duration-300"
                          style={{
                            height: `${height}%`,
                            background: `linear-gradient(0deg, ${accent.from}, ${accent.to})`,
                          }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-graphite">{basisLabel(index, mode)}</span>
                      <span className="font-mono text-[9px] text-graphite/70 tabular-nums">
                        {formatPercent(count / Math.max(1, applied?.shots ?? 1))}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 font-mono text-[10px] text-graphite/70">
                Run the seeded sampler to see outcome counts.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
