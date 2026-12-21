"use client";

import { useCpuLang } from "./cpu-prefs";
import { cpuText } from "./cpu-i18n";

import { useRef, useState, useSyncExternalStore, useEffect } from "react";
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
  activeLine?: number | null;
}

export function CpuEditorPanel({
  source,
  onSourceChange,
  onAssemble,
  errors,
  selectedPresetId,
  onSelectPreset,
  activeLine,
}: CpuEditorPanelProps) {

  const lang = useCpuLang();
  const t = cpuText(lang);
  const [ioError, setIoError] = useState<string | null>(null);
  const [isIsaOpen, setIsIsaOpen] = useState(false);
  const savedNames = useSyncExternalStore(subscribeSaved, readSavedNames, serverSavedNames);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const activePreset = CPU_PRESETS.find((p) => p.id === selectedPresetId);

  const handleScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const lineNumbers = Array.from({ length: Math.max(source.split("\n").length, 1) }, (_, i) => i + 1);

  const saveToStorage = () => {
    const name = window.prompt(t.savePrompt, activePreset ? activePreset.name : t.myProgram)?.trim();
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
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <span className="mono-label text-[10px] text-graphite/70">{t.presets}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {CPU_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`cpu-preset-${preset.id}`}
                onClick={() => onSelectPreset(preset.id)}
                className={`focusable inline-flex min-h-[40px] items-center rounded border px-2.5 py-1 font-mono text-[10px] transition sm:min-h-0 ${
                  selectedPresetId === preset.id
                    ? "border-vermilion bg-vermilion/20 text-vermilion"
                    : "border-line bg-muted text-graphite hover:border-vermilion/50 hover:text-vermilion"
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
            className="focusable inline-flex min-h-[40px] items-center rounded border border-line bg-muted px-2.5 py-1 font-mono text-[10px] text-graphite hover:text-ink sm:min-h-0"
          >
            {t.save}
          </button>
          <button
            type="button"
            data-testid="cpu-export"
            onClick={exportJSON}
            className="focusable inline-flex min-h-[40px] items-center rounded border border-line bg-muted px-2.5 py-1 font-mono text-[10px] text-graphite hover:text-ink sm:min-h-0"
          >
            {t.export}
          </button>
          <button
            type="button"
            data-testid="cpu-import-trigger"
            onClick={() => fileInputRef.current?.click()}
            className="focusable inline-flex min-h-[40px] items-center rounded border border-line bg-muted px-2.5 py-1 font-mono text-[10px] text-graphite hover:text-ink sm:min-h-0"
          >
            {t.import}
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

      <div className="flex items-center justify-between gap-2">
        {activePreset && (
          <div className="flex-1 rounded border border-line/60 bg-muted/50 p-2.5 font-mono text-[11px]">
            <p className="text-ink font-semibold">{activePreset.name}</p>
            <p className="text-graphite text-[10px] mt-0.5">{activePreset.description}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => setIsIsaOpen(!isIsaOpen)}
          className="focusable inline-flex min-h-[40px] items-center rounded border border-line bg-muted px-3 py-1 font-mono text-[10px] text-graphite hover:text-ink sm:min-h-0"
        >
          {isIsaOpen ? t.hideIsaGuide : t.isaGuide}
        </button>
      </div>

      {isIsaOpen && (
        <div className="rounded border border-line bg-muted/50 p-3 font-mono text-[10px] text-graphite">
          <p className="font-semibold text-ink">{t.isaGuide}</p>
          <p>Trit: - (-1), 0 (0), + (+1) | Range: -9,841 .. +9,841</p>
          <p>Registers: R0..R8, PC, SP (starts at 728), SF {"{-1, 0, +1}"}, OF</p>
          <p className="mt-1">Instructions: BR3, LDI, MOV, ADD, SUB, MUL, NEG, CMP, LD, ST, PUSH, POP, CALL, RET, JMP, HALT</p>
        </div>
      )}

      {savedNames.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line/50 pb-2">
          <span className="mono-label text-[10px] text-graphite/70">{t.saved}</span>
          {savedNames.map((name) => (
            <div
              key={name}
              className="flex items-center overflow-hidden rounded border border-line bg-muted"
            >
              <button
                type="button"
                data-testid={`cpu-load-${name}`}
                onClick={() => loadFromStorage(name)}
                className="focusable inline-flex min-h-[40px] items-center px-2.5 py-1 text-left font-mono text-[10px] sm:min-h-0 text-graphite transition hover:text-vermilion"
              >
                {name}
              </button>
              <button
                type="button"
                data-testid={`cpu-delete-${name}`}
                aria-label={`Delete ${name}`}
                onClick={() => deleteFromStorage(name)}
                className="focusable inline-flex min-h-[40px] min-w-[40px] items-center justify-center border-l border-line px-1.5 py-1 font-mono text-[10px] sm:min-h-0 sm:min-w-0 text-graphite hover:text-vermilion"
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
          className="rounded border border-vermilion/30 bg-vermilion/10 px-3 py-1.5 font-mono text-[11px] text-vermilion"
        >
          Error: {ioError}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="cpu-assembly-editor" className="mono-label text-[10px] text-graphite/80">
          Assembly Code (Axiom-T9 ISA)
        </label>
        <div className="flex border border-line rounded bg-card overflow-hidden">
          <div
            ref={gutterRef}
            className="w-8 shrink-0 bg-muted/30 text-graphite text-[12px] text-right p-3 leading-6 select-none overflow-hidden"
          >
            {lineNumbers.map((n) => (
              <div
                key={n}
                className={activeLine === n ? "text-vermilion font-bold" : ""}
              >
                {activeLine === n ? "▶" : n}
              </div>
            ))}
          </div>
          <textarea
            ref={textareaRef}
            id="cpu-assembly-editor"
            data-testid="cpu-source-editor"
            aria-label={t.sourceLabel}
            value={source}
            onChange={(e) => onSourceChange(e.target.value)}
            onScroll={handleScroll}
            spellCheck={false}
            rows={14}
            className="flex-1 w-full p-3 font-mono text-[12px] leading-6 text-ink outline-none transition focus:border-vermilion/50 focus:ring-1 focus:ring-vermilion/30"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          data-testid="cpu-assemble-btn"
          onClick={onAssemble}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          className="focusable inline-flex min-h-[40px] items-center rounded border border-vermilion/60 bg-vermilion/20 px-4 py-2 font-mono sm:min-h-0 text-[11px] font-semibold text-vermilion transition hover:bg-vermilion/30"
        >
          {t.assembleLoad}
        </button>

        {errors.length === 0 && (
          <span className="font-mono text-[10px] text-teal/90">
            {t.assemblyReady}
          </span>
        )}
      </div>

      {errors.length > 0 && (
        <div
          data-testid="cpu-assembly-errors"
          className="flex flex-col gap-1 rounded border border-vermilion/40 bg-vermilion/10 p-3 font-mono text-[11px] text-vermilion"
        >
          <div className="font-semibold text-vermilion">
            {t.assemblyErrors} ({errors.length}):
          </div>
          {errors.map((err, idx) => (
            <div key={idx} className="leading-snug">
              {t.line} {err.line}: {err.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
