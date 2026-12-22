/**
 * Shared requestAnimationFrame visibility & idle-pause guards for simulator workspaces.
 *
 * Ensures rAF loops stop completely when:
 * 1. The browser tab is hidden (document.visibilityState === "hidden"), and
 * 2. A simulation is paused or idle (onFrame returns false / isActive returns false),
 * resuming cleanly without large dt spikes when visible or active again.
 */

export function isDocumentVisible(): boolean {
  if (typeof document === "undefined") return true;
  return document.visibilityState !== "hidden";
}

export function subscribeVisibility(onChange: (visible: boolean) => void): () => void {
  if (typeof document === "undefined") return () => {};
  const handler = () => {
    onChange(isDocumentVisible());
  };
  document.addEventListener("visibilitychange", handler);
  return () => {
    document.removeEventListener("visibilitychange", handler);
  };
}

export interface ManagedRafLoopOptions {
  /**
   * Called once per animation frame while active and visible.
   * Return false to stop scheduling subsequent frames until wake() is called.
   */
  onFrame: (now: number, dtSec: number) => boolean | void;
  /** Optional predicate checked before scheduling each frame. */
  isActive?: () => boolean;
  /** Clamp frame delta in seconds (default 0.05s). */
  maxDtSec?: number;
}

export interface ManagedRafLoop {
  start(): void;
  stop(): void;
  wake(): void;
  isRunning(): boolean;
  dispose(): void;
}

export function createManagedRafLoop(options: ManagedRafLoopOptions): ManagedRafLoop {
  const maxDtSec = options.maxDtSec ?? 0.05;
  let rafId = 0;
  let disposed = false;
  let enabled = false;
  let lastTime = 0;

  const canRun = () =>
    !disposed &&
    enabled &&
    isDocumentVisible() &&
    (options.isActive ? options.isActive() : true);

  const schedule = () => {
    if (rafId !== 0 || !canRun()) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  };

  const cancel = () => {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!canRun()) return;
    const rawDt = lastTime > 0 ? (now - lastTime) / 1000 : 0;
    lastTime = now;
    const dtSec = Math.min(Math.max(0, rawDt), maxDtSec);
    const keepGoing = options.onFrame(now, dtSec);
    if (keepGoing !== false && canRun()) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const unsubscribeVisibility = subscribeVisibility((visible) => {
    if (!visible) {
      cancel();
    } else if (canRun()) {
      schedule();
    }
  });

  return {
    start() {
      if (disposed) return;
      enabled = true;
      schedule();
    },
    stop() {
      enabled = false;
      cancel();
    },
    wake() {
      if (disposed) return;
      enabled = true;
      schedule();
    },
    isRunning() {
      return rafId !== 0;
    },
    dispose() {
      disposed = true;
      enabled = false;
      cancel();
      unsubscribeVisibility();
    },
  };
}

export interface DemandRaf {
  request(): void;
  dispose(): void;
}

/**
 * Schedules at most one animation frame on demand (for dirty-flag canvases).
 * Never spins idly; defers pending renders while the tab is hidden and flushes
 * once when the tab becomes visible again.
 */
export function createDemandRaf(render: (now: number) => void): DemandRaf {
  let rafId = 0;
  let pending = false;
  let disposed = false;

  const schedule = () => {
    if (disposed || rafId !== 0 || !pending || !isDocumentVisible()) return;
    rafId = requestAnimationFrame((now) => {
      rafId = 0;
      if (disposed || !isDocumentVisible()) return;
      pending = false;
      render(now);
      if (pending && isDocumentVisible()) {
        schedule();
      }
    });
  };

  const unsubscribeVisibility = subscribeVisibility((visible) => {
    if (!visible) {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (pending) {
      schedule();
    }
  });

  return {
    request() {
      if (disposed) return;
      pending = true;
      schedule();
    },
    dispose() {
      disposed = true;
      pending = false;
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      unsubscribeVisibility();
    },
  };
}
