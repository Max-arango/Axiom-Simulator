import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import "katex/dist/katex.min.css";
import "./notebook.css";
import { tex, renderMarkdownToHtml } from "./notebookRender.ts";
import { useNotebook } from "../../experiment/notebookStore.ts";
import { runAll, type CellOutput } from "../../experiment/engine.ts";
import { serialize, deserialize } from "../../experiment/serialize.ts";
import { EXAMPLES } from "../../experiment/examples.ts";
import { exportMarkdown, importNotebookText } from "../../experiment/notebookMarkdown.ts";
import { presetsForLab } from "../../experiment/labPresets.ts";
import { checkLabLink, hasSharePayload, labHref } from "../../experiment/labLinks.ts";
import { LAB_IDS, type Cell, type CellKind, type LabCell, type LabId } from "../../experiment/types.ts";
import { markTourSeen, setNotebookLang, setNotebookTheme, useNotebookPrefs } from "./notebookPrefs.ts";
import { notebookStrings, type NotebookStrings } from "./notebookI18n.ts";
import { NotebookTour, type TourStepDef } from "./NotebookTour.tsx";

const ADDABLE_KINDS: readonly Exclude<CellKind, "lab">[] = ["markdown", "parameter", "expression", "analysis"];

function Markdown({ src }: { src: string }) {
  const html = useMemo(() => renderMarkdownToHtml(src), [src]);
  return <div className="nb-md" dangerouslySetInnerHTML={{ __html: html }} />;
}

function Output({ o, t }: { o: CellOutput; t: NotebookStrings }) {
  if (o.kind === "none") return null;
  if (o.kind === "error") return <div className="nb-danger rounded px-2 py-1 text-xs" style={{ background: "rgba(220, 38, 38, 0.1)" }}>⚠ {o.message}</div>;
  if (o.kind === "parameter") return <div className="nb-muted text-xs">{t.value} <span className="nb-accent">{o.value}</span></div>;
  if (o.kind === "expression")
    return <div className="nb-muted text-xs">{t.resolved} <span className="nb-mono">{o.printed}</span> · <span className="nb-faint">{o.note}</span></div>;
  const r = o.result;
  return (
    <div className="space-y-1">
      <div className="text-xs">{r.identity}</div>
      {r.sections.slice(0, 3).map((s) => (
        <div key={s.title} className="nb-panel px-2 py-1">
          <div className="nb-accent text-[10px] uppercase tracking-wide">{s.title}</div>
          {s.properties.slice(0, 4).map((p, i) => (
            <div key={i} className="flex justify-between gap-2 text-[11px]">
              <span className="nb-muted min-w-0 break-words">{p.label}</span>
              <span className="nb-mono min-w-0 break-words text-right">{p.latex ? <span dangerouslySetInnerHTML={{ __html: tex(p.latex) }} /> : p.value}
                <span className={`ml-1 text-[9px] ${p.confidence === "exact" || p.confidence === "symbolic" ? "nb-ok" : "nb-warn"}`}>{p.confidence}</span>
              </span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function useCopy(): [string | null, (key: string, text: string) => void] {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = useCallback((key: string, text: string) => {
    const done = () => {
      setCopied(key);
      window.setTimeout(() => setCopied((k) => (k === key ? null : k)), 1500);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => undefined);
  }, []);
  return [copied, copy];
}

function LabCellBody({ cell, t, lang }: { cell: LabCell; t: NotebookStrings; lang: "en" | "es" }) {
  const updateCell = useNotebook((s) => s.updateCell);
  const [copied, copy] = useCopy();
  const presets = presetsForLab(cell.lab);
  const linkCheck = checkLabLink(cell.lab, cell.link);
  const href = labHref(cell.lab, cell.link);
  const labName = t.labs[cell.lab];
  const absolute = () => `${window.location.origin}${href}`;
  const summary = () => {
    const lines = [`${labName}: ${cell.title}`.trim()];
    if (cell.notes.trim()) lines.push(cell.notes.trim());
    if (cell.lab === "qutrit" && cell.qutrits > 0) lines.push(`${t.qutrits}: ${cell.qutrits}`);
    if (cell.lab === "cpu") lines.push("", cell.source.trim());
    else lines.push(absolute());
    return lines.join("\n");
  };
  const applyPreset = (id: string) => {
    const p = presets.find((x) => x.id === id);
    if (!p) return;
    updateCell(cell.id, { title: p.title[lang], notes: p.description[lang], link: p.link, source: p.source, qutrits: p.qutrits });
  };
  const lineCount = cell.source.split("\n").filter((l) => l.trim() !== "").length;

  return (
    <div className="space-y-2" data-testid={`lab-cell-${cell.lab}`}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="nb-muted flex min-w-0 flex-1 basis-48 items-center gap-2 text-xs">
          <span className="shrink-0">{t.labTitle}</span>
          <input
            className="nb-input w-full font-medium"
            value={cell.title}
            maxLength={120}
            aria-label={t.labTitle}
            data-testid="lab-title"
            onChange={(e) => updateCell(cell.id, { title: e.target.value }, `lt-${cell.id}`)}
          />
        </label>
        <label className="nb-muted flex items-center gap-2 text-xs">
          <span className="shrink-0">{t.labPreset}</span>
          <select className="nb-select max-w-[11rem]" value="" aria-label={t.labPreset} data-testid="lab-preset" onChange={(e) => applyPreset(e.target.value)}>
            <option value="">{t.choosePreset}</option>
            {presets.map((p) => <option key={p.id} value={p.id}>{p.title[lang]}</option>)}
          </select>
        </label>
        {cell.lab === "qutrit" && (
          <label className="nb-muted flex items-center gap-2 text-xs">
            <span>{t.qutrits}</span>
            <select
              className="nb-select"
              value={cell.qutrits}
              aria-label={t.qutrits}
              data-testid="lab-qutrits"
              onChange={(e) => updateCell(cell.id, { qutrits: Number(e.target.value) })}
            >
              {[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n === 0 ? "—" : n}</option>)}
            </select>
          </label>
        )}
      </div>

      {cell.lab === "cpu" ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="nb-muted text-xs">{t.assembly}</span>
            <span className="nb-faint text-[11px]">{t.lines(lineCount)}</span>
          </div>
          <textarea
            className="nb-code w-full resize-y px-2 py-1.5 outline-none"
            rows={Math.min(18, Math.max(6, cell.source.split("\n").length + 1))}
            value={cell.source}
            spellCheck={false}
            placeholder={t.assemblyPlaceholder}
            aria-label={t.assembly}
            data-testid="lab-assembly"
            onChange={(e) => updateCell(cell.id, { source: e.target.value }, `ls-${cell.id}`)}
          />
          <p className="nb-faint text-[11px]">{t.cpuHint}</p>
        </div>
      ) : (
        <div className="space-y-1">
          <label className="nb-muted block text-xs" htmlFor={`link-${cell.id}`}>{t.labLink}</label>
          <input
            id={`link-${cell.id}`}
            className="nb-input nb-mono w-full text-xs"
            value={cell.link}
            spellCheck={false}
            placeholder={t.labLinkPlaceholder}
            data-testid="lab-link"
            aria-invalid={!linkCheck.ok}
            onChange={(e) => updateCell(cell.id, { link: e.target.value }, `ll-${cell.id}`)}
          />
          {!linkCheck.ok ? (
            <p className="nb-danger text-[11px]" data-testid="lab-link-error">{t.labLinkInvalid(linkCheck.reason)}</p>
          ) : (
            <p className="nb-faint truncate text-[11px]" data-testid="lab-link-status">
              {hasSharePayload(href) ? `✓ ${t.sharedCircuit}` : t.labHome}
            </p>
          )}
        </div>
      )}

      <textarea
        className="nb-input w-full resize-y text-sm"
        rows={2}
        value={cell.notes}
        placeholder={t.labNotesPlaceholder}
        aria-label={t.labNotes}
        data-testid="lab-notes"
        onChange={(e) => updateCell(cell.id, { notes: e.target.value }, `ln-${cell.id}`)}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        <a
          className="nb-btn nb-btn-primary"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="lab-open"
          aria-disabled={!linkCheck.ok}
        >
          {t.openIn(labName)} ↗
        </a>
        {cell.lab === "cpu" ? (
          <button type="button" className="nb-btn nb-btn-outline" data-testid="lab-copy-assembly" onClick={() => copy("asm", cell.source)}>
            {copied === "asm" ? t.copied : t.copyAssembly}
          </button>
        ) : (
          <button type="button" className="nb-btn nb-btn-outline" data-testid="lab-copy-link" onClick={() => copy("link", absolute())}>
            {copied === "link" ? t.copied : t.copyLink}
          </button>
        )}
        <button type="button" className="nb-btn nb-btn-outline" data-testid="lab-copy-summary" onClick={() => copy("sum", summary())}>
          {copied === "sum" ? t.copied : t.copySummary}
        </button>
      </div>
    </div>
  );
}

interface CellEditorProps {
  cell: Cell;
  index: number;
  total: number;
  out: CellOutput;
  t: NotebookStrings;
  lang: "en" | "es";
  runStamp: number;
  onRun: () => void;
}

function CellEditor({ cell, index, total, out, t, lang, runStamp, onRun }: CellEditorProps) {
  const { updateCell, deleteCell, moveCell, duplicateCell } = useNotebook();
  const kindLabel = cell.kind === "lab" ? t.labs[cell.lab] : t.kinds[cell.kind];
  const runnable = cell.kind === "expression" || cell.kind === "analysis";
  return (
    <section
      className="nb-cell"
      data-cell-id={cell.id}
      data-cell-kind={cell.kind}
      data-testid={`cell-${cell.kind}`}
      aria-label={`${t.cellNumber(index + 1)}: ${kindLabel}`}
      data-tour={index === 0 ? "first-cell" : undefined}
      tabIndex={-1}
    >
      <div className="nb-cell-head flex flex-wrap items-center gap-1 px-2 py-1">
        <span className="nb-index mr-1">[{index + 1}]</span>
        <span className={`nb-chip ${cell.kind === "lab" ? "nb-chip-accent" : ""}`}>{kindLabel}</span>
        <span className="flex-1" />
        {runnable && (
          <button type="button" onClick={onRun} className="nb-icon-btn" title={t.runCell} aria-label={t.runCell} data-testid="cell-run">▶</button>
        )}
        <button type="button" onClick={() => moveCell(cell.id, -1)} disabled={index === 0} className="nb-icon-btn" title={t.moveUp} aria-label={t.moveUp} data-testid="cell-up">↑</button>
        <button type="button" onClick={() => moveCell(cell.id, 1)} disabled={index === total - 1} className="nb-icon-btn" title={t.moveDown} aria-label={t.moveDown} data-testid="cell-down">↓</button>
        <button type="button" onClick={() => duplicateCell(cell.id)} className="nb-icon-btn" title={t.duplicate} aria-label={t.duplicate} data-testid="cell-duplicate">⧉</button>
        <button type="button" onClick={() => deleteCell(cell.id)} className="nb-icon-btn nb-icon-danger" title={t.deleteCell} aria-label={t.deleteCell} data-testid="cell-delete">×</button>
      </div>
      <div className="space-y-2 p-2 sm:p-3">
        {cell.kind === "markdown" && (
          <>
            <textarea
              className="nb-input w-full resize-y"
              rows={Math.min(12, Math.max(2, cell.source.split("\n").length + 1))}
              value={cell.source}
              placeholder={t.markdownPlaceholder}
              aria-label={t.kinds.markdown}
              data-testid="markdown-source"
              onChange={(e) => updateCell(cell.id, { source: e.target.value }, `md-${cell.id}`)}
            />
            {cell.source.trim() && (
              <div className="nb-output pt-2">
                <Markdown src={cell.source} />
              </div>
            )}
          </>
        )}
        {cell.kind === "expression" && (
          <>
            <div className="flex items-center gap-2">
              <input className="nb-input nb-mono w-16" value={cell.name} aria-label="name" onChange={(e) => updateCell(cell.id, { name: e.target.value })} />
              <span className="nb-muted">=</span>
              <input className="nb-input nb-mono flex-1" value={cell.source} spellCheck={false} aria-label={t.kinds.expression} data-testid="expression-source" onChange={(e) => updateCell(cell.id, { source: e.target.value }, `ex-${cell.id}`)} />
            </div>
            <div className="nb-output pt-2" data-run={runStamp}><Output o={out} t={t} /></div>
          </>
        )}
        {cell.kind === "parameter" && (
          <>
            <div className="flex items-center gap-2 text-sm">
              <input className="nb-input nb-mono w-16" value={cell.name} aria-label="name" onChange={(e) => updateCell(cell.id, { name: e.target.value })} />
              <span className="nb-muted">=</span>
              <span className="nb-mono nb-accent w-14 text-right">{cell.value}</span>
              <input type="range" className="min-w-0 flex-1" min={cell.min} max={cell.max} step={cell.step} aria-label={t.paramValue}
                value={cell.value} onChange={(e) => updateCell(cell.id, { value: Number(e.target.value) }, `pv-${cell.id}`)} />
            </div>
            <div className="nb-faint flex flex-wrap gap-2 text-[10px]">
              <label className="flex items-center gap-1">{t.min} <input type="number" className="nb-input w-16" value={cell.min} onChange={(e) => updateCell(cell.id, { min: Number(e.target.value) })} /></label>
              <label className="flex items-center gap-1">{t.max} <input type="number" className="nb-input w-16" value={cell.max} onChange={(e) => updateCell(cell.id, { max: Number(e.target.value) })} /></label>
              <label className="flex items-center gap-1">{t.step} <input type="number" className="nb-input w-16" value={cell.step} onChange={(e) => updateCell(cell.id, { step: Number(e.target.value) })} /></label>
            </div>
          </>
        )}
        {cell.kind === "analysis" && (
          <>
            <div className="nb-muted flex items-center gap-2 text-sm">{t.inspect} <input className="nb-input nb-mono w-24" value={cell.targetName} aria-label={t.inspect} onChange={(e) => updateCell(cell.id, { targetName: e.target.value })} /></div>
            <div className="nb-output pt-2" data-run={runStamp}><Output o={out} t={t} /></div>
          </>
        )}
        {cell.kind === "lab" && <LabCellBody cell={cell} t={t} lang={lang} />}
      </div>
    </section>
  );
}

function InsertPoint({ at, t, onAdd, onAddLab }: { at: number; t: NotebookStrings; onAdd: (k: CellKind, at: number) => void; onAddLab: (lab: LabId, at: number) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="nb-insert" onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-label={t.insertBelow} title={t.insertBelow} aria-expanded={open} data-testid="insert-below" onClick={() => setOpen((o) => !o)}>+</button>
      {open && (
        <div className="nb-menu left-1/2 top-full -translate-x-1/2" role="menu">
          {ADDABLE_KINDS.map((k) => (
            <button key={k} type="button" role="menuitem" onClick={() => { onAdd(k, at); setOpen(false); }}>
              <span className="text-xs font-medium">{t.kinds[k]}</span>
            </button>
          ))}
          {LAB_IDS.map((lab) => (
            <button key={lab} type="button" role="menuitem" onClick={() => { onAddLab(lab, at); setOpen(false); }}>
              <span className="nb-accent text-xs font-medium">{t.kinds.lab}: {t.labs[lab]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function download(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

const slug = (title: string) => title.trim().replace(/\s+/g, "-").toLowerCase() || "notebook";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;
}

export function NotebookView() {
  const s = useNotebook();
  const prefs = useNotebookPrefs();
  const t = notebookStrings(prefs.lang);
  const fileRef = useRef<HTMLInputElement>(null);
  const outputs = useMemo(() => runAll(s.exp), [s.exp]);
  const [runStamp, setRunStamp] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [labMenu, setLabMenu] = useState(false);
  const [exportMenu, setExportMenu] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  // "auto": follow the persisted first-visit flag; "open"/"closed": explicit user choice.
  const [tourChoice, setTourChoice] = useState<"auto" | "open" | "closed">("auto");
  // First visit: tourSeen is null until localStorage is read (after hydration), then false if unseen.
  const tourOpen = tourChoice === "open" || (tourChoice === "auto" && prefs.tourSeen === false);

  const closeTour = useCallback(() => {
    setTourChoice("closed");
    markTourSeen();
  }, []);

  const runAllCells = useCallback(() => {
    const result = runAll(useNotebook.getState().exp);
    setRunStamp((n) => n + 1);
    setStatus(notebookStrings(prefs.lang).ranAt(Object.keys(result).length));
  }, [prefs.lang]);

  const addLab = useCallback((lab: LabId, at?: number) => {
    const presets = presetsForLab(lab);
    const id = useNotebook.getState().addLabCell(lab, presets[0]?.id, at);
    window.setTimeout(() => document.querySelector(`[data-cell-id="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 30);
  }, []);

  const exportJson = () => download(`${slug(s.exp.metadata.title)}.mathsim.json`, serialize(s.exp), "application/json");
  const exportMd = () => download(`${slug(s.exp.metadata.title)}.md`, exportMarkdown(s.exp), "text/markdown");

  const importFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    f.text().then((text) => {
      const r = importNotebookText(text, deserialize);
      if (r.ok && r.experiment) { s.load(r.experiment); setStatus(t.imported); }
      else setStatus(`${t.importError} ${r.errors.join("; ")}`);
    });
    e.target.value = "";
  };

  // Global keyboard shortcuts (ignored while typing, except Ctrl/⌘+Enter and Escape).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === "Enter") { e.preventDefault(); runAllCells(); return; }
      if (e.key === "Escape") {
        setShowShortcuts(false);
        setLabMenu(false);
        setExportMenu(false);
        return;
      }
      if (tourOpen) return;
      if (isEditableTarget(e.target)) return;
      if (e.key === "?") { e.preventDefault(); setShowShortcuts((v) => !v); return; }
      if (mod && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); useNotebook.getState().undo(); return; }
      if (mod && ((e.shiftKey && e.key.toLowerCase() === "z") || e.key.toLowerCase() === "y")) { e.preventDefault(); useNotebook.getState().redo(); return; }
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        const active = document.activeElement;
        const host = active instanceof HTMLElement ? active.closest<HTMLElement>("[data-cell-id]") : null;
        if (!host?.dataset.cellId) return;
        e.preventDefault();
        useNotebook.getState().moveCell(host.dataset.cellId, e.key === "ArrowUp" ? -1 : 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runAllCells, tourOpen]);

  const tourSteps: TourStepDef[] = useMemo(() => [
    { target: "notebook-header" },
    { target: "palette", onTry: () => useNotebook.getState().addCell("markdown") },
    { target: "run", onTry: runAllCells },
    { target: "labs", onTry: () => addLab("ternary") },
    { target: "first-cell", fallback: "empty" },
    { target: "export" },
    { target: "prefs" },
  ], [runAllCells, addLab]);

  const cells = s.exp.cells;

  return (
    <div className="nb-root flex min-h-0 flex-1 flex-col" data-nb-theme={prefs.theme} data-testid="notebook-root" lang={prefs.lang}>
      <header className="nb-toolbar px-2 py-1.5 sm:px-3" data-tour="notebook-header">
        <div className="flex flex-wrap items-center gap-1">
          <input
            className="mr-1 w-36 min-w-0 rounded bg-transparent px-1 text-sm font-semibold outline-none focus:bg-[var(--nb-surface-2)] sm:w-48"
            value={s.exp.metadata.title}
            aria-label={t.titleLabel}
            data-testid="notebook-title"
            onChange={(e) => s.setTitle(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-1" data-tour="palette" role="group" aria-label={t.addCell}>
            <span className="nb-faint hidden text-[10px] uppercase tracking-widest md:inline">{t.addCell}</span>
            {ADDABLE_KINDS.map((k) => (
              <button key={k} type="button" className="nb-btn nb-btn-outline" title={t.kindHints[k]} onClick={() => s.addCell(k)} data-testid={`add-${k}`}>
                + {t.kinds[k]}
              </button>
            ))}
            <div className="relative" data-tour="labs" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setLabMenu(false); }}>
              <button type="button" className="nb-btn nb-btn-accent" aria-haspopup="menu" aria-expanded={labMenu} onClick={() => setLabMenu((v) => !v)} data-testid="add-lab">
                + {t.kinds.lab} ▾
              </button>
              {labMenu && (
                <div className="nb-menu left-0" role="menu" data-testid="lab-menu">
                  {LAB_IDS.map((lab) => (
                    <button key={lab} type="button" role="menuitem" data-testid={`add-lab-${lab}`} onClick={() => { addLab(lab); setLabMenu(false); }}>
                      <span className="text-xs font-medium">{t.labs[lab]}</span>
                      <span className="nb-faint text-[11px]">{lab === "cpu" ? t.assembly : t.sharedCircuit}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <span className="nb-sep" aria-hidden="true" />
          <button type="button" className="nb-btn nb-btn-primary" onClick={runAllCells} data-tour="run" data-testid="run-all" title="Ctrl/⌘ + Enter">▶ {t.runAll}</button>
          <button type="button" className="nb-btn" onClick={s.undo} disabled={!s.undoStack.length} data-testid="undo">↶ {t.undo}</button>
          <button type="button" className="nb-btn" onClick={s.redo} disabled={!s.redoStack.length} data-testid="redo">↷ {t.redo}</button>
          <button type="button" className="nb-btn" onClick={() => s.snapshot(`${t.snapshot} ${s.snapshots.length + 1}`)}>{t.snapshot}</button>
          <span className="nb-sep" aria-hidden="true" />
          <select className="nb-select max-w-[9rem] text-xs" value="" aria-label={t.examples} data-testid="examples" onChange={(e) => e.target.value && s.loadExample(e.target.value)}>
            <option value="">{t.examples}</option>
            {EXAMPLES.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
          </select>
          <div className="flex flex-wrap items-center gap-1" data-tour="export">
            <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setExportMenu(false); }}>
              <button type="button" className="nb-btn" aria-haspopup="menu" aria-expanded={exportMenu} onClick={() => setExportMenu((v) => !v)} data-testid="export-menu-button">{t.exportJson.split(" ")[0]} ▾</button>
              {exportMenu && (
                <div className="nb-menu left-0" role="menu">
                  <button type="button" role="menuitem" data-testid="export-json" onClick={() => { exportJson(); setExportMenu(false); }}><span className="text-xs">{t.exportJson}</span></button>
                  <button type="button" role="menuitem" data-testid="export-markdown" onClick={() => { exportMd(); setExportMenu(false); }}><span className="text-xs">{t.exportMd}</span></button>
                </div>
              )}
            </div>
            <button type="button" className="nb-btn" onClick={() => fileRef.current?.click()} data-testid="import-button">{t.importFile}</button>
            <input ref={fileRef} type="file" accept=".json,.md,.markdown,application/json,text/markdown,text/plain" hidden onChange={importFile} data-testid="import-input" />
          </div>
          <span className="nb-sep" aria-hidden="true" />
          <div className="flex flex-wrap items-center gap-1" data-tour="prefs">
            <button type="button" className="nb-btn nb-btn-outline" onClick={() => setTourChoice("open")} data-testid="tutorial-button">◎ {t.tutorial}</button>
            <button type="button" className="nb-btn" onClick={() => setShowShortcuts(true)} aria-label={t.shortcuts} title={t.shortcuts} data-testid="shortcuts-button">⌨</button>
            <button
              type="button"
              className="nb-btn"
              onClick={() => setNotebookLang(prefs.lang === "es" ? "en" : "es")}
              aria-label={t.langToggle}
              title={t.langToggle}
              data-testid="lang-toggle"
            >
              {prefs.lang === "es" ? "EN" : "ES"}
            </button>
            <button
              type="button"
              className="nb-btn"
              onClick={() => setNotebookTheme(prefs.theme === "light" ? "dark" : "light")}
              aria-label={prefs.theme === "light" ? t.themeToDark : t.themeToLight}
              title={prefs.theme === "light" ? t.themeToDark : t.themeToLight}
              data-testid="theme-toggle"
            >
              {prefs.theme === "light" ? "☾" : "☀"}
            </button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          <div className="mx-auto w-full max-w-3xl px-3 py-4 sm:px-6" data-tour="cells">
            <div className="nb-faint mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
              <span>{t.cellsCount(cells.length)}</span>
              <span>{t.savedLocally}</span>
              {status && <span className="nb-accent" role="status" data-testid="notebook-status">{status}</span>}
            </div>
            {s.exp.metadata.description && <p className="nb-muted mb-2 text-xs">{s.exp.metadata.description}</p>}
            {cells.map((c, i) => (
              <div key={c.id}>
                <CellEditor cell={c} index={i} total={cells.length} out={outputs[c.id] ?? { kind: "none" }} t={t} lang={prefs.lang} runStamp={runStamp} onRun={runAllCells} />
                <InsertPoint at={i + 1} t={t} onAdd={(k, at) => s.addCell(k, at)} onAddLab={(lab, at) => addLab(lab, at)} />
              </div>
            ))}
            {cells.length === 0 && (
              <div className="nb-empty px-4 py-8 text-center" data-tour="empty" data-testid="notebook-empty">
                <h2 className="text-lg font-semibold" style={{ fontFamily: "var(--font-display, inherit)" }}>{t.emptyTitle}</h2>
                <p className="nb-muted mx-auto mt-1 max-w-md text-sm">{t.emptyBody}</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button type="button" className="nb-btn nb-btn-primary" onClick={s.loadStarter} data-testid="empty-starter">{t.startStarter}</button>
                  <button type="button" className="nb-btn nb-btn-outline" onClick={() => s.addCell("markdown")} data-testid="empty-add-text">+ {t.addText}</button>
                  {LAB_IDS.map((lab) => (
                    <button key={lab} type="button" className="nb-btn nb-btn-accent" onClick={() => addLab(lab)}>+ {t.labs[lab]}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </main>
        {s.snapshots.length > 0 && (
          <aside className="hidden w-48 shrink-0 overflow-y-auto border-l p-2 sm:block" style={{ borderColor: "var(--nb-border)", background: "var(--nb-surface)" }}>
            <h3 className="nb-accent mb-1 text-[10px] uppercase tracking-widest">{t.snapshots}</h3>
            {s.snapshots.map((snap, i) => (
              <button key={i} type="button" onClick={() => s.restoreSnapshot(i)} className="nb-btn block w-full text-left">{snap.label}</button>
            ))}
          </aside>
        )}
      </div>

      {showShortcuts && (
        <>
          <div className="nb-dialog-backdrop" onClick={() => setShowShortcuts(false)} />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.shortcutsTitle}
            className="nb-tour-card left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 p-4"
            style={{ width: "min(380px, calc(100vw - 16px))" }}
            data-testid="shortcuts-dialog"
          >
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">{t.shortcutsTitle}</h2>
              <button type="button" className="nb-icon-btn" onClick={() => setShowShortcuts(false)} aria-label={t.close}>×</button>
            </div>
            <dl className="space-y-1 text-xs">
              {t.shortcutList.map((sc) => (
                <div key={sc.keys} className="flex items-baseline justify-between gap-3">
                  <dt className="nb-mono nb-accent shrink-0">{sc.keys}</dt>
                  <dd className="nb-muted text-right">{sc.action}</dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}

      {tourOpen && <NotebookTour steps={tourSteps} t={t} onClose={closeTour} />}
    </div>
  );
}
