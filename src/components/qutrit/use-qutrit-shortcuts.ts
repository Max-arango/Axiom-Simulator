"use client";

import { useEffect } from "react";

export type QutritTab = "statevector" | "density" | "gellmann" | "research";

const TAB_KEYS: Record<string, QutritTab> = {
  "1": "statevector",
  "2": "density",
  "3": "gellmann",
  "4": "research",
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function useQutritShortcuts({
  onSelectTab,
  onReset,
}: {
  onSelectTab: (tab: QutritTab) => void;
  onReset: () => void;
}): void {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (isTypingTarget(event.target)) return;

      const tab = TAB_KEYS[event.key];
      if (tab) {
        event.preventDefault();
        onSelectTab(tab);
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "r") {
        event.preventDefault();
        onReset();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onSelectTab, onReset]);
}
