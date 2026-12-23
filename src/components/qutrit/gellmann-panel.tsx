import type { QutritCircuitSnapshot } from "@/lib/qutrit";
import { formatNorm } from "./format";
import type { QutritMode } from "./qutrit-model";

const GAUGE = Math.sqrt(4 / 3);
const SUBSCRIPTS = ["₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈"] as const;

function signed(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(3)}`;
}

function GellMannVector({
  qutritLabel,
  components,
  norm,
  testIdPrefix,
}: {
  qutritLabel: string;
  components: readonly number[];
  norm: number;
  testIdPrefix: string;
}) {
  const normFraction = Math.min(1, norm / GAUGE);

  return (
    <section className="rounded-xl border border-line/60 bg-void/40 p-4 shadow-lg shadow-black/20">
      <div className="mb-3 rounded-lg border border-line/60 bg-white/5 p-3">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 className="font-display text-sm text-ink">{qutritLabel}</h3>
          <span className="font-mono text-[10px] text-graphite">
            ‖b‖ ={" "}
            <span data-testid={`${testIdPrefix}-norm`} className="text-ink tabular-nums">
              {formatNorm(norm)}
            </span>{" "}
            / {formatNorm(GAUGE)} max
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`${qutritLabel} norm relative to maximum pure-state norm`}
          aria-valuemin={0}
          aria-valuemax={GAUGE}
          aria-valuenow={Math.min(norm, GAUGE)}
          className="h-1.5 overflow-hidden rounded-full bg-white/10"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-400 via-vermilion-400 to-vermilion-400"
            style={{ width: `${(normFraction * 100).toFixed(2)}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
        {components.map((value, index) => {
          const fraction = Math.min(1, Math.abs(value) / GAUGE);
          const positive = value >= 0;
          return (
            <div
              key={index}
              data-testid="qutrit-gellmann-component"
              data-component={index + 1}
              className="grid grid-cols-[3.5rem_minmax(0,1fr)_3rem] items-center gap-2"
            >
              <span className="font-mono text-[10px] text-graphite">
                ⟨λ{SUBSCRIPTS[index]}⟩
              </span>
              <span className="relative h-2.5 overflow-hidden rounded-full bg-white/5">
                <span
                  className="absolute inset-y-0 left-1/2 z-10 w-px -translate-x-1/2 bg-ink/40"
                  aria-hidden="true"
                />
                <span
                  className={`absolute inset-y-0 ${
                    positive
                      ? "rounded-r-full bg-gradient-to-r from-vermilion-400 to-vermilion-400/55"
                      : "rounded-l-full bg-gradient-to-l from-teal-400 to-teal-400/55"
                  }`}
                  style={{
                    width: `${(fraction * 50).toFixed(2)}%`,
                    ...(positive ? { left: "50%" } : { right: "50%" }),
                  }}
                />
              </span>
              <span className="text-right font-mono text-[10px] text-ink tabular-nums">
                {signed(value)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function GellMannPanel({
  mode,
  snapshot,
}: {
  mode: QutritMode;
  snapshot: QutritCircuitSnapshot;
}) {
  return (
    <div data-testid="qutrit-gellmann" className="flex flex-col gap-3">
      <p className="font-mono text-[10px] text-graphite/80">
        Gell-Mann coordinates bᵢ = Tr(ρ λᵢ). Pure states reach ‖b‖ = √(4/3) ≈{" "}
        {formatNorm(GAUGE)}.
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        {snapshot.blochVectors.map((vector, index) => (
          <GellMannVector
            key={index}
            qutritLabel={
              mode === 1 ? "Qutrit" : index === 0 ? "Qutrit A" : index === 1 ? "Qutrit B" : "Qutrit C"
            }
            components={vector.components}
            norm={vector.norm}
            testIdPrefix={`qutrit-gellmann-${index}`}
          />
        ))}
      </div>
    </div>
  );
}
