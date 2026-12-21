import { cn } from "@/lib/utils";
import type { System, Trit } from "@/lib/ternary";

// Restrained accent by value, using existing theme tokens (no new palette):
// negative → destructive, zero → muted, positive → teal. The middle unbalanced
// digit is amber so 0/1/2 read as three distinct logical levels.
const tone = (v: Trit, system: System): string => {
  if (v < 0) return "bg-destructive/10 text-destructive border-destructive/35 shadow-[0_0_0_1px_rgba(194,69,29,0.2)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]";
  if (system === "unbalanced" && v === 1)
    return "bg-amber-500/10 text-amber-300 border-amber-400/35 shadow-[0_0_0_1px_rgba(184,129,31,0.2)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]";
  if (v === 0) return "bg-void-soft/70 text-graphite border-line shadow-[0_0_0_1px_rgba(240,238,229,0.03)] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]";
  return "bg-teal-500/10 text-teal-300 border-teal-400/35 shadow-[0_0_0_1px_rgba(46,125,110,0.2)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]";
};

// Balanced shows an explicit +1 (to distinguish sign); unbalanced digits
// (0/1/2) and the other balanced digits (-1/0) render as their plain number.
export const tritLabel = (v: Trit, system: System): string =>
  system === "balanced" && v === 1 ? "+1" : String(v);

/** Compact color-coded trit badge for legends and inspector readouts. */
export function TritBadge({
  value,
  system,
  className,
}: {
  value: Trit;
  system: System;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-1.5 font-mono text-xs font-bold tabular-nums",
        tone(value, system),
        className,
      )}
    >
      {tritLabel(value, system)}
    </span>
  );
}

/** One trit as a bordered monospace cell. Reused wherever trits are shown. */
export function TritCell({
  value,
  system,
  className,
}: {
  value: Trit;
  system: System;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-9 min-w-9 items-center justify-center rounded-md border px-2 font-mono text-sm font-bold tabular-nums",
        tone(value, system),
        className,
      )}
    >
      {tritLabel(value, system)}
    </span>
  );
}

/** A little-endian trit vector rendered MSB-first with 3^i place captions. */
export function TritRow({ trits, system }: { trits: Trit[]; system: System }) {
  // Engine vectors are little-endian (index 0 = 3^0). Display MSB-first so the
  // row reads like a conventional number. Zero normalizes to [] → one 0 cell.
  const cells = trits.length ? trits : ([0] as Trit[]);
  return (
    <div className="flex flex-wrap gap-1.5">
      {cells
        .map((t, exp) => ({ t, exp }))
        .reverse()
        .map(({ t, exp }) => (
          <div key={exp} className="flex flex-col items-center gap-0.5">
            <TritCell value={t} system={system} />
            <span className="font-mono text-[10px] font-medium text-graphite">
              3^{exp}
            </span>
          </div>
        ))}
    </div>
  );
}
