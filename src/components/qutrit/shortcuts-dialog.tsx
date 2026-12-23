"use client";

import { useEffect, useRef } from "react";
import { useQutritText } from "./qutrit-prefs";

export interface QutritShortcutsDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

export function QutritShortcutsDialog({ open, onClose }: QutritShortcutsDialogProps) {
  const { t } = useQutritText();
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      restoreRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  const rows = [
    { key: "Space", desc: t("scPlay") },
    { key: "← / →", desc: t("scStep") },
    { key: "Ctrl/⌘ Z", desc: t("scUndo") },
    { key: "Ctrl/⌘ ⇧ Z", desc: t("scRedo") },
    { key: "1 – 7", desc: t("scTabs") },
    { key: "Del / ⌫", desc: t("scDelete") },
    { key: "R", desc: t("scReset") },
    { key: "?", desc: t("scHelp") },
    { key: "Esc", desc: t("scEscape") },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qutrit-shortcuts-title"
        data-testid="qutrit-shortcuts-dialog"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-line bg-card text-ink shadow-xl p-5"
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="qutrit-shortcuts-title"
            className="font-display text-base font-semibold text-ink"
          >
            {t("shortcutsTitle")}
          </h2>
          <button
            ref={closeRef}
            type="button"
            data-testid="qutrit-shortcuts-close"
            onClick={onClose}
            className="focusable inline-flex min-h-10 items-center rounded border border-line bg-void-soft/70 px-3 py-1.5 font-mono text-[11px] text-graphite transition hover:text-ink sm:min-h-0"
          >
            {t("shortcutsClose")}
          </button>
        </div>
        <dl className="flex flex-col gap-2 font-mono text-xs">
          {rows.map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-3">
              <dt className="flex shrink-0 items-center gap-2">
                <kbd className="inline-flex min-w-6 items-center justify-center whitespace-nowrap rounded border border-line bg-void-soft px-1.5 py-0.5 text-[11px] text-ink">
                  {row.key}
                </kbd>
              </dt>
              <dd className="text-right text-graphite">{row.desc}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
