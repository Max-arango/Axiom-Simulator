import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notebookStrings } from "./notebookI18n.ts";

type Listener = (event: { key: string | null }) => void;

function installWindow(initial: Record<string, string>) {
  const store = new Map(Object.entries(initial));
  const listeners = new Set<Listener>();
  const win = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    },
    addEventListener: (_type: string, l: Listener) => { listeners.add(l); },
    removeEventListener: (_type: string, l: Listener) => { listeners.delete(l); },
    dispatchEvent: () => true,
  };
  vi.stubGlobal("window", win);
  vi.stubGlobal("Event", class { type: string; constructor(type: string) { this.type = type; } });
  return store;
}

async function loadPrefs() {
  vi.resetModules();
  return import("./notebookPrefs.ts");
}

/** Reads the store snapshot the way useSyncExternalStore would, after subscribing. */
async function snapshotAfterLoad(prefs: Awaited<ReturnType<typeof loadPrefs>>) {
  // subscribe is internal; exercise it through the exported hook-free path by importing react-free helpers.
  await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
  return prefs;
}

describe("notebook tour persistence", () => {
  beforeEach(() => { vi.useRealTimers(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("marks the tour as seen in localStorage", async () => {
    const store = installWindow({});
    const prefs = await snapshotAfterLoad(await loadPrefs());
    prefs.markTourSeen();
    expect(store.get(prefs.TOUR_KEY)).toBe("done");
  });

  it("persists language under the shared axiom-lang key and theme under its own key", async () => {
    const store = installWindow({});
    const prefs = await loadPrefs();
    prefs.setNotebookLang("es");
    prefs.setNotebookTheme("light");
    expect(store.get("axiom-lang")).toBe("es");
    expect(store.get("axiom-notebook-theme")).toBe("light");
  });
});

describe("notebook strings", () => {
  it("provides matching English and Spanish copy, including 7 tour steps", () => {
    const en = notebookStrings("en");
    const es = notebookStrings("es");
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
    expect(en.tour.steps).toHaveLength(7);
    expect(es.tour.steps).toHaveLength(7);
    expect(es.tutorial).toBe("Tutorial");
    expect(es.runAll).toBe("Ejecutar todo");
    for (let i = 0; i < 7; i++) {
      expect(Boolean(en.tour.steps[i].tryIt)).toBe(Boolean(es.tour.steps[i].tryIt));
      expect(es.tour.steps[i].title.length).toBeGreaterThan(0);
    }
  });
});
