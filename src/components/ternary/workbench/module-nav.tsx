"use client";

import { useRef, type KeyboardEvent } from "react";
import { MODULE_GROUPS, MODULES, type ModuleId } from "./modules";
import { useTernaryLang, TERNARY_STRINGS } from "./preferences";

export function ModuleNav({
  active,
  onSelect,
}: {
  active: ModuleId;
  onSelect: (module: ModuleId) => void;
}) {
  const { lang } = useTernaryLang();
  const t = TERNARY_STRINGS[lang];
  const refs = useRef<Partial<Record<ModuleId, HTMLButtonElement | null>>>({});

  const focusModule = (index: number) => {
    const next = MODULES[(index + MODULES.length) % MODULES.length];
    onSelect(next.id);
    refs.current[next.id]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, id: ModuleId) => {
    const index = MODULES.findIndex((module) => module.id === id);
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        focusModule(index + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        focusModule(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusModule(0);
        break;
      case "End":
        event.preventDefault();
        focusModule(MODULES.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <nav aria-label="Ternary modules" className="flex flex-col gap-2">
      <div
        role="tablist"
        aria-label="Ternary Lab modules"
        className="flex flex-row overflow-x-auto scrollbar-none items-stretch gap-2.5 pb-1 lg:flex-row lg:flex-wrap lg:items-start lg:gap-4 lg:overflow-visible"
      >
        {MODULE_GROUPS.map((group) => (
          <div
            key={group.title}
            className="flex shrink-0 flex-col gap-1.5 rounded-lg border border-line bg-void-soft/50 p-2 shadow-sm"
          >
            <span className="mono-label px-1 text-[10px] text-graphite/80">
              {t.groups[group.title as keyof typeof t.groups] ?? group.title}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {group.modules.map((module) => {
                const selected = module.id === active;
                return (
                  <button
                    key={module.id}
                    ref={(node) => {
                      refs.current[module.id] = node;
                    }}
                    type="button"
                    role="tab"
                    id={`ternary-tab-${module.id}`}
                    aria-selected={selected}
                    aria-controls={`ternary-panel-${module.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => onSelect(module.id)}
                    onKeyDown={(event) => handleKeyDown(event, module.id)}
                    className={`focusable shrink-0 min-h-[40px] sm:min-h-0 inline-flex items-center justify-center rounded-md px-3 py-1.5 text-xs font-medium transition ${
                      selected
                        ? "bg-vermilion-500/15 text-vermilion-100 ring-1 ring-inset ring-vermilion-400/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                        : "text-graphite hover:bg-white/5 hover:text-ink"
                    }`}
                  >
                    {t.moduleLabels[module.id]}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}
