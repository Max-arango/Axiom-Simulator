"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useEffect,
  type ComponentProps,
} from "react";
import {
  buildShareUrl,
  decodeSharePayload,
  type DecodeResult,
  readShareFragment,
} from "@/lib/share-url";
import {
  QUTRIT_PRESETS,
  QUTRIT_PRESETS_3Q,
  type SingleGateName,
  type TwoQutritGateName,
  type QutritGateStep,
  parseCircuitDocument,
  type CircuitParseErrorCode,
  serializeCircuit,
  QutritCircuitDocumentSchema,
  MAX_QUTRIT_CIRCUIT_STEPS,
  MAX_QUTRIT_IMPORT_BYTES,
  type QutritCircuitDocument,
  type QutritCircuitSnapshot,
  type NoiseChannel,
  type QutritInitialState,
  type QutritIndex,
} from "@/lib/qutrit";
import { QutritMetricsBar } from "./metrics-bar";
import { QutritCircuitBuilder } from "./circuit-builder";
import { QutritCircuitWireCanvas } from "./circuit-wire-canvas";
import { StatevectorPanel } from "./statevector-panel";
import {
  addSingleGate,
  addTwoQutritGate,
  changeQutritMode,
  clearGates,
  documentToLabState,
  EMPTY_QUTRIT_STATE,
  labStateToDocument,
  loadPreset,
  removeGate,
  runQutritState,
  runNoisyQutritState,
  setInitialState,
  setInitialQutrit,
  setNoiseChannel,
  setNoiseP,
  moveStep,
  insertStep,
  toQutritCircuit,
  type QutritLabState,
  type QutritMode,
} from "./qutrit-model";
import { moveStep as moveStepsToSlot, moveStepToWire } from "./gate-dnd";
import { useQutritShortcuts, type QutritTab } from "./use-qutrit-shortcuts";
import type { QutritGateId } from "./gate-docs";
import {
  useQutritLang,
  useQutritTheme,
  useQutritText,
  type QutritLang,
  type QutritTextKey,
} from "./qutrit-prefs";
import type { QutritShortcutsDialogProps } from "./shortcuts-dialog";
import "./qutrit-theme.css";

/**
 * Lightweight placeholder shown while a lazily loaded panel chunk downloads.
 * Uses the lab's theme tokens (bg-void-soft / border-line are repainted by the
 * light-theme overrides) and reserves height so the panel does not jump.
 */
function QutritPanelSkeleton() {
  const { lang } = useQutritText();
  return (
    <div
      data-testid="qutrit-panel-loading"
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex min-h-[52vh] flex-col gap-3"
    >
      <span className="sr-only">{lang === "es" ? "Cargando panel…" : "Loading panel…"}</span>
      <div className="h-5 w-40 animate-pulse rounded-md bg-void-soft/80" aria-hidden="true" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-36 animate-pulse rounded-lg border border-line bg-void-soft/50" aria-hidden="true" />
        <div className="h-36 animate-pulse rounded-lg border border-line bg-void-soft/50" aria-hidden="true" />
      </div>
      <div className="h-24 animate-pulse rounded-lg border border-line bg-void-soft/40" aria-hidden="true" />
    </div>
  );
}

const loadingPanel = () => <QutritPanelSkeleton />;

// P0: Statevector is the tab active on first paint, so it stays statically
// imported. The secondary tabs and the shortcuts dialog (only needed once
// opened) live in their own async chunks.
const DensityPanel = dynamic<ComponentProps<typeof import("./density-panel").DensityPanel>>(
  () => import("./density-panel").then((m) => m.DensityPanel),
  { loading: loadingPanel },
);
const GellMannPanel = dynamic<ComponentProps<typeof import("./gellmann-panel").GellMannPanel>>(
  () => import("./gellmann-panel").then((m) => m.GellMannPanel),
  { loading: loadingPanel },
);
const ResearchPanel = dynamic<ComponentProps<typeof import("./research-panel").ResearchPanel>>(
  () => import("./research-panel").then((m) => m.ResearchPanel),
  { loading: loadingPanel },
);
const PhasePanel = dynamic<ComponentProps<typeof import("./phase-panel").PhasePanel>>(
  () => import("./phase-panel").then((m) => m.PhasePanel),
  { loading: loadingPanel },
);
const MathPanel = dynamic<ComponentProps<typeof import("./math-panel").MathPanel>>(
  () => import("./math-panel").then((m) => m.MathPanel),
  { loading: loadingPanel },
);
const GateDocsPanel = dynamic<ComponentProps<typeof import("./gate-docs-panel").GateDocsPanel>>(
  () => import("./gate-docs-panel").then((m) => m.GateDocsPanel),
  { loading: loadingPanel },
);
const QutritShortcutsDialog = dynamic<QutritShortcutsDialogProps>(
  () => import("./shortcuts-dialog").then((m) => m.QutritShortcutsDialog),
  { ssr: false },
);

const TABS: readonly { id: QutritTab; key: QutritTextKey; label: string }[] = [
  { id: "statevector", key: "tabStatevector", label: "Statevector" },
  { id: "density", key: "tabDensity", label: "Density Matrix" },
  { id: "gellmann", key: "tabGellmann", label: "Gell-Mann" },
  { id: "research", key: "tabResearch", label: "Research" },
  { id: "phases", key: "tabPhases", label: "Phases" },
  { id: "math", key: "tabMath", label: "Math" },
  { id: "docs", key: "tabDocs", label: "Docs" },
];

const PRESET_LABELS: Record<QutritLang, Record<string, string>> = {
  en: {
  "equal-superposition": "Equal 3-Level Superposition H₃|0⟩",
  "generalized-bell": "Generalized 2-Qutrit Bell State (|00⟩+|11⟩+|22⟩)/√3",
  "phase-interference": "Qutrit Phase Interference",
  "weyl-heisenberg": "Weyl-Heisenberg Shift-Clock Commutation",
  ghz3: "3-Qutrit GHZ State (|000⟩+|111⟩+|222⟩)/√3",
  "sum-chain-3": "3-Qutrit Phase Sum Chain",
    "fourier-entangle-3": "3-Qutrit Fourier Entangle",
  },
  es: {
    "equal-superposition": "Superposición equitativa de 3 niveles H₃|0⟩",
    "generalized-bell": "Estado de Bell generalizado de 2 qutrits (|00⟩+|11⟩+|22⟩)/√3",
    "phase-interference": "Interferencia de fase de qutrit",
    "weyl-heisenberg": "Conmutación desplazamiento-reloj de Weyl-Heisenberg",
    ghz3: "Estado GHZ de 3 qutrits (|000⟩+|111⟩+|222⟩)/√3",
    "sum-chain-3": "Cadena de suma de fases de 3 qutrits",
    "fourier-entangle-3": "Entrelazamiento de Fourier de 3 qutrits",
  },
};

const STORAGE_PREFIX = "axiom.qutrit.";

const SAVED_EVENT = "axiom-qutrit-saved-change";
const EMPTY_SAVED: readonly string[] = [];
let savedCache: { raw: string; names: readonly string[] } = { raw: "", names: EMPTY_SAVED };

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

type ShareErrorReason = Exclude<DecodeResult<unknown>, { ok: true }>["reason"];

const SHARE_ERROR_ES: Record<ShareErrorReason, string> = {
  malformed: "el enlace está incompleto o dañado.",
  "unsupported-version": "el formato o la versión del enlace no es compatible.",
  "lab-mismatch": "el enlace pertenece a otro laboratorio.",
  schema: "el enlace no contiene un circuito de qutrits válido.",
  "too-large": "el circuito compartido supera el tamaño máximo permitido.",
};

const QUTRIT_SHARE_TEXT = {
  en: {
    tooLarge: "Circuit too large for URL sharing. Downloading JSON export instead.",
    buildFailed: "Failed to build share URL.",
    copied: "Link copied",
    copyFailed: "Copy failed; use the URL below:",
  },
  es: {
    tooLarge: "El circuito es demasiado grande para compartirlo por URL. Se descarga la exportación JSON.",
    buildFailed: "No se pudo crear el enlace para compartir.",
    copied: "Enlace copiado",
    copyFailed: "No se pudo copiar; usa la URL de abajo:",
  },
} as const;

type QutritShareStatus = keyof (typeof QUTRIT_SHARE_TEXT)["en"];

let cachedQutritRawHash: string | null = null;
let cachedQutritState: {
  state: QutritLabState;
  notice: string | null;
  noticeType: "ok" | "error";
  errorReason?: ShareErrorReason;
} | null = null;

function getQutritHashState() {
  if (typeof window === "undefined") {
    return {
      state: EMPTY_QUTRIT_STATE,
      notice: null as string | null,
      noticeType: "ok" as const,
    };
  }
  const hash = window.location.hash;
  if (hash === cachedQutritRawHash && cachedQutritState) {
    return cachedQutritState;
  }
  cachedQutritRawHash = hash;
  const fragment = readShareFragment(hash);
  if (!fragment) {
    cachedQutritState = {
      state: EMPTY_QUTRIT_STATE,
      notice: null as string | null,
      noticeType: "ok" as const,
    };
    return cachedQutritState;
  }

  const res = decodeSharePayload(fragment, {
    lab: "qutrit",
    schema: QutritCircuitDocumentSchema,
  });

  if (res.ok) {
    const initialState = documentToLabState(res.data);
    cachedQutritState = {
      state: initialState,
      notice: "Shared circuit loaded",
      noticeType: "ok" as const,
    };
  } else {
    cachedQutritState = {
      state: EMPTY_QUTRIT_STATE,
      notice: `Invalid share link: ${res.error}`,
      noticeType: "error" as const,
      errorReason: res.reason,
    };
  }
  return cachedQutritState;
}

function subscribeQutritHash(callback: () => void): () => void {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

/**
 * True when a same-tab hash change should replace the in-memory circuit: the
 * fragment changed and the new one carries a share payload (`#s=`).
 */
export function shouldLoadSharedHash(
  previousHash: string | null,
  nextHash: string,
  nextFragment: string | null,
): boolean {
  if (previousHash === null || previousHash === nextHash) return false;
  return nextFragment !== null && nextFragment.length > 0;
}

function getQutritServerHashState() {
  return {
    state: EMPTY_QUTRIT_STATE,
    notice: null as string | null,
    noticeType: "ok" as const,
  };
}

/**
 * Translated message for a saved circuit document that failed to parse, matching
 * the import path so saved circuits over the step limit read the same.
 */
function describeDocumentErrorFrom(
  code: CircuitParseErrorCode,
  detail: string,
  text: string,
  t: (key: "importInvalidJson" | "importTooManySteps" | "importInvalidDocument") => string,
): string {
  if (code === "invalid-json") return t("importInvalidJson");
  if (code === "too-many-steps") {
    let count = "";
    try {
      const raw: unknown = JSON.parse(text);
      if (typeof raw === "object" && raw !== null && "steps" in raw && Array.isArray(raw.steps)) {
        count = String(raw.steps.length);
      }
    } catch {
      count = "";
    }
    return t("importTooManySteps")
      .replace("{count}", count)
      .replace("{limit}", String(MAX_QUTRIT_CIRCUIT_STEPS));
  }
  return t("importInvalidDocument").replace("{detail}", detail);
}

export function QutritLab() {
  const shared = useSyncExternalStore(
    subscribeQutritHash,
    getQutritHashState,
    getQutritServerHashState,
  );
  const [localState, setLocalState] = useState<QutritLabState | null>(null);
  // A rejected same-tab share link must not replace the circuit on screen. The
  // hash snapshot falls back to the empty circuit on decode errors, so while the
  // notice is an error the last circuit derived from the hash is kept instead.
  // On the initial load there is no previous circuit, so the default is shown.
  const [lastSharedGood, setLastSharedGood] = useState<QutritLabState | null>(null);
  const sharedRejected = shared.noticeType === "error";
  if (!sharedRejected && lastSharedGood !== shared.state) {
    // Remember the latest circuit that came from the hash (render-time adjustment).
    setLastSharedGood(shared.state);
  }
  const sharedBase = sharedRejected ? (lastSharedGood ?? shared.state) : shared.state;
  const state = localState ?? sharedBase;
  const setState = (action: React.SetStateAction<QutritLabState>) => {
    setLocalState((currentLocal) => {
      const currentState = currentLocal ?? sharedBase;
      return typeof action === "function" ? (action as (prev: QutritLabState) => QutritLabState)(currentState) : action;
    });
  };
  const [tab, setTab] = useState<QutritTab>("statevector");
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState<QutritShareStatus | null>(null);
  const shareNoticeType = shared.noticeType;
  const [shareUrlFallback, setShareUrlFallback] = useState<string | null>(null);
  const savedNames = useSyncExternalStore(subscribeSaved, readSavedNames, serverSavedNames);
  const [helpOpen, setHelpOpen] = useState(false);
  const [docsGateId, setDocsGateId] = useState<QutritGateId | undefined>(undefined);
  const [playing, setPlaying] = useState(false);
  const pastRef = useRef<QutritLabState[]>([]);
  const futureRef = useRef<QutritLabState[]>([]);
  const [historyInfo, setHistoryInfo] = useState({ undo: false, redo: false });
  const stateRef = useRef<QutritLabState>(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const { theme, toggleTheme } = useQutritTheme();
  const { lang, toggleLang } = useQutritLang();
  const { t } = useQutritText();
  const shareNotice =
    lang === "es" && shared.notice
      ? shared.noticeType === "ok"
        ? "Circuito compartido cargado"
        : `Enlace compartido no válido: ${SHARE_ERROR_ES[shared.errorReason ?? "malformed"]}`
      : shared.notice;
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = lang;
    return () => {
      if (root.lang === lang) root.lang = previous;
    };
  }, [lang]);
  const [collapsed, setCollapsed] = useState<{
    snapshot: QutritCircuitSnapshot;
    outcome: number;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const appliedHashRef = useRef<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    const previous = appliedHashRef.current;
    appliedHashRef.current = hash;
    if (!shouldLoadSharedHash(previous, hash, readShareFragment(hash))) return;
    // A rejected link keeps the current circuit (including local edits and undo
    // history); only the translated rejection notice changes.
    const rejected = shared.noticeType === "error";
    if (!rejected) {
      // Drop local edits so the newly shared circuit shows.
      pastRef.current = [];
      futureRef.current = [];
      stateRef.current = shared.state;
    }
    setLocalState((current) => (rejected ? current : null));
    setHistoryInfo((info) => (rejected ? info : { undo: false, redo: false }));
    setActiveStep((step) => (rejected ? step : null));
    setSelectedStep((step) => (rejected ? step : null));
    setPlaying((value) => (rejected ? value : false));
    setCollapsed((value) => (rejected ? value : null));
    setError((value) => (rejected ? value : null));
    setShareStatus((value) => (rejected ? value : null));
  }, [shared]);


  const result = useMemo(() => runQutritState(state), [state]);
  const noisyResult = useMemo(() => runNoisyQutritState(state), [state]);
  const circuit = useMemo(() => toQutritCircuit(state), [state]);
  const maxStep = result.snapshots.length - 1;
  const stepIndex = activeStep === null ? maxStep : Math.min(activeStep, maxStep);
  const snapshot = result.snapshots[stepIndex];
  const noisySnapshot = noisyResult.snapshots[stepIndex];

  /** Records the current circuit for undo, then applies an edit. */
  const syncHistory = () => {
    setHistoryInfo({ undo: pastRef.current.length > 0, redo: futureRef.current.length > 0 });
  };

  const commit = (updater: (current: QutritLabState) => QutritLabState) => {
    const current = stateRef.current;
    const next = updater(current);
    if (next === current) return;
    pastRef.current = [...pastRef.current.slice(-99), current];
    futureRef.current = [];
    stateRef.current = next;
    setLocalState(next);
    syncHistory();
  };

  const undo = useCallback(() => {
    const previous = pastRef.current[pastRef.current.length - 1];
    if (!previous) return;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [...futureRef.current, stateRef.current];
    stateRef.current = previous;
    setLocalState(previous);
    setActiveStep(null);
    setSelectedStep(null);
    setPlaying(false);
    syncHistory();
  }, []);

  const redo = useCallback(() => {
    const next = futureRef.current[futureRef.current.length - 1];
    if (!next) return;
    futureRef.current = futureRef.current.slice(0, -1);
    pastRef.current = [...pastRef.current, stateRef.current];
    stateRef.current = next;
    setLocalState(next);
    setActiveStep(null);
    setSelectedStep(null);
    setPlaying(false);
    syncHistory();
  }, []);

  const reset = useCallback(() => {
    const current = stateRef.current;
    if (current.steps.length > 0) {
      pastRef.current = [...pastRef.current.slice(-99), current];
      futureRef.current = [];
      const next = clearGates(current);
      stateRef.current = next;
      setLocalState(next);
      syncHistory();
    }
    setActiveStep(null);
    setSelectedStep(null);
    setPlaying(false);
    setError(null);
  }, []);

  const openGateDocs = useCallback((id: QutritGateId) => {
    setDocsGateId(id);
    setTab("docs");
  }, []);

  const toggleHelp = useCallback(() => setHelpOpen((open) => !open), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const stepForward = useCallback(() => {
    setPlaying(false);
    setActiveStep((current) => {
      const idx = current === null ? maxStep : Math.min(current, maxStep);
      return Math.min(idx + 1, maxStep);
    });
  }, [maxStep]);
  const stepBack = useCallback(() => {
    setPlaying(false);
    setActiveStep((current) => {
      const idx = current === null ? maxStep : Math.min(current, maxStep);
      return Math.max(idx - 1, 0);
    });
  }, [maxStep]);
  const togglePlay = useCallback(() => {
    if (maxStep === 0) return;
    setPlaying((wasPlaying) => {
      if (!wasPlaying) {
        // Restart from the beginning when the playhead sits at the end.
        setActiveStep((current) => (current === null || current >= maxStep ? 0 : current));
      }
      return !wasPlaying;
    });
  }, [maxStep]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setActiveStep((current) => {
        const idx = current === null ? 0 : current;
        if (idx >= maxStep) {
          setPlaying(false);
          return maxStep;
        }
        const next = idx + 1;
        if (next >= maxStep) setPlaying(false);
        return next;
      });
    }, 700);
    return () => window.clearInterval(id);
  }, [playing, maxStep]);

  const deleteSelected = () => {
    if (selectedStep === null) return;
    if (selectedStep >= stateRef.current.steps.length) {
      setSelectedStep(null);
      return;
    }
    commit((current) => removeGate(current, selectedStep));
    setSelectedStep(null);
    setActiveStep(null);
  };

  useQutritShortcuts({
    onSelectTab: setTab,
    onReset: reset,
    onToggleHelp: toggleHelp,
    onCloseHelp: closeHelp,
    onTogglePlay: togglePlay,
    onStepForward: stepForward,
    onStepBack: stepBack,
    onUndo: undo,
    onRedo: redo,
    onDeleteSelected: deleteSelected,
    helpOpen,
  });

  const canUndo = historyInfo.undo;
  const canRedo = historyInfo.redo;

  const changeMode = (mode: QutritMode) => {
    commit((current) => changeQutritMode(current, mode));
    setActiveStep(null);
    setSelectedStep(null);
    setError(null);
  };

  const choosePreset = (id: string) => {
    commit(() => loadPreset(id));
    setActiveStep(null);
    setSelectedStep(null);
    setError(null);
  };

  const addSingle = (gate: SingleGateName, target: QutritIndex, angle: number) => {
    commit((current) => addSingleGate(current, gate, target, angle));
    setActiveStep(null);
  };

  const addTwo = (gate: TwoQutritGateName, control: QutritIndex, target: QutritIndex) => {
    commit((current) => addTwoQutritGate(current, gate, control, target));
    setActiveStep(null);
  };

  const remove = (index: number) => {
    commit((current) => removeGate(current, index));
    setSelectedStep(null);
    setActiveStep(null);
  };

  const handleMoveStep = (index: number, direction: "up" | "down") => {
    commit((current) => moveStep(current, index, direction));
  };

  const handleInsertStep = (index: number, step: QutritGateStep) => {
    commit((current) => insertStep(current, index, step));
  };

  const handleDropGate = (index: number, step: QutritGateStep) => {
    commit((current) => insertStep(current, Math.max(0, Math.min(index, current.steps.length)), step));
    setActiveStep(null);
  };

  const handleInitialChange = (initial: 0 | 1 | 2) => {
    commit((current) => setInitialState(current, initial));
  };

  const handleInitialQutritChange = (wire: QutritIndex, value: QutritInitialState) => {
    commit((current) => setInitialQutrit(current, wire, value));
  };

  const handleDropStep = (from: number, slot: number, wire: QutritIndex) => {
    commit((current) => {
      if (from < 0 || from >= current.steps.length) return current;
      const reordered = moveStepsToSlot(current.steps, from, slot);
      if (reordered.length === 0) return current;
      const movedIndex = Math.max(
        0,
        Math.min(reordered.length - 1, slot > from ? slot - 1 : slot),
      );
      const moved = reordered[movedIndex];
      if (!moved) {
        return reordered === current.steps ? current : { ...current, steps: reordered };
      }
      const movedOnWire = moveStepToWire(moved, wire, current.mode);
      if (movedOnWire === moved) {
        return reordered === current.steps ? current : { ...current, steps: reordered };
      }
      const next = [...reordered];
      next[movedIndex] = movedOnWire;
      return { ...current, steps: next };
    });
    setActiveStep(null);
  };

  const handleNoiseChannelChange = (channel: NoiseChannel) => {
    commit((current) => setNoiseChannel(current, channel));
  };

  const handleNoisePChange = (p: number) => {
    commit((current) => setNoiseP(current, p));
  };

  const buildDocument = (name: string): QutritCircuitDocument =>
    labStateToDocument(state, name);

  const applyDocument = (doc: QutritCircuitDocument) => {
    commit(() => documentToLabState(doc));
    setActiveStep(null);
    setCollapsed(null);
    setError(null);
  };

  const saveToStorage = () => {
    const name = window.prompt("Save as:", "My Circuit")?.trim();
    if (!name) return;
    try {
      window.localStorage.setItem(STORAGE_PREFIX + name, serializeCircuit(buildDocument(name)));
      notifySavedChanged();
      setError(null);
    } catch {
      setError("Local storage is unavailable; the circuit was not saved.");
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
    const res = parseCircuitDocument(raw);
    if (res.ok) applyDocument(res.document);
    else setError(describeDocumentErrorFrom(res.code, res.error, raw, t) + " " + t("importKept"));
  };

  const deleteFromStorage = (name: string) => {
    try {
      window.localStorage.removeItem(STORAGE_PREFIX + name);
      notifySavedChanged();
    } catch {
      setError("Local storage is unavailable.");
    }
  };

  const exportJSON = () => {
    const blob = new Blob([serializeCircuit(buildDocument("Qutrit Circuit"))], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "qutrit-circuit.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShare = () => {
    setShareUrlFallback(null);
    const doc = buildDocument("Qutrit Circuit");
    const baseUrl = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";
    const res = buildShareUrl({
      baseUrl,
      lab: "qutrit",
      data: doc,
      schema: QutritCircuitDocumentSchema,
    });

    if (!res.ok) {
      if (res.reason === "too-large") {
        setShareStatus("tooLarge");
        exportJSON();
      } else {
        setShareStatus("buildFailed");
      }
      return;
    }

    const copyToClipboard = async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(res.url);
          setShareStatus("copied");
        } else {
          const textArea = document.createElement("textarea");
          textArea.value = res.url;
          document.body.appendChild(textArea);
          textArea.select();
          document.execCommand("copy");
          document.body.removeChild(textArea);
          setShareStatus("copied");
        }
      } catch {
        setShareUrlFallback(res.url);
        setShareStatus("copyFailed");
      }
    };

    copyToClipboard();
  };

  const importJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (file.size > MAX_QUTRIT_IMPORT_BYTES) {
      const kb = (bytes: number) => String(Math.ceil(bytes / 1024));
      setError(
        `${t("importTooLarge")
          .replace("{size}", kb(file.size))
          .replace("{limit}", kb(MAX_QUTRIT_IMPORT_BYTES))} ${t("importKept")}`,
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text !== "string") {
        setError(`${t("importReadFailed")} ${t("importKept")}`);
        return;
      }
      const res = parseCircuitDocument(text);
      if (res.ok) {
        applyDocument(res.document);
        return;
      }
      let message: string;
      if (res.code === "invalid-json") {
        message = t("importInvalidJson");
      } else if (res.code === "too-many-steps") {
        let count = "";
        try {
          const raw: unknown = JSON.parse(text);
          if (typeof raw === "object" && raw !== null && "steps" in raw && Array.isArray(raw.steps)) {
            count = String(raw.steps.length);
          }
        } catch {
          count = "";
        }
        message = t("importTooManySteps")
          .replace("{count}", count)
          .replace("{limit}", String(MAX_QUTRIT_CIRCUIT_STEPS));
      } else {
        message = t("importInvalidDocument").replace("{detail}", res.error);
      }
      setError(`${message} ${t("importKept")}`);
    };
    reader.onerror = () => setError(`${t("importReadFailed")} ${t("importKept")}`);
    reader.readAsText(file);
  };

  const runSelectedTab = () => {
    switch (tab) {
      case "density":
        return <DensityPanel mode={state.mode} snapshot={snapshot} noisySnapshot={noisySnapshot} noise={state.noise} />;
      case "gellmann":
        return <GellMannPanel mode={state.mode} snapshot={snapshot} />;
      case "research":
        return <ResearchPanel circuit={circuit} />;
      case "phases":
        return (
          <PhasePanel
            state={snapshot.state}
            numQutrits={state.mode}
            reducedDensityMatrices={snapshot.reducedDensityMatrices}
            lang={lang}
          />
        );
      case "math":
        return <MathPanel circuit={circuit} result={result} lang={lang} />;
      case "docs":
        return <GateDocsPanel lang={lang} selectedGateId={docsGateId} onSelectGate={setDocsGateId} />;
      default:
        return (
          <StatevectorPanel
            mode={state.mode}
            snapshot={snapshot}
            noise={state.noise}
            collapsedOutcome={collapsed?.snapshot === snapshot ? collapsed.outcome : null}
            onMeasured={(outcome) => setCollapsed({ snapshot, outcome })}
            onResetMeasurement={() => setCollapsed(null)}
          />
        );
    }
  };

  const modeLabel = (mode: QutritMode): string =>
    mode === 1 ? t("oneQutrit") : mode === 2 ? t("twoQutrit") : t("threeQutrit");
  const modeOptions: readonly QutritMode[] = [1, 2, 3];

  return (
    <div
      data-testid="qutrit-workbench"
      data-qutrit-theme={theme}
      lang={lang}
      className={`${theme === "dark" ? "dark " : ""}flex min-h-screen w-full flex-col bg-void text-ink`}
    >
      <header className="z-20 border-b lg:sticky lg:top-0 border-line bg-gradient-to-b from-void-soft/95 to-void/90 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <a
              href="/simulator"
              className="focusable inline-flex min-h-10 items-center gap-1.5 rounded border border-line bg-void-soft/70 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0"
            >
              <span aria-hidden="true">←</span>
              {t("simulator")}
            </a>
            <span className="h-6 w-px bg-line" aria-hidden="true" />
            <div className="min-w-0">
              <h1 className="font-display text-lg leading-tight tracking-tight text-ink">
                Qutrit Lab
              </h1>
              <p className="text-[10px] uppercase tracking-[0.18em] text-graphite/80">
                {t("subtitle")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5 mr-1">
              <button
                type="button"
                data-testid="qutrit-save"
                onClick={saveToStorage}
                className="focusable inline-flex min-h-10 items-center gap-1.5 rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M2 3a1 1 0 0 1 1-1h8.586a1 1 0 0 1 .707.293l2.414 2.414a1 1 0 0 1 .293.707V13a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3z"/>
                  <path d="M5 2v4h6V2"/>
                  <path d="M5 11h6v3H5v-3z"/>
                </svg>
                {t("save")}
              </button>
              <button
                type="button"
                data-testid="qutrit-export"
                onClick={exportJSON}
                className="focusable inline-flex min-h-10 items-center gap-1.5 rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M13 10v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3"/>
                  <path d="M8 2v9"/>
                  <path d="M5 5l3-3 3 3"/>
                </svg>
                {t("export")}
              </button>
              <button
                type="button"
                data-testid="qutrit-share"
                onClick={handleShare}
                className="focusable inline-flex min-h-10 items-center gap-1.5 rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M6 8a3 3 0 1 0 3-3"/>
                  <path d="M10 6l3.5-3.5"/>
                  <path d="M13 6V2.5H9.5"/>
                </svg>
                {t("share")}
              </button>
              <button
                type="button"
                data-testid="qutrit-import-trigger"
                onClick={() => fileInputRef.current?.click()}
                className="focusable inline-flex min-h-10 items-center gap-1.5 rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0"
              >
                <svg viewBox="0 0 16 16" width="12" height="12" className="size-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M13 10v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3"/>
                  <path d="M8 11V2"/>
                  <path d="M5 8l3 3 3-3"/>
                </svg>
                {t("import")}
              </button>
              <button
                type="button"
                data-testid="qutrit-undo"
                aria-label={t("undo")}
                title={`${t("undo")} (Ctrl+Z)`}
                disabled={!canUndo}
                onClick={undo}
                className="focusable inline-flex min-h-10 min-w-10 items-center justify-center rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 disabled:opacity-40 sm:min-h-0 sm:min-w-0"
              >
                <svg viewBox="0 0 16 16" width="14" height="14" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5.5 3 2.5 6l3 3M2.5 6h7a3.5 3.5 0 0 1 0 7H7" /></svg>
              </button>
              <button
                type="button"
                data-testid="qutrit-redo"
                aria-label={t("redo")}
                title={`${t("redo")} (Ctrl+Shift+Z)`}
                disabled={!canRedo}
                onClick={redo}
                className="focusable inline-flex min-h-10 min-w-10 items-center justify-center rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 disabled:opacity-40 sm:min-h-0 sm:min-w-0"
              >
                <svg viewBox="0 0 16 16" width="14" height="14" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10.5 3l3 3-3 3M13.5 6h-7a3.5 3.5 0 0 0 0 7H9" /></svg>
              </button>
              <button
                type="button"
                data-testid="qutrit-theme-toggle"
                aria-label={theme === "dark" ? t("themeToLight") : t("themeToDark")}
                title={theme === "dark" ? t("themeToLight") : t("themeToDark")}
                aria-pressed={theme === "light"}
                onClick={toggleTheme}
                className="focusable inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0 sm:min-w-0"
              >
                {theme === "dark" ? (
                  <svg viewBox="0 0 16 16" width="14" height="14" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                    <circle cx="8" cy="8" r="3" />
                    <path d="M8 1v1.8M8 13.2V15M1 8h1.8M13.2 8H15M3.05 3.05l1.27 1.27M11.68 11.68l1.27 1.27M3.05 12.95l1.27-1.27M11.68 4.32l1.27-1.27" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 16 16" width="14" height="14" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
                    <path d="M13.5 9.8A5.8 5.8 0 0 1 6.2 2.5a5.8 5.8 0 1 0 7.3 7.3z" />
                  </svg>
                )}
                <span className="hidden sm:inline">{theme === "dark" ? t("themeLight") : t("themeDark")}</span>
              </button>
              <button
                type="button"
                data-testid="qutrit-lang-toggle"
                aria-label={lang === "en" ? t("langToEs") : t("langToEn")}
                title={lang === "en" ? t("langToEs") : t("langToEn")}
                onClick={toggleLang}
                className="focusable inline-flex min-h-10 min-w-10 items-center justify-center rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0 sm:min-w-0"
              >
                {lang === "en" ? "ES" : "EN"}
              </button>
              <button
                type="button"
                data-testid="qutrit-shortcuts-button"
                aria-label={t("shortcutsBtn")}
                title={`${t("shortcutsBtn")} (?)`}
                aria-haspopup="dialog"
                aria-expanded={helpOpen}
                onClick={toggleHelp}
                className="focusable inline-flex min-h-10 min-w-10 items-center justify-center rounded border border-line bg-void-soft/75 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0 sm:min-w-0"
              >
                ?
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={importJSON}
                data-testid="qutrit-import-input"
                aria-label={t("importAria")}
                className="hidden"
              />
            </div>
            <div
              role="group"
              aria-label={t("countAria")}
              className="inline-flex overflow-hidden rounded-lg border border-line bg-void-soft/80 p-0.5 shadow-inner"
            >
              {modeOptions.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={state.mode === mode}
                  onClick={() => changeMode(mode)}
                  className={`focusable min-h-10 rounded-md px-3 py-1.5 font-mono text-[11px] font-medium transition sm:min-h-0 ${
                    state.mode === mode
                      ? "bg-vermilion-500/25 text-vermilion-100 shadow-sm ring-1 ring-vermilion-400/50"
                      : "text-graphite hover:bg-white/5 hover:text-ink"
                  }`}
                >
                  {modeLabel(mode)}
                </button>
              ))}
            </div>
            <span
              data-testid="qutrit-workbench-status"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-void-soft/90 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite shadow-sm"
            >
              <span className="size-1.5 animate-pulse rounded-full bg-teal-400" aria-hidden="true" />
              {t("live")}
              <span className="text-graphite/60">·</span>
              {modeLabel(state.mode)}
            </span>
          </div>
        </div>

        <div className="border-t border-line/70 px-4 py-2">
          <QutritMetricsBar
            mode={state.mode}
            snapshot={snapshot}
            noisySnapshot={noisySnapshot}
            noise={state.noise}
            depth={state.steps.length}
          />
        </div>
      </header>

      <div className="border-b border-line bg-void-soft/40 px-4 py-3">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mono-label mr-1 text-[10px] uppercase tracking-[0.18em] text-graphite">{t("presets")}</span>
            {QUTRIT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`qutrit-preset-${preset.id}`}
                onClick={() => choosePreset(preset.id)}
                className="focusable inline-flex min-h-10 items-center rounded-full border border-line bg-void-soft/60 px-3 py-1 text-left font-mono text-[10px] sm:min-h-0 text-graphite transition hover:border-vermilion-400/50 hover:bg-vermilion-500/10 hover:text-vermilion-200"
              >
                {PRESET_LABELS[lang][preset.id] ?? preset.name}
              </button>
            ))}
            <span
              data-testid="qutrit-group-3q"
              className="mono-label ml-1 text-[10px] uppercase tracking-[0.18em] text-graphite"
            >
              3Q
            </span>
            {QUTRIT_PRESETS_3Q.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-testid={`qutrit-preset-${preset.id}`}
                onClick={() => choosePreset(preset.id)}
                className="focusable inline-flex min-h-10 items-center rounded-full border border-line bg-void-soft/60 px-3 py-1 text-left font-mono text-[10px] sm:min-h-0 text-graphite transition hover:border-vermilion-400/50 hover:bg-vermilion-500/10 hover:text-vermilion-200"
              >
                {PRESET_LABELS[lang][preset.id] ?? preset.name}
              </button>
            ))}
          </div>

          {savedNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-line/50">
              <span className="mono-label mr-1 text-[10px] uppercase tracking-[0.18em] text-graphite">{t("saved")}</span>
              {savedNames.map((name) => (
                <div key={name} className="flex items-center overflow-hidden rounded-full border border-line bg-void-soft/60 shadow-sm">
                  <button
                    type="button"
                    data-testid={`qutrit-load-${name}`}
                    onClick={() => loadFromStorage(name)}
                    className="focusable min-h-10 px-3 py-1 text-left font-mono text-[10px] text-graphite transition hover:text-vermilion-200 sm:min-h-0"
                  >
                    {name}
                  </button>
                  <button
                    type="button"
                    data-testid={`qutrit-delete-${name}`}
                    aria-label={`Delete ${name}`}
                    onClick={() => deleteFromStorage(name)}
                    className="focusable min-h-10 min-w-10 border-l border-line px-2 py-1 font-mono text-[10px] text-graphite hover:bg-destructive/20 hover:text-destructive sm:min-h-0 sm:min-w-0"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div
              data-testid="qutrit-error"
              className="rounded border border-vermilion-500/30 bg-vermilion-500/10 px-3 py-1.5 font-mono text-[10px] text-vermilion-300"
            >
              Error: {error}
            </div>
          )}

          {shareStatus && (
            <div
              data-testid="qutrit-share-status"
              role="status"
              className="rounded border border-line bg-void-soft/50 px-3 py-1.5 font-mono text-[10px] text-graphite"
            >
              {QUTRIT_SHARE_TEXT[lang][shareStatus]}
            </div>
          )}

          {shareNotice && (
            <div
              data-testid="qutrit-share-notice"
              role="status"
              data-status={shareNoticeType}
              className={`rounded border px-3 py-1.5 font-mono text-[10px] ${
                shareNoticeType === "ok"
                  ? "border-teal-500/30 bg-teal-500/10 text-teal-300"
                  : "border-vermilion-500/30 bg-vermilion-500/10 text-vermilion-300"
              }`}
            >
              {shareNotice}
            </div>
          )}

          {shareUrlFallback && (
            <div>
              <input
                type="text"
                readOnly
                value={shareUrlFallback}
                data-testid="qutrit-share-url"
                onClick={(e) => e.currentTarget.select()}
                className="w-full rounded border border-line bg-void-soft px-2.5 py-1 font-mono text-[10px] text-ink"
              />
            </div>
          )}
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 px-4 py-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start">
        {/* Palette first on desktop (left column); circuit first on mobile/tablet so it is not buried below the palette. */}
        <div className="order-2 min-w-0 lg:order-1">
          <QutritCircuitBuilder
            mode={state.mode}
            initial={state.initial}
            initialQutrits={state.initialQutrits}
            noise={state.noise}
            onInitialChange={handleInitialChange}
            onNoiseChannelChange={handleNoiseChannelChange}
            onNoisePChange={handleNoisePChange}
            onAddSingle={addSingle}
            onAddTwo={addTwo}
            onOpenGateDocs={openGateDocs}
          />
        </div>

        <main className="order-1 flex min-w-0 flex-col gap-4 lg:order-2">
          <QutritCircuitWireCanvas
            mode={state.mode}
            initial={state.initial}
            initialQutrits={state.initialQutrits}
            steps={state.steps}
            stepIndex={stepIndex}
            maxStep={maxStep}
            selectedIndex={selectedStep}
            onStepChange={setActiveStep}
            onSelectStep={setSelectedStep}
            onMoveStep={handleMoveStep}
            onInsertStep={handleInsertStep}
            onDropGate={handleDropGate}
            onDropStep={handleDropStep}
            onInitialQutritChange={handleInitialQutritChange}
            playing={playing}
            onTogglePlay={togglePlay}
            onRemove={remove}
            onOpenGateDocs={openGateDocs}
            onClear={reset}
          />

          <div>
            <div
              role="tablist"
              aria-label={t("tabsAria")}
              className="mb-4 flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-void-soft/60 p-1.5 shadow-inner"
            >
              {TABS.map((entry) => {
                const selected = entry.id === tab;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    id={`qutrit-tab-${entry.id}`}
                    aria-selected={selected}
                    aria-controls={`qutrit-panel-${entry.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setTab(entry.id)}
                    className={`focusable min-h-10 rounded-lg px-3 py-2 text-[11px] font-medium transition sm:min-h-0 ${
                      selected
                        ? "bg-vermilion-500/20 text-vermilion-100 shadow-sm ring-1 ring-vermilion-400/50"
                        : "text-graphite hover:bg-white/5 hover:text-ink"
                    }`}
                  >
                    {t(entry.key)}
                  </button>
                );
              })}
              <span className="w-full px-2 text-right font-mono text-[9px] sm:ml-auto sm:w-auto uppercase tracking-[0.14em] text-graphite">
                {t("keysHint")}
              </span>
            </div>

            <div
              role="tabpanel"
              id={`qutrit-panel-${tab}`}
              aria-labelledby={`qutrit-tab-${tab}`}
              tabIndex={0}
              className="focusable min-h-[60vh] rounded-xl border border-line bg-gradient-to-b from-void-soft/75 to-void/90 p-4 lg:p-5 shadow-sm ring-1 ring-white/[0.04]"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
                <div className="flex items-baseline gap-2">
                  <span className="mono-label text-[10px] text-graphite/70">{t("view")}</span>
                  <span className="font-display text-base text-ink">
                    {(() => {
                      const entry = TABS.find((item) => item.id === tab);
                      return entry ? t(entry.key) : "";
                    })()}
                  </span>
                </div>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-graphite/70">
                  {t("stepWord")} {stepIndex} / {maxStep} · {state.mode === 1 ? "ℂ³" : state.mode === 2 ? "ℂ⁹" : "ℂ²⁷"}
                </span>
              </div>
              {runSelectedTab()}
            </div>
          </div>
        </main>
      </div>
      {helpOpen ? <QutritShortcutsDialog open={helpOpen} onClose={closeHelp} /> : null}
    </div>
  );
}
