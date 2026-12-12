"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MODULES, type ModuleId } from "./modules";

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

  useEffect(() => {
    openRef.current = open;
    if (open) {
      closeRef.current?.focus();
    } else if (wasOpenRef.current) {
      triggerRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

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
        aria-label="Keyboard shortcuts"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="shortcuts-trigger"
        onClick={() => setOpen((previous) => !previous)}
        className="focusable inline-flex size-7 items-center justify-center rounded border border-line bg-void-soft/80 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200"
      >
        ?
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          data-testid="shortcuts-panel"
          className="absolute right-0 top-full z-50 mt-2 w-72 rounded-lg border border-line bg-void p-3 text-ink shadow-[0_18px_48px_-16px_rgba(0,0,0,0.9)]"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-line pb-2">
            <h2
              id={titleId}
              className="font-display text-sm leading-tight tracking-tight text-ink"
            >
              Keyboard shortcuts
            </h2>
            <button
              ref={closeRef}
              type="button"
              aria-label="Close shortcuts"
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
                  <span className="text-ink">{module.label}</span>
                </dt>
                <dd className="text-graphite/70">Switch module</dd>
              </div>
            ))}
            <div className="mt-1 flex items-center justify-between gap-3 border-t border-line pt-1.5">
              <dt className="flex items-center gap-2 text-graphite">
                <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-line bg-void-soft px-1.5 py-0.5 text-[10px] text-ink">
                  b
                </kbd>
                <span className="text-ink">Toggle system</span>
              </dt>
              <dd className="text-graphite/70">Balanced / Unbalanced</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-graphite">
                <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-line bg-void-soft px-1.5 py-0.5 text-[10px] text-ink">
                  ?
                </kbd>
                <span className="text-ink">Toggle help</span>
              </dt>
              <dd className="text-graphite/70">Show / hide panel</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="flex items-center gap-2 text-graphite">
                <kbd className="inline-flex min-w-5 items-center justify-center rounded border border-line bg-void-soft px-1.5 py-0.5 text-[10px] text-ink">
                  Esc
                </kbd>
                <span className="text-ink">Close help</span>
              </dt>
              <dd className="text-graphite/70">Dismiss panel</dd>
            </div>
          </dl>
        </div>
      ) : null}
    </div>
  );
}
