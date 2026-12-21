import { tritValues, type System, type Trit } from "@/lib/ternary";
import { TritBadge, tritLabel } from "../trit-cell";

const systemTitle = (system: System): string =>
  system === "balanced" ? "Balanced ternary" : "Unbalanced ternary";

const systemDescription = (system: System): string =>
  system === "balanced"
    ? "Signed base-3 alphabet centred on zero. Every integer has a finite representation."
    : "Unsigned base-3 alphabet starting at zero. Values are non-negative.";

const meaning = (value: Trit, system: System): string => {
  if (system === "balanced") {
    if (value < 0) return "Negative sign";
    if (value === 0) return "Zero / unknown";
    return "Positive sign";
  }
  if (value === 0) return "Low level";
  if (value === 1) return "Middle level";
  return "High level";
};

function PanelSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-line px-4 py-3.5 last:border-b-0">
      <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Contextual reference column shown beside the active workspace on desktop. */
export function WorkbenchContextPanel({ system }: { system: System }) {
  const values = tritValues(system);
  const alphabet = values.map((value) => tritLabel(value, system)).join(" · ");

  return (
    <aside
      aria-label="Workbench reference"
      className="overflow-hidden rounded-xl border border-line bg-void-soft/45 shadow-sm"
    >
      <PanelSection title="Quick trit legend">
        <div
          data-testid="trit-legend"
          data-system={system}
          className="flex flex-col gap-1.5"
        >
          {values.map((value) => (
            <div
              key={value}
              className="flex items-center justify-between gap-3 rounded-lg border border-line/70 bg-void/40 px-3 py-2 transition hover:border-vermilion-400/40 hover:bg-void-soft/80"
            >
              <TritBadge value={value} system={system} />
              <span className="text-right font-mono text-[11px] text-graphite">
                {meaning(value, system)}
              </span>
            </div>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="System domain">
        <p className="font-display text-base text-ink">{systemTitle(system)}</p>
        <p className="mt-1 font-mono text-[11px] tabular-nums text-vermilion-200">
          {`{ ${alphabet} }`}
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-graphite">
          {systemDescription(system)}
        </p>
      </PanelSection>

      <PanelSection title="Classical ternary scope">
        <p className="text-[11px] leading-relaxed text-graphite">
          This workbench models classical logical trits only. Values, gates and
          traces are deterministic symbolic data; no physical quantity, hardware
          state or measurement process is represented.
        </p>
      </PanelSection>
    </aside>
  );
}
