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

  return (
    <div className="flex flex-col gap-5 text-ink">
      <div className="rounded border border-line bg-void/35 p-3 space-y-3">
        <h3 className="font-display text-sm text-ink">Noise Parameter Sweep Workbench</h3>
        <p className="text-xs text-graphite">
          Sweep noise probability p over quantum circuits to evaluate robustness, purity, and state fidelity.
        </p>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase text-graphite">
            Channel
            <select
              data-testid="qutrit-research-channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as NoiseChannel)}
              className="focusable rounded border border-line bg-void px-2 py-1 text-xs text-ink"
            >
              <option value="none">None</option>
              <option value="depolarizing">Depolarizing</option>
              <option value="dephasing">Dephasing</option>
              <option value="amplitude-damping">Amplitude Damping</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase text-graphite">
            pMin
            <input
              type="number"
              min={0}
              max={1}
              step={0.01}
              data-testid="qutrit-research-pmin"
              value={pMin}
              onChange={(e) => setPMin(Number(e.target.value))}
              className="focusable rounded border border-line bg-void px-2 py-1 font-mono text-xs text-ink"
            />
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase text-graphite">
            pMax
            <input
              type="number"
              min={0}
              max={1}
              step={0.01}
              data-testid="qutrit-research-pmax"
              value={pMax}
              onChange={(e) => setPMax(Number(e.target.value))}
              className="focusable rounded border border-line bg-void px-2 py-1 font-mono text-xs text-ink"
            />
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase text-graphite">
            Points
            <input
              type="number"
              min={2}
              max={101}
              step={1}
              data-testid="qutrit-research-points"
              value={points}
              onChange={(e) => setPoints(Number(e.target.value))}
              className="focusable rounded border border-line bg-void px-2 py-1 font-mono text-xs text-ink"
            />
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase text-graphite">
            Shots
            <input
              type="number"
              min={0}
              step={1}
              data-testid="qutrit-research-shots"
              value={shots}
              onChange={(e) => setShots(Number(e.target.value))}
              className="focusable rounded border border-line bg-void px-2 py-1 font-mono text-xs text-ink"
            />
          </label>

          <label className="flex flex-col gap-1 font-mono text-[10px] uppercase text-graphite">
            Seed
            <input
              type="number"
              step={1}
              data-testid="qutrit-research-seed"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              className="focusable rounded border border-line bg-void px-2 py-1 font-mono text-xs text-ink"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            data-testid="qutrit-research-run"
            onClick={run}
            className="focusable rounded border border-vermilion-400/40 bg-vermilion-500/15 px-3 py-1.5 font-mono text-[11px] text-vermilion-100 transition hover:bg-vermilion-500/25"
          >
            Run sweep
          </button>
          <button
            type="button"
            data-testid="qutrit-research-export"
            onClick={exportJSON}
            className="focusable rounded border border-line bg-void-soft/70 px-3 py-1.5 font-mono text-[11px] text-graphite transition hover:text-ink"
          >
            Export JSON
          </button>
          <div className="ml-auto flex items-center gap-2 font-mono text-xs text-graphite">
            <span>Digest:</span>
            <span data-testid="qutrit-research-digest" className="text-ink font-bold">
              {sweepResult.digest}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded border border-line bg-void/35 p-3 space-y-2">
        <h4 className="font-display text-xs text-ink uppercase tracking-wider">Fidelity &amp; Purity vs p</h4>
        <svg
          data-testid="qutrit-research-chart"
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-48 rounded bg-void/60 border border-line/60"
        >
          <line x1={padding} y1={padding} x2={padding} y2={chartHeight - padding} stroke="#3a3935" strokeWidth="1" />
          <line x1={padding} y1={chartHeight - padding} x2={chartWidth - padding} y2={chartHeight - padding} stroke="#3a3935" strokeWidth="1" />
          {pointsData.length > 1 && (
            <polyline fill="none" stroke="#e0673d" strokeWidth="2" points={fidelityPoints} />
          )}
          {pointsData.length > 1 && (
            <polyline fill="none" stroke="#38bdf8" strokeWidth="2" points={purityPoints} />
          )}
        </svg>
        <div className="flex items-center gap-4 text-[10px] font-mono text-graphite">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#e0673d]" /> Fidelity</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#38bdf8]" /> Purity</span>
        </div>
      </div>

      <div className="rounded border border-line bg-void/35 p-3 space-y-2">
        <h4 className="font-display text-xs text-ink uppercase tracking-wider">Sweep Results Table</h4>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-[11px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-graphite/70">
                <th className="border-b border-line px-2 py-1.5">p</th>
                <th className="border-b border-line px-2 py-1.5">Fidelity</th>
                <th className="border-b border-line px-2 py-1.5">Purity</th>
                <th className="border-b border-line px-2 py-1.5">Counts Summary</th>
              </tr>
            </thead>
            <tbody>
              {sweepResult.points.map((pt, index) => (
                <tr key={index} data-testid="qutrit-research-row" className="align-middle">
                  <td className="border-b border-line/60 px-2 py-1.5 text-ink tabular-nums">{formatNumber(pt.p, 4)}</td>
                  <td className="border-b border-line/60 px-2 py-1.5 text-ink tabular-nums">{formatNumber(pt.fidelity, 4)}</td>
                  <td className="border-b border-line/60 px-2 py-1.5 text-ink tabular-nums">{formatNumber(pt.purity, 4)}</td>
                  <td className="border-b border-line/60 px-2 py-1.5 text-graphite tabular-nums">{pt.counts.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
