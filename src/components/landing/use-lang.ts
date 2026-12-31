"use client";

import { useSyncExternalStore } from "react";
import type { ChangelogLang } from "@/data/changelog";

export type Lang = ChangelogLang;

const STORAGE_KEY = "axiom-lang";

function isLang(value: string | null): value is Lang {
  return value === "en" || value === "es";
}

/**
 * Module store so every toggle on the page sees the same language.
 * The snapshot stays "en" through hydration (matching the server), then a
 * microtask reads localStorage. That keeps the first paint identical on
 * server and client without calling setState from an effect.
 */
let snapshot: Lang = "en";
let loaded = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function readStored(): Lang {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isLang(stored) ? stored : "en";
  } catch {
    // Storage blocked (private mode / SecurityError): fall back to English.
    return "en";
  }
}

function publish(next: Lang): void {
  loaded = true;
  if (next === snapshot) return;
  snapshot = next;
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!loaded) {
    queueMicrotask(() => publish(readStored()));
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    publish(readStored());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): Lang {
  return snapshot;
}

function getServerSnapshot(): Lang {
  return "en";
}

function setLang(next: Lang): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage blocked: keep the choice in memory for this session.
  }
  publish(next);
}

/** English / Spanish, the same pair the Docs manual uses. */
export function useLang(): { lang: Lang; setLang: (lang: Lang) => void } {
  const lang = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { lang, setLang };
}
