"use client";

import type { Lang } from "@/components/landing/use-lang";
import { cn } from "@/lib/utils";

interface LangToggleProps {
  lang: Lang;
  onChange: (lang: Lang) => void;
  className?: string;
}

const OPTIONS = [
  { id: "en" as const, label: "English" },
  { id: "es" as const, label: "Español" },
];

/** Same pair the Docs manual uses: English and Español. */
export function LangToggle({ lang, onChange, className }: LangToggleProps) {
  return (
    <div
      role="group"
      aria-label={lang === "en" ? "Language" : "Idioma"}
      className={cn("inline-flex rounded-md border border-line bg-card p-0.5", className)}
    >
      {OPTIONS.map((option) => {
        const selected = lang === option.id;
        return (
          <button
            key={option.id}
            type="button"
            data-testid={`lang-${option.id}`}
            aria-pressed={selected}
            onClick={() => onChange(option.id)}
            className={cn(
              "focusable rounded-[5px] px-2.5 py-1 text-xs font-semibold tracking-wide transition-colors",
              selected ? "bg-vermilion-deep text-cream" : "text-graphite hover:bg-secondary hover:text-ink"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
