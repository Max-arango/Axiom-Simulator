import {
  cAbs,
  cArg,
  hermitianEigenvalues,
  purity as matrixPurity,
  vonNeumannEntropy,
  type Matrix,
  type QutritCircuitSnapshot,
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
  return { backgroundColor: `hsla(${degrees.toFixed(0)}, 68%, 52%, ${alpha.toFixed(2)})` };
}

function DensityMatrixCard({ label, rho }: { label: string; rho: Matrix }) {
  const eigenvalues = hermitianEigenvalues(rho);
  const p = matrixPurity(rho);
  const entropy = vonNeumannEntropy(rho);

  return (
    <section className="rounded border border-line bg-void/35 p-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-sm text-ink">{label}</h3>
        <span className="font-mono text-[10px] text-graphite">3 × 3</span>
      </div>

      <div className="grid grid-cols-3 gap-1">
        {rho.map((row, i) =>
          row.map((value, j) => (
            <div
              key={`${i}-${j}`}
              title={`ρ[${i},${j}] = ${formatComplex(value)}`}
              data-testid={`qutrit-density-cell-${label}-${i}-${j}`}
              className="flex aspect-square flex-col items-center justify-center rounded border border-line/60 bg-white/[0.03] px-1 text-center"
              style={heatCellStyle(value)}
            >
              <span className="font-mono text-[9px] leading-tight text-ink drop-shadow">
                {formatNumber(cAbs(value), 2)}
              </span>
              <span className="font-mono text-[8px] leading-tight text-ink/80">
                {cAbs(value) < PHASE_EPSILON ? "—" : formatPhaseDegrees(value)}
              </span>
            </div>
          )),
        )}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10px] text-graphite">
        <dt>Purity Tr(ρ²)</dt>
        <dd className="text-right text-ink tabular-nums">{formatNumber(p, 4)}</dd>
        <dt>Entropy S</dt>
        <dd className="text-right text-ink tabular-nums">
          {formatEntropyTrits(entropy.trits)}
        </dd>
        <dt>Entropy S</dt>
        <dd className="text-right text-ink tabular-nums">
          {formatEntropyBits(entropy.bits)}
        </dd>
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

export function DensityPanel({
  mode,
  snapshot,
}: {
  mode: QutritMode;
  snapshot: QutritCircuitSnapshot;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-mono text-[10px] text-graphite/80">
        {mode === 1
          ? "Density operator ρ = |ψ⟩⟨ψ| — heat by magnitude, hue by phase."
          : "Reduced density operators ρ_A = Tr_B ρ and ρ_B = Tr_A ρ — heat by magnitude, hue by phase."}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {snapshot.reducedDensityMatrices.map((rho, index) => (
          <DensityMatrixCard
            key={index}
            label={mode === 1 ? "ρ" : index === 0 ? "ρ_A" : "ρ_B"}
            rho={rho}
          />
        ))}
      </div>
    </div>
  );
}
