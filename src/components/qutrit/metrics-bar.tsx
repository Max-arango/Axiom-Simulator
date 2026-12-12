import type { QutritCircuitSnapshot } from "@/lib/qutrit";
import {
  formatEntropyBits,
  formatEntropyTrits,
  formatNorm,
  formatNumber,
} from "./format";
import type { QutritMode } from "./qutrit-model";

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
    <span className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-[10px] uppercase tracking-[0.16em] text-graphite/80">
        {label}
      </span>
      <span data-testid={testId} className="text-ink tabular-nums">
        {value}
      </span>
    </span>
  );
}

export function QutritMetricsBar({
  mode,
  snapshot,
  depth,
}: {
  mode: QutritMode;
  snapshot: QutritCircuitSnapshot;
  depth: number;
}) {
  const norm = snapshot.blochVectors
    .map((vector) => formatNorm(vector.norm))
    .join(" · ");
  const purity = snapshot.purity.map((value) => formatNumber(value, 4)).join(" · ");

  return (
    <div
      data-testid="qutrit-metrics"
      className="flex flex-wrap items-center gap-x-5 gap-y-1.5 font-mono text-[11px]"
    >
      <Metric
        label="Dimension"
        value={mode === 1 ? "ℂ³" : "ℂ⁹"}
        testId="qutrit-dimension"
      />
      <Metric label="Purity Tr(ρ²)" value={purity} testId="qutrit-purity" />
      <Metric
        label="Entropy S"
        value={formatEntropyTrits(snapshot.entropy.trits)}
        testId="qutrit-entropy-trits"
      />
      <Metric
        label="Bits"
        value={formatEntropyBits(snapshot.entropy.bits)}
        testId="qutrit-entropy-bits"
      />
      <Metric label="‖b‖ Gell-Mann" value={norm} testId="qutrit-gellmann-norm-metric" />
      <Metric label="Circuit Depth" value={String(depth)} testId="qutrit-depth" />
      <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-teal-400/35 bg-teal-500/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-teal-300">
        <span className="size-1.5 rounded-full bg-teal-400" aria-hidden="true" />
        Quantum · 3-level
      </span>
    </div>
  );
}
