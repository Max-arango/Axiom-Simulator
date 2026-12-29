import type { QutritCircuitSnapshot, NoisyCircuitSnapshot, NoiseChannel } from "@/lib/qutrit";
import {
  formatEntropyBits,
  formatEntropyTrits,
  formatNorm,
  formatNumber,
} from "./format";
import type { QutritMode } from "./qutrit-model";
import { useQutritText } from "./qutrit-prefs";

function Metric({
  label,
  value,
  testId,
  dotColor = "teal",
}: {
  label: string;
  value: string;
  testId?: string;
  dotColor?: "teal" | "vermilion" | "amber";
}) {
  const dotBg =
    dotColor === "vermilion"
      ? "bg-vermilion-400"
      : dotColor === "amber"
      ? "bg-amber-400"
      : "bg-teal-400";
  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-line/80 bg-void/70 px-2.5 py-1.5 shadow-inner ring-1 ring-white/[0.03]">
      <span className={`size-1.5 rounded-full ${dotBg} shrink-0`} aria-hidden="true" />
      <span className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-[10px] uppercase tracking-[0.16em] text-graphite/80">
          {label}
        </span>
        <span data-testid={testId} className="text-ink font-mono tabular-nums">
          {value}
        </span>
      </span>
    </div>
  );
}

export function QutritMetricsBar({
  mode,
  snapshot,
  noisySnapshot,
  noise,
  depth,
}: {
  mode: QutritMode;
  snapshot: QutritCircuitSnapshot;
  noisySnapshot?: NoisyCircuitSnapshot;
  noise?: { readonly channel: NoiseChannel; readonly p: number };
  depth: number;
}) {
  const { t } = useQutritText();
  const norm = snapshot.blochVectors
    .map((vector) => formatNorm(vector.norm))
    .join(" · ");
  const purity = snapshot.purity.map((value) => formatNumber(value, 4)).join(" · ");
  const hasNoise = noise && noise.channel !== "none" && noisySnapshot;

  return (
    <div
      data-testid="qutrit-metrics"
      className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] rounded-xl border border-line/80 bg-gradient-to-br from-void-soft/90 to-void/95 p-3 shadow-sm ring-1 ring-white/[0.04]"
    >
      <Metric
        label={t("metricDimension")}
        value={mode === 1 ? "ℂ³" : mode === 2 ? "ℂ⁹" : "ℂ²⁷"}
        testId="qutrit-dimension"
        dotColor="teal"
      />
      {hasNoise ? (
        <>
          <Metric label={t("metricNoisyPurity")} value={formatNumber(noisySnapshot.purity, 4)} testId="qutrit-noisy-purity" dotColor="amber" />
          <Metric label={t("metricFidelity")} value={formatNumber(noisySnapshot.fidelity, 4)} testId="qutrit-noisy-fidelity" dotColor="amber" />
        </>
      ) : (
        <Metric label={t("metricPurity")} value={purity} testId="qutrit-purity" dotColor="teal" />
      )}
      <Metric
        label={t("metricEntropy")}
        value={formatEntropyTrits(snapshot.entropy.trits)}
        testId="qutrit-entropy-trits"
        dotColor="vermilion"
      />
      <Metric
        label="Bits"
        value={formatEntropyBits(snapshot.entropy.bits)}
        testId="qutrit-entropy-bits"
        dotColor="vermilion"
      />
      <Metric label="‖b‖ Gell-Mann" value={norm} testId="qutrit-gellmann-norm-metric" dotColor="teal" />
      <Metric label={t("metricDepth")} value={String(depth)} testId="qutrit-depth" dotColor="vermilion" />
      <span className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-teal-400/35 bg-void/70 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-teal-300 shadow-inner ring-1 ring-teal-400/[0.05]">
        <span className="size-1.5 rounded-full bg-teal-400 animate-pulse" aria-hidden="true" />
        {t("metricBadge")}
      </span>
    </div>
  );
}
