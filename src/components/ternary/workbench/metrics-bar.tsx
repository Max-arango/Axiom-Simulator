import { tritValues, type System } from "@/lib/ternary";
import {
  DEFAULT_TRYTE_STATES,
  DEFAULT_TRYTE_WIDTH,
} from "@/lib/ternary/contracts";
import { moduleLabel, type ModuleId } from "./modules";

const systemLabel = (system: System): string =>
  system === "balanced" ? "Balanced" : "Unbalanced";

const alphabet = (system: System): string =>
  tritValues(system)
    .map((value) => (system === "balanced" && value === 1 ? "+1" : value))
    .join(" · ");

function Metric({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId?: string;
}) {
  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-line bg-void-soft/50 px-2.5 py-1 font-mono text-[11px] shadow-sm">
      <span className="text-[10px] uppercase tracking-[0.16em] text-graphite/70">
        {label}
      </span>
      <span
        data-testid={testId}
        className="text-ink tabular-nums font-medium"
      >
        {value}
      </span>
    </div>
  );
}

/** Compact readout beneath the workbench header, modeled on the lab MetricsBar. */
export function TernaryMetricsBar({
  system,
  activeModule,
}: {
  system: System;
  activeModule: ModuleId;
}) {
  return (
    <div
      data-testid="ternary-metrics"
      className="flex flex-wrap items-center gap-2"
    >
      <Metric
        label="Active System"
        value={systemLabel(system)}
        testId="metric-active-system"
      />
      <Metric label="Trit Alphabet" value={alphabet(system)} testId="metric-trit-alphabet" />
      <Metric
        label="Tryte Radix"
        value={`3^${DEFAULT_TRYTE_WIDTH} = ${DEFAULT_TRYTE_STATES}`}
        testId="metric-tryte-radix"
      />
      <Metric
        label="Active Module"
        value={moduleLabel(activeModule)}
        testId="metric-active-module"
      />
      <div className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-teal-400/35 bg-teal-500/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-teal-300 shadow-sm">
        <span className="size-1.5 rounded-full bg-teal-400" aria-hidden="true" />
        Classical logic
      </div>
    </div>
  );
}
