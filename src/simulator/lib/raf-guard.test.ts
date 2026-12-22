import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDemandRaf, createManagedRafLoop, isDocumentVisible } from "./raf-guard.ts";

describe("raf-guard", () => {
  let nextId = 1;
  let callbacks = new Map<number, FrameRequestCallback>();
  let hidden = false;
  const listeners = new Set<() => void>();

  beforeEach(() => {
    nextId = 1;
    callbacks = new Map();
    hidden = false;
    listeners.clear();

    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      const id = nextId++;
      callbacks.set(id, cb);
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      callbacks.delete(id);
    });
    vi.stubGlobal("document", {
      get visibilityState() {
        return hidden ? "hidden" : "visible";
      },
      addEventListener(event: string, fn: () => void) {
        if (event === "visibilitychange") listeners.add(fn);
      },
      removeEventListener(event: string, fn: () => void) {
        if (event === "visibilitychange") listeners.delete(fn);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function setHidden(value: boolean) {
    hidden = value;
    for (const fn of listeners) fn();
  }

  function flushFrames(now: number) {
    const entries = Array.from(callbacks.entries());
    callbacks.clear();
    for (const [, cb] of entries) cb(now);
  }

  it("reports document visibility accurately", () => {
    expect(isDocumentVisible()).toBe(true);
    setHidden(true);
    expect(isDocumentVisible()).toBe(false);
    setHidden(false);
    expect(isDocumentVisible()).toBe(true);
  });

  it("pauses managed rAF loop when tab becomes hidden and resumes on visible", () => {
    const frames: number[] = [];
    const loop = createManagedRafLoop({
      onFrame: (now) => {
        frames.push(now);
      },
    });

    loop.start();
    expect(loop.isRunning()).toBe(true);
    expect(callbacks.size).toBe(1);

    flushFrames(16);
    expect(frames).toEqual([16]);
    expect(callbacks.size).toBe(1);

    // Hide tab -> cancels pending rAF immediately
    setHidden(true);
    expect(loop.isRunning()).toBe(false);
    expect(callbacks.size).toBe(0);

    // Visible again -> resumes cleanly
    setHidden(false);
    expect(loop.isRunning()).toBe(true);
    expect(callbacks.size).toBe(1);

    flushFrames(1000);
    expect(frames).toEqual([16, 1000]);

    loop.dispose();
    expect(callbacks.size).toBe(0);
    expect(listeners.size).toBe(0);
  });

  it("stops managed rAF loop when onFrame returns false and wakes on demand", () => {
    let active = false;
    let count = 0;
    const loop = createManagedRafLoop({
      onFrame: () => {
        count += 1;
        return active;
      },
    });

    loop.start();
    flushFrames(16);
    expect(count).toBe(1);
    expect(loop.isRunning()).toBe(false);
    expect(callbacks.size).toBe(0);

    // Wake for a single redraw
    loop.wake();
    expect(callbacks.size).toBe(1);
    flushFrames(32);
    expect(count).toBe(2);
    expect(callbacks.size).toBe(0);

    // Active continuous mode
    active = true;
    loop.wake();
    flushFrames(48);
    expect(count).toBe(3);
    expect(callbacks.size).toBe(1);

    loop.dispose();
  });

  it("schedules demand rAF only when requested and defers while hidden", () => {
    let renders = 0;
    const demand = createDemandRaf(() => {
      renders += 1;
    });

    // No work until requested
    expect(callbacks.size).toBe(0);

    // Multiple requests coalesce into 1 frame
    demand.request();
    demand.request();
    demand.request();
    expect(callbacks.size).toBe(1);

    flushFrames(16);
    expect(renders).toBe(1);
    expect(callbacks.size).toBe(0);

    // Request while hidden does not schedule rAF until visible
    setHidden(true);
    demand.request();
    expect(callbacks.size).toBe(0);

    setHidden(false);
    expect(callbacks.size).toBe(1);
    flushFrames(32);
    expect(renders).toBe(2);
    expect(callbacks.size).toBe(0);

    demand.dispose();
    expect(listeners.size).toBe(0);
  });
});
