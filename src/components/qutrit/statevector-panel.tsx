"use client";

import { useState } from "react";
import { cAbs, type QutritCircuitSnapshot } from "@/lib/qutrit";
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
}: {
  mode: QutritMode;
  snapshot: QutritCircuitSnapshot;
}) {
  const [shots, setShots] = useState(1024);
  const [seed, setSeed] = useState(42);
  const [applied, setApplied] = useState<{ shots: number; seed: number } | null>(null);
  const sample = applied ? sampleSnapshot(snapshot, applied.shots, applied.seed) : null;

  return (
    <div className="flex flex-col gap-5">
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
              return (
                <tr key={index} className="align-middle">
                  <td className="border-b border-line/60 px-2 py-1.5 text-ink">
                    {basisLabel(index, mode)}
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5 text-ink tabular-nums">
                    {formatComplex(amplitude)}
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5 text-graphite tabular-nums">
                    {formatProbability(magnitude)}
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-void/40 px-1.5 py-0.5 text-[10px] text-graphite tabular-nums">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full border border-vermilion-300/60"
                        style={{
                          background: `conic-gradient(#e0673d ${formatPhaseDegrees(amplitude)}, #2a2925 0)`,
                        }}
                      />
                      {formatPhaseDegrees(amplitude)}
                    </span>
                  </td>
                  <td className="border-b border-line/60 px-2 py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-right text-ink tabular-nums">
                        {formatProbability(probability)}
                      </span>
                      <span className="h-1.5 min-w-16 flex-1 overflow-hidden rounded-full bg-white/5">
                        <span
                          className="block h-full rounded-full bg-vermilion-400"
                          style={{ width: `${Math.max(0, Math.min(1, probability)) * 100}%` }}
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

      <section className="rounded border border-line bg-void/35 p-3">
        <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
          Seeded shot simulator
        </h3>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
            Shots
            <input
              type="number"
              min={0}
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
            Run shots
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
  );
}
