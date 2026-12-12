"use client";

import { useRef, type KeyboardEvent } from "react";
import { MODULE_GROUPS, MODULES, type ModuleId } from "./modules";

export function ModuleNav({
  active,
  onSelect,
}: {
  active: ModuleId;
  onSelect: (module: ModuleId) => void;
}) {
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
        className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start lg:gap-x-6 lg:gap-y-2"
      >
        {MODULE_GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-1">
            <span className="mono-label text-[10px] text-graphite/70">
              {group.title}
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
                    className={`focusable shrink-0 rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                      selected
                        ? "border-vermilion-400/50 bg-vermilion-500/15 text-vermilion-100"
                        : "border-transparent text-graphite hover:border-line hover:bg-white/5 hover:text-ink"
                    }`}
                  >
                    {module.label}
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
