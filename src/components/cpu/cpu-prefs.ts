import { useSyncExternalStore } from "react";

export type CpuTheme = "light" | "dark";
export type CpuLang = "en" | "es";

const THEME_KEY = "axiom-cpu-theme";
const LANG_KEY = "axiom-lang";
const PREFS_EVENT = "axiom-cpu-prefs-change";

/**
 * Module store shared by every /cpu component. Snapshots stay at the server
 * defaults ("system" theme, "en" language) through hydration; a microtask then
 * reads localStorage so the first client paint matches the server HTML.
 */
let themeSnapshot: CpuTheme | "system" = "system";
let langSnapshot: CpuLang = "en";
let loaded = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function loadStored(): void {
  loaded = true;
  const t = safeGet(THEME_KEY);
  themeSnapshot = t === "light" || t === "dark" ? t : "system";
  langSnapshot = safeGet(LANG_KEY) === "es" ? "es" : "en";
  emit();
}

function reload(): void {
  const t = safeGet(THEME_KEY);
  const nextTheme = t === "light" || t === "dark" ? t : "system";
  const nextLang: CpuLang = safeGet(LANG_KEY) === "es" ? "es" : "en";
  if (nextTheme === themeSnapshot && nextLang === langSnapshot) return;
  themeSnapshot = nextTheme;
  langSnapshot = nextLang;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!loaded) queueMicrotask(loadStored);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== THEME_KEY && event.key !== LANG_KEY) return;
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

function persist(key: string, value: string): void {
  loaded = true;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: keep the in-memory choice for this session.
  }
  reload();
  window.dispatchEvent(new Event(PREFS_EVENT));
}

const getTheme = () => themeSnapshot;
const getServerTheme = (): CpuTheme | "system" => "system";
const getLang = () => langSnapshot;
const getServerLang = (): CpuLang => "en";

/** Stored /cpu theme, or "system" when the user has not chosen one yet. */
export function useCpuThemePreference(): CpuTheme | "system" {
  return useSyncExternalStore(subscribe, getTheme, getServerTheme);
}

export function setCpuTheme(theme: CpuTheme): void {
  persist(THEME_KEY, theme);
}

export function useCpuLang(): CpuLang {
  return useSyncExternalStore(subscribe, getLang, getServerLang);
}

export function setCpuLang(lang: CpuLang): void {
  persist(LANG_KEY, lang);
}
