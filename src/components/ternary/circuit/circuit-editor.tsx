"use client";

import { useState, useSyncExternalStore, type DragEvent } from "react";
import { z } from "zod";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TritCell, TritBadge } from "../trit-cell";
import {
  GATE_CATEGORY_GROUPS,
  GATE_DESCRIPTIONS,
  GateChip,
} from "../workbench/gate-chip";
import { useTernaryLang, TERNARY_STRINGS } from "../workbench/preferences";

/** dataTransfer MIME type for gates dragged from the Ternary Lab palette. */
const GATE_DRAG_TYPE = "application/x-axiom-ternary-gate";

function isGateName(value: string): value is GateName {
  return (GATE_NAMES as readonly string[]).includes(value);
}

const GATE_NAMES = Object.keys(GATE_ARITY) as GateName[];
const NONE = "__none__"; // Radix Select can't hold value="" — sentinel to clear a wire.
const STORE_PREFIX = "axiom.circuit."; // localStorage key namespace for saved circuits.
const SYSTEM_SWITCH_NOTICE =
  "This circuit uses SUM/CARRY, whose meaning depends on the number system; switching between balanced and unbalanced is blocked.";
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

/** Required input ports: input=0, output=1, gate=its arity. */
function portsOf(n: CircuitNode): number {
  if (n.kind === "input") return 0;
  if (n.kind === "output") return 1;
  return n.gate ? GATE_ARITY[n.gate] : 0;
}

/** Human label for a node in cards and select options. */
function nodeName(n: CircuitNode): string {
  if (n.kind === "gate") return n.gate ?? "gate";
  return n.label || n.id;
}

/** Every node's output, COMPARE included, follows the circuit's active system. */
function outSystemFor(system: System): System {
  return system;
}

/** Topological depth per node (inputs = 0). Memoized DFS with a visiting guard
 *  so a cycle in a half-edited circuit lays out (as depth 0) instead of hanging. */
function computeDepths(c: Circuit): Record<string, number> {
  const incoming = new Map<string, string[]>();
  for (const e of c.edges) {
    let l = incoming.get(e.to);
    if (!l) incoming.set(e.to, (l = []));
    l.push(e.from);
  }
  const depth: Record<string, number> = {};
  const visiting = new Set<string>();
  const calc = (id: string): number => {
    if (id in depth) return depth[id];
    if (visiting.has(id)) return 0; // ponytail: cycle guard, breaks recursion at the back-edge
    visiting.add(id);
    let d = 0;
    for (const src of incoming.get(id) ?? []) d = Math.max(d, calc(src) + 1);
    visiting.delete(id);
    return (depth[id] = d);
  };
  for (const n of c.nodes) calc(n.id);
  return depth;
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

function kindTagClass(kind: CircuitNode["kind"]): string {
  if (kind === "input") return "bg-teal-500/15 text-teal-300 border-teal-500/30";
  if (kind === "output") return "bg-amber-500/15 text-amber-300 border-amber-500/30";
  return "bg-vermilion-500/15 text-vermilion-300 border-vermilion-500/30";
}

type StepState = {
  order: string[];
  frames: Record<string, Trit>[];
  index: number;
};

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
  // Which system the current run was computed in. A lab-level system change
  // conjugates the circuit below; stale trit values must not be shown against
  // the new alphabet. A circuit that cannot be retargeted keeps its own system.
  const [computedFor, setComputedFor] = useState<System>(seed.system);
  // Save/Load: versioned localStorage document. DB persistence stays out of this editor.
  const [saveName, setSaveName] = useState("my-circuit");
  const saved = useSyncExternalStore(subscribeSaved, readSavedNames, () => EMPTY_SAVED);
  const [loadName, setLoadName] = useState<string>("");
  const [persistError, setPersistError] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [shareUrlFallback, setShareUrlFallback] = useState<string | null>(null);
  const { lang } = useTernaryLang();
  const t = TERNARY_STRINGS[lang];
  const [draggingGate, setDraggingGate] = useState<GateName | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [dropNotice, setDropNotice] = useState<string | null>(null);

  const handleShare = () => {
    setShareUrlFallback(null);
    let circuitToShare;
    try {
      circuitToShare = canonicalCircuit(aligned);
    } catch {
      setShareStatus("Failed to process circuit for sharing.");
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
        setShareStatus("Circuit too large for URL sharing. Downloading JSON export instead.");
        const blob = new Blob([serializeCircuit(aligned)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ternary-circuit.json";
        a.click();
        URL.revokeObjectURL(url);
      } else {
        setShareStatus("Failed to build share URL.");
      }
      return;
    }

    const copyToClipboard = async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(res.url);
          setShareStatus("Link copied");
        } else {
          const textArea = document.createElement("textarea");
          textArea.value = res.url;
          document.body.appendChild(textArea);
          textArea.select();
          document.execCommand("copy");
          document.body.removeChild(textArea);
          setShareStatus("Link copied");
        }
      } catch {
        setShareUrlFallback(res.url);
        setShareStatus("Copy failed; use the URL below:");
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
  }

  function setLabel(id: string, label: string) {
    edit((c) => ({
      ...c,
      nodes: c.nodes.map((n) => (n.id === id ? { ...n, label } : n)),
    }));
  }

  function setInputValue(id: string, t: Trit) {
    edit((c) => ({ ...c, inputs: { ...c.inputs, [id]: t } }));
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
    const name = saveName.trim();
    if (!isPersistableName(name)) {
      setPersistError("Choose a name of 1–64 characters, without control characters.");
      return;
    }
    try {
      localStorage.setItem(STORE_PREFIX + name, serializeCircuit(aligned));
      setPersistError(null);
      notifySaved();
    } catch {
      setPersistError("Could not save this circuit.");
    }
  }

  function load(name: string) {
    if (typeof window === "undefined" || !name) return;
    const raw = localStorage.getItem(STORE_PREFIX + name);
    if (!raw) return;
    const parsed = deserializeCircuit(raw);
    if (!parsed.ok) {
      setPersistError(parsed.errors.join("; "));
      return;
    }
    if (!canRetargetCircuit(parsed.circuit, system)) {
      setPersistError(SYSTEM_SWITCH_NOTICE);
      return;
    }
    try {
      const next = retargetCircuit(parsed.circuit, system);
      setCircuit(next);
      setNextId(nextNodeSerial(next.nodes));
      setPersistError(null);
      clearRun();
    } catch {
      setPersistError("Saved circuit could not be opened in this system.");
    }
  }

  const depths = computeDepths(aligned);
  const maxDepth = aligned.nodes.reduce(
    (m, n) => Math.max(m, depths[n.id] ?? 0),
    0,
  );
  const columns: CircuitNode[][] = [];
  for (let d = 0; d <= maxDepth; d++)
    columns.push(aligned.nodes.filter((n) => (depths[n.id] ?? 0) === d));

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
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm">
        Wire a combinational ternary circuit. Nodes are laid out by dependency
        depth; connect each gate/output port to a source, then Run or Step.
        Seeded with a half-adder (A + B → SUM, CARRY).
      </p>

      {/* Toolbar clusters */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Cluster 1: Add nodes */}
        <div className="rounded-xl border border-line bg-void-soft/50 p-3 space-y-3 shadow-sm">
          <div className="mono-label text-[10px] uppercase tracking-widest text-graphite">
            {t.toolbarAddNodes}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={atNodeCap}
              onClick={() =>
                addNode({ kind: "input", label: `in${nextId}` })
              }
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
          </div>
          <div className="flex items-center gap-1.5">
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
          </div>
          <div className="text-muted-foreground font-mono text-[10px]">
            {aligned.nodes.length}/{MAX_CIRCUIT_NODES} nodes · {aligned.edges.length}/{MAX_CIRCUIT_EDGES} edges
          </div>
        </div>

        {/* Cluster 2: Simulate */}
        <div className="rounded-xl border border-line bg-void-soft/50 p-3 space-y-3 shadow-sm">
          <div className="mono-label text-[10px] uppercase tracking-widest text-graphite">
            {t.toolbarSimulate}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={run}
              disabled={!v.ok}
              className="h-8 font-mono text-xs bg-vermilion-500/20 text-vermilion-100 hover:bg-vermilion-500/30 border border-vermilion-400/40"
            >
              {t.run}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={stepOnce}
              disabled={!v.ok}
              className="h-8 font-mono text-xs"
            >
              {stepLabel}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={clearRun}
              className="h-8 font-mono text-xs"
            >
              {t.reset}
            </Button>
          </div>
          <div className="text-muted-foreground text-[11px]">
            {v.ok ? "Circuit valid and ready" : `${v.errors.length} validation error(s)`}
          </div>
        </div>

        {/* Cluster 3: Save · Load · Share */}
        <div className="rounded-xl border border-line bg-void-soft/50 p-3 space-y-3 shadow-sm">
          <div className="mono-label text-[10px] uppercase tracking-widest text-graphite">
            {t.toolbarSaveLoadShare}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <Input
                id="circuit-name"
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                className="h-8 w-28 font-mono text-xs"
                placeholder={t.namePlaceholder}
              />
              <Button size="sm" variant="outline" onClick={save} className="h-8 text-xs font-mono">
                {t.save}
              </Button>
            </div>
            <div className="flex items-center gap-1">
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
            </div>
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
        </div>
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
              <span className="w-16 shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite/70">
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
          <span className="text-muted-foreground">{GATE_DESCRIPTIONS[gateToAdd] || "Gate operator"}</span>
        </div>
      </section>

      {/* Blocked system switch: keep the circuit in its own alphabet, never throw. */}
      {systemSwitchBlocked && (
        <p
          role="status"
          className="rounded-md border border-destructive/30 p-3 text-sm text-destructive"
        >
          {SYSTEM_SWITCH_NOTICE} It stays in the {circuit.system} system.
        </p>
      )}

      {(atNodeCap || atEdgeCap) && (
        <p className="text-destructive text-xs">
          {atNodeCap && `Node cap (${MAX_CIRCUIT_NODES}) reached. `}
          {atEdgeCap && `Edge cap (${MAX_CIRCUIT_EDGES}) reached.`}
        </p>
      )}

      {/* Live validation */}
      {!v.ok && (
        <div className="space-y-1 rounded-md border border-destructive/30 p-3">
          <div className="mono-label text-destructive text-xs uppercase">
            {v.errors.length} error(s)
          </div>
          <ul className="text-destructive list-disc space-y-0.5 pl-5 text-sm">
            {v.errors.map((e, i) => (
              <li key={i} className="font-mono">
                {e}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Canvas wrapper */}
      <div
        data-testid="ternary-circuit-canvas"
        data-ternary-dropzone=""
        data-drag-over={dragOver ? "true" : "false"}
        onDragOver={handleCanvasDragOver}
        onDragEnter={handleCanvasDragOver}
        onDragLeave={handleCanvasDragLeave}
        onDrop={handleCanvasDrop}
        className={`rounded-xl border bg-[radial-gradient(rgba(240,238,229,0.08)_1px,transparent_1px)] [background-size:16px_16px] bg-void/30 p-4 overflow-x-auto shadow-sm transition ${
          dragOver
            ? "border-vermilion-400 ring-2 ring-vermilion-400/70 bg-vermilion-500/10"
            : draggingGate
              ? "border-dashed border-vermilion-400/60"
              : "border-line"
        }`}
      >
        <div
          data-testid="ternary-drop-hint"
          aria-live="polite"
          className={`mb-3 flex min-h-8 items-center justify-center rounded-md border border-dashed px-3 py-1.5 text-center font-mono text-[11px] transition ${
            dragOver
              ? "border-vermilion-300 bg-vermilion-500/20 text-vermilion-100"
              : draggingGate
                ? "border-vermilion-400/60 text-vermilion-200"
                : "border-line/70 text-graphite"
          }`}
        >
          {dragOver ? t.dropActive : dropNotice && !draggingGate ? dropNotice : t.dropHint}
        </div>
        <div className="flex gap-4 min-w-max pb-2">
          {columns.map((col, d) => (
            <div key={d} className="flex w-64 flex-col gap-3">
              <div className="mono-label rounded-md border border-line bg-void-soft/80 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-graphite shadow-xs inline-flex items-center justify-between">
                <span>{t.depth} {d}</span>
                <span className="text-muted-foreground">{col.length} {col.length === 1 ? t.node : t.nodes}</span>
              </div>
              {col.map((n) => {
                const val = shownValues?.[n.id];
                const ports = portsOf(n);
                const accentBorder =
                  n.kind === "input"
                    ? "border-l-4 border-l-teal-500/80"
                    : n.kind === "output"
                    ? "border-l-4 border-l-amber-500/80"
                    : "border-l-4 border-l-vermilion-500/80";
                return (
                  <Card
                    key={n.id}
                    className={
                      shownHighlight === n.id
                        ? `gap-2 border-line bg-void-soft/70 py-3 shadow-md ring-2 ring-primary ${accentBorder}`
                        : `gap-2 border-line bg-void-soft/60 py-3 shadow-sm ${accentBorder}`
                    }
                  >
                    <CardHeader className="px-3 py-2">
                      <CardTitle className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2">
                          <span className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider border ${kindTagClass(n.kind)}`}>
                            {n.kind}
                          </span>
                          <span className="font-mono text-xs font-semibold">
                            {nodeName(n)}
                            <span className="text-muted-foreground ml-1 text-[10px] font-normal">
                              ({n.id})
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {val !== undefined ? (
                            <TritCell value={val} system={outSystemFor(aligned.system)} className="h-7 min-w-7 text-xs" />
                          ) : null}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive h-6 w-6 p-0 text-xs"
                            onClick={() => deleteNode(n.id)}
                            title="Delete node"
                            aria-label="Delete"
                          >
                            ×
                          </Button>
                        </div>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 px-3 py-1">
                      {n.kind === "input" && (
                        <>
                          <Input
                            value={n.label ?? ""}
                            onChange={(e) => setLabel(n.id, e.target.value)}
                            className="h-7 font-mono text-xs"
                            aria-label={`label for ${n.id}`}
                          />
                          <ToggleGroup
                            type="single"
                            variant="outline"
                            size="sm"
                            value={String(aligned.inputs[n.id] ?? 0)}
                            onValueChange={(x) =>
                              x && setInputValue(n.id, Number(x) as Trit)
                            }
                            className="justify-start gap-1"
                          >
                            {tritValues(aligned.system).map((t) => (
                              <ToggleGroupItem
                                key={t}
                                value={String(t)}
                                className="h-7 px-2 font-mono text-xs"
                              >
                                {aligned.system === "balanced" && t === 1 ? "+1" : t}
                              </ToggleGroupItem>
                            ))}
                          </ToggleGroup>
                        </>
                      )}

                      {ports > 0 &&
                        Array.from({ length: ports }, (_, port) => {
                          const wired = aligned.edges.find(
                            (e) => e.to === n.id && e.port === port,
                          );
                          const sourceVal = wired && shownValues ? shownValues[wired.from] : undefined;
                          const sourceNode = wired ? aligned.nodes.find((s) => s.id === wired.from) : undefined;
                          const lineClass = wired
                            ? sourceVal === undefined
                              ? "bg-graphite/40"
                              : sourceVal < 0
                              ? "bg-destructive"
                              : aligned.system === "unbalanced" && sourceVal === 1
                              ? "bg-amber-500"
                              : sourceVal === 0
                              ? "bg-graphite/40"
                              : "bg-teal-500"
                            : "bg-transparent";

                          return (
                            <div key={port} className="space-y-1.5 rounded border border-line/50 bg-void-soft/40 p-2">
                              <div className="flex items-center justify-between text-[10px] font-mono text-graphite">
                                <span className="flex items-center gap-1.5">
                                  <span className="h-1.5 w-1.5 rounded-full bg-graphite/70" aria-hidden="true" />
                                  Port {port}
                                </span>
                                {wired ? (
                                  <span className="flex items-center gap-1">
                                    <span className="text-foreground">{sourceNode ? nodeName(sourceNode) : wired.from}</span>
                                    {sourceVal !== undefined ? (
                                      <TritBadge value={sourceVal} system={aligned.system} className="h-4 min-w-4 px-1 text-[9px]" />
                                    ) : null}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">— unwired</span>
                                )}
                              </div>
                              <div className="flex items-center">
                                <div className={`h-0.5 flex-1 rounded ${lineClass}`} />
                              </div>
                              <Select
                                value={wired?.from ?? NONE}
                                onValueChange={(x) =>
                                  setWire(n.id, port, x === NONE ? null : x)
                                }
                              >
                                <SelectTrigger className="h-7 w-full font-mono text-[11px]">
                                  <SelectValue placeholder="— select source —" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value={NONE}>—</SelectItem>
                                  {aligned.nodes
                                    .filter((s) => s.id !== n.id)
                                    .map((s) => (
                                      <SelectItem
                                        key={s.id}
                                        value={s.id}
                                        className="font-mono"
                                      >
                                        {nodeName(s)} · {s.id}
                                      </SelectItem>
                                    ))}
                                </SelectContent>
                              </Select>
                            </div>
                          );
                        })}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
