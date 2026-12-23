import { useEffect, useRef } from "react";
import { isDocumentVisible, subscribeVisibility } from "../../lib/raf-guard.ts";
import { useLifeStore } from "../../life/store.ts";
import { readHashSnapshot } from "../../life/snapshot.ts";
import { LifePanel } from "./LifePanel.tsx";
import { LifeCanvas } from "./LifeCanvas.tsx";

function useLifeDriver() {
  const running = useLifeStore((s) => s.running);
  const speed = useLifeStore((s) => s.speed);
  useEffect(() => {
    if (!running) return;
    let id: ReturnType<typeof setInterval> | null = null;
    const startTimer = () => {
      if (id !== null || !isDocumentVisible()) return;
      id = setInterval(() => useLifeStore.getState().tick(), 1000 / speed);
    };
    const stopTimer = () => {
      if (id !== null) {
        clearInterval(id);
        id = null;
      }
    };
    startTimer();
    const unsubVis = subscribeVisibility((visible) => {
      if (visible) startTimer();
      else stopTimer();
    });
    return () => {
      stopTimer();
      unsubVis();
    };
  }, [running, speed]);
}

function useLifeKeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (el.isContentEditable) return;
      const s = useLifeStore.getState();
      switch (e.key) {
        case " ": e.preventDefault(); s.toggle(); break;
        case "n": case "N": s.step(); break;
        case "r": case "R": s.reset(); break;
        case "c": case "C": s.clear(); break;
        case "Escape": s.setSelectedPattern(null); break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function LifeView() {
  useLifeDriver();
  useLifeKeys();

  // On first mount: load from URL hash if present, otherwise randomize.
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const snap = readHashSnapshot();
    if (snap) {
      useLifeStore.getState().loadSnapshot(snap);
    } else {
      useLifeStore.getState().randomize();
    }
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-y-auto bg-void text-ink md:flex-row md:overflow-hidden">
      <aside className="scroll-thin order-2 w-full shrink-0 border-t border-line bg-void-soft/40 md:order-1 md:w-[300px] md:overflow-y-auto md:border-r md:border-t-0">
        <LifePanel />
      </aside>
      <main className="relative order-1 min-h-[320px] w-full flex-1 overflow-hidden md:min-h-0" data-testid="life-canvas-area">
        <LifeCanvas />
      </main>
    </div>
  );
}
