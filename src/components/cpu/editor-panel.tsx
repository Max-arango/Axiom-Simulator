"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import {
  CPU_PRESETS,
  AssemblerError,
  serializeCpuProgram,
  deserializeCpuProgram,
  CpuProgramDocument,
} from "@/lib/cpu";

const STORAGE_PREFIX = "axiom.cpu.";
const SAVED_EVENT = "axiom-cpu-saved-change";
const EMPTY_SAVED: readonly string[] = [];
let savedCache: { raw: string; names: readonly string[] } = {
  raw: "",
  names: EMPTY_SAVED,
};

function readSavedNames(): readonly string[] {
  let raw = "";
  try {
    raw = Object.keys(window.localStorage)
      .filter((k) => k.startsWith(STORAGE_PREFIX))
      .map((k) => k.slice(STORAGE_PREFIX.length))
      .sort()
      .join("\n");
  } catch {
    raw = "";
  }
  if (raw !== savedCache.raw) {
    savedCache = { raw, names: raw === "" ? EMPTY_SAVED : raw.split("\n") };
  }
  return savedCache.names;
}

function subscribeSaved(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(SAVED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SAVED_EVENT, callback);
  };
}

function notifySavedChanged(): void {
  window.dispatchEvent(new Event(SAVED_EVENT));
}

function serverSavedNames(): readonly string[] {
  return EMPTY_SAVED;
}

interface CpuEditorPanelProps {
  source: string;
  onSourceChange: (newSource: string) => void;
  onAssemble: () => void;
  errors: AssemblerError[];
  selectedPresetId: string | null;
  onSelectPreset: (id: string) => void;
}

export function CpuEditorPanel({
  source,
  onSourceChange,
  onAssemble,
  errors,
  selectedPresetId,
  onSelectPreset,
}: CpuEditorPanelProps) {
  const [ioError, setIoError] = useState<string | null>(null);
  const savedNames = useSyncExternalStore(subscribeSaved, readSavedNames, serverSavedNames);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activePreset = CPU_PRESETS.find((p) => p.id === selectedPresetId);

  const saveToStorage = () => {
    const name = window.prompt("Save CPU Program as:", activePreset ? activePreset.name : "My Program")?.trim();
    if (!name) return;
    try {
      const doc: CpuProgramDocument = {
        schemaVersion: 1,
        name,
        description: activePreset ? activePreset.description : "User custom program",
        source,
      };
      window.localStorage.setItem(STORAGE_PREFIX + name, serializeCpuProgram(doc));
      notifySavedChanged();
      setIoError(null);
    } catch {
      setIoError("Local storage is unavailable; the program was not saved.");
    }
  };

  const loadFromStorage = (name: string) => {
    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(STORAGE_PREFIX + name);
    } catch {
      raw = null;
    }
    if (raw === null) return;
    const res = deserializeCpuProgram(raw);
    if (res.ok) {
      onSourceChange(res.data.source);
      setIoError(null);
    } else {
      setIoError(`Failed to parse saved program: ${res.error}`);
    }
  };

  const deleteFromStorage = (name: string) => {
    try {
      window.localStorage.removeItem(STORAGE_PREFIX + name);
      notifySavedChanged();
    } catch {
      setIoError("Local storage is unavailable.");
    }
  };

  const exportJSON = () => {
    const doc: CpuProgramDocument = {
      schemaVersion: 1,
      name: activePreset ? activePreset.name : "CpuProgram",
      description: activePreset ? activePreset.description : "Axiom-T9 CPU Assembly Program",
      source,
    };
    const json = serializeCpuProgram(doc);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activePreset ? activePreset.id : "cpu-program"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text !== "string") {
        setIoError("Could not read file as text.");
        return;
      }
      const res = deserializeCpuProgram(text);
      if (res.ok) {
        onSourceChange(res.data.source);
        setIoError(null);
      } else {
        setIoError(`Invalid JSON: ${res.error}`);
      }
    };
    reader.onerror = () => setIoError("Could not read selected file.");
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-void-soft/35 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <span className="mono-label text-[10px] text-graphite/70">Presets</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {CPU_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`cpu-preset-${preset.id}`}
                onClick={() => onSelectPreset(preset.id)}
                className={`focusable rounded border px-2 py-1 font-mono text-[10px] transition ${
                  selectedPresetId === preset.id
                    ? "border-vermilion-400 bg-vermilion-500/20 text-vermilion-100"
                    : "border-line bg-void-soft/50 text-graphite hover:border-vermilion-400/50 hover:text-vermilion-200"
                }`}
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="cpu-save"
            onClick={saveToStorage}
            className="focusable rounded border border-line bg-void-soft/70 px-2 py-1 font-mono text-[10px] text-graphite hover:text-ink"
          >
            Save
          </button>
          <button
            type="button"
            data-testid="cpu-export"
            onClick={exportJSON}
            className="focusable rounded border border-line bg-void-soft/70 px-2 py-1 font-mono text-[10px] text-graphite hover:text-ink"
          >
            Export
          </button>
          <button
            type="button"
            data-testid="cpu-import-trigger"
            onClick={() => fileInputRef.current?.click()}
            className="focusable rounded border border-line bg-void-soft/70 px-2 py-1 font-mono text-[10px] text-graphite hover:text-ink"
          >
            Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={importJSON}
            data-testid="cpu-import-input"
            aria-label="Import assembly JSON"
            className="hidden"
          />
        </div>
      </div>

      {activePreset && (
        <div className="rounded border border-line/60 bg-void-soft/20 p-2.5 font-mono text-[11px]">
          <p className="text-ink font-semibold">{activePreset.name}</p>
          <p className="text-graphite text-[10px] mt-0.5">{activePreset.description}</p>
          <p className="text-amber-400/90 text-[10px] mt-1">Expected: {activePreset.expectedNotes}</p>
        </div>
      )}

      {savedNames.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line/50 pb-2">
          <span className="mono-label text-[10px] text-graphite/70">Saved</span>
          {savedNames.map((name) => (
            <div
              key={name}
              className="flex items-center overflow-hidden rounded border border-line bg-void-soft/50"
            >
              <button
                type="button"
                data-testid={`cpu-load-${name}`}
                onClick={() => loadFromStorage(name)}
                className="focusable px-2 py-1 text-left font-mono text-[10px] text-graphite transition hover:text-vermilion-200"
              >
                {name}
              </button>
              <button
                type="button"
                data-testid={`cpu-delete-${name}`}
                aria-label={`Delete ${name}`}
                onClick={() => deleteFromStorage(name)}
                className="focusable border-l border-line px-1.5 py-1 font-mono text-[10px] text-graphite hover:text-vermilion-400"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {ioError && (
        <div
          data-testid="cpu-error"
          className="rounded border border-vermilion-500/30 bg-vermilion-500/10 px-3 py-1.5 font-mono text-[11px] text-vermilion-300"
        >
          Error: {ioError}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="cpu-assembly-editor" className="mono-label text-[10px] text-graphite/80">
          Assembly Code (Axiom-T9 ISA)
        </label>
        <textarea
          id="cpu-assembly-editor"
          data-testid="cpu-source-editor"
          aria-label="Assembly Source Code"
          value={source}
          onChange={(e) => onSourceChange(e.target.value)}
          spellCheck={false}
          rows={14}
          className="w-full rounded border border-line bg-void p-3 font-mono text-[12px] leading-relaxed text-ink outline-none transition focus:border-vermilion-400/50 focus:ring-1 focus:ring-vermilion-400/30"
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          data-testid="cpu-assemble-btn"
          onClick={onAssemble}
          className="focusable rounded border border-vermilion-400/60 bg-vermilion-500/20 px-4 py-2 font-mono text-[11px] font-semibold text-vermilion-100 transition hover:bg-vermilion-500/30"
        >
          Assemble &amp; Load
        </button>

        {errors.length === 0 && (
          <span className="font-mono text-[10px] text-emerald-400/90">
            Assembly Ready
          </span>
        )}
      </div>

      {errors.length > 0 && (
        <div
          data-testid="cpu-assembly-errors"
          className="flex flex-col gap-1 rounded border border-vermilion-500/40 bg-vermilion-500/10 p-3 font-mono text-[11px] text-vermilion-300"
        >
          <div className="font-semibold text-vermilion-200">
            Assembly Errors ({errors.length}):
          </div>
          {errors.map((err, idx) => (
            <div key={idx} className="leading-snug">
              Line {err.line}: {err.message}
              {err.source && (
                <span className="block text-[10px] text-graphite">
                  &gt; {err.source.trim()}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
