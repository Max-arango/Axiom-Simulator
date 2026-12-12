// Pure deterministic sequential ternary engine for AXIOM (Phase 2, Lane C).
//
// Zero deps beyond the existing ternary engines: combinational gate math is
// always delegated to gates.ts via gatesFor(system). This module only adds a
// clocked state boundary (ADR-006): registers and a small ternary memory bank
// whose next state is sampled from the combinational network and committed on
// a clock rising edge.
//
// CLASSICAL LOGIC ONLY: values are logical trits (balanced {-1,0,+1} or
// unbalanced {0,1,2}); nothing here models voltage, current, quantum states or
// any physical quantity (ADR-007/ADR-008).
//
// CONTROL SEMANTICS: en/rst/we/re are asserted only by the system's true digit
// (+1 balanced, 2 unbalanced). Optional controls default safely:
//   TRIT_REG / TRYTE_REG: absent en = enabled, absent rst = not asserted.
//   TRIT_MEM:             absent we = not asserted, absent re = read enabled.
//
// MEMORY SAFETY: addresses are decoded deterministically as little-endian base
// 3 digits (balanced -1/0/+1 map to 0/1/2). Reads and writes with an address
// outside [0, depth) are ignored: no memory row is modified, no exception is
// thrown, and a read yields an all-zero word. Writes are committed before the
// read latch on the same rising edge.
//
// VECTOR SOURCES: every edge target port is a single trit. When a vector-valued
// node (TRYTE_REG or TRIT_MEM output) feeds a scalar port, the port reads the
// word's least-significant trit (index 0). This keeps the little-endian
// convention and lets every state element break feedback cycles.
//
// TRACE SNAPSHOTS are deep copies. Mutating a value returned by step(), run(),
// getState() or getTrace() never changes the runner's internal state.

import { GATE_ARITY, GateName, gatesFor, isGateName } from "./gates";
import { isValidWordWidth } from "./contracts/policies";
import { DEFAULT_TRYTE_WIDTH, MAX_WORD_WIDTH } from "./contracts/types";
import {
  System,
  Trit,
  isBalancedTrit,
  isSystem,
  isUnbalancedTrit,
  tritValues,
} from "./trit";

export type SequentialNodeKind =
  | "input"
  | "gate"
  | "output"
  | "TRIT_REG"
  | "TRYTE_REG"
  | "TRIT_MEM";

/** One node of a sequential circuit. State-element fields are read by kind:
 *  - TRIT_REG: initialValue (default 0)
 *  - TRYTE_REG: width (default 6), initialValues (default all zeros)
 *  - TRIT_MEM: depth (default 9), wordWidth (default 6), initialMemory. */
export interface SequentialNode {
  readonly id: string;
  readonly kind: SequentialNodeKind;
  readonly gate?: GateName;
  readonly label?: string;
  readonly initialValue?: Trit;
  readonly width?: number;
  readonly initialValues?: readonly Trit[];
  readonly depth?: number;
  readonly wordWidth?: number;
  readonly initialMemory?: readonly (readonly Trit[])[];
}

/** A wire from a node's output to a target node's 0-based input port. */
export interface SequentialEdge {
  readonly from: string;
  readonly to: string;
  readonly port: number;
}

export interface SequentialCircuit {
  readonly nodes: readonly SequentialNode[];
  readonly edges: readonly SequentialEdge[];
  readonly inputs: Readonly<Record<string, Trit>>;
  readonly system: System;
}

export const DEFAULT_MEMORY_DEPTH = 9;
export const DEFAULT_MEMORY_WORD_WIDTH = DEFAULT_TRYTE_WIDTH;
/** Anti-abuse cap: memory snapshots are copied on every step. */
export const MAX_SEQUENTIAL_MEMORY_DEPTH = 3 ** 6;

export function isSequentialStateKind(
  kind: SequentialNodeKind,
): kind is "TRIT_REG" | "TRYTE_REG" | "TRIT_MEM" {
  return (
    kind === "TRIT_REG" || kind === "TRYTE_REG" || kind === "TRIT_MEM"
  );
}

/** True when `value` is a legal digit of `system`. */
function isLegalTrit(value: unknown, system: System): value is Trit {
  if (typeof value !== "number" || !Number.isInteger(value)) return false;
  return system === "balanced"
    ? isBalancedTrit(value)
    : isUnbalancedTrit(value);
}

/** A control input is active only at the system's true digit. */
export function isSequentialAsserted(value: Trit, system: System): boolean {
  return value === (system === "balanced" ? 1 : 2);
}

export function isValidMemoryDepth(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= MAX_SEQUENTIAL_MEMORY_DEPTH
  );
}

/** Resolve a TRYTE_REG width; invalid values fall back to the default so that
 *  validation can report the problem without throwing. */
export function tryteRegisterWidth(node: SequentialNode): number {
  return isValidWordWidth(node.width) ? node.width : DEFAULT_TRYTE_WIDTH;
}

export function memoryDepth(node: SequentialNode): number {
  return isValidMemoryDepth(node.depth)
    ? node.depth
    : DEFAULT_MEMORY_DEPTH;
}

export function memoryWordWidth(node: SequentialNode): number {
  return isValidWordWidth(node.wordWidth)
    ? node.wordWidth
    : DEFAULT_MEMORY_WORD_WIDTH;
}

/** Smallest address width whose 3^width covers `depth` (at least one digit). */
export function memoryAddressWidth(depth: number): number {
  if (!Number.isInteger(depth) || depth < 1) {
    throw new RangeError(
      `memory depth must be a positive integer; got ${String(depth)}`,
    );
  }
  let width = 1;
  let capacity = 3;
  while (capacity < depth) {
    width += 1;
    capacity *= 3;
  }
  return width;
}

export interface TritMemPortLayout {
  readonly depth: number;
  readonly addressWidth: number;
  readonly wordWidth: number;
  readonly dataStart: number;
  readonly we: number;
  readonly re: number;
}

export function tritMemPortLayout(node: SequentialNode): TritMemPortLayout {
  const depth = memoryDepth(node);
  const wordWidth = memoryWordWidth(node);
  const addressWidth = memoryAddressWidth(depth);
  const dataStart = addressWidth;
  return {
    depth,
    addressWidth,
    wordWidth,
    dataStart,
    we: dataStart + wordWidth,
    re: dataStart + wordWidth + 1,
  };
}

/** Human-readable port names, in port-index order. */
export function sequentialPortNames(node: SequentialNode): readonly string[] {
  switch (node.kind) {
    case "input":
      return [];
    case "output":
      return ["in"];
    case "gate": {
      if (node.gate === undefined || !isGateName(node.gate)) return [];
      return GATE_ARITY[node.gate] === 1 ? ["a"] : ["a", "b"];
    }
    case "TRIT_REG":
      return ["d", "en", "rst"];
    case "TRYTE_REG": {
      const width = tryteRegisterWidth(node);
      const names = Array.from({ length: width }, (_, i) => `d${i}`);
      names.push("en", "rst");
      return names;
    }
    case "TRIT_MEM": {
      const layout = tritMemPortLayout(node);
      const names: string[] = [];
      for (let i = 0; i < layout.addressWidth; i++) names.push(`a${i}`);
      for (let i = 0; i < layout.wordWidth; i++) names.push(`d${i}`);
      names.push("we", "re");
      return names;
    }
    default:
      return [];
  }
}

export function sequentialPortCount(node: SequentialNode): number {
  return sequentialPortNames(node).length;
}

function requiredPorts(node: SequentialNode): readonly number[] {
  switch (node.kind) {
    case "input":
      return [];
    case "output":
      return [0];
    case "gate": {
      if (node.gate === undefined || !isGateName(node.gate)) return [];
      const arity = GATE_ARITY[node.gate];
      return arity === 1 ? [0] : [0, 1];
    }
    case "TRIT_REG":
      return [0];
    case "TRYTE_REG": {
      const width = tryteRegisterWidth(node);
      return Array.from({ length: width }, (_, i) => i);
    }
    case "TRIT_MEM": {
      const layout = tritMemPortLayout(node);
      const count = layout.addressWidth + layout.wordWidth;
      return Array.from({ length: count }, (_, i) => i);
    }
    default:
      return [];
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function topologicalOrder(
  ids: readonly string[],
  adjacency: ReadonlyMap<string, readonly string[]>,
): string[] | null {
  const indeg = new Map<string, number>();
  for (const id of ids) indeg.set(id, 0);
  for (const targets of adjacency.values()) {
    for (const target of targets) {
      indeg.set(target, (indeg.get(target) ?? 0) + 1);
    }
  }
  const queue = ids.filter((id) => indeg.get(id) === 0);
  const order: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift() as string;
    order.push(id);
    for (const target of adjacency.get(id) ?? []) {
      const next = (indeg.get(target) ?? 0) - 1;
      indeg.set(target, next);
      if (next === 0) queue.push(target);
    }
  }
  return order.length === ids.length ? order : null;
}

/** DFS cycle path `a -> b -> a` over the combinational dependency graph. */
function findCyclePath(
  ids: readonly string[],
  adjacency: ReadonlyMap<string, readonly string[]>,
): string[] | null {
  const color = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  let cycle: string[] | null = null;

  const visit = (id: string): boolean => {
    color.set(id, 1);
    stack.push(id);
    for (const target of adjacency.get(id) ?? []) {
      const state = color.get(target) ?? 0;
      if (state === 0) {
        if (visit(target)) return true;
      } else if (state === 1) {
        const start = stack.indexOf(target);
        cycle = [...stack.slice(start), target];
        return true;
      }
    }
    stack.pop();
    color.set(id, 2);
    return false;
  };

  for (const id of ids) {
    if ((color.get(id) ?? 0) === 0 && visit(id)) break;
  }
  return cycle;
}

function validateNode(
  node: SequentialNode,
  system: System | null,
  errors: string[],
): void {
  if (node.kind === "gate") {
    if (typeof node.gate !== "string") {
      errors.push(`gate node "${node.id}" has no gate`);
    } else if (!isGateName(node.gate)) {
      errors.push(`node "${node.id}" has unknown gate "${node.gate}"`);
    }
  } else if (node.gate !== undefined) {
    errors.push(`node "${node.id}" is ${node.kind} but carries a gate`);
  }

  if (node.kind === "TRIT_REG") {
    if (
      node.initialValue !== undefined &&
      system !== null &&
      !isLegalTrit(node.initialValue, system)
    ) {
      errors.push(
        `TRIT_REG "${node.id}" initialValue ${String(node.initialValue)} is not a legal ${system} trit`,
      );
    }
    return;
  }

  if (node.kind === "TRYTE_REG") {
    if (node.width !== undefined && !isValidWordWidth(node.width)) {
      errors.push(
        `TRYTE_REG "${node.id}" width ${String(node.width)} must be an integer in [1..${MAX_WORD_WIDTH}]`,
      );
    }
    const width = tryteRegisterWidth(node);
    if (node.initialValues !== undefined) {
      if (!Array.isArray(node.initialValues)) {
        errors.push(`TRYTE_REG "${node.id}" initialValues must be an array`);
      } else {
        if (node.initialValues.length !== width) {
          errors.push(
            `TRYTE_REG "${node.id}" initialValues length ${node.initialValues.length} does not match width ${width}`,
          );
        }
        if (system !== null) {
          for (let i = 0; i < node.initialValues.length; i++) {
            const value = node.initialValues[i];
            if (!isLegalTrit(value, system)) {
              errors.push(
                `TRYTE_REG "${node.id}" initialValues[${i}] ${String(value)} is not a legal ${system} trit`,
              );
            }
          }
        }
      }
    }
    return;
  }

  if (node.kind === "TRIT_MEM") {
    if (node.depth !== undefined && !isValidMemoryDepth(node.depth)) {
      errors.push(
        `TRIT_MEM "${node.id}" depth ${String(node.depth)} must be an integer in [1..${MAX_SEQUENTIAL_MEMORY_DEPTH}]`,
      );
    }
    if (node.wordWidth !== undefined && !isValidWordWidth(node.wordWidth)) {
      errors.push(
        `TRIT_MEM "${node.id}" wordWidth ${String(node.wordWidth)} must be an integer in [1..${MAX_WORD_WIDTH}]`,
      );
    }
    const depth = memoryDepth(node);
    const wordWidth = memoryWordWidth(node);
    if (node.initialMemory !== undefined) {
      if (!Array.isArray(node.initialMemory)) {
        errors.push(`TRIT_MEM "${node.id}" initialMemory must be an array`);
      } else {
        if (node.initialMemory.length !== depth) {
          errors.push(
            `TRIT_MEM "${node.id}" initialMemory length ${node.initialMemory.length} does not match depth ${depth}`,
          );
        }
        for (let row = 0; row < node.initialMemory.length; row++) {
          const word = node.initialMemory[row];
          if (!Array.isArray(word)) {
            errors.push(
              `TRIT_MEM "${node.id}" initialMemory[${row}] must be an array`,
            );
            continue;
          }
          if (word.length !== wordWidth) {
            errors.push(
              `TRIT_MEM "${node.id}" initialMemory[${row}] length ${word.length} does not match wordWidth ${wordWidth}`,
            );
          }
          if (system !== null) {
            for (let i = 0; i < word.length; i++) {
              if (!isLegalTrit(word[i], system)) {
                errors.push(
                  `TRIT_MEM "${node.id}" initialMemory[${row}][${i}] ${String(word[i])} is not a legal ${system} trit`,
                );
              }
            }
          }
        }
      }
    }
  }
}

export interface SequentialValidationResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
}

/** Validate structure, ports, domain and the clocked state boundary. Never
 *  throws: callers get every problem, including an explicit combinational
 *  cycle path when feedback is not broken by a state element. */
export function validateSequential(
  circuit: SequentialCircuit,
): SequentialValidationResult {
  const errors: string[] = [];
  const system = isSystem(circuit.system) ? circuit.system : null;
  if (!system) errors.push(`unknown system ${JSON.stringify(circuit.system)}`);

  const nodeMap = new Map<string, SequentialNode>();
  let hasDuplicateId = false;
  for (const node of circuit.nodes) {
    if (nodeMap.has(node.id)) {
      errors.push(`duplicate node id "${node.id}"`);
      hasDuplicateId = true;
    }
    nodeMap.set(node.id, node);
    validateNode(node, system, errors);
  }

  const inputIds = new Set(
    circuit.nodes.filter((node) => node.kind === "input").map((node) => node.id),
  );
  if (!isRecord(circuit.inputs)) {
    errors.push("inputs must be an object");
  } else {
    for (const [id, value] of Object.entries(circuit.inputs)) {
      if (!inputIds.has(id)) {
        errors.push(`input value for unknown input "${id}"`);
        continue;
      }
      if (system !== null && !isLegalTrit(value, system)) {
        errors.push(`input "${id}" trit ${String(value)} is illegal for ${system}`);
      }
    }
  }

  const seenPorts = new Set<string>();
  const wired = new Map<string, Set<number>>();
  for (const edge of circuit.edges) {
    const sourceKnown = nodeMap.has(edge.from);
    if (!sourceKnown) {
      errors.push(`edge from unknown node "${edge.from}"`);
    }
    const target = nodeMap.get(edge.to);
    if (!target) {
      errors.push(`edge to unknown node "${edge.to}"`);
      continue;
    }
    if (!sourceKnown) continue;
    const names = sequentialPortNames(target);
    if (!Number.isInteger(edge.port) || edge.port < 0 || edge.port >= names.length) {
      if (names.length === 0) {
        errors.push(
          `edge into "${edge.to}" has port ${edge.port} but ${target.kind} nodes take no input`,
        );
      } else {
        errors.push(
          `edge into "${edge.to}" has port ${edge.port} out of range [0..${names.length - 1}]`,
        );
      }
      continue;
    }
    const key = `${edge.to}#${edge.port}`;
    if (seenPorts.has(key)) {
      errors.push(`two edges into "${edge.to}" port ${edge.port}`);
      continue;
    }
    seenPorts.add(key);
    let ports = wired.get(edge.to);
    if (!ports) wired.set(edge.to, (ports = new Set<number>()));
    ports.add(edge.port);
  }

  for (const node of circuit.nodes) {
    if (node.kind === "input") continue;
    const ports = wired.get(node.id) ?? new Set<number>();
    const names = sequentialPortNames(node);
    for (const port of requiredPorts(node)) {
      if (!ports.has(port)) {
        errors.push(
          `node "${node.id}" is missing required input on port ${port} (${names[port] ?? "?"})`,
        );
      }
    }
  }

  if (!hasDuplicateId) {
    const ids = [...nodeMap.keys()];
    const adjacency = new Map<string, string[]>();
    for (const id of ids) adjacency.set(id, []);
    for (const edge of circuit.edges) {
      const target = nodeMap.get(edge.to);
      if (!target) continue;
      if (isSequentialStateKind(target.kind)) continue;
      if (!nodeMap.has(edge.from)) continue;
      adjacency.get(edge.from)?.push(edge.to);
    }
    if (topologicalOrder(ids, adjacency) === null) {
      const path = findCyclePath(ids, adjacency);
      const rendered = path ? path.join(" -> ") : "unknown";
      errors.push(
        `combinational cycle without a clocked state boundary: ${rendered}`,
      );
    }
  }

  return { ok: errors.length === 0, errors };
}

type InternalValue = Trit | Trit[];

interface PreparedSequential {
  readonly circuit: SequentialCircuit;
  readonly system: System;
  readonly nodeMap: Map<string, SequentialNode>;
  readonly inEdges: Map<string, SequentialEdge[]>;
  readonly order: string[];
  readonly inputNodes: SequentialNode[];
  readonly registerNodes: SequentialNode[];
  readonly memoryNodes: SequentialNode[];
}

function prepare(circuit: SequentialCircuit): PreparedSequential {
  const validation = validateSequential(circuit);
  if (!validation.ok) throw new Error(validation.errors.join("; "));
  if (!isSystem(circuit.system)) {
    throw new Error(`unknown ternary system: ${String(circuit.system)}`);
  }

  const nodeMap = new Map(
    circuit.nodes.map((node) => [node.id, node] as const),
  );
  const inEdges = new Map<string, SequentialEdge[]>();
  for (const edge of circuit.edges) {
    let list = inEdges.get(edge.to);
    if (!list) inEdges.set(edge.to, (list = []));
    list.push(edge);
  }
  for (const list of inEdges.values()) list.sort((a, b) => a.port - b.port);

  const ids = circuit.nodes.map((node) => node.id);
  const adjacency = new Map<string, string[]>();
  for (const id of ids) adjacency.set(id, []);
  for (const edge of circuit.edges) {
    const target = nodeMap.get(edge.to);
    if (!target) continue;
    if (isSequentialStateKind(target.kind)) continue;
    adjacency.get(edge.from)?.push(edge.to);
  }
  const order = topologicalOrder(ids, adjacency);
  if (order === null) {
    throw new Error(
      "combinational cycle without a clocked state boundary: unknown",
    );
  }

  return {
    circuit,
    system: circuit.system,
    nodeMap,
    inEdges,
    order,
    inputNodes: circuit.nodes.filter((node) => node.kind === "input"),
    registerNodes: circuit.nodes.filter(
      (node) => node.kind === "TRIT_REG" || node.kind === "TRYTE_REG",
    ),
    memoryNodes: circuit.nodes.filter((node) => node.kind === "TRIT_MEM"),
  };
}

function zeros(width: number): Trit[] {
  const out: Trit[] = [];
  for (let i = 0; i < width; i++) out.push(0);
  return out;
}

function cloneValue(value: InternalValue): InternalValue {
  return Array.isArray(value) ? [...value] : value;
}

function cloneValueRecord(
  record: Record<string, InternalValue>,
): Record<string, InternalValue> {
  const out: Record<string, InternalValue> = {};
  for (const [id, value] of Object.entries(record)) out[id] = cloneValue(value);
  return out;
}

function cloneMemory(record: Record<string, Trit[][]>): Record<string, Trit[][]> {
  const out: Record<string, Trit[][]> = {};
  for (const [id, rows] of Object.entries(record)) {
    out[id] = rows.map((row) => [...row]);
  }
  return out;
}

function cloneMemoryOut(record: Record<string, Trit[]>): Record<string, Trit[]> {
  const out: Record<string, Trit[]> = {};
  for (const [id, word] of Object.entries(record)) out[id] = [...word];
  return out;
}

function publicValue(value: InternalValue): SequentialValue {
  return Array.isArray(value) ? [...value] : value;
}

function publicValueRecord(
  record: Record<string, InternalValue>,
): Record<string, SequentialValue> {
  const out: Record<string, SequentialValue> = {};
  for (const [id, value] of Object.entries(record)) out[id] = publicValue(value);
  return out;
}

function publicMemory(
  record: Record<string, Trit[][]>,
): Readonly<Record<string, readonly (readonly Trit[])[]>> {
  const out: Record<string, readonly (readonly Trit[])[]> = {};
  for (const [id, rows] of Object.entries(record)) {
    out[id] = rows.map((row) => [...row]);
  }
  return out;
}

function clonePublicValue(value: SequentialValue): SequentialValue {
  return Array.isArray(value) ? [...value] : value;
}

function clonePublicValueRecord(
  record: Readonly<Record<string, SequentialValue>>,
): Record<string, SequentialValue> {
  const out: Record<string, SequentialValue> = {};
  for (const [id, value] of Object.entries(record)) {
    out[id] = clonePublicValue(value);
  }
  return out;
}

function clonePublicMemory(
  record: Readonly<Record<string, readonly (readonly Trit[])[]>>,
): Readonly<Record<string, readonly (readonly Trit[])[]>> {
  const out: Record<string, readonly (readonly Trit[])[]> = {};
  for (const [id, rows] of Object.entries(record)) {
    out[id] = rows.map((row) => [...row]);
  }
  return out;
}

function sameValue(
  a: InternalValue | undefined,
  b: InternalValue | undefined,
): boolean {
  if (a === undefined || b === undefined) return a === b;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
  }
  return a === b;
}

function signalValue(
  values: Record<string, InternalValue>,
  id: string,
  system: System,
): Trit {
  const value = values[id];
  if (value === undefined) throw new Error(`signal "${id}" has no value`);
  const trit = Array.isArray(value)
    ? value.length > 0
      ? value[0]
      : 0
    : value;
  if (!isLegalTrit(trit, system)) {
    throw new Error(
      `signal "${id}" produced ${String(trit)}, outside the ${system} trit domain`,
    );
  }
  return trit;
}

function evaluate(
  prepared: PreparedSequential,
  registers: Record<string, InternalValue>,
  memoryOut: Record<string, Trit[]>,
  inputs: Record<string, Trit>,
): Record<string, InternalValue> {
  const values: Record<string, InternalValue> = {};
  const system = prepared.system;
  const gates = gatesFor(system);

  for (const id of prepared.order) {
    const node = prepared.nodeMap.get(id);
    if (!node) continue;

    if (node.kind === "input") {
      values[id] = inputs[id] ?? 0;
      continue;
    }
    if (node.kind === "gate") {
      const gate = node.gate;
      if (gate === undefined || !isGateName(gate)) {
        throw new Error(`node "${id}" has no evaluable gate`);
      }
      const incoming = prepared.inEdges.get(id) ?? [];
      const a = incoming[0]
        ? signalValue(values, incoming[0].from, system)
        : 0;
      const b = incoming[1]
        ? signalValue(values, incoming[1].from, system)
        : 0;
      const fn = gates[gate];
      const out = GATE_ARITY[gate] === 1 ? fn(a, 0) : fn(a, b);
      if (!isLegalTrit(out, system)) {
        throw new Error(
          `node "${id}" produced ${String(out)}, outside the ${system} trit domain`,
        );
      }
      values[id] = out === 0 ? 0 : out;
      continue;
    }
    if (node.kind === "output") {
      const incoming = prepared.inEdges.get(id) ?? [];
      if (!incoming[0]) throw new Error(`output "${id}" has no input`);
      values[id] = signalValue(values, incoming[0].from, system);
      continue;
    }
    if (node.kind === "TRIT_REG") {
      const value = registers[id];
      if (value === undefined) throw new Error(`register "${id}" has no state`);
      values[id] = Array.isArray(value) ? value[0] ?? 0 : value;
      continue;
    }
    if (node.kind === "TRYTE_REG") {
      const value = registers[id];
      if (value === undefined) throw new Error(`register "${id}" has no state`);
      values[id] = Array.isArray(value) ? [...value] : [value];
      continue;
    }
    const value = memoryOut[id];
    if (value === undefined) throw new Error(`memory "${id}" has no state`);
    values[id] = [...value];
  }

  return values;
}

function initialRegisters(
  prepared: PreparedSequential,
): Record<string, InternalValue> {
  const registers: Record<string, InternalValue> = {};
  for (const node of prepared.registerNodes) {
    if (node.kind === "TRIT_REG") {
      registers[node.id] = node.initialValue ?? 0;
    } else {
      registers[node.id] = node.initialValues
        ? [...node.initialValues]
        : zeros(tryteRegisterWidth(node));
    }
  }
  return registers;
}

function initialMemoryState(prepared: PreparedSequential): {
  memory: Record<string, Trit[][]>;
  memoryOut: Record<string, Trit[]>;
} {
  const memory: Record<string, Trit[][]> = {};
  const memoryOut: Record<string, Trit[]> = {};
  for (const node of prepared.memoryNodes) {
    const depth = memoryDepth(node);
    const wordWidth = memoryWordWidth(node);
    const rows: Trit[][] = [];
    for (let address = 0; address < depth; address++) {
      const configured = node.initialMemory?.[address];
      rows.push(configured ? [...configured] : zeros(wordWidth));
    }
    memory[node.id] = rows;
    memoryOut[node.id] = zeros(wordWidth);
  }
  return { memory, memoryOut };
}

function resolveInputs(
  prepared: PreparedSequential,
  overrides?: Record<string, Trit>,
): Record<string, Trit> {
  if (overrides !== undefined) {
    if (!isRecord(overrides)) {
      throw new TypeError("inputs must be an object");
    }
    const known = new Set(prepared.inputNodes.map((node) => node.id));
    for (const [id, value] of Object.entries(overrides)) {
      if (!known.has(id)) {
        throw new RangeError(`inputs reference unknown input "${id}"`);
      }
      if (!isLegalTrit(value, prepared.system)) {
        throw new RangeError(
          `input "${id}" has illegal ${prepared.system} trit ${String(value)}`,
        );
      }
    }
  }

  const resolved: Record<string, Trit> = {};
  for (const node of prepared.inputNodes) {
    const raw = overrides?.[node.id];
    const value =
      raw !== undefined ? raw : prepared.circuit.inputs[node.id] ?? 0;
    resolved[node.id] = value;
  }
  return resolved;
}

function portSources(
  prepared: PreparedSequential,
  id: string,
): Map<number, string> {
  const sources = new Map<number, string>();
  for (const edge of prepared.inEdges.get(id) ?? []) {
    sources.set(edge.port, edge.from);
  }
  return sources;
}

function portTrit(
  values: Record<string, InternalValue>,
  sources: ReadonlyMap<number, string>,
  port: number,
  system: System,
): Trit {
  const from = sources.get(port);
  if (from === undefined) {
    throw new Error(`missing input on port ${port}`);
  }
  return signalValue(values, from, system);
}

function optionalAsserted(
  values: Record<string, InternalValue>,
  sources: ReadonlyMap<number, string>,
  port: number,
  system: System,
  fallback: boolean,
): boolean {
  const from = sources.get(port);
  if (from === undefined) return fallback;
  return isSequentialAsserted(signalValue(values, from, system), system);
}

function decodeAddress(
  values: Record<string, InternalValue>,
  sources: ReadonlyMap<number, string>,
  layout: TritMemPortLayout,
  system: System,
): number | null {
  let address = 0;
  let place = 1;
  for (let i = 0; i < layout.addressWidth; i++) {
    const trit = portTrit(values, sources, i, system);
    const digit = system === "balanced" ? trit + 1 : trit;
    address += digit * place;
    place *= 3;
  }
  return address < layout.depth ? address : null;
}

function computeChanges(
  prepared: PreparedSequential,
  previous: Record<string, InternalValue>,
  next: Record<string, InternalValue>,
): SequentialSignalChange[] {
  const changes: SequentialSignalChange[] = [];
  for (const node of prepared.circuit.nodes) {
    const before = previous[node.id];
    const after = next[node.id];
    if (sameValue(before, after)) continue;
    changes.push({
      signalId: node.id,
      previous: before === undefined ? null : publicValue(before),
      next: after === undefined ? 0 : publicValue(after),
    });
  }
  return changes;
}

export type SequentialValue = Trit | readonly Trit[];
export type SequentialSignalValue = SequentialValue;
export type SequentialRegisterValue = SequentialValue;

export interface SequentialSignalChange {
  readonly signalId: string;
  readonly previous: SequentialSignalValue | null;
  readonly next: SequentialSignalValue;
}

export interface SequentialTraceEntry {
  readonly cycle: number;
  readonly signals: Readonly<Record<string, SequentialSignalValue>>;
  readonly registers: Readonly<Record<string, SequentialRegisterValue>>;
  readonly memory: Readonly<Record<string, readonly (readonly Trit[])[]>>;
  readonly changes: readonly SequentialSignalChange[];
}

export interface SequentialExecutionTrace {
  readonly system: System;
  readonly cycleCount: number;
  readonly entries: readonly SequentialTraceEntry[];
}

export interface SequentialState {
  readonly cycle: number;
  readonly signals: Readonly<Record<string, SequentialSignalValue>>;
  readonly registers: Readonly<Record<string, SequentialRegisterValue>>;
  readonly memory: Readonly<Record<string, readonly (readonly Trit[])[]>>;
}

export interface SequentialRunner {
  step(inputs?: Record<string, Trit>): SequentialTraceEntry;
  run(
    cycles: number,
    inputSchedule?: readonly (Record<string, Trit> | undefined)[],
  ): SequentialExecutionTrace;
  reset(): void;
  getState(): SequentialState;
  getTrace(): SequentialExecutionTrace;
}

function cloneEntry(entry: SequentialTraceEntry): SequentialTraceEntry {
  return {
    cycle: entry.cycle,
    signals: clonePublicValueRecord(entry.signals),
    registers: clonePublicValueRecord(entry.registers),
    memory: clonePublicMemory(entry.memory),
    changes: entry.changes.map((change) => ({
      signalId: change.signalId,
      previous:
        change.previous === null
          ? null
          : clonePublicValue(change.previous),
      next: clonePublicValue(change.next),
    })),
  };
}

export function createSequentialRunner(
  circuit: SequentialCircuit,
): SequentialRunner {
  const prepared = prepare(circuit);
  const system = prepared.system;
  const initial = initialMemoryState(prepared);

  let registers = initialRegisters(prepared);
  let memory = initial.memory;
  let memoryOut = initial.memoryOut;
  let cycle = 0;
  let trace: SequentialTraceEntry[] = [];
  let inputs = resolveInputs(prepared);
  let signals = evaluate(prepared, registers, memoryOut, inputs);

  function reset(): void {
    registers = initialRegisters(prepared);
    const fresh = initialMemoryState(prepared);
    memory = fresh.memory;
    memoryOut = fresh.memoryOut;
    cycle = 0;
    trace = [];
    inputs = resolveInputs(prepared);
    signals = evaluate(prepared, registers, memoryOut, inputs);
  }

  function step(overrides?: Record<string, Trit>): SequentialTraceEntry {
    const inputValues = resolveInputs(prepared, overrides);
    const before = evaluate(prepared, registers, memoryOut, inputValues);

    const nextRegisters = cloneValueRecord(registers);
    const nextMemory = cloneMemory(memory);
    const nextMemoryOut = cloneMemoryOut(memoryOut);

    for (const node of prepared.registerNodes) {
      const sources = portSources(prepared, node.id);
      if (node.kind === "TRIT_REG") {
        const d = portTrit(before, sources, 0, system);
        const en = optionalAsserted(before, sources, 1, system, true);
        const rst = optionalAsserted(before, sources, 2, system, false);
        if (rst) {
          nextRegisters[node.id] = node.initialValue ?? 0;
        } else if (en) {
          nextRegisters[node.id] = d;
        }
        continue;
      }

      const width = tryteRegisterWidth(node);
      const data: Trit[] = [];
      for (let i = 0; i < width; i++) {
        data.push(portTrit(before, sources, i, system));
      }
      const en = optionalAsserted(
        before,
        sources,
        width,
        system,
        true,
      );
      const rst = optionalAsserted(
        before,
        sources,
        width + 1,
        system,
        false,
      );
      if (rst) {
        nextRegisters[node.id] = node.initialValues
          ? [...node.initialValues]
          : zeros(width);
      } else if (en) {
        nextRegisters[node.id] = data;
      }
    }

    for (const node of prepared.memoryNodes) {
      const sources = portSources(prepared, node.id);
      const layout = tritMemPortLayout(node);
      const address = decodeAddress(before, sources, layout, system);
      const data: Trit[] = [];
      for (let i = 0; i < layout.wordWidth; i++) {
        data.push(
          portTrit(before, sources, layout.dataStart + i, system),
        );
      }
      const we = optionalAsserted(before, sources, layout.we, system, false);
      const re = optionalAsserted(before, sources, layout.re, system, true);

      if (we && address !== null) {
        nextMemory[node.id][address] = [...data];
      }
      if (re) {
        nextMemoryOut[node.id] =
          address !== null ? [...nextMemory[node.id][address]] : zeros(layout.wordWidth);
      } else {
        nextMemoryOut[node.id] = zeros(layout.wordWidth);
      }
    }

    registers = nextRegisters;
    memory = nextMemory;
    memoryOut = nextMemoryOut;
    cycle += 1;
    inputs = inputValues;

    const after = evaluate(prepared, registers, memoryOut, inputs);
    const changes = computeChanges(prepared, signals, after);
    signals = after;

    const entry: SequentialTraceEntry = {
      cycle,
      signals: publicValueRecord(after),
      registers: publicValueRecord(registers),
      memory: publicMemory(memory),
      changes,
    };
    trace.push(cloneEntry(entry));
    return cloneEntry(entry);
  }

  function run(
    cycles: number,
    inputSchedule?: readonly (Record<string, Trit> | undefined)[],
  ): SequentialExecutionTrace {
    if (!Number.isInteger(cycles) || cycles < 0) {
      throw new RangeError(
        `cycle count must be a non-negative integer; got ${String(cycles)}`,
      );
    }
    if (inputSchedule !== undefined && !Array.isArray(inputSchedule)) {
      throw new TypeError("inputSchedule must be an array of input frames");
    }
    for (let i = 0; i < cycles; i++) {
      step(inputSchedule?.[i]);
    }
    return getTrace();
  }

  function getState(): SequentialState {
    return {
      cycle,
      signals: publicValueRecord(signals),
      registers: publicValueRecord(registers),
      memory: publicMemory(memory),
    };
  }

  function getTrace(): SequentialExecutionTrace {
    return {
      system,
      cycleCount: cycle,
      entries: trace.map(cloneEntry),
    };
  }

  return { step, run, reset, getState, getTrace };
}

export type SequentialPresetId =
  | "mod3-counter"
  | "shift-register-3"
  | "memory-demo";

export interface SequentialPreset {
  readonly id: SequentialPresetId;
  readonly name: string;
  readonly description: string;
  readonly build: (system: System) => SequentialCircuit;
}

function systemTrue(system: System): Trit {
  return system === "balanced" ? 1 : 2;
}

function systemFalse(system: System): Trit {
  return system === "balanced" ? -1 : 0;
}

export const SEQUENTIAL_PRESETS: readonly SequentialPreset[] = [
  {
    id: "mod3-counter",
    name: "Ternary Ring Counter (mod 3)",
    description:
      "TRIT_REG feedback through a cyclic SUM(+1) increment gate; cycles 3 states in either system.",
    build: (system) => ({
      system,
      inputs: { one: 1 },
      nodes: [
        { id: "one", kind: "input", label: "1" },
        { id: "state", kind: "TRIT_REG", initialValue: 0, label: "STATE" },
        { id: "inc", kind: "gate", gate: "SUM", label: "INC" },
        { id: "q", kind: "output", label: "Q" },
      ],
      edges: [
        { from: "state", to: "inc", port: 0 },
        { from: "one", to: "inc", port: 1 },
        { from: "inc", to: "state", port: 0 },
        { from: "state", to: "q", port: 0 },
      ],
    }),
  },
  {
    id: "shift-register-3",
    name: "3-Trit Shift Register",
    description:
      "Three chained TRIT_REGs; each rising edge shifts the input one stage right.",
    build: (system) => ({
      system,
      inputs: { din: 0 },
      nodes: [
        { id: "din", kind: "input", label: "D" },
        { id: "r0", kind: "TRIT_REG", initialValue: 0, label: "R0" },
        { id: "r1", kind: "TRIT_REG", initialValue: 0, label: "R1" },
        { id: "r2", kind: "TRIT_REG", initialValue: 0, label: "R2" },
        { id: "q0", kind: "output", label: "Q0" },
        { id: "q1", kind: "output", label: "Q1" },
        { id: "q2", kind: "output", label: "Q2" },
      ],
      edges: [
        { from: "din", to: "r0", port: 0 },
        { from: "r0", to: "r1", port: 0 },
        { from: "r1", to: "r2", port: 0 },
        { from: "r0", to: "q0", port: 0 },
        { from: "r1", to: "q1", port: 0 },
        { from: "r2", to: "q2", port: 0 },
      ],
    }),
  },
  {
    id: "memory-demo",
    name: "Ternary Memory Read/Write",
    description:
      "A 3-word x 3-trit TRIT_MEM bank; cycle the address and drive WE/RE to store and latch words.",
    build: (system) => ({
      system,
      inputs: {
        addr: 0,
        d0: 0,
        d1: 0,
        d2: 0,
        we: systemFalse(system),
        re: systemTrue(system),
      },
      nodes: [
        { id: "addr", kind: "input", label: "ADDR" },
        { id: "d0", kind: "input", label: "D0" },
        { id: "d1", kind: "input", label: "D1" },
        { id: "d2", kind: "input", label: "D2" },
        { id: "we", kind: "input", label: "WE" },
        { id: "re", kind: "input", label: "RE" },
        {
          id: "mem",
          kind: "TRIT_MEM",
          depth: 3,
          wordWidth: 3,
          label: "MEM",
        },
      ],
      edges: [
        { from: "addr", to: "mem", port: 0 },
        { from: "d0", to: "mem", port: 1 },
        { from: "d1", to: "mem", port: 2 },
        { from: "d2", to: "mem", port: 3 },
        { from: "we", to: "mem", port: 4 },
        { from: "re", to: "mem", port: 5 },
      ],
    }),
  },
];
