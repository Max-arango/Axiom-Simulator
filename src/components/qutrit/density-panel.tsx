import {
  cAbs,
  cArg,
  hermitianEigenvalues,
  purity as matrixPurity,
  vonNeumannEntropy,
  partialTraceDensityA,
  partialTraceDensityB,
  type Matrix,
  type QutritCircuitSnapshot,
  type NoisyCircuitSnapshot,
  type NoiseChannel,
} from "@/lib/qutrit";
import {
  formatComplex,
  formatEntropyBits,
  formatEntropyTrits,
  formatNumber,
  formatPhaseDegrees,
} from "./format";
import type { QutritMode } from "./qutrit-model";

const PHASE_EPSILON = 1e-9;

function heatCellStyle(value: Matrix[number][number]): React.CSSProperties {
  const magnitude = cAbs(value);
  if (magnitude < PHASE_EPSILON) return { backgroundColor: "transparent" };
  const degrees = ((cArg(value) * 180) / Math.PI + 360) % 360;
  const alpha = 0.18 + 0.72 * Math.min(1, magnitude);
  const hue = degrees.toFixed(0);
  return {
    backgroundColor: `hsla(${hue}, 68%, 42%, ${(alpha * 0.55).toFixed(2)})`,
    backgroundImage: `radial-gradient(circle at 32% 28%, hsla(${hue}, 85%, 68%, ${alpha.toFixed(2)}) 0%, hsla(${hue}, 70%, 46%, ${(alpha * 0.45).toFixed(2)}) 100%)`,
  };
}

function SummaryStat({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId?: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-void/60 p-4 ring-1 ring-white/[0.04]">
      <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-graphite">
        {label}
      </span>
      <strong
        data-testid={testId}
        className="font-mono text-lg leading-none text-ink tabular-nums"
      >
        {value}
      </strong>
    </div>
  );
}

function DensityMatrixCard({ label, rho }: { label: string; rho: Matrix }) {
  const eigenvalues = hermitianEigenvalues(rho);
  const p = matrixPurity(rho);
  const entropy = vonNeumannEntropy(rho);

  return (
    <section className="rounded-xl border border-line bg-void/60 p-4 ring-1 ring-white/[0.04]">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-sm text-ink">{label}</h3>
        <span className="font-mono text-[10px] text-graphite">3 × 3</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {rho.map((row, i) =>
          row.map((value, j) => (
            <div
              key={`${i}-${j}`}
              title={`ρ[${i},${j}] = ${formatComplex(value)}`}
              data-testid={`qutrit-density-cell-${label}-${i}-${j}`}
              className="relative flex aspect-square flex-col items-center justify-center gap-0.5 overflow-hidden rounded-md border border-line/80 bg-white/[0.03] px-1 text-center shadow-inner ring-1 ring-inset ring-white/[0.04]"
              style={heatCellStyle(value)}
            >
              <span className="font-mono text-[9px] leading-tight text-ink drop-shadow">
                |ρ| {formatNumber(cAbs(value), 2)}
              </span>
              <span className="font-mono text-[8px] leading-tight text-ink/80">
                {cAbs(value) < PHASE_EPSILON ? "—" : `∠ ${formatPhaseDegrees(value)}`}
              </span>
            </div>
          )),
        )}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[9px] text-graphite">
        <div className="flex items-center gap-1.5">
          <span className="shrink-0">phase</span>
          <span
            className="h-1.5 flex-1 rounded-full"
            style={{
              background:
                "linear-gradient(90deg, hsl(0 68% 52%), hsl(60 68% 52%), hsl(120 68% 52%), hsl(180 68% 52%), hsl(240 68% 52%), hsl(300 68% 52%), hsl(360 68% 52%))",
            }}
          />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="shrink-0">|ρ|</span>
          <span
            className="h-1.5 flex-1 rounded-full"
            style={{
              background: "linear-gradient(90deg, transparent, hsla(210, 68%, 52%, 0.9))",
            }}
          />
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 font-mono text-[10px] text-graphite">
        <div className="rounded-lg border border-line/70 bg-void/50 px-2 py-1.5">
          <dt className="text-[9px] uppercase tracking-[0.12em]">Purity Tr(ρ²)</dt>
          <dd className="mt-0.5 text-sm text-ink tabular-nums">{formatNumber(p, 4)}</dd>
        </div>
        <div className="rounded-lg border border-line/70 bg-void/50 px-2 py-1.5">
          <dt className="text-[9px] uppercase tracking-[0.12em]">Entropy S</dt>
          <dd className="mt-0.5 text-sm text-ink tabular-nums">
            {formatEntropyTrits(entropy.trits)}
          </dd>
        </div>
        <div className="rounded-lg border border-line/70 bg-void/50 px-2 py-1.5">
          <dt className="text-[9px] uppercase tracking-[0.12em]">Entropy S</dt>
          <dd className="mt-0.5 text-sm text-ink tabular-nums">
            {formatEntropyBits(entropy.bits)}
          </dd>
        </div>
      </dl>

      <div className="mt-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-graphite">
          Eigenvalues
        </span>
        <div className="mt-1 flex flex-wrap gap-1">
          {eigenvalues.map((value, index) => (
            <span
              key={index}
              className="rounded border border-line bg-void/50 px-1.5 py-0.5 font-mono text-[10px] text-ink tabular-nums"
            >
              λ{index + 1} {formatNumber(value, 4)}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function Mode3DensitySummary({
  snapshot,
  noisySnapshot,
  hasNoise,
}: {
  snapshot: QutritCircuitSnapshot;
  noisySnapshot?: NoisyCircuitSnapshot;
  hasNoise: boolean;
}) {
  if (hasNoise && noisySnapshot) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <SummaryStat
          label="Hilbert space"
          value="27 × 27"
          testId="qutrit-density-mode3-dimension"
        />
        <SummaryStat
          label="Noisy Purity Tr(ρ²)"
          value={formatNumber(noisySnapshot.purity, 4)}
          testId="qutrit-density-noisy-purity"
        />
        <SummaryStat
          label="Fidelity vs Ideal"
          value={formatNumber(noisySnapshot.fidelity, 4)}
          testId="qutrit-density-noisy-fidelity"
        />
      </div>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SummaryStat
        label="Hilbert space"
        value="27 × 27"
        testId="qutrit-density-mode3-dimension"
      />
      {snapshot.reducedDensityMatrices.map((rho, index) => {
        const label = index === 0 ? "A" : index === 1 ? "B" : "C";
        return (
          <SummaryStat
            key={index}
            label={`Purity Tr(ρ_${label}²)`}
            value={formatNumber(matrixPurity(rho), 4)}
            testId={`qutrit-density-mode3-purity-${index}`}
          />
        );
      })}
    </div>
  );
}

export function DensityPanel({
  mode,
  snapshot,
  noisySnapshot,
  noise,
}: {
  mode: QutritMode;
  snapshot: QutritCircuitSnapshot;
  noisySnapshot?: NoisyCircuitSnapshot;
  noise?: { readonly channel: NoiseChannel; readonly p: number };
}) {
  const hasNoise = noise && noise.channel !== "none" && noisySnapshot;
  return (
    <div className="flex flex-col gap-3">
      <p className="font-mono text-[10px] text-graphite/80">
        {hasNoise
          ? `Noisy density operator ρ (${noise.channel}, p = ${noise.p}) — heat by magnitude, hue by phase.`
          : mode === 1
          ? "Density operator ρ = |ψ⟩⟨ψ| — heat by magnitude, hue by phase."
          : mode === 2
          ? "Reduced density operators ρ_A = Tr_B ρ and ρ_B = Tr_A ρ — heat by magnitude, hue by phase."
          : "Three-qutrit reduced density summaries ρ_A, ρ_B, ρ_C — full 27 × 27 matrices omitted."}
      </p>
      {mode === 3 ? (
        <Mode3DensitySummary
          snapshot={snapshot}
          noisySnapshot={noisySnapshot}
          hasNoise={Boolean(hasNoise)}
        />
      ) : hasNoise ? (
        mode === 2 ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <DensityMatrixCard label="Noisy ρ_A" rho={partialTraceDensityB(noisySnapshot.rho)} />
              <DensityMatrixCard label="Noisy ρ_B" rho={partialTraceDensityA(noisySnapshot.rho)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryStat
                label="Noisy Purity Tr(ρ²)"
                value={formatNumber(noisySnapshot.purity, 4)}
                testId="qutrit-density-noisy-purity"
              />
              <SummaryStat
                label="Fidelity vs Ideal"
                value={formatNumber(noisySnapshot.fidelity, 4)}
                testId="qutrit-density-noisy-fidelity"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <DensityMatrixCard label="Noisy ρ" rho={noisySnapshot.rho} />
            <div className="grid gap-3 sm:grid-cols-2">
              <SummaryStat
                label="Noisy Purity Tr(ρ²)"
                value={formatNumber(noisySnapshot.purity, 4)}
                testId="qutrit-density-noisy-purity"
              />
              <SummaryStat
                label="Fidelity vs Ideal"
                value={formatNumber(noisySnapshot.fidelity, 4)}
                testId="qutrit-density-noisy-fidelity"
              />
            </div>
          </div>
        )
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {snapshot.reducedDensityMatrices.map((rho, index) => (
            <DensityMatrixCard
              key={index}
              label={
                mode === 1 ? "ρ" : index === 0 ? "ρ_A" : index === 1 ? "ρ_B" : "ρ_C"
              }
              rho={rho}
            />
          ))}
        </div>
      )}
    </div>
  );
}
