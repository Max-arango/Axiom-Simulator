"use client";

import { useEffect } from "react";

export type QutritTab =
  | "statevector"
  | "density"
  | "gellmann"
  | "research"
  | "phases"
  | "math"
  | "docs";

const TAB_KEYS: Record<string, QutritTab> = {
  "1": "statevector",
  "2": "density",
  "3": "gellmann",
  "4": "research",
  "5": "phases",
  "6": "math",
  "7": "docs",
};

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

function isActivatableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest("button, a, summary, [role='button']") !== null;
}

export interface QutritShortcutHandlers {
  onSelectTab: (tab: QutritTab) => void;
  onReset: () => void;
  onToggleHelp?: () => void;
  onCloseHelp?: () => void;
  /** Space: play / pause the playhead. */
  onTogglePlay?: () => void;
  /** → : advance the playhead one step. */
  onStepForward?: () => void;
  /** ← : move the playhead one step back. */
  onStepBack?: () => void;
  /** Ctrl/Cmd+Z : undo the last circuit edit. */
  onUndo?: () => void;
  /** Ctrl/Cmd+Shift+Z or Ctrl+Y : redo. */
  onRedo?: () => void;
  /** Delete / Backspace : remove the selected placed gate. */
  onDeleteSelected?: () => void;
  /** While the help dialog is open, plain shortcuts are suspended. */
  helpOpen?: boolean;
}

export function useQutritShortcuts({
  onSelectTab,
  onReset,
  onToggleHelp,
  onCloseHelp,
  onTogglePlay,
  onStepForward,
  onStepBack,
  onUndo,
  onRedo,
  onDeleteSelected,
  helpOpen = false,
}: QutritShortcutHandlers): void {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey) return;

      if (event.key === "Escape") {
        if (helpOpen) {
          event.preventDefault();
          onCloseHelp?.();
        }
        return;
      }

      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod) {
        if (isTypingTarget(event.target)) return;
        if (key === "z") {
          event.preventDefault();
          if (event.shiftKey) onRedo?.();
          else onUndo?.();
          return;
        }
        if (key === "y" && !event.shiftKey) {
          event.preventDefault();
          onRedo?.();
        }
        return;
      }

      if (event.key === "?") {
        if (isTypingTarget(event.target)) return;
        event.preventDefault();
        onToggleHelp?.();
        return;
      }

      if (helpOpen) return;
      if (event.shiftKey) return;
      if (isTypingTarget(event.target)) return;

      if (event.key === " " || event.code === "Space") {
        // Focused buttons/links keep their native Space activation.
        if (isActivatableTarget(event.target)) return;
        event.preventDefault();
        onTogglePlay?.();
        return;
      }
      if (event.key === "ArrowRight") {
        if (isActivatableTarget(event.target) && event.target instanceof HTMLElement && event.target.closest("[role='tablist']")) return;
        event.preventDefault();
        onStepForward?.();
        return;
      }
      if (event.key === "ArrowLeft") {
        if (isActivatableTarget(event.target) && event.target instanceof HTMLElement && event.target.closest("[role='tablist']")) return;
        event.preventDefault();
        onStepBack?.();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        onDeleteSelected?.();
        return;
      }

      const tab = TAB_KEYS[event.key];
      if (tab) {
        event.preventDefault();
        onSelectTab(tab);
        return;
      }
      if (key === "r") {
        event.preventDefault();
        onReset();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    onSelectTab,
    onReset,
    onToggleHelp,
    onCloseHelp,
    onTogglePlay,
    onStepForward,
    onStepBack,
    onUndo,
    onRedo,
    onDeleteSelected,
    helpOpen,
  ]);
}
