// Pure deterministic research metrics for the classical ternary engines
// (Phase 3, Lane A). Zero React/UI imports and no dependency on a physical or
// quantum model.
//
// SCOPE (RESEARCH.md, ADR-007, ADR-008):
//   - Gate, wire, depth, fan-out, switching and conversion counts are LOGICAL.
//   - Nothing here measures or estimates voltage, current, energy, area,
//     latency, clock frequency or quantum behaviour.
//   - Ternary gate counts are not a claim of superiority over binary; the
//     baseline comparison exists to make assumptions auditable and to keep
//     negative or neutral results.
//
// All functions are closed-form or graph walks over the existing engine types.
// No randomness is used, so repeated calls with the same input are deeply equal.

import type { Circuit, CircuitNode } from "./circuit";
import { MAX_WORD_WIDTH } from "./contracts/types";
import { SEQUENTIAL_PRESETS } from "./sequential";
import type {
  SequentialCircuit,
  SequentialEdge,
  SequentialNode,
  SequentialSignalValue,
  SequentialTraceEntry,
} from "./sequential";
import { isSystem } from "./trit";
import type { System, Trit } from "./trit";

// --- structural circuit metrics -------------------------------------------

export interface CircuitMetrics {
  readonly gateCount: number;
  readonly inputCount: number;
  readonly outputCount: number;
  readonly wireCount: number;
  /** Longest topological path in logic layers; sources are depth 0. */
  readonly depth: number;
  /** Largest number of outgoing wires from any single node. */
  readonly maxFanOut: number;
  /** wireCount / nodeCount, including nodes with zero fan-out. */
  readonly avgFanOut: number;
  /** Counts per gate name; only gates actually present are listed. */
  readonly gateBreakdown: Readonly<Record<string, number>>;
  /** TRIT_REG + TRYTE_REG + TRIT_MEM nodes (0 for combinational circuits). */
  readonly stateElementCount: number;
}

const STATE_ELEMENT_KINDS = new Set([
  "TRIT_REG",
  "TRYTE_REG",
  "TRIT_MEM",
]);

function isStateElementKind(kind: string): boolean {
  return STATE_ELEMENT_KINDS.has(kind);
}

function isStateNode(
  node: CircuitNode | SequentialNode,
): node is SequentialNode {
  return isStateElementKind(node.kind);
}

/**
 * Exact structural metrics for a combinational or sequential circuit.
 *
 * Depth is the longest path from a source to a sink, with inputs and sequential
 * state elements treated as depth-0 sources. For sequential circuits the edge
 * into a state element is the clocked boundary and is not part of the
 * combinational depth, matching the engine's own evaluation order.
 *
 * Throws a RangeError when the graph contains a combinational cycle, because a
 * longest path is then undefined.
 */
export function computeCircuitMetrics(
  circuit: Circuit | SequentialCircuit,
): CircuitMetrics {
  const nodes = circuit.nodes;
  const nodeById = new Map<string, CircuitNode | SequentialNode>();
  for (const node of nodes) nodeById.set(node.id, node);

  const ids = new Set(nodeById.keys());
  const fanOut = new Map<string, number>();
  for (const id of ids) fanOut.set(id, 0);

  const adjacency = new Map<string, string[]>();
  const indegree = new Map<string, number>();
  for (const id of ids) {
    adjacency.set(id, []);
    indegree.set(id, 0);
  }

  let wireCount = 0;
  for (const edge of circuit.edges) {
    wireCount += 1;
    if (ids.has(edge.from)) {
      fanOut.set(edge.from, (fanOut.get(edge.from) ?? 0) + 1);
    }
    const target = nodeById.get(edge.to);
    if (!ids.has(edge.from) || !target) continue;
    // The edge into a state element is the clocked state boundary.
    if (isStateNode(target)) continue;
    adjacency.get(edge.from)?.push(edge.to);
    indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1);
  }

  const depth = new Map<string, number>();
  const queue: string[] = [];
  for (const id of ids) {
    depth.set(id, 0);
    if ((indegree.get(id) ?? 0) === 0) queue.push(id);
  }

  let visited = 0;
  for (let head = 0; head < queue.length; head++) {
    const id = queue[head];
    visited += 1;
    const base = depth.get(id) ?? 0;
    for (const target of adjacency.get(id) ?? []) {
      const candidate = base + 1;
      if (candidate > (depth.get(target) ?? 0)) depth.set(target, candidate);
      const next = (indegree.get(target) ?? 0) - 1;
      indegree.set(target, next);
      if (next === 0) queue.push(target);
    }
  }

  if (visited !== ids.size) {
    throw new RangeError(
      "circuit contains a combinational cycle; depth is undefined",
    );
  }

  let gateCount = 0;
  let inputCount = 0;
  let outputCount = 0;
  let stateElementCount = 0;
  let maxFanOut = 0;
  const gateBreakdown: Record<string, number> = {};

  for (const node of nodes) {
    if (node.kind === "gate") {
      gateCount += 1;
      if (typeof node.gate === "string") {
        gateBreakdown[node.gate] = (gateBreakdown[node.gate] ?? 0) + 1;
      }
    } else if (node.kind === "input") {
      inputCount += 1;
    } else if (node.kind === "output") {
      outputCount += 1;
    }
    if (isStateNode(node)) stateElementCount += 1;
    maxFanOut = Math.max(maxFanOut, fanOut.get(node.id) ?? 0);
  }

  const sortedBreakdown: Record<string, number> = {};
  for (const key of Object.keys(gateBreakdown).sort()) {
    sortedBreakdown[key] = gateBreakdown[key];
  }

  let maxDepth = 0;
  for (const value of depth.values()) {
    if (value > maxDepth) maxDepth = value;
  }

  return {
    gateCount,
    inputCount,
    outputCount,
    wireCount,
    depth: maxDepth,
    maxFanOut,
    avgFanOut: nodes.length === 0 ? 0 : wireCount / nodes.length,
    gateBreakdown: sortedBreakdown,
    stateElementCount,
  };
}

// --- switching activity ----------------------------------------------------

export interface SwitchingActivity {
  /** Total individual logical trit flips across the whole snapshot sequence. */
  readonly totalTransitions: number;
  /** totalTransitions / number of transitions between snapshots (0 if none). */
  readonly transitionsPerCycle: number;
  /** Largest number of flips between two adjacent snapshots. */
  readonly peakCycleTransitions: number;
  /** Distinct trit slots that changed at least once / all observed trit slots. */
  readonly activeNodeRatio: number;
}

const EMPTY_ACTIVITY: SwitchingActivity = {
  totalTransitions: 0,
  transitionsPerCycle: 0,
  peakCycleTransitions: 0,
  activeNodeRatio: 0,
};

function isSequentialTraceEntry(
  value: unknown,
): value is SequentialTraceEntry {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "signals" in value &&
    "cycle" in value
  );
}

/** A vector-valued signal is flattened into one slot per trit index. */
function flattenSignals(
  signals: Readonly<Record<string, SequentialSignalValue>>,
): Map<string, Trit> {
  const flattened = new Map<string, Trit>();
  for (const [id, value] of Object.entries(signals)) {
    if (typeof value === "number") {
      flattened.set(id, value);
    } else {
      for (let index = 0; index < value.length; index++) {
        flattened.set(`${id}[${index}]`, value[index]);
      }
    }
  }
  return flattened;
}

function sequentialActivity(
  entries: readonly SequentialTraceEntry[],
): SwitchingActivity {
  if (entries.length < 2) return EMPTY_ACTIVITY;

  const snapshots = entries.map((entry) => flattenSignals(entry.signals));
  const allSlots = new Set<string>();
  for (const snapshot of snapshots) {
    for (const slot of snapshot.keys()) allSlots.add(slot);
  }

  const active = new Set<string>();
  let totalTransitions = 0;
  let peakCycleTransitions = 0;

  for (let index = 1; index < snapshots.length; index++) {
    const previous = snapshots[index - 1];
    const current = snapshots[index];
    const slots = new Set<string>();
    for (const slot of previous.keys()) slots.add(slot);
    for (const slot of current.keys()) slots.add(slot);

    let transitions = 0;
    for (const slot of slots) {
      const before = previous.get(slot);
      const after = current.get(slot);
      if (before === undefined || after === undefined) continue;
      if (before !== after) {
        transitions += 1;
        active.add(slot);
      }
    }
    totalTransitions += transitions;
    if (transitions > peakCycleTransitions) peakCycleTransitions = transitions;
  }

  const pairs = entries.length - 1;
  return {
    totalTransitions,
    transitionsPerCycle: totalTransitions / pairs,
    peakCycleTransitions,
    activeNodeRatio:
      allSlots.size === 0 ? 0 : active.size / allSlots.size,
  };
}

function vectorActivity(
  vectors: readonly (readonly Trit[])[],
): SwitchingActivity {
  if (vectors.length < 2) return EMPTY_ACTIVITY;

  let width = 0;
  for (const vector of vectors) {
    if (vector.length > width) width = vector.length;
  }

  const active = new Set<number>();
  let totalTransitions = 0;
  let peakCycleTransitions = 0;

  for (let index = 1; index < vectors.length; index++) {
    const previous = vectors[index - 1];
    const current = vectors[index];
    let transitions = 0;
    for (let slot = 0; slot < width; slot++) {
      const before = previous[slot];
      const after = current[slot];
      if (before === undefined || after === undefined) continue;
      if (before !== after) {
        transitions += 1;
        active.add(slot);
      }
    }
    totalTransitions += transitions;
    if (transitions > peakCycleTransitions) peakCycleTransitions = transitions;
  }

  const pairs = vectors.length - 1;
  return {
    totalTransitions,
    transitionsPerCycle: totalTransitions / pairs,
    peakCycleTransitions,
    activeNodeRatio: width === 0 ? 0 : active.size / width,
  };
}

/**
 * Exact logical switching activity over either:
 *   - a sequence of sequential trace entries (uses `entry.signals`), or
 *   - a sequence of combinational input vectors (trit arrays).
 *
 * A "node" for the ratio is one scalar trit slot. Vector-valued signals are
 * flattened to one slot per index. Missing slots are ignored when comparing two
 * snapshots, and the denominator is every slot observed at least once.
 */
export function computeSwitchingActivity(
  snapshots:
    | readonly SequentialTraceEntry[]
    | readonly (readonly Trit[])[],
): SwitchingActivity {
  if (snapshots.length === 0) return EMPTY_ACTIVITY;
  const first: unknown = snapshots[0];
  if (isSequentialTraceEntry(first)) {
    return sequentialActivity(snapshots as readonly SequentialTraceEntry[]);
  }
  return vectorActivity(snapshots as readonly (readonly Trit[])[]);
}

// --- conversion cost -------------------------------------------------------

export interface ConversionCost {
  readonly mode: System;
  readonly wordWidth: number;
  readonly bitsRequired: number;
  readonly stateSpaceTernary: number;
  readonly stateSpaceBinary: number;
  readonly wastedBinaryStates: number;
  readonly informationDensityBitsPerTrit: number;
  readonly radixEconomyTernary: number;
  readonly radixEconomyBinary: number;
  /** Worst-case digit steps for the selected mode (n ternary digits). */
  readonly conversionOperations: number;
  /** Worst-case digit steps for balanced integer conversion (n). */
  readonly balancedConversionOperations: number;
  /** Worst-case digit steps for unbalanced integer conversion (n). */
  readonly unbalancedConversionOperations: number;
}

function assertWordWidth(value: number, label: string): void {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${label} must be an integer; got ${String(value)}`);
  }
  if (value < 0 || value > MAX_WORD_WIDTH) {
    throw new RangeError(
      `${label} must be in [0..${MAX_WORD_WIDTH}]; got ${String(value)}`,
    );
  }
}

function assertPositiveWidth(value: number, label: string): void {
  assertWordWidth(value, label);
  if (value < 1) {
    throw new RangeError(`${label} must be at least 1; got ${String(value)}`);
  }
}

function bitsRequiredFor(width: number): number {
  return Math.ceil(width * Math.log2(3));
}

/**
 * Closed-form ternary/binary comparison for an n-trit word.
 *
 * `conversionOperations` counts worst-case digit extraction/insertion steps for
 * an n-trit word. Balanced and unbalanced integer conversion both require at
 * most n digit steps in the engine's repeated-division/decode algorithms.
 */
export function computeConversionCost(
  n: number,
  mode: System,
): ConversionCost {
  assertWordWidth(n, "word width");
  if (!isSystem(mode)) {
    throw new RangeError(`unknown ternary system: ${String(mode)}`);
  }

  const bitsRequired = bitsRequiredFor(n);
  const stateSpaceTernary = 3 ** n;
  const stateSpaceBinary = 2 ** bitsRequired;

  return {
    mode,
    wordWidth: n,
    bitsRequired,
    stateSpaceTernary,
    stateSpaceBinary,
    wastedBinaryStates: stateSpaceBinary - stateSpaceTernary,
    informationDensityBitsPerTrit: Math.log2(3),
    radixEconomyTernary: 3 * n,
    radixEconomyBinary: 2 * bitsRequired,
    conversionOperations: n,
    balancedConversionOperations: n,
    unbalancedConversionOperations: n,
  };
}

// --- equivalent binary baseline -------------------------------------------

export type CircuitBenchmarkId =
  | "half-adder"
  | "full-adder"
  | "n-trit-adder"
  | "mod-3-counter"
  | "shift-register";

export const CIRCUIT_BENCHMARK_IDS: readonly CircuitBenchmarkId[] = [
  "half-adder",
  "full-adder",
  "n-trit-adder",
  "mod-3-counter",
  "shift-register",
];

const BENCHMARK_DEFAULT_WIDTH: Record<CircuitBenchmarkId, number> = {
  "half-adder": 1,
  "full-adder": 1,
  "n-trit-adder": 6,
  "mod-3-counter": 1,
  "shift-register": 3,
};

export interface BaselineComparisonOptions {
  readonly system?: System;
  readonly width?: number;
}

export interface MatchedIntegerRange {
  readonly ternaryMin: number;
  readonly ternaryMax: number;
  readonly ternaryStates: number;
  readonly binaryMin: number;
  readonly binaryMax: number;
  readonly binaryStates: number;
  readonly binaryCoversTernaryRange: boolean;
  readonly wastedBinaryStates: number;
}

export interface BaselineMeasurement {
  readonly label: "ternary" | "binary";
  readonly wordWidth: number;
  readonly stateSpace: number;
  readonly conversion: ConversionCost | null;
  readonly circuit: CircuitMetrics | null;
}

export interface BinaryBaselineComparison {
  readonly target: string;
  readonly kind: "word-width" | "circuit";
  readonly system: System;
  readonly ternaryWordWidth: number;
  readonly binaryWordWidth: number;
  readonly conversion: ConversionCost;
  readonly matchedIntegerRange: MatchedIntegerRange;
  readonly ternary: BaselineMeasurement;
  readonly binary: BaselineMeasurement;
  readonly assumptions: readonly string[];
  readonly methodologyNote: string;
}

function isCircuitBenchmarkId(value: string): value is CircuitBenchmarkId {
  return (CIRCUIT_BENCHMARK_IDS as readonly string[]).includes(value);
}

function matchedRange(n: number, system: System): MatchedIntegerRange {
  const bits = bitsRequiredFor(n);
  const ternaryStates = 3 ** n;
  const binaryStates = 2 ** bits;
  const ternaryMin = system === "balanced" ? -(ternaryStates - 1) / 2 : 0;
  const ternaryMax =
    system === "balanced" ? (ternaryStates - 1) / 2 : ternaryStates - 1;

  let binaryMin = 0;
  let binaryMax = 0;
  if (bits > 0) {
    if (system === "balanced") {
      binaryMin = -(2 ** (bits - 1));
      binaryMax = 2 ** (bits - 1) - 1;
    } else {
      binaryMax = binaryStates - 1;
    }
  }

  return {
    ternaryMin,
    ternaryMax,
    ternaryStates,
    binaryMin,
    binaryMax,
    binaryStates,
    binaryCoversTernaryRange:
      binaryMin <= ternaryMin && binaryMax >= ternaryMax,
    wastedBinaryStates: binaryStates - ternaryStates,
  };
}

const NO_PHYSICAL_CLAIMS =
  "Metric scope is logical counts only; no voltage, current, energy, area, latency, clock-frequency or quantum claim is made.";

function commonAssumptions(
  n: number,
  system: System,
  range: MatchedIntegerRange,
): string[] {
  const representation =
    system === "balanced" ? "balanced {-1,0,+1}" : "unbalanced {0,1,2}";
  return [
    NO_PHYSICAL_CLAIMS,
    `Ternary word width is ${n} trits in ${representation}; it represents 3^${n} = ${range.ternaryStates} states.`,
    `Binary baseline width is ceil(${n} * log2(3)) = ${bitsRequiredFor(n)} bits; it represents 2^${bitsRequiredFor(n)} = ${range.binaryStates} states.`,
    `The matched integer range is [${range.ternaryMin}..${range.ternaryMax}]; the binary baseline covers it (${range.binaryCoversTernaryRange}).`,
    `Wasted binary states are ${range.binaryStates} - ${range.ternaryStates} = ${range.wastedBinaryStates}.`,
    "Each ternary named gate, binary reference gate and state element counts as one logical unit; sharing in a physical implementation is not modeled.",
    "No synthesis, technology mapping, wiring delay, fan-out loading, clock distribution, conversion circuit or quantum model is assumed.",
  ];
}

function buildHalfAdder(system: System): Circuit {
  const nodes: CircuitNode[] = [
    { id: "A", kind: "input" },
    { id: "B", kind: "input" },
    { id: "S", kind: "gate", gate: "SUM" },
    { id: "C", kind: "gate", gate: "CARRY" },
    { id: "outS", kind: "output" },
    { id: "outC", kind: "output" },
  ];
  return {
    nodes,
    edges: [
      { from: "A", to: "S", port: 0 },
      { from: "B", to: "S", port: 1 },
      { from: "A", to: "C", port: 0 },
      { from: "B", to: "C", port: 1 },
      { from: "S", to: "outS", port: 0 },
      { from: "C", to: "outC", port: 0 },
    ],
    inputs: { A: 0, B: 0 },
    system,
  };
}

function buildFullAdder(system: System): Circuit {
  const nodes: CircuitNode[] = [
    { id: "A", kind: "input" },
    { id: "B", kind: "input" },
    { id: "C", kind: "input" },
    { id: "s1", kind: "gate", gate: "SUM" },
    { id: "c1", kind: "gate", gate: "CARRY" },
    { id: "sum", kind: "gate", gate: "SUM" },
    { id: "c2", kind: "gate", gate: "CARRY" },
    { id: "cout", kind: "gate", gate: "SUM" },
    { id: "outSum", kind: "output" },
    { id: "outCarry", kind: "output" },
  ];
  return {
    nodes,
    edges: [
      { from: "A", to: "s1", port: 0 },
      { from: "B", to: "s1", port: 1 },
      { from: "A", to: "c1", port: 0 },
      { from: "B", to: "c1", port: 1 },
      { from: "s1", to: "sum", port: 0 },
      { from: "C", to: "sum", port: 1 },
      { from: "s1", to: "c2", port: 0 },
      { from: "C", to: "c2", port: 1 },
      { from: "c1", to: "cout", port: 0 },
      { from: "c2", to: "cout", port: 1 },
      { from: "sum", to: "outSum", port: 0 },
      { from: "cout", to: "outCarry", port: 0 },
    ],
    inputs: { A: 0, B: 0, C: 0 },
    system,
  };
}

function buildNTritAdder(system: System, width: number): Circuit {
  const nodes: CircuitNode[] = [];
  const edges: Circuit["edges"] = [];
  const inputs: Record<string, Trit> = { cin: 0 };

  for (let index = 0; index < width; index++) {
    nodes.push({ id: `A${index}`, kind: "input" });
    nodes.push({ id: `B${index}`, kind: "input" });
    inputs[`A${index}`] = 0;
    inputs[`B${index}`] = 0;
  }
  nodes.push({ id: "cin", kind: "input" });

  let carrySource = "cin";
  for (let index = 0; index < width; index++) {
    const a = `A${index}`;
    const b = `B${index}`;
    const s1 = `s1_${index}`;
    const c1 = `c1_${index}`;
    const sum = `sum_${index}`;
    const c2 = `c2_${index}`;
    const carry = `carry_${index}`;

    nodes.push({ id: s1, kind: "gate", gate: "SUM" });
    nodes.push({ id: c1, kind: "gate", gate: "CARRY" });
    nodes.push({ id: sum, kind: "gate", gate: "SUM" });
    nodes.push({ id: c2, kind: "gate", gate: "CARRY" });
    nodes.push({ id: carry, kind: "gate", gate: "SUM" });

    edges.push(
      { from: a, to: s1, port: 0 },
      { from: b, to: s1, port: 1 },
      { from: a, to: c1, port: 0 },
      { from: b, to: c1, port: 1 },
      { from: s1, to: sum, port: 0 },
      { from: carrySource, to: sum, port: 1 },
      { from: s1, to: c2, port: 0 },
      { from: carrySource, to: c2, port: 1 },
      { from: c1, to: carry, port: 0 },
      { from: c2, to: carry, port: 1 },
    );

    nodes.push({ id: `out${index}`, kind: "output" });
    edges.push({ from: sum, to: `out${index}`, port: 0 });
    carrySource = carry;
  }

  nodes.push({ id: "cout", kind: "output" });
  edges.push({ from: carrySource, to: "cout", port: 0 });

  return { nodes, edges, inputs, system };
}

function buildShiftRegister(
  system: System,
  width: number,
): SequentialCircuit {
  const nodes: SequentialNode[] = [{ id: "din", kind: "input" }];
  const edges: SequentialEdge[] = [];

  for (let index = 0; index < width; index++) {
    nodes.push({ id: `r${index}`, kind: "TRIT_REG", initialValue: 0 });
  }
  for (let index = 0; index < width; index++) {
    nodes.push({ id: `q${index}`, kind: "output" });
  }

  edges.push({ from: "din", to: "r0", port: 0 });
  for (let index = 1; index < width; index++) {
    edges.push({ from: `r${index - 1}`, to: `r${index}`, port: 0 });
  }
  for (let index = 0; index < width; index++) {
    edges.push({ from: `r${index}`, to: `q${index}`, port: 0 });
  }

  return { system, inputs: { din: 0 }, nodes, edges };
}

function buildTernaryBenchmark(
  id: CircuitBenchmarkId,
  system: System,
  width: number,
): Circuit | SequentialCircuit {
  switch (id) {
    case "half-adder":
      return buildHalfAdder(system);
    case "full-adder":
      return buildFullAdder(system);
    case "n-trit-adder":
      return buildNTritAdder(system, width);
    case "mod-3-counter": {
      const preset = SEQUENTIAL_PRESETS.find(
        (entry) => entry.id === "mod3-counter",
      );
      if (!preset) throw new Error("mod-3-counter preset is missing");
      return preset.build(system);
    }
    case "shift-register":
      return buildShiftRegister(system, width);
    default: {
      const exhaustive: never = id;
      throw new Error(`unknown benchmark: ${String(exhaustive)}`);
    }
  }
}

function binaryHalfAdderMetrics(): CircuitMetrics {
  return {
    gateCount: 2,
    inputCount: 2,
    outputCount: 2,
    wireCount: 6,
    depth: 2,
    maxFanOut: 2,
    avgFanOut: 1,
    gateBreakdown: { AND: 1, XOR: 1 },
    stateElementCount: 0,
  };
}

function binaryFullAdderMetrics(): CircuitMetrics {
  return {
    gateCount: 5,
    inputCount: 3,
    outputCount: 2,
    wireCount: 12,
    depth: 4,
    maxFanOut: 2,
    avgFanOut: 12 / 10,
    gateBreakdown: { AND: 2, OR: 1, XOR: 2 },
    stateElementCount: 0,
  };
}

function binaryNTritAdderMetrics(width: number): CircuitMetrics {
  const gateCount = 5 * width;
  const inputCount = 2 * width + 1;
  const outputCount = width + 1;
  const nodeCount = inputCount + gateCount + outputCount;
  const wireCount = 11 * width + 1;
  return {
    gateCount,
    inputCount,
    outputCount,
    wireCount,
    depth: 2 * width + 2,
    maxFanOut: 2,
    avgFanOut: wireCount / nodeCount,
    gateBreakdown: { AND: 2 * width, OR: width, XOR: 2 * width },
    stateElementCount: 0,
  };
}

function binaryMod3CounterMetrics(): CircuitMetrics {
  return {
    gateCount: 2,
    inputCount: 0,
    outputCount: 2,
    wireCount: 7,
    depth: 1,
    maxFanOut: 3,
    avgFanOut: 7 / 6,
    gateBreakdown: { NOT: 1, XOR: 1 },
    stateElementCount: 2,
  };
}

function binaryShiftRegisterMetrics(width: number): CircuitMetrics {
  const gateCount = 0;
  const inputCount = 1;
  const outputCount = width;
  const nodeCount = inputCount + gateCount + outputCount + width;
  const wireCount = 2 * width;
  return {
    gateCount,
    inputCount,
    outputCount,
    wireCount,
    depth: 1,
    maxFanOut: width > 1 ? 2 : 1,
    avgFanOut: wireCount / nodeCount,
    gateBreakdown: {},
    stateElementCount: width,
  };
}

function binaryBenchmarkMetrics(
  id: CircuitBenchmarkId,
  width: number,
): CircuitMetrics {
  switch (id) {
    case "half-adder":
      return binaryHalfAdderMetrics();
    case "full-adder":
      return binaryFullAdderMetrics();
    case "n-trit-adder":
      return binaryNTritAdderMetrics(width);
    case "mod-3-counter":
      return binaryMod3CounterMetrics();
    case "shift-register":
      return binaryShiftRegisterMetrics(width);
    default: {
      const exhaustive: never = id;
      throw new Error(`unknown benchmark: ${String(exhaustive)}`);
    }
  }
}

function benchmarkAssumptions(
  id: CircuitBenchmarkId,
  width: number,
): string[] {
  switch (id) {
    case "half-adder":
      return [
        "Ternary half-adder model: two inputs, one SUM and one CARRY gate, two outputs.",
        "Binary baseline model: one XOR (sum) and one AND (carry) gate, two inputs and two outputs.",
      ];
    case "full-adder":
      return [
        "Ternary full-adder model: two half-adder stages plus a final SUM gate to combine carries; SUM and CARRY are counted separately.",
        "Binary baseline model: two XOR, two AND and one OR gate (textbook ripple full adder).",
      ];
    case "n-trit-adder":
      return [
        `Ternary ${width}-trit ripple adder model: ${width} full-adder stages, each using three SUM and two CARRY gates, plus one carry-in input.`,
        `Binary baseline model: ${width} textbook full-adder stages, each using two XOR, two AND and one OR gate, plus one carry-in input.`,
        "Only the final carry is exposed as an output in both models.",
      ];
    case "mod-3-counter":
      return [
        "Ternary mod-3 counter model: the engine's mod-3 sequential preset with one TRIT_REG state element and one SUM increment gate.",
        "Binary baseline model: a 2-bit synchronous mod-3 counter with two state elements and NOT/XOR next-state logic; the fourth state is the wasted binary state.",
      ];
    case "shift-register":
      return [
        `Ternary ${width}-stage shift-register model: one TRIT_REG state element per stage.`,
        `Binary baseline model: ${width} D flip-flops, one per stage; clock distribution is not modelled.`,
        "State elements are not counted as logic gates.",
      ];
    default: {
      const exhaustive: never = id;
      throw new Error(`unknown benchmark: ${String(exhaustive)}`);
    }
  }
}

function buildWordComparison(
  width: number,
  system: System,
): BinaryBaselineComparison {
  const conversion = computeConversionCost(width, system);
  const range = matchedRange(width, system);
  return {
    target: `word-width:${width}`,
    kind: "word-width",
    system,
    ternaryWordWidth: width,
    binaryWordWidth: conversion.bitsRequired,
    conversion,
    matchedIntegerRange: range,
    ternary: {
      label: "ternary",
      wordWidth: width,
      stateSpace: conversion.stateSpaceTernary,
      conversion,
      circuit: null,
    },
    binary: {
      label: "binary",
      wordWidth: conversion.bitsRequired,
      stateSpace: conversion.stateSpaceBinary,
      conversion: null,
      circuit: null,
    },
    assumptions: commonAssumptions(width, system, range),
    methodologyNote:
      "Deterministic closed-form word-width comparison. Every value follows from n via exact integer arithmetic and ceil(n*log2(3)); no synthesis, timing, power, area or quantum model is applied, so the result is reproducible but not a physical-performance claim.",
  };
}

function buildBenchmarkComparison(
  id: CircuitBenchmarkId,
  width: number,
  system: System,
): BinaryBaselineComparison {
  const conversion = computeConversionCost(width, system);
  const range = matchedRange(width, system);
  const ternaryCircuit = computeCircuitMetrics(
    buildTernaryBenchmark(id, system, width),
  );
  const binaryCircuit = binaryBenchmarkMetrics(id, width);

  return {
    target: id,
    kind: "circuit",
    system,
    ternaryWordWidth: width,
    binaryWordWidth: conversion.bitsRequired,
    conversion,
    matchedIntegerRange: range,
    ternary: {
      label: "ternary",
      wordWidth: width,
      stateSpace: conversion.stateSpaceTernary,
      conversion,
      circuit: ternaryCircuit,
    },
    binary: {
      label: "binary",
      wordWidth: conversion.bitsRequired,
      stateSpace: conversion.stateSpaceBinary,
      conversion: null,
      circuit: binaryCircuit,
    },
    assumptions: [
      ...commonAssumptions(width, system, range),
      ...benchmarkAssumptions(id, width),
    ],
    methodologyNote:
      "Deterministic structural comparison. Ternary values come from the classical engine's benchmark circuit; binary values come from a transparent reference model, not a second simulator. Gate-count differences are not physical-performance claims because no technology, wiring, energy, latency or quantum model is applied.",
  };
}

/**
 * Reproducible side-by-side comparison against a matched binary baseline.
 *
 * Accepts either a ternary word width (number) or a named circuit benchmark.
 * Widths for the n-trit adder and shift register may be overridden; the other
 * benchmarks are fixed at one trit per digit. Balanced mode uses a signed
 * two's-complement baseline, unbalanced mode an unsigned one.
 */
export function compareWithBinaryBaseline(
  target: number | CircuitBenchmarkId,
  options: BaselineComparisonOptions = {},
): BinaryBaselineComparison {
  const system = options.system ?? "balanced";
  if (!isSystem(system)) {
    throw new RangeError(`unknown ternary system: ${String(system)}`);
  }

  if (typeof target === "number") {
    assertWordWidth(target, "word width");
    return buildWordComparison(target, system);
  }

  if (!isCircuitBenchmarkId(target)) {
    throw new RangeError(`unknown circuit benchmark: ${String(target)}`);
  }

  let width = BENCHMARK_DEFAULT_WIDTH[target];
  if (target === "n-trit-adder" || target === "shift-register") {
    width = options.width ?? width;
    assertPositiveWidth(width, "benchmark width");
  }

  return buildBenchmarkComparison(target, width, system);
}
