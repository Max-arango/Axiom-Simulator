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
  return (
    <section className="rounded border border-line bg-void/35 p-3">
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

      <div className="flex flex-col gap-1.5">
        {components.map((value, index) => {
          const fraction = Math.min(1, Math.abs(value) / GAUGE);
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
              <span className="relative h-2 overflow-hidden rounded-full bg-white/5">
                <span className="absolute inset-y-0 left-1/2 w-px bg-line" aria-hidden="true" />
                <span
                  className={`absolute inset-y-0 ${
                    value >= 0 ? "rounded-r-full bg-vermilion-400" : "rounded-l-full bg-teal-400"
                  }`}
                  style={{
                    width: `${(fraction * 50).toFixed(2)}%`,
                    ...(value >= 0 ? { left: "50%" } : { right: "50%" }),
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
            qutritLabel={mode === 1 ? "Qutrit" : index === 0 ? "Qutrit A" : "Qutrit B"}
            components={vector.components}
            norm={vector.norm}
            testIdPrefix={`qutrit-gellmann-${index}`}
          />
        ))}
      </div>
    </div>
  );
}
