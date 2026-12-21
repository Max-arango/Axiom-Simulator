"use client";

import { tritValues, type System, type Trit } from "@/lib/ternary";
import { useTernaryLang, TERNARY_STRINGS, type TernaryStrings } from "./preferences";
import { TritBadge, tritLabel } from "../trit-cell";

const meaning = (value: Trit, system: System, t: TernaryStrings): string => {
  if (system === "balanced") {
    if (value < 0) return t.meaningNeg;
    if (value === 0) return t.meaningZero;
    return t.meaningPos;
  }
  if (value === 0) return t.meaningLow;
  if (value === 1) return t.meaningMid;
  return t.meaningHigh;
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
  const { lang } = useTernaryLang();
  const t = TERNARY_STRINGS[lang];
  const values = tritValues(system);
  const alphabet = values.map((value) => tritLabel(value, system)).join(" · ");

  return (
    <aside
      aria-label="Workbench reference"
      className="overflow-hidden rounded-xl border border-line bg-void-soft/45 shadow-sm"
    >
      <PanelSection title={t.contextQuickLegend}>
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
                {meaning(value, system, t)}
              </span>
            </div>
          ))}
        </div>
      </PanelSection>

      <PanelSection title={t.contextSystemDomain}>
        <p className="font-display text-base text-ink">{system === "balanced" ? t.contextBalancedTitle : t.contextUnbalancedTitle}</p>
        <p className="mt-1 font-mono text-[11px] tabular-nums text-vermilion-200">
          {`{ ${alphabet} }`}
        </p>
        <p className="mt-2 text-[11px] leading-relaxed text-graphite">
          {system === "balanced" ? t.contextBalancedDesc : t.contextUnbalancedDesc}
        </p>
      </PanelSection>

      <PanelSection title={t.contextScope}>
        <p className="text-[11px] leading-relaxed text-graphite">
          {t.contextScopeText}
        </p>
      </PanelSection>
    </aside>
  );
}
