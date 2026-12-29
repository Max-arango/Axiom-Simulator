"use client";

import { useEffect, useRef } from "react";
import { Keyboard, Moon, Sun, X } from "lucide-react";
import { setCpuLang, useCpuLang } from "./cpu-prefs";
import { cpuText } from "./cpu-i18n";

const TOOLBAR_BTN =
  "focusable inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg border border-line bg-card px-2.5 font-mono text-xs text-graphite shadow-xs transition hover:border-vermilion/50 hover:text-ink sm:min-h-[34px]";

interface CpuLabToolbarProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  helpOpen: boolean;
  onToggleHelp: () => void;
}

export function CpuLabToolbar({ theme, onToggleTheme, helpOpen, onToggleHelp }: CpuLabToolbarProps) {
  const lang = useCpuLang();
  const t = cpuText(lang);
  const themeLabel = theme === "dark" ? t.toggleThemeLight : t.toggleThemeDark;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        data-testid="cpu-theme-toggle"
        aria-pressed={theme === "dark"}
        aria-label={themeLabel}
        title={themeLabel}
        onClick={onToggleTheme}
        className={TOOLBAR_BTN}
      >
        {theme === "dark" ? (
          <Sun className="size-4" aria-hidden="true" />
        ) : (
          <Moon className="size-4" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">{theme === "dark" ? t.themeLight : t.themeDark}</span>
      </button>

      <button
        type="button"
        data-testid="cpu-lang-toggle"
        aria-label={t.langToggleLabel}
        title={t.langToggleLabel}
        onClick={() => setCpuLang(lang === "en" ? "es" : "en")}
        className={TOOLBAR_BTN}
      >
        <span className={lang === "en" ? "font-semibold text-vermilion-deep dark:text-vermilion-200" : ""}>EN</span>
        <span aria-hidden="true" className="text-graphite/50">/</span>
        <span className={lang === "es" ? "font-semibold text-vermilion-deep dark:text-vermilion-200" : ""}>ES</span>
      </button>

      <button
        type="button"
        data-testid="cpu-shortcuts-btn"
        aria-label={t.shortcutsButton}
        title={`${t.shortcutsButton} (?)`}
        aria-expanded={helpOpen}
        aria-haspopup="dialog"
        onClick={onToggleHelp}
        className={TOOLBAR_BTN}
      >
        <Keyboard className="size-4" aria-hidden="true" />
        <span aria-hidden="true" className="font-semibold">?</span>
      </button>
    </div>
  );
}

const KBD =
  "inline-flex min-w-[2rem] items-center justify-center rounded border border-line bg-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink";

export function CpuShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  const lang = useCpuLang();
  const t = cpuText(lang);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rows: { keys: string; label: string }[] = [
    { keys: "Space", label: t.keyPlay },
    { keys: "S", label: t.keyStep },
    { keys: "R", label: t.keyReset },
    { keys: "Ctrl / ⌘ + Enter", label: t.keyAssemble },
    { keys: "?", label: t.keyHelp },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cpu-shortcuts-title"
        data-testid="cpu-shortcuts-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl border border-line bg-card p-5 text-ink shadow-lg"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="cpu-shortcuts-title" className="font-display text-lg font-medium">
            {t.shortcutsTitle}
          </h2>
          <button
            ref={closeRef}
            type="button"
            aria-label={t.close}
            onClick={onClose}
            className="focusable inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-line bg-muted text-graphite hover:text-ink sm:min-h-[32px] sm:min-w-[32px]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <ul className="flex flex-col divide-y divide-line/60 text-sm">
          {rows.map((row) => (
            <li key={row.keys} className="flex items-center justify-between gap-3 py-2">
              <span className="text-graphite">{row.label}</span>
              <kbd className={KBD}>{row.keys}</kbd>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-graphite">{t.shortcutsHint}</p>
      </div>
    </div>
  );
}
