"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { MODULE_GROUPS, MODULES, type ModuleId } from "./modules";
import { useTernaryLang, TERNARY_STRINGS } from "./preferences";
import { TERNARY_MODULE_STRINGS } from "./module-strings";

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
  const listRef = useRef<HTMLDivElement | null>(null);
  const m = TERNARY_MODULE_STRINGS[lang].nav;
  // Horizontal-scroll affordance on narrow screens: fade + chevron on the side
  // that still has hidden tabs. Listeners are passive and only run on scroll.
  const [edges, setEdges] = useState({ left: false, right: false });
  const updateEdges = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const max = list.scrollWidth - list.clientWidth;
    const left = list.scrollLeft > 4;
    const right = max > 4 && list.scrollLeft < max - 4;
    setEdges((previous) =>
      previous.left === left && previous.right === right ? previous : { left, right },
    );
  }, []);
  useEffect(() => {
    updateEdges();
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(list);
    return () => observer.disconnect();
  }, [updateEdges, lang]);
  const scrollByPage = (direction: 1 | -1) => {
    const list = listRef.current;
    if (!list) return;
    list.scrollBy({ left: direction * Math.max(120, list.clientWidth * 0.7), behavior: "smooth" });
  };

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
    <nav aria-label={m.modules} className="flex flex-col gap-2">
      <div className="relative">
      <div
        ref={listRef}
        onScroll={updateEdges}
        role="tablist"
        aria-label={m.labModules}
        className="flex flex-row overflow-x-auto scrollbar-none items-stretch gap-2.5 pb-1 lg:flex-row lg:flex-wrap lg:items-start lg:gap-4 lg:overflow-visible"
      >
        {MODULE_GROUPS.map((group) => (
          <div
            key={group.title}
            className="flex shrink-0 flex-col gap-1.5 rounded-lg border border-line bg-void-soft/50 p-2 shadow-sm"
          >
            <span className="mono-label px-1 text-[10px] text-graphite">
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
      {edges.left ? (
        <button
          type="button"
          aria-label={m.scrollLeft}
          data-testid="ternary-tabs-scroll-left"
          onClick={() => scrollByPage(-1)}
          className="absolute inset-y-0 left-0 z-10 flex w-9 items-center justify-start bg-gradient-to-r from-void via-void/80 to-transparent pl-0.5 font-mono text-base text-ink lg:hidden"
        >
          <span aria-hidden="true">‹</span>
        </button>
      ) : null}
      {edges.right ? (
        <button
          type="button"
          aria-label={m.scrollRight}
          data-testid="ternary-tabs-scroll-right"
          onClick={() => scrollByPage(1)}
          className="absolute inset-y-0 right-0 z-10 flex w-9 items-center justify-end bg-gradient-to-l from-void via-void/80 to-transparent pr-0.5 font-mono text-base text-ink lg:hidden"
        >
          <span aria-hidden="true">›</span>
        </button>
      ) : null}
      </div>
    </nav>
  );
}
