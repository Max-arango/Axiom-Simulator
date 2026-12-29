"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MODULES, type ModuleId } from "./modules";
import { useTernaryLang, useTernaryTheme, TERNARY_STRINGS } from "./preferences";
import { TERNARY_MODULE_STRINGS } from "./module-strings";

const MODULE_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

function isTyping(target: EventTarget | null): boolean {
  const node = target as HTMLElement | null;
  if (!node) return false;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(node.tagName)) return true;
  return node.isContentEditable === true;
}

export interface TernaryKeyboardShortcutsProps {
  readonly onSelectModule: (id: ModuleId) => void;
  readonly onToggleSystem: () => void;
}

/** Global keyboard shortcuts for the Ternary Lab. Owns the help panel state and
 *  installs a single window keydown listener. Mirrors the Quantum Lab behavior. */
export function TernaryKeyboardShortcuts({
  onSelectModule,
  onToggleSystem,
}: TernaryKeyboardShortcutsProps) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const { lang } = useTernaryLang();
  const { theme } = useTernaryTheme();
  const t = TERNARY_STRINGS[lang];
  const k = TERNARY_MODULE_STRINGS[lang].shortcuts;

  useEffect(() => {
    openRef.current = open;
    if (open) {
      closeRef.current?.focus();
    } else if (wasOpenRef.current) {
      triggerRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  // Modal behavior: keep Tab focus inside the dialog while it is open.
  const trapFocus = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !panelRef.current) return;
    const focusable = Array.from(
      panelRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !panelRef.current.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (MODULE_KEYS.includes(event.key as (typeof MODULE_KEYS)[number])) {
        const index = event.key === "0" ? 9 : Number(event.key) - 1;
        const target = MODULES[index];
        if (target) onSelectModule(target.id);
        return;
      }

      if (event.key === "b" || event.key === "B") {
        onToggleSystem();
        return;
      }

      if (event.key === "?") {
        event.preventDefault();
        setOpen((previous) => !previous);
        return;
      }

      if (event.key === "Escape" && openRef.current) {
        event.preventDefault();
        setOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSelectModule, onToggleSystem]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={k.open}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="shortcuts-trigger"
        onClick={() => setOpen((previous) => !previous)}
        className="focusable inline-flex size-7 items-center justify-center rounded border border-line bg-void-soft/80 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200"
      >
        ?
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
        <div data-ternary-theme={theme} className={theme === "dark" ? "dark text-ink" : "text-ink"}>
        <div
          aria-hidden="true"
          data-testid="shortcuts-backdrop"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-black/40"
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-testid="shortcuts-panel"
          onKeyDown={trapFocus}
          className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-72 max-w-[calc(100vw-1.5rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-line bg-void p-3 text-ink shadow-[0_18px_48px_-16px_rgba(0,0,0,0.9)]"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-line pb-2">
            <h2
              id={titleId}
              className="font-display text-sm leading-tight tracking-tight text-ink"
            >
              {k.title}
            </h2>
            <button
              ref={closeRef}
              type="button"
              aria-label={k.close}
              onClick={() => setOpen(false)}
              className="focusable inline-flex size-6 items-center justify-center rounded border border-line bg-void-soft/80 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200"
            >
              ×
            </button>
          </div>

          <dl className="flex flex-col gap-1.5 font-mono text-[11px]">
            {MODULES.map((module, index) => (
              <div
                key={module.id}
                className="flex items-center justify-between gap-3"
              >
                <dt className="flex items-center gap-2 text-graphite">
                  <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-line bg-void-soft px-1.5 py-0.5 text-[10px] text-ink">
                    {MODULE_KEYS[index]}
                  </kbd>
                  <span className="text-ink">{t.moduleLabels[module.id]}</span>
                </dt>
                <dd className="text-graphite/70">{k.switchModule}</dd>
              </div>
            ))}
            <div className="mt-1 flex items-center justify-between gap-3 border-t border-line pt-1.5">
              <dt className="flex items-center gap-2 text-graphite">
                <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-line bg-void-soft px-1.5 py-0.5 text-[10px] text-ink">
                  b
                </kbd>
                <span className="text-ink">{k.toggleSystem}</span>
              </dt>
              <dd className="text-graphite/70">{k.systems}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-graphite">
                <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-line bg-void-soft px-1.5 py-0.5 text-[10px] text-ink">
                  ?
                </kbd>
                <span className="text-ink">{k.toggleHelp}</span>
              </dt>
              <dd className="text-graphite/70">{k.showHide}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-graphite">
                <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-line bg-void-soft px-1.5 py-0.5 text-[10px] text-ink">
                  Esc
                </kbd>
                <span className="text-ink">{k.closeHelp}</span>
              </dt>
              <dd className="text-graphite/70">{k.dismiss}</dd>
            </div>
          </dl>
        </div>
        </div>,
        document.body,
      )
        : null}
    </div>
  );
}
