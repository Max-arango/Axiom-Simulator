"use client";

import { useState, useSyncExternalStore } from "react";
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
import { TritCell } from "../trit-cell";
import {
  GATE_CATEGORY_GROUPS,
  GateChip,
} from "../workbench/gate-chip";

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
    ? `Step ${shownStep.index + 1}/${shownStep.frames.length}`
    : "Step";

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm">
        Wire a combinational ternary circuit. Nodes are laid out by dependency
        depth; connect each gate/output port to a source, then Run or Step.
        Seeded with a half-adder (A + B → SUM, CARRY).
      </p>

      <section className="space-y-2 rounded-lg border border-line bg-void-soft/40 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="mono-label text-[10px] text-graphite/70">
            Gate palette
          </span>
          <span className="font-mono text-[10px] text-graphite/70">
            {`selected ${gateToAdd}`}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {GATE_CATEGORY_GROUPS.map((group) => (
            <div key={group.category} className="flex flex-wrap items-center gap-1.5">
              <span className="w-16 shrink-0 text-[10px] uppercase tracking-[0.14em] text-graphite/70">
                {group.title}
              </span>
              {group.gates.map((gate) => (
                <GateChip
                  key={gate}
                  gate={gate}
                  category={group.category}
                  active={gateToAdd === gate}
                  onClick={() => setGateToAdd(gate)}
                />
              ))}
            </div>
          ))}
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

      {/* Add nodes */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mono-label text-muted-foreground text-xs uppercase">
          Add
        </span>
        <Button
          size="sm"
          variant="outline"
          disabled={atNodeCap}
          onClick={() =>
            addNode({ kind: "input", label: `in${nextId}` })
          }
        >
          + Input
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={atNodeCap}
          onClick={() => addNode({ kind: "output", label: `out${nextId}` })}
        >
          + Output
        </Button>
        <div className="flex items-center gap-1">
          <Select
            value={gateToAdd}
            onValueChange={(x) => setGateToAdd(x as GateName)}
          >
            <SelectTrigger className="h-8 w-32 font-mono">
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
          >
            + Gate
          </Button>
        </div>
        <span className="text-muted-foreground font-mono text-xs">
          {aligned.nodes.length}/{MAX_CIRCUIT_NODES} nodes ·{" "}
          {aligned.edges.length}/{MAX_CIRCUIT_EDGES} edges
        </span>
      </div>
      {(atNodeCap || atEdgeCap) && (
        <p className="text-destructive text-xs">
          {atNodeCap && `Node cap (${MAX_CIRCUIT_NODES}) reached. `}
          {atEdgeCap && `Edge cap (${MAX_CIRCUIT_EDGES}) reached.`}
        </p>
      )}

      {/* Run controls */}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" className="font-mono tracking-wide" onClick={run} disabled={!v.ok}>
          Run
        </Button>
        <Button size="sm" variant="secondary" className="font-mono tracking-wide" onClick={stepOnce} disabled={!v.ok}>
          {stepLabel}
        </Button>
        <Button size="sm" variant="outline" className="font-mono tracking-wide" onClick={clearRun}>
          Reset
        </Button>
      </div>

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

      {/* Layered layout */}
      <div className="flex gap-4 overflow-x-auto pb-2">
        {columns.map((col, d) => (
          <div key={d} className="flex min-w-52 flex-col gap-3">
            <div className="mono-label text-muted-foreground text-xs uppercase">
              depth {d}
            </div>
            {col.map((n) => {
              const val = shownValues?.[n.id];
              const ports = portsOf(n);
              return (
                <Card
                  key={n.id}
                  className={
                    shownHighlight === n.id
                      ? "gap-3 border-line bg-void-soft/60 py-3 ring-2 ring-primary"
                      : "gap-3 border-line bg-void-soft/60 py-3"
                  }
                >
                  <CardHeader className="px-3">
                    <CardTitle className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-mono">
                        {nodeName(n)}
                        <span className="text-muted-foreground ml-1 text-xs">
                          {n.id} · {n.kind}
                        </span>
                      </span>
                      {val !== undefined ? (
                        <TritCell value={val} system={outSystemFor(aligned.system)} />
                      ) : null}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 px-3">
                    {n.kind === "input" && (
                      <>
                        <Input
                          value={n.label ?? ""}
                          onChange={(e) => setLabel(n.id, e.target.value)}
                          className="h-8 font-mono text-xs"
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
                        >
                          {tritValues(aligned.system).map((t) => (
                            <ToggleGroupItem
                              key={t}
                              value={String(t)}
                              className="px-2 font-mono"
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
                        return (
                          <div key={port} className="space-y-1">
                            <Label className="text-muted-foreground text-[10px] uppercase">
                              in {port}
                            </Label>
                            <Select
                              value={wired?.from ?? NONE}
                              onValueChange={(x) =>
                                setWire(n.id, port, x === NONE ? null : x)
                              }
                            >
                              <SelectTrigger className="h-8 w-full font-mono text-xs">
                                <SelectValue placeholder="—" />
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

                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive h-7 w-full text-xs"
                      onClick={() => deleteNode(n.id)}
                    >
                      Delete
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ))}
      </div>

      <Separator />

      {/* Save / Load (versioned localStorage document) */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="circuit-name" className="text-xs">
            Save as
          </Label>
          <div className="flex gap-1">
            <Input
              id="circuit-name"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              className="h-8 w-40 font-mono text-xs"
            />
            <Button size="sm" variant="outline" onClick={save}>
              Save
            </Button>
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Load</Label>
          <div className="flex gap-1">
            <Select
              value={loadName}
              onValueChange={(x) => setLoadName(x)}
              disabled={saved.length === 0}
            >
              <SelectTrigger className="h-8 w-40 font-mono text-xs">
                <SelectValue placeholder="saved…" />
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
            >
              Load
            </Button>
          </div>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Share</Label>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant="outline"
              data-testid="ternary-share"
              onClick={handleShare}
            >
              Share URL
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
    </div>
  );
}
