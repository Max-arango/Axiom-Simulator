"use client";

import { tritValues, type System } from "@/lib/ternary";
import { useTernaryLang, TERNARY_STRINGS } from "./preferences";
import { TERNARY_MODULE_STRINGS } from "./module-strings";

const SYSTEMS: readonly System[] = ["balanced", "unbalanced"];

const alphabet = (system: System): string =>
  tritValues(system)
    .map((value) => (system === "balanced" && value === 1 ? "+1" : value))
    .join(", ");

export function SystemSwitcher({
  system,
  onChange,
}: {
  system: System;
  onChange: (system: System) => void;
}) {
  const { lang } = useTernaryLang();
  const t = TERNARY_STRINGS[lang];
  return (
    <div
      role="group"
      aria-label={TERNARY_MODULE_STRINGS[lang].systemSwitcher.group}
      className="flex w-full items-center rounded-lg border border-line bg-void-soft/80 p-0.5 shadow-sm sm:inline-flex sm:w-auto"
    >
      {SYSTEMS.map((option) => {
        const active = option === system;
        return (
          <button
            key={option}
            type="button"
            aria-label={option === "balanced" ? TERNARY_MODULE_STRINGS[lang].systemSwitcher.balanced : TERNARY_MODULE_STRINGS[lang].systemSwitcher.unbalanced}
            aria-pressed={active}
            onClick={() => onChange(option)}
            className={`focusable flex flex-1 flex-row items-center justify-center gap-2 rounded-md px-2 py-1 text-left transition sm:flex-none sm:justify-start sm:px-3 sm:py-1.5 ${
              active
                ? "bg-vermilion-500/15 text-vermilion-100 ring-1 ring-inset ring-vermilion-400/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                : "text-graphite hover:bg-white/5 hover:text-ink"
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">
              {option === "balanced" ? t.balanced : t.unbalanced}
            </span>
            <span
              className={`hidden whitespace-nowrap font-mono text-[10px] tabular-nums sm:inline ${
                active ? "text-vermilion-200" : "text-graphite/70"
              }`}
            >
              {`{ ${alphabet(option)} }`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
