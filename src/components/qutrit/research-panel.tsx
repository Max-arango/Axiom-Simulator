"use client";

import { useMemo, useState } from "react";
import {
  runNoiseSweep,
  serializeResearch,
  type QutritCircuit,
  type NoiseChannel,
  type NoiseSweepResult,
  type ResearchExperimentDocument,
} from "@/lib/qutrit";
import { formatNumber } from "./format";
import { toInitialBasis } from "./qutrit-model";

const inputClass =
  "focusable w-full rounded-lg border border-line/80 bg-void/80 px-2.5 py-1.5 font-mono text-xs text-ink transition hover:border-line focus:border-vermilion-400/60 focus:outline-none focus:ring-2 focus:ring-vermilion-400/20";

export function ResearchPanel({ circuit }: { readonly circuit: QutritCircuit }) {
  const [channel, setChannel] = useState<NoiseChannel>("depolarizing");
  const [pMin, setPMin] = useState<number>(0);
  const [pMax, setPMax] = useState<number>(1);
  const [points, setPoints] = useState<number>(10);
  const [shots, setShots] = useState<number>(1000);
  const [seed, setSeed] = useState<number>(42);

  const [lastRun, setLastRun] = useState<{
    readonly channel: NoiseChannel;
    readonly pMin: number;
    readonly pMax: number;
    readonly points: number;
    readonly shots: number;
    readonly seed: number;
  }>({
    channel: "depolarizing",
    pMin: 0,
    pMax: 1,
    points: 10,
    shots: 1000,
    seed: 42,
  });
  const [runCount, setRunCount] = useState(0);

  // Derived from the current circuit and the last committed sweep parameters, so
  // editing the circuit while the Research tab is open never shows stale results.
  const sweepResult = useMemo<NoiseSweepResult>(
    () =>
      runNoiseSweep({
        circuit,
        channel: lastRun.channel,
        pMin: lastRun.pMin,
        pMax: lastRun.pMax,
        points: lastRun.points,
        shots: lastRun.shots,
        seed: lastRun.seed,
      }),
    [circuit, lastRun, runCount],
  );

  const run = () => {
    const safePoints = Math.max(2, Math.min(101, Math.floor(points)));
    const safeShots = Math.max(0, Math.floor(shots));
    const safeSeed = Math.floor(seed);
    const safePMin = Math.max(0, Math.min(1, pMin));
    const safePMax = Math.max(0, Math.min(1, pMax));
    if (
      !Number.isFinite(safePoints) ||
      !Number.isFinite(safeShots) ||
      !Number.isFinite(safeSeed) ||
      !Number.isFinite(safePMin) ||
      !Number.isFinite(safePMax) ||
      safePMin > safePMax
    ) {
      return;
    }
    setLastRun({
      channel,
      pMin: safePMin,
      pMax: safePMax,
      points: safePoints,
      shots: safeShots,
      seed: safeSeed,
    });
    setRunCount((count) => count + 1);
  };

  const exportJSON = () => {
    const researchDoc: ResearchExperimentDocument = {
      kind: "qutrit-research",
      schemaVersion: 1,
      circuit: {
        schemaVersion: 1,
        name: "Qutrit Research Circuit",
        mode: circuit.numQutrits,
        initial: toInitialBasis(circuit.initial ?? 0),
        steps: [...circuit.steps],
      },
      channel: lastRun.channel,
      sweepParams: {
        pMin: lastRun.pMin,
        pMax: lastRun.pMax,
        points: lastRun.points,
        shots: lastRun.shots,
        seed: lastRun.seed,
      },
      results: {
        points: sweepResult.points.map((pt) => ({
          p: pt.p,
          fidelity: pt.fidelity,
          purity: pt.purity,
          counts: [...pt.counts],
        })),
        digest: sweepResult.digest,
      },
      digest: sweepResult.digest,
    };
    const json = serializeResearch(researchDoc);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "qutrit-research.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const chartWidth = 500;
  const chartHeight = 200;
  const padding = 30;
  const innerW = chartWidth - padding * 2;
  const innerH = chartHeight - padding * 2;

  const pointsData = sweepResult.points;
  const minP = pointsData.length > 0 ? pointsData[0].p : 0;
  const maxP = pointsData.length > 0 ? pointsData[pointsData.length - 1].p : 1;
  const pSpan = maxP - minP || 1;

  const getX = (p: number) => padding + ((p - minP) / pSpan) * innerW;
  const getY = (val: number) => chartHeight - padding - Math.max(0, Math.min(1, val)) * innerH;

  const fidelityPoints = pointsData.map((pt) => `${getX(pt.p)},${getY(pt.fidelity)}`).join(" ");
  const purityPoints = pointsData.map((pt) => `${getX(pt.p)},${getY(pt.purity)}`).join(" ");
  const entropyPoints = pointsData
    .map((pt) => {
      const total = pt.counts.reduce((sum, c) => sum + c, 0);
      const outcomes = pt.counts.length;
      const maxEntropy = outcomes > 1 ? Math.log2(outcomes) : 0;
      if (total <= 0 || maxEntropy <= 0) {
        return `${getX(pt.p)},${getY(0)}`;
      }
      const entropy = pt.counts.reduce((sum, c) => {
        const q = c / total;
        return q > 0 ? sum - q * Math.log2(q) : sum;
      }, 0);
      return `${getX(pt.p)},${getY(entropy / maxEntropy)}`;
    })
    .join(" ");

  const gridValues = [0, 0.25, 0.5, 0.75, 1];
  const gridFracs = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="flex flex-col gap-5 text-ink">
      <div className="rounded-xl border border-line bg-void/60 p-4 ring-1 ring-white/[0.04] space-y-4">
        <div className="space-y-1">
          <h3 className="font-display text-sm text-ink">Noise Parameter Sweep Workbench</h3>
          <p className="text-xs text-graphite">
            Sweep noise probability p over quantum circuits to evaluate robustness, purity, and state fidelity.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-wider text-graphite">
            Channel
            <select
              data-testid="qutrit-research-channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as NoiseChannel)}
              className={inputClass}
            >
              <option value="none">None</option>
              <option value="depolarizing">Depolarizing</option>
              <option value="dephasing">Dephasing</option>
              <option value="amplitude-damping">Amplitude Damping</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-wider text-graphite">
            pMin
            <input
              type="number"
              min={0}
              max={1}
              step={0.01}
              data-testid="qutrit-research-pmin"
              value={pMin}
              onChange={(e) => setPMin(Number(e.target.value))}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-wider text-graphite">
            pMax
            <input
              type="number"
              min={0}
              max={1}
              step={0.01}
              data-testid="qutrit-research-pmax"
              value={pMax}
              onChange={(e) => setPMax(Number(e.target.value))}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-wider text-graphite">
            Points
            <input
              type="number"
              min={2}
              max={101}
              step={1}
              data-testid="qutrit-research-points"
              value={points}
              onChange={(e) => setPoints(Number(e.target.value))}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-wider text-graphite">
            Shots
            <input
              type="number"
              min={0}
              step={1}
              data-testid="qutrit-research-shots"
              value={shots}
              onChange={(e) => setShots(Number(e.target.value))}
              className={inputClass}
            />
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase tracking-wider text-graphite">
            Seed
            <input
              type="number"
              step={1}
              data-testid="qutrit-research-seed"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              className={inputClass}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-line/60 pt-3">
          <button
            type="button"
            data-testid="qutrit-research-run"
            onClick={run}
            className="focusable rounded-lg border border-vermilion-400/50 bg-vermilion-500 px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-white shadow-[0_0_20px_-6px_rgba(224,103,61,0.75)] transition hover:bg-vermilion-400 active:scale-[0.98]"
          >
            Run sweep
          </button>
          <button
            type="button"
            data-testid="qutrit-research-export"
            onClick={exportJSON}
            className="focusable rounded-lg border border-line bg-void-soft/70 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-graphite transition hover:border-line hover:bg-void-soft hover:text-ink"
          >
            Export JSON
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-void/60 p-4 ring-1 ring-white/[0.04] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-display text-xs text-ink uppercase tracking-wider">Fidelity, Purity &amp; Entropy vs p</h4>
          <div className="flex items-center gap-2 rounded-full border border-line bg-void-soft/70 px-2.5 py-1 font-mono text-[10px] text-graphite">
            <span className="uppercase tracking-wider">Digest</span>
            <span data-testid="qutrit-research-digest" className="font-bold text-ink">
              {sweepResult.digest}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-line/60 bg-void/60 p-2">
          <svg
            data-testid="qutrit-research-chart"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-48"
          >
            {gridValues.map((value) => (
              <line
                key={`h-${value}`}
                x1={padding}
                y1={getY(value)}
                x2={chartWidth - padding}
                y2={getY(value)}
                stroke="#ffffff"
                strokeOpacity="0.07"
                strokeWidth="1"
              />
            ))}
            {gridFracs.map((frac) => (
              <line
                key={`v-${frac}`}
                x1={padding + frac * innerW}
                y1={padding}
                x2={padding + frac * innerW}
                y2={chartHeight - padding}
                stroke="#ffffff"
                strokeOpacity="0.05"
                strokeWidth="1"
              />
            ))}
            <line x1={padding} y1={padding} x2={padding} y2={chartHeight - padding} stroke="#3a3935" strokeWidth="1" />
            <line x1={padding} y1={chartHeight - padding} x2={chartWidth - padding} y2={chartHeight - padding} stroke="#3a3935" strokeWidth="1" />
            {pointsData.length > 1 && (
              <polyline fill="none" stroke="#a78bfa" strokeWidth="1.75" strokeOpacity="0.9" points={entropyPoints} />
            )}
            {pointsData.length > 1 && (
              <polyline fill="none" stroke="#e0673d" strokeWidth="2" points={fidelityPoints} />
            )}
            {pointsData.length > 1 && (
              <polyline fill="none" stroke="#38bdf8" strokeWidth="2" points={purityPoints} />
            )}
          </svg>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-graphite">
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-void-soft/60 px-2 py-0.5">
            <span className="size-2 rounded-full bg-[#38bdf8]" /> Purity
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-void-soft/60 px-2 py-0.5">
            <span className="size-2 rounded-full bg-[#e0673d]" /> Fidelity
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-void-soft/60 px-2 py-0.5">
            <span className="size-2 rounded-full bg-[#a78bfa]" /> Entropy
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-void/60 p-4 ring-1 ring-white/[0.04] space-y-3">
        <h4 className="font-display text-xs text-ink uppercase tracking-wider">Sweep Results Table</h4>
        <div className="overflow-x-auto rounded-lg border border-line/60">
          <table className="w-full border-collapse font-mono text-[11px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-graphite/70">
                <th className="border-b border-line bg-void-soft/40 px-3 py-2">p</th>
                <th className="border-b border-line bg-void-soft/40 px-3 py-2">Fidelity</th>
                <th className="border-b border-line bg-void-soft/40 px-3 py-2">Purity</th>
                <th className="border-b border-line bg-void-soft/40 px-3 py-2">Counts Summary</th>
              </tr>
            </thead>
            <tbody>
              {sweepResult.points.map((pt, index) => (
                <tr
                  key={index}
                  data-testid="qutrit-research-row"
                  className={`align-middle transition-colors hover:bg-white/[0.05] ${
                    index % 2 === 0 ? "bg-void/20" : "bg-void-soft/20"
                  }`}
                >
                  <td className="border-b border-line/60 px-3 py-1.5 text-ink tabular-nums">{formatNumber(pt.p, 4)}</td>
                  <td className="border-b border-line/60 px-3 py-1.5 text-ink tabular-nums">{formatNumber(pt.fidelity, 4)}</td>
                  <td className="border-b border-line/60 px-3 py-1.5 text-ink tabular-nums">{formatNumber(pt.purity, 4)}</td>
                  <td className="border-b border-line/60 px-3 py-1.5 text-graphite tabular-nums">{pt.counts.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
