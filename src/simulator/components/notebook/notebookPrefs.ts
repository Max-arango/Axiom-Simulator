import { useSyncExternalStore } from "react";

export type NotebookLang = "en" | "es";
export type NotebookTheme = "dark" | "light";

const LANG_KEY = "axiom-lang";
const THEME_KEY = "axiom-notebook-theme";
export const TOUR_KEY = "axiom-notebook-tour-v1";
const PREFS_EVENT = "axiom-notebook-prefs-change";

/**
 * Hydration-safe preference store. Server render and the hydration pass use the
 * defaults ("en", "dark", tour not seen-unknown); a microtask afterwards reads
 * localStorage, so the first client paint matches the server HTML.
 */
interface PrefsSnapshot {
  lang: NotebookLang;
  theme: NotebookTheme;
  /** null until localStorage has been read on the client. */
  tourSeen: boolean | null;
}

const SERVER_SNAPSHOT: PrefsSnapshot = { lang: "en", theme: "dark", tourSeen: null };
let snapshot: PrefsSnapshot = SERVER_SNAPSHOT;
let loaded = false;
const listeners = new Set<() => void>();

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the in-memory choice still applies for this session.
  }
}

function readAll(tourSeenFallback: boolean | null): PrefsSnapshot {
  const storedTour = safeGet(TOUR_KEY);
  return {
    lang: safeGet(LANG_KEY) === "es" ? "es" : "en",
    theme: safeGet(THEME_KEY) === "light" ? "light" : "dark",
    tourSeen: storedTour === null ? tourSeenFallback : storedTour === "done",
  };
}

function emit(): void {
  for (const listener of listeners) listener();
}

function reload(): void {
  const next = readAll(snapshot.tourSeen);
  if (next.lang === snapshot.lang && next.theme === snapshot.theme && next.tourSeen === snapshot.tourSeen) return;
  snapshot = next;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!loaded) {
    queueMicrotask(() => {
      loaded = true;
      snapshot = readAll(false);
      emit();
    });
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== LANG_KEY && event.key !== THEME_KEY && event.key !== TOUR_KEY) return;
    reload();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(PREFS_EVENT, reload);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(PREFS_EVENT, reload);
  };
}

const getSnapshot = () => snapshot;
const getServerSnapshot = () => SERVER_SNAPSHOT;

function publishLocal(next: Partial<PrefsSnapshot>): void {
  loaded = true;
  snapshot = { ...snapshot, ...next };
  emit();
  window.dispatchEvent(new Event(PREFS_EVENT));
}

export function useNotebookPrefs(): PrefsSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function setNotebookLang(lang: NotebookLang): void {
  safeSet(LANG_KEY, lang);
  publishLocal({ lang });
}

export function setNotebookTheme(theme: NotebookTheme): void {
  safeSet(THEME_KEY, theme);
  publishLocal({ theme });
}

export function markTourSeen(): void {
  safeSet(TOUR_KEY, "done");
  publishLocal({ tourSeen: true });
}

/** Test helper: resets the module snapshot (not used by the UI). */
export function resetNotebookPrefsForTests(): void {
  snapshot = SERVER_SNAPSHOT;
  loaded = false;
}
