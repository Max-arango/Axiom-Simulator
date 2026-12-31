"use client";

import { useCpuLang } from "./cpu-prefs";
import { cpuAssemblerMessage, cpuPresetText, cpuText } from "./cpu-i18n";

import { useMemo, useRef, useState, useSyncExternalStore, useEffect } from "react";
import {
  CPU_PRESETS,
  AssemblerError,
  serializeCpuProgram,
  deserializeCpuProgram,
  CpuProgramDocument,
  CPU_PROGRAM_MAX_FILE_BYTES,
  CPU_SOURCE_TOO_LARGE,
  CPU_SOURCE_TOO_MANY_LINES,
  type CpuAssemblySync,
} from "@/lib/cpu";
import { buildCpuShareUrl } from "@/lib/cpu/share-state";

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

/** Import/load failures are stored as codes so the banner re-renders in the active language. */
export type CpuIoError =
  | { code: "fileTooLarge" }
  | { code: "sourceTooLarge" }
  | { code: "sourceTooManyLines" }
  | { code: "invalidJson" }
  | { code: "invalidProgram"; detail: string }
  | { code: "readFailed" }
  | { code: "notText" }
  | { code: "saveFailed" }
  | { code: "storageUnavailable" }
  | { code: "loadFailed"; cause: CpuIoError };

const SCHEMA_DETAIL_ES: ReadonlyArray<readonly [string, string]> = [
  ["Expected object", "se esperaba un objeto"],
  ["schemaVersion must be 1", "schemaVersion debe ser 1"],
  ["name must be a string", "name debe ser texto"],
  ["description must be a string", "description debe ser texto"],
  ["source must be a string", "source debe ser texto"],
  ["createdAt must be a string", "createdAt debe ser texto"],
];

export function cpuSchemaDetail(detail: string, lang: string): string {
  if (lang !== "es") return detail;
  for (const [en, es] of SCHEMA_DETAIL_ES) {
    if (detail === en) return es;
  }
  return detail;
}

function classifyImportError(error: string): CpuIoError {
  if (error.startsWith(CPU_SOURCE_TOO_LARGE)) return { code: "sourceTooLarge" };
  if (error.startsWith(CPU_SOURCE_TOO_MANY_LINES)) return { code: "sourceTooManyLines" };
  if (/JSON|Unexpected|Expected property|Unterminated/i.test(error) && !/must|schemaVersion/.test(error)) {
    return { code: "invalidJson" };
  }
  return { code: "invalidProgram", detail: error };
}

export function cpuIoErrorText(error: CpuIoError, lang: string, t: Record<string, string>): string {
  switch (error.code) {
    case "fileTooLarge":
      return t.importFileTooLarge;
    case "sourceTooLarge":
      return t.importSourceTooLarge;
    case "sourceTooManyLines":
      return t.importSourceTooManyLines;
    case "invalidJson":
      return t.importInvalidJson;
    case "invalidProgram":
      return t.importInvalidProgram + ": " + cpuSchemaDetail(error.detail, lang);
    case "readFailed":
      return t.importReadFailed;
    case "notText":
      return t.importNotText;
    case "saveFailed":
      return t.saveFailed;
    case "storageUnavailable":
      return t.storageUnavailable;
    case "loadFailed":
      return `${t.loadFailed}: ${cpuIoErrorText(error.cause, lang, t)}`;
    default: {
      const exhaustive: never = error;
      return exhaustive;
    }
  }
}

interface CpuEditorPanelProps {
  source: string;
  onSourceChange: (newSource: string) => void;
  onAssemble: () => void;
  errors: AssemblerError[];
  selectedPresetId: string | null;
  onSelectPreset: (id: string) => void;
  activeLine?: number | null;
  assemblySync?: CpuAssemblySync;
  /** Incremented by the lab on Reset so a stale import/load error is cleared. */
  errorResetKey?: number;
}

export function CpuEditorPanel({
  source,
  onSourceChange,
  onAssemble,
  errors,
  selectedPresetId,
  onSelectPreset,
  activeLine,
  assemblySync = "ready",
  errorResetKey = 0,
}: CpuEditorPanelProps) {

  const lang = useCpuLang();
  const t = cpuText(lang);
  const [ioError, setIoError] = useState<CpuIoError | null>(null);
  const [isIsaOpen, setIsIsaOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const savedNames = useSyncExternalStore(subscribeSaved, readSavedNames, serverSavedNames);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const activePreset = CPU_PRESETS.find((p) => p.id === selectedPresetId);

  // Clear a stale import/load error when the editor content changes (typing,
  // preset switch, successful import or load) or when the lab resets.
  const [seenSource, setSeenSource] = useState({ source, errorResetKey, lang });
  if (
    seenSource.source !== source ||
    seenSource.errorResetKey !== errorResetKey ||
    seenSource.lang !== lang
  ) {
    setSeenSource({ source, errorResetKey, lang });
    if (ioError !== null) setIoError(null);
    if (shareStatus !== "idle") setShareStatus("idle");
    if (shareUrl !== null) setShareUrl(null);
  }

  const handleScroll = () => {
    if (textareaRef.current && gutterRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  // One text node instead of one element per line: a 5,000-line program used to
  // mount thousands of gutter nodes and block the main thread for tens of seconds.
  const lineCount = useMemo(() => {
    let count = 1;
    for (let i = 0; i < source.length; i++) {
      if (source.charCodeAt(i) === 10) count++;
    }
    return count;
  }, [source]);
  const gutterText = useMemo(() => {
    const lines = new Array<string>(lineCount);
    for (let i = 0; i < lineCount; i++) lines[i] = String(i + 1);
    return lines.join("\n");
  }, [lineCount]);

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
      setIoError({ code: "saveFailed" });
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
      setIoError({ code: "loadFailed", cause: classifyImportError(res.error) });
    }
  };

  const deleteFromStorage = (name: string) => {
    try {
      window.localStorage.removeItem(STORAGE_PREFIX + name);
      notifySavedChanged();
    } catch {
      setIoError({ code: "storageUnavailable" });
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

  const shareProgram = async () => {
    const name = activePreset ? activePreset.name : "CpuProgram";
    const result = buildCpuShareUrl({
      name,
      source,
      baseUrl: typeof window !== "undefined" ? `${window.location.origin}/cpu` : "/cpu",
    });
    if (!result.ok) {
      setShareStatus("failed");
      setShareUrl(null);
      return;
    }
    const url = result.url;
    try {
      await navigator.clipboard.writeText(url);
      setShareStatus("copied");
      setShareUrl(null);
    } catch {
      setShareStatus("failed");
      setShareUrl(url);
    }
  };

  const importJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > CPU_PROGRAM_MAX_FILE_BYTES) {
      setIoError({ code: "fileTooLarge" });
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text !== "string") {
        setIoError({ code: "notText" });
        return;
      }
      const res = deserializeCpuProgram(text);
      if (res.ok) {
        onSourceChange(res.data.source);
        setIoError(null);
      } else {
        setIoError(classifyImportError(res.error));
      }
    };
    reader.onerror = () => setIoError({ code: "readFailed" });
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
        <div className="flex items-center gap-2">
          <span className="mono-label text-[10px] text-graphite">{t.presets}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {CPU_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`cpu-preset-${preset.id}`}
                onClick={() => onSelectPreset(preset.id)}
                className={`focusable inline-flex min-h-[40px] items-center rounded border px-2.5 py-1 font-mono text-[10px] transition sm:min-h-0 ${
                  selectedPresetId === preset.id
                    ? "border-vermilion bg-vermilion/10 text-vermilion-deep dark:text-vermilion-200"
                    : "border-line bg-muted text-graphite hover:border-vermilion/50 hover:text-vermilion"
                }`}
              >
                {cpuPresetText(lang, preset).name}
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
            data-testid="cpu-share"
            onClick={() => void shareProgram()}
            className="focusable inline-flex min-h-[40px] items-center rounded border border-line bg-muted px-2.5 py-1 font-mono text-[10px] text-graphite hover:text-ink sm:min-h-0"
          >
            {t.share}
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
            <p className="text-ink font-semibold">{cpuPresetText(lang, activePreset).name}</p>
            <p className="text-graphite text-[10px] mt-0.5">{cpuPresetText(lang, activePreset).description}</p>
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
          <span className="mono-label text-[10px] text-graphite">{t.saved}</span>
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
          role="alert"
          className="flex items-start justify-between gap-2 rounded border border-vermilion/30 bg-vermilion/10 px-3 py-1.5 font-mono text-[11px] text-vermilion"
        >
          <span className="min-w-0 break-words">{cpuIoErrorText(ioError, lang, t)}</span>
          <button
            type="button"
            data-testid="cpu-error-dismiss"
            aria-label={t.dismissError}
            title={t.dismissError}
            onClick={() => setIoError(null)}
            className="focusable -my-0.5 inline-flex min-h-[24px] min-w-[24px] shrink-0 items-center justify-center rounded px-1 text-[13px] leading-none text-vermilion hover:bg-vermilion/15"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      )}

      {shareStatus !== "idle" && (
        <div
          data-testid="cpu-share-status"
          role="status"
          className={`flex flex-col gap-2 rounded border px-3 py-1.5 font-mono text-[11px] ${
            shareStatus === "copied"
              ? "border-teal/30 bg-teal/10 text-teal"
              : "border-vermilion/30 bg-vermilion/10 text-vermilion"
          }`}
        >
          <span>{shareStatus === "copied" ? t.shareCopied : t.shareCopyFailed}</span>
          {shareUrl && (
            <input
              data-testid="cpu-share-url"
              readOnly
              value={shareUrl}
              aria-label="Share URL"
              className="w-full rounded border border-line bg-muted px-2 py-1 font-mono text-[10px] text-ink"
              onFocus={(e) => e.currentTarget.select()}
            />
          )}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="cpu-assembly-editor" className="mono-label text-[10px] text-graphite">
          {t.editorHeading}
        </label>
        <div className="flex border border-line rounded bg-card overflow-hidden">
          <div
            ref={gutterRef}
            className="relative w-12 shrink-0 bg-muted/30 text-graphite text-[12px] text-right p-3 leading-6 select-none overflow-hidden"
          >
            <div data-testid="cpu-gutter" className="whitespace-pre">{gutterText}</div>
            {activeLine !== null && activeLine !== undefined && activeLine >= 1 && activeLine <= lineCount && (
              <span
                data-testid="cpu-active-line-marker"
                aria-hidden="true"
                className="absolute left-0.5 text-vermilion font-bold"
                style={{ top: "calc(0.75rem + " + (activeLine - 1) * 1.5 + "rem)" }}
              >
                ▶
              </span>
            )}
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
          onClick={() => {
            setIoError(null);
            onAssemble();
          }}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          className="focusable inline-flex min-h-[40px] items-center rounded border border-vermilion/60 bg-vermilion/10 px-4 py-2 font-mono sm:min-h-0 text-[11px] font-semibold text-vermilion-deep dark:text-vermilion-200 transition hover:bg-vermilion/20"
        >
          {t.assembleLoad}
        </button>

        {errors.length === 0 && assemblySync === "ready" && (
          <span data-testid="cpu-assembly-status" data-sync="ready" className="font-mono text-[10px] text-teal">
            {t.assemblyReady}
          </span>
        )}
        {errors.length === 0 && assemblySync === "modified" && (
          <span
            data-testid="cpu-assembly-status"
            data-sync="modified"
            role="status"
            className="font-mono text-[10px] font-semibold text-vermilion-deep dark:text-vermilion-200"
          >
            {t.assemblyModified}
          </span>
        )}
        {errors.length > 0 && (
          <span
            data-testid="cpu-assembly-status"
            data-sync="error"
            role="status"
            className="font-mono text-[10px] font-semibold text-vermilion-deep dark:text-vermilion-200"
          >
            {t.assemblyFixErrors}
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
              {t.line} {err.line}: {cpuAssemblerMessage(lang, err.message)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
