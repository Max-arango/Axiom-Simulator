"use client";

import { useMemo, useState } from "react";
import {
  CIRCUIT_BENCHMARK_IDS,
  RESEARCH_EXPERIMENT_PRESETS,
  compareWithBinaryBaseline,
  computeConversionCost,
  runExperiment,
  serializeExperimentResult,
  verifyReproducibility,
  type CircuitBenchmarkId,
  type ExperimentConfig,
  type ExperimentKind,
  type ExperimentResult,
  type ExperimentRow,
  type ExperimentSummary,
  type ReproducibilityReport,
  type System,
} from "@/lib/ternary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const MAX_SEED = 0xffffffff;
const TRIT_WIDTHS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const DEFAULT_WIDTH = 6;
const DEFAULT_BENCHMARK: CircuitBenchmarkId = "n-trit-adder";

function presetFor(id: string): ExperimentConfig {
  const preset = RESEARCH_EXPERIMENT_PRESETS.find((entry) => entry.id === id);
  return preset ?? RESEARCH_EXPERIMENT_PRESETS[0];
}

function buildConfig(
  preset: ExperimentConfig,
  seed: number,
  system: System,
): ExperimentConfig {
  return { ...preset, seed, system };
}

function parseSeed(value: string): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  const truncated = Math.trunc(numeric);
  if (truncated < 0) return 0;
  if (truncated > MAX_SEED) return MAX_SEED;
  return truncated;
}

const RESULT_COLUMNS: Readonly<Record<ExperimentKind, readonly string[]>> = {
  "radix-sweep": [
    "width",
    "states",
    "equivBits",
    "ternaryCost",
    "binaryCost",
    "ratio",
    "min",
    "max",
  ],
  "arithmetic-sweep": [
    "width",
    "sample",
    "a",
    "b",
    "sum",
    "product",
    "carries",
    "overflow",
    "add/sub/mul mismatch",
  ],
  "sequential-benchmark": ["cycle", "changed", "cumulative"],
  "gate-distribution": ["gate", "arity", "samples", "counts"],
};

function rowValues(row: ExperimentRow): readonly string[] {
  switch (row.kind) {
    case "radix-sweep":
      return [
        String(row.width),
        String(row.states),
        String(row.equivalentBits),
        String(row.ternaryCost),
        String(row.binaryCost),
        row.radixEconomyRatio.toFixed(3),
        String(row.minValue),
        String(row.maxValue),
      ];
    case "arithmetic-sweep":
      return [
        String(row.width),
        String(row.sample),
        String(row.a),
        String(row.b),
        String(row.sum),
        String(row.product),
        String(row.carries),
        String(row.overflow),
        `${row.addMismatch}/${row.subMismatch}/${row.mulMismatch}`,
      ];
    case "sequential-benchmark":
      return [
        String(row.cycle),
        String(row.changedSignals),
        String(row.cumulativeTransitions),
      ];
    case "gate-distribution":
      return [
        row.gate,
        String(row.arity),
        String(row.samples),
        row.counts.map((entry) => `${entry.trit}:${entry.count}`).join(" · "),
      ];
    default: {
      const exhaustive: never = row;
      throw new Error(`unknown experiment row ${String(exhaustive)}`);
    }
  }
}

function summaryEntries(
  summary: ExperimentSummary,
): readonly (readonly [string, string])[] {
  switch (summary.kind) {
    case "radix-sweep":
      return [
        ["widths", String(summary.widthCount)],
        ["max width", String(summary.maxWidth)],
        ["max states", String(summary.maxStates)],
      ];
    case "arithmetic-sweep":
      return [
        ["samples", String(summary.totalSamples)],
        ["mismatches", String(summary.totalMismatches)],
        ["carries", String(summary.totalCarries)],
        ["overflows", String(summary.totalOverflows)],
      ];
    case "sequential-benchmark":
      return [
        ["cycles", String(summary.cycles)],
        ["transitions", String(summary.totalTransitions)],
        ["final state digest", summary.finalStateDigest],
      ];
    case "gate-distribution":
      return [
        ["gates", String(summary.gateCount)],
        ["samples", String(summary.totalSamples)],
      ];
    default: {
      const exhaustive: never = summary;
      throw new Error(`unknown experiment summary ${String(exhaustive)}`);
    }
  }
}

interface ReadoutProps {
  readonly label: string;
  readonly value: string;
  readonly testId?: string;
}

function Readout({ label, value, testId }: ReadoutProps) {
  return (
    <div className="flex flex-col gap-0.5 rounded border border-line/70 bg-void/40 px-2 py-1.5">
      <span className="text-[10px] uppercase tracking-[0.14em] text-graphite/70">
        {label}
      </span>
      <span
        data-testid={testId}
        className="font-mono text-xs tabular-nums text-ink"
      >
        {value}
      </span>
    </div>
  );
}

export interface ResearchWorkbenchProps {
  readonly system: System;
}

/** Keying the session by system rebuilds the experiment state cleanly when the
 *  lab-wide balanced/unbalanced switch changes. */
export function ResearchWorkbench({ system }: ResearchWorkbenchProps) {
  return <ResearchWorkbenchSession key={system} system={system} />;
}

function ResearchWorkbenchSession({ system }: ResearchWorkbenchProps) {
  const defaultPreset = RESEARCH_EXPERIMENT_PRESETS[0];
  const [presetId, setPresetId] = useState(defaultPreset.id);
  const [seedText, setSeedText] = useState(String(defaultPreset.seed));
  const [result, setResult] = useState<ExperimentResult>(() =>
    runExperiment(buildConfig(defaultPreset, defaultPreset.seed, system)),
  );
  const [report, setReport] = useState<ReproducibilityReport | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null);
  const [width, setWidth] = useState<number>(DEFAULT_WIDTH);
  const [benchmarkId, setBenchmarkId] =
    useState<CircuitBenchmarkId>(DEFAULT_BENCHMARK);

  const currentPreset = presetFor(presetId);
  const seed = parseSeed(seedText);

  const conversionCost = useMemo(
    () => computeConversionCost(width, system),
    [width, system],
  );
  const baseline = useMemo(
    () => compareWithBinaryBaseline(benchmarkId, { system, width }),
    [benchmarkId, system, width],
  );
  const json = useMemo(() => serializeExperimentResult(result), [result]);

  const columns = RESULT_COLUMNS[result.config.kind];
  const summary = summaryEntries(result.summary);

  const selectPreset = (id: string) => {
    const preset = presetFor(id);
    setPresetId(preset.id);
    setSeedText(String(preset.seed));
    setReport(null);
    setDownloadStatus(null);
  };

  const run = () => {
    setResult(runExperiment(buildConfig(currentPreset, seed, system)));
    setReport(null);
    setDownloadStatus(null);
  };

  const verify = () => {
    setReport(
      verifyReproducibility(
        result,
        buildConfig(currentPreset, seed, system),
      ),
    );
  };

  const download = () => {
    try {
      if (
        typeof document === "undefined" ||
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        setDownloadStatus("Download unavailable; copy from the preview below.");
        return;
      }
      const blob = new Blob([json], { type: "application/json;charset=utf-8" });
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `axiom-experiment-${result.config.id}-${result.digest}.json`;
      link.click();
      URL.revokeObjectURL(href);
      setDownloadStatus("JSON download started.");
    } catch {
      setDownloadStatus("Download failed; copy from the preview below.");
    }
  };

  const ternaryCircuit = baseline.ternary.circuit;
  const binaryCircuit = baseline.binary.circuit;
  const baselineRows: {
    readonly metric: string;
    readonly ternary: string;
    readonly binary: string;
  }[] = [
    {
      metric: "word width",
      ternary: `${baseline.ternary.wordWidth} trits`,
      binary: `${baseline.binary.wordWidth} bits`,
    },
    {
      metric: "state space",
      ternary: String(baseline.ternary.stateSpace),
      binary: String(baseline.binary.stateSpace),
    },
    {
      metric: "matched min",
      ternary: String(baseline.matchedIntegerRange.ternaryMin),
      binary: String(baseline.matchedIntegerRange.binaryMin),
    },
    {
      metric: "matched max",
      ternary: String(baseline.matchedIntegerRange.ternaryMax),
      binary: String(baseline.matchedIntegerRange.binaryMax),
    },
    {
      metric: "binary covers range",
      ternary: "—",
      binary: String(baseline.matchedIntegerRange.binaryCoversTernaryRange),
    },
    ...(ternaryCircuit && binaryCircuit
      ? [
          {
            metric: "gate count",
            ternary: String(ternaryCircuit.gateCount),
            binary: String(binaryCircuit.gateCount),
          },
          {
            metric: "wire count",
            ternary: String(ternaryCircuit.wireCount),
            binary: String(binaryCircuit.wireCount),
          },
          {
            metric: "depth",
            ternary: String(ternaryCircuit.depth),
            binary: String(binaryCircuit.depth),
          },
          {
            metric: "max fan-out",
            ternary: String(ternaryCircuit.maxFanOut),
            binary: String(binaryCircuit.maxFanOut),
          },
          {
            metric: "state elements",
            ternary: String(ternaryCircuit.stateElementCount),
            binary: String(binaryCircuit.stateElementCount),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 text-ink">
      <div className="space-y-2 rounded-lg border border-line bg-void-soft/45 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg text-ink">Research workbench</h3>
          <Badge variant="outline" data-testid="research-system">
            {`${system} system`}
          </Badge>
        </div>
        <p className="text-muted-foreground text-sm">
          Deterministic, reproducible logical experiments over the classical
          ternary engine. Every readout is a falsifiable count computed by the
          library; no voltage, energy, latency or physical-superiority claim is
          made.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Classical logical metrics</Badge>
          <Badge variant="secondary" data-testid="research-result-kind">
            {result.config.kind}
          </Badge>
          <span className="text-muted-foreground font-mono text-xs">
            {`${result.config.name} · seed ${result.config.seed} · ${result.config.system}`}
          </span>
        </div>
      </div>

      <section
        className="space-y-3 rounded-lg border border-line bg-void-soft/40 p-3"
        data-testid="research-runner"
      >
        <div className="mono-label text-muted-foreground text-xs uppercase">
          Experiment runner &amp; presets
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="research-preset">Preset</Label>
            <select
              id="research-preset"
              data-testid="research-preset-select"
              aria-label="Experiment preset"
              value={presetId}
              onChange={(event) => selectPreset(event.target.value)}
              className="focusable h-9 w-full rounded-md border border-line bg-void px-2 font-mono text-xs text-ink"
            >
              {RESEARCH_EXPERIMENT_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="research-seed">Seed</Label>
            <Input
              id="research-seed"
              data-testid="research-seed-input"
              type="number"
              min={0}
              max={MAX_SEED}
              step={1}
              value={seedText}
              onChange={(event) => {
                setSeedText(event.target.value);
                setReport(null);
              }}
              className="font-mono text-xs"
            />
            <span className="text-muted-foreground font-mono text-[10px]">
              unsigned 32-bit integer
            </span>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <Button
              type="button"
              size="sm"
              data-testid="research-run"
              className="font-mono tracking-wide"
              onClick={run}
            >
              Run Experiment
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              data-testid="research-verify"
              className="font-mono tracking-wide"
              onClick={verify}
            >
              Verify Reproducibility
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-[10px] uppercase tracking-[0.14em]">
            Canonical digest
          </span>
          <span
            className="font-mono text-xs text-ink"
            data-testid="research-digest"
          >
            {result.digest}
          </span>
          {report ? (
            <Badge
              variant={report.reproducible ? "default" : "destructive"}
              data-testid="research-reproducibility"
            >
              {report.reproducible ? "Reproducible" : "Mismatch"}
            </Badge>
          ) : null}
          {report ? (
            <span
              className="text-muted-foreground font-mono text-[11px]"
              data-testid="research-digest-match"
            >
              {`digestMatch ${String(report.digestMatch)} · diffs ${report.diffs.length}`}
            </span>
          ) : null}
        </div>

        {report && report.diffs.length > 0 ? (
          <ul
            className="space-y-1 font-mono text-[11px] text-destructive"
            data-testid="research-diffs"
          >
            {report.diffs.slice(0, 3).map((diff) => (
              <li key={diff}>{diff}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section
        className="space-y-3 rounded-lg border border-line bg-void-soft/40 p-3"
        data-testid="research-sweep"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="mono-label text-muted-foreground text-xs uppercase">
            Sweep results
          </div>
          <Badge variant="outline" data-testid="research-row-count">
            {`${result.rows.length} rows`}
          </Badge>
        </div>

        <div
          className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
          data-testid="research-summary"
        >
          {summary.map(([label, value]) => (
            <Readout key={label} label={label} value={value} />
          ))}
        </div>

        <Table data-testid="research-sweep-table" className="font-mono text-[11px]">
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column} className="font-mono">
                  {column}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.length === 0 ? (
              <TableRow>
                <TableCell
                  className="text-muted-foreground"
                  colSpan={columns.length}
                >
                  This experiment produced no rows.
                </TableCell>
              </TableRow>
            ) : (
              result.rows.map((row, index) => (
                <TableRow
                  key={index}
                  data-testid={`research-row-${index}`}
                >
                  {rowValues(row).map((value, columnIndex) => (
                    <TableCell
                      key={columns[columnIndex] ?? columnIndex}
                      className="font-mono"
                    >
                      {value}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </section>

      <section
        className="space-y-3 rounded-lg border border-line bg-void-soft/40 p-3"
        data-testid="research-export"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="mono-label text-muted-foreground text-xs uppercase">
            Export JSON
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            data-testid="research-download"
            className="font-mono tracking-wide"
            onClick={download}
          >
            Download
          </Button>
        </div>
        <pre
          data-testid="research-json"
          className="max-h-64 overflow-auto rounded border border-line/70 bg-void/60 p-2 font-mono text-[10px] leading-relaxed text-graphite"
        >
          <code>{json}</code>
        </pre>
        {downloadStatus ? (
          <p
            className="text-muted-foreground font-mono text-[11px]"
            data-testid="research-download-status"
          >
            {downloadStatus}
          </p>
        ) : null}
      </section>

      <Separator />

      <section
        className="space-y-3 rounded-lg border border-line bg-void-soft/40 p-3"
        data-testid="research-baseline"
      >
        <div className="space-y-1">
          <h4 className="font-display text-base text-ink">
            Equivalent Binary Baseline Comparator
          </h4>
          <p className="text-muted-foreground text-xs">
            Side-by-side logical metrics against a transparent binary reference
            model. Gate, wire and depth counts are structural only; no
            technology, energy, latency or quantum model is applied.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="research-width">Trit width</Label>
            <select
              id="research-width"
              data-testid="research-width-select"
              aria-label="Trit width"
              value={width}
              onChange={(event) => setWidth(Number(event.target.value))}
              className="focusable h-9 w-full rounded-md border border-line bg-void px-2 font-mono text-xs text-ink"
            >
              {TRIT_WIDTHS.map((option) => (
                <option key={option} value={option}>
                  {`${option} trit${option === 1 ? "" : "s"}`}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="research-benchmark">Benchmark</Label>
            <select
              id="research-benchmark"
              data-testid="research-benchmark-select"
              aria-label="Circuit benchmark"
              value={benchmarkId}
              onChange={(event) =>
                setBenchmarkId(event.target.value as CircuitBenchmarkId)
              }
              className="focusable h-9 w-full rounded-md border border-line bg-void px-2 font-mono text-xs text-ink"
            >
              {CIRCUIT_BENCHMARK_IDS.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Readout
            label="target"
            value={baseline.target}
            testId="research-baseline-target"
          />
          <Readout
            label="ternary width"
            value={`${baseline.ternaryWordWidth} trits`}
            testId="research-baseline-ternary-width"
          />
          <Readout
            label="binary width"
            value={`${baseline.binaryWordWidth} bits`}
            testId="research-baseline-binary-width"
          />
          <Readout
            label="wasted binary states"
            value={String(baseline.conversion.wastedBinaryStates)}
            testId="research-baseline-wasted"
          />
          <Readout
            label="conversion ops"
            value={String(conversionCost.conversionOperations)}
            testId="research-baseline-conversion-ops"
          />
          <Readout
            label="bits required"
            value={String(conversionCost.bitsRequired)}
            testId="research-baseline-bits"
          />
          <Readout
            label="population"
            value={baseline.kind}
            testId="research-baseline-kind"
          />
          <Readout
            label="matched range"
            value={`[${baseline.matchedIntegerRange.ternaryMin}..${baseline.matchedIntegerRange.ternaryMax}]`}
            testId="research-baseline-range"
          />
        </div>

        <Table
          data-testid="research-baseline-table"
          className="font-mono text-[11px]"
        >
          <TableHeader>
            <TableRow>
              <TableHead className="font-mono">metric</TableHead>
              <TableHead className="font-mono">ternary</TableHead>
              <TableHead className="font-mono">binary</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {baselineRows.map((row) => (
              <TableRow key={row.metric}>
                <TableCell className="font-mono">{row.metric}</TableCell>
                <TableCell className="font-mono">{row.ternary}</TableCell>
                <TableCell className="font-mono">{row.binary}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div
          className="space-y-1 rounded border border-line/70 bg-void/40 p-2"
          data-testid="research-assumptions"
        >
          <div className="text-[10px] uppercase tracking-[0.14em] text-graphite/70">
            Explicit assumptions
          </div>
          <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-graphite">
            {baseline.assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
          </ul>
        </div>

        <p
          className="text-muted-foreground font-mono text-[11px] leading-relaxed"
          data-testid="research-methodology"
        >
          {baseline.methodologyNote}
        </p>
      </section>
    </div>
  );
}
