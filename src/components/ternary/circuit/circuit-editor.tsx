"use client";

import { useState, useSyncExternalStore, type DragEvent } from "react";
import { z } from "@/lib/schema";
import { buildShareUrl } from "@/lib/share-url";
import {
  GATE_ARITY,
  MAX_CIRCUIT_EDGES,
  MAX_CIRCUIT_NODES,
  canRetargetCircuit,
  canonicalCircuit,
  deserializeCircuit,
  isPersistableName,
  nextNodeSerial,
  retargetCircuit,
  serializeCircuit,
  simulate,
  simulateSteps,
  tritValues,
  validate,
  type Circuit,
  type CircuitNode,
  type GateName,
  type System,
  type Trit,
} from "@/lib/ternary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  GATE_CATEGORY_GROUPS,
  GATE_DESCRIPTIONS,
  GateChip,
} from "../workbench/gate-chip";
import { useTernaryLang, TERNARY_STRINGS } from "../workbench/preferences";
import { TERNARY_MODULE_STRINGS } from "../workbench/module-strings";
import { buildSchematicLayout, routeWires } from "./circuit-layout";
import { CircuitCanvas } from "./circuit-canvas";
import { CircuitInspector } from "./circuit-inspector";

/** dataTransfer MIME type for gates dragged from the Ternary Lab palette. */
const GATE_DRAG_TYPE = "application/x-axiom-ternary-gate";

function isGateName(value: string): value is GateName {
  return (GATE_NAMES as readonly string[]).includes(value);
}

const GATE_NAMES = Object.keys(GATE_ARITY) as GateName[];
const STORE_PREFIX = "axiom.circuit."; // localStorage key namespace for saved circuits.
const EMPTY_SAVED: string[] = [];
const savedListeners = new Set<() => void>();
let savedCache: { key: string; names: string[] } | null = null;

function readSavedNames(): string[] {
  if (typeof window === "undefined") return EMPTY_SAVED;
  const names: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(STORE_PREFIX)) names.push(k.slice(STORE_PREFIX.length));
  }
  names.sort();
  const key = names.join("\0");
  if (savedCache && savedCache.key === key) return savedCache.names;
  savedCache = { key, names };
  return savedCache.names;
}

function subscribeSaved(onChange: () => void) {
  savedListeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key.startsWith(STORE_PREFIX)) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    savedListeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function notifySaved() {
  savedCache = null;
  for (const listener of savedListeners) listener();
}

/** A correct, non-empty starting circuit: 2 inputs (A,B) → SUM + CARRY → 2 outputs. */
export function halfAdderSeed(system: System): Circuit {
  return {
    system,
    inputs: { n1: 1, n2: 1 },
    nodes: [
      { id: "n1", kind: "input", label: "A" },
      { id: "n2", kind: "input", label: "B" },
      { id: "n3", kind: "gate", gate: "SUM" },
      { id: "n4", kind: "gate", gate: "CARRY" },
      { id: "n5", kind: "output", label: "S" },
      { id: "n6", kind: "output", label: "C" },
    ],
    edges: [
      { from: "n1", to: "n3", port: 0 },
      { from: "n2", to: "n3", port: 1 },
      { from: "n1", to: "n4", port: 0 },
      { from: "n2", to: "n4", port: 1 },
      { from: "n3", to: "n5", port: 0 },
      { from: "n4", to: "n6", port: 0 },
    ],
  };
}

type StepState = {
  order: string[];
  frames: Record<string, Trit>[];
  index: number;
};

/**
 * Re-evaluate a combinational circuit after an input trit changes.
 * Returns null when the circuit is empty or invalid so the UI clears stale results
 * instead of showing values from the previous inputs.
 */
export function reevaluateAfterInputChange(
  circuit: Circuit,
): Record<string, Trit> | null {
  if (circuit.nodes.length === 0 || !validate(circuit).ok) return null;
  try {
    return simulate(circuit).values;
  } catch {
    return null;
  }
}

export function CircuitEditor({
  system,
  initialCircuit,
}: {
  system: System;
  initialCircuit?: Circuit;
}) {
  const seed = initialCircuit ?? halfAdderSeed(system);
  const [circuit, setCircuit] = useState<Circuit>(() => seed);
  // Next auto id counter — deterministic (no Math.random). Seed used n1..n6.
  const [nextId, setNextId] = useState(() => nextNodeSerial(seed.nodes));
  const [gateToAdd, setGateToAdd] = useState<GateName>("AND");
  // Seed shows correct values on first paint; edits/Reset clear back to null.
  const [values, setValues] = useState<Record<string, Trit> | null>(() => {
    try {
      return simulate(seed).values;
    } catch {
      return null;
    }
  });
  const [step, setStep] = useState<StepState | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Which system the current run was computed in. A lab-level system change
  // conjugates the circuit below; stale trit values must not be shown against
  // the new alphabet. A circuit that cannot be retargeted keeps its own system.
  const [computedFor, setComputedFor] = useState<System>(seed.system);
  // Save/Load: versioned localStorage document. DB persistence stays out of this editor.
  const [saveName, setSaveName] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const saved = useSyncExternalStore(subscribeSaved, readSavedNames, () => EMPTY_SAVED);
  const [loadName, setLoadName] = useState<string>("");
  const [persistError, setPersistError] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [shareUrlFallback, setShareUrlFallback] = useState<string | null>(null);
  const { lang } = useTernaryLang();
  const t = TERNARY_STRINGS[lang];
  const m = TERNARY_MODULE_STRINGS[lang].circuits;
  const defaultSaveName = lang === "es" ? "mi-circuito" : "my-circuit";
  // Until the user types a name, follow the localized default (also on language switch).
  const circuitName = saveName ?? defaultSaveName;
  const [persistNotice, setPersistNotice] = useState<string | null>(null);
  const [draggingGate, setDraggingGate] = useState<GateName | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [dropNotice, setDropNotice] = useState<string | null>(null);

  const handleShare = () => {
    setShareUrlFallback(null);
    let circuitToShare;
    try {
      circuitToShare = canonicalCircuit(aligned);
    } catch {
      setShareStatus(m.shareProcessFailed);
      return;
    }
    const doc = { version: 1, circuit: circuitToShare };
    const baseUrl = typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "";
    const res = buildShareUrl({
      baseUrl,
      lab: "ternary",
      data: doc,
      schema: z.object({ version: z.literal(1), circuit: z.unknown() }),
    });

    if (!res.ok) {
      if (res.reason === "too-large") {
        setShareStatus(m.shareTooLarge);
        const blob = new Blob([serializeCircuit(aligned)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ternary-circuit.json";
        a.click();
        URL.revokeObjectURL(url);
      } else {
        setShareStatus(m.shareBuildFailed);
      }
      return;
    }

    const copyToClipboard = async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(res.url);
          setShareStatus(m.linkCopied);
        } else {
          const textArea = document.createElement("textarea");
          textArea.value = res.url;
          document.body.appendChild(textArea);
          textArea.select();
          document.execCommand("copy");
          document.body.removeChild(textArea);
          setShareStatus(m.linkCopied);
        }
      } catch {
        setShareUrlFallback(res.url);
        setShareStatus(m.copyFailed);
      }
    };

    copyToClipboard();
  };

  // The lab toggle is the alphabet the user is looking at. Stored circuits keep
  // the system they were built in until an edit or a load writes the conjugate.
  // SUM/CARRY cannot be retargeted: such a circuit stays in its own system and
  // the blocked notice below explains why the toggle did not take effect.
  const canAlign = canRetargetCircuit(circuit, system);
  const aligned = canAlign ? retargetCircuit(circuit, system) : circuit;
  const systemSwitchBlocked = !canAlign;
  const live = computedFor === aligned.system;
  const shownValues = live ? values : null;
  const shownStep = live ? step : null;
  const shownHighlight = live ? highlight : null;

  const v = validate(aligned);
  const atNodeCap = aligned.nodes.length >= MAX_CIRCUIT_NODES;
  const atEdgeCap = aligned.edges.length >= MAX_CIRCUIT_EDGES;

  const clearRun = () => {
    setValues(null);
    setStep(null);
    setHighlight(null);
  };
  // Any structural edit invalidates prior sim output.
  const edit = (fn: (c: Circuit) => Circuit) => {
    setCircuit((c) => fn(canRetargetCircuit(c, system) ? retargetCircuit(c, system) : c));
    clearRun();
  };

  function addNode(partial: Omit<CircuitNode, "id">) {
    if (atNodeCap) return;
    const id = `n${nextId}`;
    setNextId((k) => k + 1);
    edit((c) => ({
      ...c,
      nodes: [...c.nodes, { id, ...partial }],
      inputs:
        partial.kind === "input" ? { ...c.inputs, [id]: 0 } : c.inputs,
    }));
    if (partial.kind === "gate") setSelectedId(id);
  }

  function deleteNode(id: string) {
    edit((c) => {
      const inputs = { ...c.inputs };
      delete inputs[id];
      return {
        ...c,
        nodes: c.nodes.filter((n) => n.id !== id),
        edges: c.edges.filter((e) => e.from !== id && e.to !== id),
        inputs,
      };
    });
    setSelectedId((current) => (current === id ? null : current));
  }

  function setLabel(id: string, label: string) {
    edit((c) => ({
      ...c,
      nodes: c.nodes.map((n) => (n.id === id ? { ...n, label } : n)),
    }));
  }

  function setInputValue(id: string, value: Trit) {
    // Combinational circuits are capped at 100 nodes, so re-evaluating on every
    // input change is cheap and keeps outputs from going blank until Run.
    const next: Circuit = {
      ...aligned,
      inputs: { ...aligned.inputs, [id]: value },
    };
    setCircuit(next);
    setStep(null);
    setHighlight(null);
    const evaluated = reevaluateAfterInputChange(next);
    setValues(evaluated);
    if (evaluated) setComputedFor(next.system);
  }

  function requestResetCircuit() {
    const seedCircuit = halfAdderSeed(system);
    const signature = (c: Circuit) => {
      try {
        return serializeCircuit(canonicalCircuit(c));
      } catch {
        return null;
      }
    };
    const current = signature(aligned);
    if (current !== null && current === signature(seedCircuit)) {
      resetCircuit();
      return;
    }
    setConfirmReset(true);
  }

  function resetCircuit() {
    setConfirmReset(false);
    const seedCircuit = halfAdderSeed(system);
    setCircuit(seedCircuit);
    setNextId(nextNodeSerial(seedCircuit.nodes));
    setSelectedId(null);
    setDropNotice(null);
    try {
      setValues(simulate(seedCircuit).values);
    } catch {
      setValues(null);
    }
    setComputedFor(seedCircuit.system);
    setStep(null);
    setHighlight(null);
  }

  function cycleInput(id: string) {
    const current = aligned.inputs[id] ?? 0;
    const options = tritValues(aligned.system);
    const index = options.indexOf(current);
    const next = options[(index + 1) % options.length];
    setInputValue(id, next);
  }

  // Connect (or clear, from=null) a source to target port, replacing any wire there.
  function setWire(to: string, port: number, from: string | null) {
    edit((c) => {
      const edges = c.edges.filter((e) => !(e.to === to && e.port === port));
      if (from) {
        if (edges.length >= MAX_CIRCUIT_EDGES) return c; // at cap: refuse a new wire
        edges.push({ from, to, port });
      }
      return { ...c, edges };
    });
  }

  function run() {
    try {
      setValues(simulate(aligned).values);
      setComputedFor(aligned.system);
      setStep(null);
      setHighlight(null);
    } catch {
      /* Run is disabled while invalid; guard is belt-and-suspenders. */
    }
  }

  function stepOnce() {
    try {
      const current = live ? step : null;
      if (!current) {
        const { order, frames } = simulateSteps(aligned);
        if (!frames.length) return;
        setStep({ order, frames, index: 0 });
        setComputedFor(aligned.system);
        setValues(frames[0]);
        setHighlight(order[0]);
      } else {
        const index = Math.min(current.index + 1, current.frames.length - 1);
        setStep({ ...current, index });
        setComputedFor(aligned.system);
        setValues(current.frames[index]);
        setHighlight(current.order[index]);
      }
    } catch {
      /* disabled while invalid */
    }
  }

  function save() {
    if (typeof window === "undefined") return;
    const name = circuitName.trim();
    if (!isPersistableName(name)) {
      setPersistError(m.saveNameInvalid);
      setPersistNotice(null);
      return;
    }
    try {
      localStorage.setItem(STORE_PREFIX + name, serializeCircuit(aligned));
      setPersistError(null);
      setPersistNotice(null);
      notifySaved();
    } catch {
      setPersistError(m.saveFailed);
    }
  }

  function load(name: string) {
    if (typeof window === "undefined" || !name) return;
    const raw = localStorage.getItem(STORE_PREFIX + name);
    if (!raw) return;
    const parsed = deserializeCircuit(raw);
    if (!parsed.ok) {
      setPersistError(parsed.errors.join("; "));
      setPersistNotice(null);
      return;
    }
    if (!canRetargetCircuit(parsed.circuit, system)) {
      setPersistError(m.systemSwitchBlocked(parsed.circuit.system));
      setPersistNotice(null);
      return;
    }
    try {
      const next = retargetCircuit(parsed.circuit, system);
      setCircuit(next);
      setNextId(nextNodeSerial(next.nodes));
      setPersistError(null);
      setPersistNotice(m.loaded(name));
      setSaveName(name);
      setSelectedId(null);
      setConfirmReset(false);
      // Evaluate the loaded circuit right away, like the initial circuit and share links.
      setStep(null);
      setHighlight(null);
      const evaluated = reevaluateAfterInputChange(next);
      setValues(evaluated);
      if (evaluated) setComputedFor(next.system);
    } catch {
      setPersistError(m.loadFailed);
    }
  }

  const layout = buildSchematicLayout(aligned);
  const routing = routeWires(layout, aligned);
  const selectedNode = selectedId
    ? aligned.nodes.find((n) => n.id === selectedId) ?? null
    : null;
  const isEmpty = aligned.nodes.length === 0;
  const canSimulate = v.ok && !isEmpty;

  const stepComplete =
    shownStep !== null && shownStep.index === shownStep.frames.length - 1;

  const stepLabel = shownStep
    ? `${t.step} ${shownStep.index + 1}/${shownStep.frames.length}`
    : t.step;

  const handleGateDragStart = (gate: GateName) => (event: DragEvent<HTMLButtonElement>) => {
    event.dataTransfer.setData(GATE_DRAG_TYPE, gate);
    event.dataTransfer.setData("text/plain", gate);
    event.dataTransfer.effectAllowed = "copy";
    setDraggingGate(gate);
    setDropNotice(null);
  };
  const handleGateDragEnd = () => {
    setDraggingGate(null);
    setDragOver(false);
  };
  const isGateDrag = (event: DragEvent<HTMLElement>): boolean =>
    draggingGate !== null || Array.from(event.dataTransfer.types).includes(GATE_DRAG_TYPE);
  const handleCanvasDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!isGateDrag(event) || atNodeCap) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    if (!dragOver) setDragOver(true);
  };
  const handleCanvasDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    // Chromium can leave relatedTarget null while the pointer is still over a
    // child node of the canvas (autoscroll, child swaps); keep the highlight if
    // the pointer is still geometrically inside the drop zone.
    if (next === null) {
      const rect = event.currentTarget.getBoundingClientRect();
      const inside =
        event.clientX > rect.left &&
        event.clientX < rect.right &&
        event.clientY > rect.top &&
        event.clientY < rect.bottom;
      if (inside) return;
    }
    setDragOver(false);
  };
  const handleCanvasDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    setDraggingGate(null);
    const raw = event.dataTransfer.getData(GATE_DRAG_TYPE) || event.dataTransfer.getData("text/plain") || draggingGate || "";
    if (!isGateName(raw) || atNodeCap) return;
    setGateToAdd(raw);
    addNode({ kind: "gate", gate: raw });
    setDropNotice(`${raw} ${t.gateAdded}`);
  };

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">{m.intro}</p>

      {/* Toolbar strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-void-soft/50 p-2.5 shadow-sm">
        <span className="mono-label text-[10px] uppercase tracking-widest text-graphite">
          {t.toolbarAddNodes}
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={atNodeCap}
          onClick={() => addNode({ kind: "input", label: `in${nextId}` })}
          className="h-8 text-xs font-mono"
        >
          {t.addInput}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={atNodeCap}
          onClick={() => addNode({ kind: "output", label: `out${nextId}` })}
          className="h-8 text-xs font-mono"
        >
          {t.addOutput}
        </Button>
        <Select
          value={gateToAdd}
          onValueChange={(x) => setGateToAdd(x as GateName)}
        >
          <SelectTrigger className="h-8 font-mono text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {GATE_NAMES.map((g) => (
              <SelectItem key={g} value={g} className="font-mono">
                {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant="outline"
          disabled={atNodeCap}
          onClick={() => addNode({ kind: "gate", gate: gateToAdd })}
          className="h-8 text-xs font-mono whitespace-nowrap"
        >
          {t.addGate}
        </Button>

        <span className="hidden h-5 w-px bg-line sm:inline-block" aria-hidden="true" />

        <div
          role="group"
          aria-label={t.toolbarSimulate}
          className="flex flex-wrap items-center gap-2"
        >
          <Button
            size="sm"
            onClick={run}
            disabled={!canSimulate}
            className="h-8 font-mono text-xs bg-vermilion-500/20 text-vermilion-100 hover:bg-vermilion-500/30 border border-vermilion-400/40"
          >
            {t.run}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={stepOnce}
            disabled={!canSimulate}
            className="h-8 font-mono text-xs"
          >
            {stepLabel}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={clearRun}
            title={m.clearResultsTitle}
            data-testid="ternary-clear-results"
            className="h-8 font-mono text-xs"
          >
            {m.clearResults}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={requestResetCircuit}
            title={m.resetCircuitTitle}
            data-testid="ternary-reset-circuit"
            className="h-8 font-mono text-xs"
          >
            {m.resetCircuit}
          </Button>
        </div>

        {confirmReset && (
          <div
            role="alertdialog"
            aria-labelledby="ternary-reset-confirm-text"
            data-testid="ternary-reset-confirm"
            className="flex basis-full flex-wrap items-center gap-2 rounded-md border border-vermilion-500/40 bg-vermilion-500/10 px-3 py-2 font-mono text-xs text-ink"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                setConfirmReset(false);
              }
            }}
          >
            <span id="ternary-reset-confirm-text" className="min-w-0 flex-1">
              {m.resetConfirmText}
            </span>
            <Button
              size="sm"
              variant="outline"
              autoFocus
              data-testid="ternary-reset-confirm-yes"
              onClick={resetCircuit}
              className="h-8 font-mono text-xs"
            >
              {m.resetConfirmYes}
            </Button>
            <Button
              size="sm"
              variant="outline"
              data-testid="ternary-reset-confirm-no"
              onClick={() => setConfirmReset(false)}
              className="h-8 font-mono text-xs"
            >
              {m.resetConfirmNo}
            </Button>
          </div>
        )}

        <span className="hidden h-5 w-px bg-line sm:inline-block" aria-hidden="true" />

        <div
          role="group"
          aria-label={t.toolbarSaveLoadShare}
          className="flex flex-wrap items-center gap-2"
        >
          <Input
            id="circuit-name"
            aria-label={m.circuitNameLabel}
            value={circuitName}
            onChange={(e) => setSaveName(e.target.value)}
            className="h-8 w-28 font-mono text-xs"
            placeholder={t.namePlaceholder}
          />
          <Button size="sm" variant="outline" onClick={save} className="h-8 text-xs font-mono">
            {t.save}
          </Button>
          <Select
            value={loadName}
            onValueChange={(x) => setLoadName(x)}
            disabled={saved.length === 0}
          >
            <SelectTrigger className="h-8 w-28 font-mono text-xs">
              <SelectValue placeholder={t.savedPlaceholder} />
            </SelectTrigger>
            <SelectContent>
              {saved.map((name) => (
                <SelectItem key={name} value={name} className="font-mono">
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="outline"
            disabled={!loadName}
            onClick={() => load(loadName)}
            className="h-8 text-xs font-mono"
          >
            {t.load}
          </Button>
          <Button
            size="sm"
            variant="outline"
            data-testid="ternary-share"
            onClick={handleShare}
            className="h-8 text-xs font-mono"
          >
            {t.shareUrl}
          </Button>
        </div>

        <span className="ml-auto font-mono text-[10px] text-graphite">
          {aligned.nodes.length}/{MAX_CIRCUIT_NODES} {t.nodes} ·{" "}
          {aligned.edges.length}/{MAX_CIRCUIT_EDGES} {m.edges}
        </span>
      </div>

      <div
        data-testid="ternary-circuit-status"
        className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground"
      >
        <span>
          {isEmpty
            ? m.emptyStatus
            : v.ok
              ? m.validReady
              : m.validationErrors(v.errors.length)}
        </span>
      </div>

      {shareStatus ? (
        <p data-testid="ternary-share-status" role="status" className="text-muted-foreground text-xs">
          {shareStatus}
        </p>
      ) : null}
      {shareUrlFallback ? (
        <div className="space-y-1">
          <Input
            readOnly
            value={shareUrlFallback}
            data-testid="ternary-share-url"
            className="font-mono text-xs"
            onClick={(e) => e.currentTarget.select()}
          />
        </div>
      ) : null}
      {persistError ? (
        <p role="status" className="text-destructive text-xs">
          {persistError}
        </p>
      ) : persistNotice ? (
        <p role="status" data-testid="ternary-persist-notice" className="text-muted-foreground text-xs">
          {persistNotice}
        </p>
      ) : null}

      {/* Gate palette */}
      <section className="space-y-2 rounded-xl border border-line bg-void-soft/40 p-3.5 shadow-sm">
        <div className="flex items-baseline justify-between gap-2">
          <span className="mono-label text-[10px] font-semibold uppercase tracking-widest text-graphite">
            {t.gatePalette}
          </span>
          <span className="font-mono text-[10px] text-graphite">
            {t.gatePaletteHint}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {GATE_CATEGORY_GROUPS.map((group) => (
            <div key={group.category} className="flex flex-wrap items-center gap-1.5">
              <span className="w-full shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite sm:w-24">
                {group.category === "unary" ? t.paletteUnary : group.category === "binary" ? t.paletteBinary : t.paletteCompare}
              </span>
              {group.gates.map((gate) => (
                <GateChip
                  key={gate}
                  gate={gate}
                  category={group.category}
                  active={gateToAdd === gate}
                  onClick={() => setGateToAdd(gate)}
                  draggable={!atNodeCap}
                  onDragStart={handleGateDragStart(gate)}
                  onDragEnd={handleGateDragEnd}
                  dragLabel={t.dragHandle}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2 rounded border border-line/60 bg-void-soft/70 px-3 py-1.5 font-mono text-xs">
          <span className="font-semibold text-vermilion-300">{gateToAdd}</span>
          <span className="text-muted-foreground">—</span>
          <span className="text-muted-foreground">{TERNARY_MODULE_STRINGS[lang].gateDescriptions[gateToAdd] ?? GATE_DESCRIPTIONS[gateToAdd] ?? m.gateFallback}</span>
        </div>
      </section>

      {/* Blocked system switch: keep the circuit in its own alphabet, never throw. */}
      {systemSwitchBlocked && (
        <p
          role="status"
          className="rounded-md border border-destructive/30 p-3 text-sm text-destructive"
        >
          {m.systemSwitchBlocked(circuit.system)}
        </p>
      )}

      {(atNodeCap || atEdgeCap) && (
        <p className="text-destructive text-xs">
          {atNodeCap && `${m.nodeCap(MAX_CIRCUIT_NODES)} `}
          {atEdgeCap && m.edgeCap(MAX_CIRCUIT_EDGES)}
        </p>
      )}

      {/* Live validation */}
      {!v.ok && (
        <div className="space-y-1 rounded-md border border-destructive/30 p-3">
          <div className="mono-label text-destructive text-xs uppercase">
            {m.errorsCount(v.errors.length)}
          </div>
          <ul className="text-destructive list-disc space-y-0.5 pl-5 text-sm">
            {v.errors.map((e, i) => (
              <li key={i} className="font-mono">
                {m.validationError(e)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <CircuitCanvas
        circuit={aligned}
        layout={layout}
        routing={routing}
        values={shownValues}
        system={aligned.system}
        selectedId={selectedId}
        shownHighlight={shownHighlight}
        stepComplete={stepComplete}
        dragOver={dragOver}
        draggingGate={draggingGate}
        dropNotice={dropNotice}
        t={t}
        m={m}
        gateDescriptions={TERNARY_MODULE_STRINGS[lang].gateDescriptions}
        empty={isEmpty}
        onSelect={setSelectedId}
        onDelete={deleteNode}
        onCycleInput={cycleInput}
        onDragOver={handleCanvasDragOver}
        onDragEnter={handleCanvasDragOver}
        onDragLeave={handleCanvasDragLeave}
        onDrop={handleCanvasDrop}
      />

      <CircuitInspector
        circuit={aligned}
        selected={selectedNode}
        values={shownValues}
        system={aligned.system}
        t={t}
        m={m}
        gateDescriptions={TERNARY_MODULE_STRINGS[lang].gateDescriptions}
        onSetWire={setWire}
        onSetLabel={setLabel}
        onSetInputValue={setInputValue}
        onDelete={deleteNode}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}
