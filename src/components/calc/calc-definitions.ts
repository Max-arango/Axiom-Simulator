"use client";

import { useSyncExternalStore } from "react";
import { CALC_LIMITS, type CalcFunctionDef } from "@/lib/calc/types";

const STORAGE_KEY = "axiom-calc-definitions";
const EMPTY: readonly CalcFunctionDef[] = [];
let snapshot: readonly CalcFunctionDef[] = EMPTY;
const listeners = new Set<() => void>();

function sameDefinitions(a: readonly CalcFunctionDef[], b: readonly CalcFunctionDef[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (def, index) =>
        def.name === b[index]?.name &&
        def.body === b[index]?.body &&
        def.params.length === (b[index]?.params.length ?? -1) &&
        def.params.every((param, paramIndex) => param === b[index]?.params[paramIndex]),
    )
  );
}

function parseDefinitions(raw: string | null): CalcFunctionDef[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: CalcFunctionDef[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (typeof item !== "object" || item === null) continue;
      const record = item as Record<string, unknown>;
      if (typeof record.name !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(record.name)) continue;
      if (!Array.isArray(record.params)) continue;
      if (typeof record.body !== "string" || record.body.trim().length === 0) continue;
      if (record.params.length === 0 || record.params.length > 3) continue;
      const params: string[] = [];
      let valid = true;
      for (const param of record.params) {
        if (typeof param !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(param)) {
          valid = false;
          break;
        }
        params.push(param);
      }
      if (!valid) continue;
      const key = record.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ name: record.name, params, body: record.body });
      if (out.length >= CALC_LIMITS.maxDefinitions) break;
    }
    return out;
  } catch {
    return [];
  }
}

export function loadCalcDefinitions(): CalcFunctionDef[] {
  if (typeof window === "undefined") return [];
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return [];
  }
  return parseDefinitions(raw);
}

export function saveCalcDefinitions(items: readonly CalcFunctionDef[]): void {
  if (typeof window === "undefined") return;
  const clean = items.slice(0, CALC_LIMITS.maxDefinitions).map((def) => ({
    name: def.name,
    params: [...def.params],
    body: def.body,
  }));
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Storage unavailable: definitions stay in memory for this session.
  }
}

function publish(next: readonly CalcFunctionDef[]): void {
  if (sameDefinitions(snapshot, next)) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    queueMicrotask(() => {
      if (listeners.size > 0) publish(loadCalcDefinitions());
    });
  }
  const onStorage = () => publish(loadCalcDefinitions());
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
    if (listeners.size === 0) snapshot = EMPTY;
  };
}

function getSnapshot(): readonly CalcFunctionDef[] {
  return snapshot;
}

function getServerSnapshot(): readonly CalcFunctionDef[] {
  return EMPTY;
}

export function useCalcDefinitions(): readonly CalcFunctionDef[] {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function setCalcDefinitions(items: readonly CalcFunctionDef[]): void {
  const next = items.slice(0, CALC_LIMITS.maxDefinitions).map((def) => ({
    name: def.name,
    params: [...def.params],
    body: def.body,
  }));
  saveCalcDefinitions(next);
  publish(next);
}
