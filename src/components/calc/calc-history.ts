"use client";

import { useSyncExternalStore } from "react";
import { CALC_LIMITS } from "@/lib/calc/types";
import { loadCalcHistory, saveCalcHistory } from "@/lib/calc";

const EMPTY: readonly string[] = [];
let snapshot: readonly string[] = EMPTY;
const listeners = new Set<() => void>();

function sameItems(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function publish(next: readonly string[]): void {
  if (sameItems(snapshot, next)) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    queueMicrotask(() => {
      if (listeners.size > 0) publish(loadCalcHistory());
    });
  }
  const onStorage = () => publish(loadCalcHistory());
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
    if (listeners.size === 0) snapshot = EMPTY;
  };
}

function getSnapshot(): readonly string[] {
  return snapshot;
}

function getServerSnapshot(): readonly string[] {
  return EMPTY;
}

export function useCalcHistory(): readonly string[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function addCalcHistory(query: string): void {
  const stored = loadCalcHistory();
  const base = stored.length > 0 ? stored : snapshot;
  const next = [query, ...base.filter((item) => item !== query)].slice(
    0,
    CALC_LIMITS.maxHistory,
  );
  saveCalcHistory(next);
  publish(next);
}

export function clearCalcHistory(): void {
  saveCalcHistory([]);
  publish(EMPTY);
}
