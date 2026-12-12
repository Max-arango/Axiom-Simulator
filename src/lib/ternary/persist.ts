// Versioned circuit documents. The editor used to persist `JSON.stringify(circuit)`
// and cast the parse back to Circuit. This module is the trust boundary:
// untrusted JSON is copied field-by-field onto a fresh object, illegal trits
// and unknown gates are refused, and a well-typed circuit round-trips.
//
// Schema version 1 wraps the circuit. A raw circuit object (the historical
// localStorage shape, no `version` field) is still accepted so older saves load.
//
// Structural problems that the editor lets you save mid-edit (a missing wire,
// a cycle) are NOT schema errors. `validate` reports those. Schema errors are
// values that are not a circuit at all.

import {
  MAX_CIRCUIT_EDGES,
  MAX_CIRCUIT_NODES,
  hasSystemSwitchSensitiveGates,
  type Circuit,
  type CircuitNode,
  type Edge,
} from "./circuit";
import { isGateName } from "./gates";
import {
  isBalancedTrit,
  isSystem,
  isUnbalancedTrit,
  type System,
  type Trit,
} from "./trit";

export const CIRCUIT_SCHEMA_VERSION = 1;

const ID_MAX = 64;
const LABEL_MAX = 80;
const NAME_MAX = 64;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export type PersistOk = { ok: true; circuit: Circuit };
export type PersistError = { ok: false; errors: string[] };
export type PersistResult = PersistOk | PersistError;

function fail(errors: string[]): PersistError {
  return { ok: false, errors };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasControlChar(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/** localStorage name: 1–64 visible characters, no control characters, not a prototype key. */
export function isPersistableName(name: string): boolean {
  if (name.length < 1 || name.length > NAME_MAX) return false;
  if (name !== name.trim()) return false;
  if (FORBIDDEN_KEYS.has(name)) return false;
  return !hasControlChar(name);
}

function parseId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (value.length < 1 || value.length > ID_MAX) return null;
  if (FORBIDDEN_KEYS.has(value)) return null;
  if (hasControlChar(value)) return null;
  return value;
}

/** `undefined` = omit the label. `null` = the field was present and illegal. */
function parseLabel(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > LABEL_MAX || hasControlChar(value)) return null;
  return value.length === 0 ? undefined : value;
}

function parseTrit(value: unknown, system: System): Trit | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (Object.is(value, -0)) return 0;
  if (system === "balanced" && isBalancedTrit(value)) return value;
  if (system === "unbalanced" && isUnbalancedTrit(value)) return value;
  return null;
}

function parseKind(value: unknown): CircuitNode["kind"] | null {
  if (value === "input" || value === "gate" || value === "output") return value;
  return null;
}

/**
 * Next `n<digits>` serial, one past the largest safe integer suffix already used.
 * Non-matching ids are ignored, so a loaded circuit cannot mint a duplicate `n7`.
 */
export function nextNodeSerial(nodes: readonly { id: string }[]): number {
  let max = 0;
  for (const node of nodes) {
    const match = /^n(\d+)$/.exec(node.id);
    if (!match) continue;
    const k = Number(match[1]);
    if (Number.isSafeInteger(k) && k > max) max = k;
  }
  return max + 1;
}

/**
 * Map a trit into the other system's digit set by the documented conjugation
 * u = b + 1 (unbalanced digit = balanced digit + 1). Logic gates (NOT, AND, OR,
 * and the gates defined from them) commute with this shift. SUM and CARRY do
 * not: they are the half-adder digits of whichever alphabet the circuit is in.
 * Throws when `trit` is not a legal digit of the source system.
 */
export function shiftTrit(trit: Trit, to: System): Trit {
  const shifted = to === "unbalanced" ? trit + 1 : trit - 1;
  if (to === "balanced" && isBalancedTrit(shifted)) return shifted;
  if (to === "unbalanced" && isUnbalancedTrit(shifted)) return shifted;
  throw new Error(`cannot retarget trit ${trit} into ${to}`);
}

/** Thrown when a system switch would silently change the meaning of a circuit. */
export class SystemSwitchBlockedError extends Error {
  readonly circuitSystem: System;
  readonly targetSystem: System;

  constructor(circuitSystem: System, targetSystem: System) {
    super(
      `cannot switch a circuit containing SUM/CARRY from ${circuitSystem} to ${targetSystem}: gate meaning depends on the number system`,
    );
    this.name = "SystemSwitchBlockedError";
    this.circuitSystem = circuitSystem;
    this.targetSystem = targetSystem;
  }
}

/**
 * Non-throwing guard for callers (notably the editor's render path) that need
 * to know whether retargeting is safe before attempting it. Returns false for
 * an unknown target or source system, and for SUM/CARRY circuits that would
 * change systems. A circuit already in the target system is always retargetable.
 */
export function canRetargetCircuit(c: Circuit, system: System): boolean {
  if (!isSystem(system)) return false;
  if (c.system === system) return true;
  if (!isSystem(c.system)) return false;
  return !hasSystemSwitchSensitiveGates(c);
}

/** Same circuit in `system`, with every input trit conjugated. Identical system returns the same object. */
export function retargetCircuit(c: Circuit, system: System): Circuit {
  if (!isSystem(system)) throw new Error(`unknown ternary system: ${String(system)}`);
  if (c.system === system) return c;
  if (!isSystem(c.system)) throw new Error(`unknown ternary system: ${String(c.system)}`);
  if (hasSystemSwitchSensitiveGates(c)) {
    throw new SystemSwitchBlockedError(c.system, system);
  }
  const inputs: Record<string, Trit> = {};
  for (const node of c.nodes) {
    if (node.kind !== "input") continue;
    const current = Object.prototype.hasOwnProperty.call(c.inputs, node.id) ? c.inputs[node.id] : 0;
    inputs[node.id] = shiftTrit(current, system);
  }
  return {
    system,
    nodes: c.nodes.map((node) => ({ ...node })),
    edges: c.edges.map((edge) => ({ ...edge })),
    inputs,
  };
}

function sanitizeLabel(label: string): string | undefined {
  const cleaned = label.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, LABEL_MAX);
  return cleaned.length === 0 ? undefined : cleaned;
}

/** In-memory circuit → canonical document body. Drops empty labels and input keys that are not input nodes. */
export function canonicalCircuit(c: Circuit): Circuit {
  if (!isSystem(c.system)) throw new Error(`unknown ternary system: ${String(c.system)}`);
  const nodes: CircuitNode[] = [];
  const seen = new Set<string>();
  for (const node of c.nodes) {
    if (seen.has(node.id)) throw new Error(`duplicate node id "${node.id}"`);
    seen.add(node.id);
    const next: CircuitNode = { id: node.id, kind: node.kind };
    if (node.kind === "gate") {
      if (typeof node.gate !== "string" || !isGateName(node.gate)) {
        throw new Error(`node "${node.id}" has unknown gate`);
      }
      next.gate = node.gate;
    } else if (node.gate) {
      throw new Error(`node "${node.id}" is ${node.kind} but carries a gate`);
    }
    if (typeof node.label === "string") {
      const label = sanitizeLabel(node.label);
      if (label) next.label = label;
    }
    nodes.push(next);
  }
  const inputs: Record<string, Trit> = {};
  for (const node of nodes) {
    if (node.kind !== "input") continue;
    if (!Object.prototype.hasOwnProperty.call(c.inputs, node.id)) continue;
    const trit = parseTrit(c.inputs[node.id], c.system);
    if (trit === null) {
      throw new Error(`input "${node.id}" trit ${String(c.inputs[node.id])} is illegal for ${c.system}`);
    }
    inputs[node.id] = trit;
  }
  const edges: Edge[] = c.edges.map((edge) => ({ from: edge.from, to: edge.to, port: edge.port }));
  return { system: c.system, nodes, edges, inputs };
}

export function serializeCircuit(c: Circuit): string {
  return JSON.stringify({ version: CIRCUIT_SCHEMA_VERSION, circuit: canonicalCircuit(c) });
}

function parseNode(raw: unknown, index: number, errors: string[]): CircuitNode | null {
  if (!isRecord(raw)) {
    errors.push(`node ${index} must be an object`);
    return null;
  }
  const id = parseId(raw.id);
  if (!id) errors.push(`node ${index} has an illegal id`);
  const kind = parseKind(raw.kind);
  if (!kind) errors.push(`node ${index} has an illegal kind`);
  const label = parseLabel(raw.label);
  if (label === null) errors.push(`node ${index} has an illegal label`);
  if (!id || !kind || label === null) return null;

  const node: CircuitNode = { id, kind };
  if (kind === "gate") {
    if (typeof raw.gate !== "string" || !isGateName(raw.gate)) {
      errors.push(`node "${id}" has unknown gate "${String(raw.gate)}"`);
      return null;
    }
    node.gate = raw.gate;
  } else if (raw.gate !== undefined) {
    errors.push(`node "${id}" is ${kind} but carries a gate`);
    return null;
  }
  if (label) node.label = label;
  return node;
}

function parseEdge(raw: unknown, index: number, ids: Set<string>, errors: string[]): Edge | null {
  if (!isRecord(raw)) {
    errors.push(`edge ${index} must be an object`);
    return null;
  }
  const from = parseId(raw.from);
  const to = parseId(raw.to);
  if (!from || !ids.has(from)) errors.push(`edge ${index} has an unknown source`);
  if (!to || !ids.has(to)) errors.push(`edge ${index} has an unknown target`);
  const port = raw.port;
  if (typeof port !== "number" || !Number.isInteger(port) || port < 0 || port > 1) {
    errors.push(`edge ${index} has an illegal port`);
  }
  if (!from || !to || !ids.has(from) || !ids.has(to)) return null;
  if (typeof port !== "number" || !Number.isInteger(port) || port < 0 || port > 1) return null;
  return { from, to, port };
}

function parseInputs(
  raw: unknown,
  nodes: CircuitNode[],
  system: System,
  errors: string[],
): Record<string, Trit> | null {
  if (!isRecord(raw)) {
    errors.push("inputs must be an object");
    return null;
  }
  const inputIds = new Set(nodes.filter((node) => node.kind === "input").map((node) => node.id));
  const inputs: Record<string, Trit> = {};
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_KEYS.has(key)) {
      errors.push(`input key "${key}" is not allowed`);
      continue;
    }
    if (!inputIds.has(key)) {
      errors.push(`input value for unknown input "${key}"`);
      continue;
    }
    const trit = parseTrit(raw[key], system);
    if (trit === null) {
      errors.push(`input "${key}" trit ${String(raw[key])} is illegal for ${system}`);
      continue;
    }
    inputs[key] = trit;
  }
  return errors.length === 0 ? inputs : null;
}

function parseCircuitBody(value: unknown): PersistResult {
  const errors: string[] = [];
  if (!isRecord(value)) return fail(["circuit payload must be a JSON object"]);
  const system = isSystem(value.system) ? value.system : null;
  if (!system) errors.push(`unknown system ${JSON.stringify(value.system)}`);
  if (!Array.isArray(value.nodes)) errors.push("nodes must be an array");
  if (!Array.isArray(value.edges)) errors.push("edges must be an array");
  if (Array.isArray(value.nodes) && value.nodes.length > MAX_CIRCUIT_NODES) {
    errors.push(`too many nodes: ${value.nodes.length} > ${MAX_CIRCUIT_NODES}`);
  }
  if (Array.isArray(value.edges) && value.edges.length > MAX_CIRCUIT_EDGES) {
    errors.push(`too many edges: ${value.edges.length} > ${MAX_CIRCUIT_EDGES}`);
  }
  if (!system || !Array.isArray(value.nodes) || !Array.isArray(value.edges) || errors.length > 0) {
    return fail(errors);
  }

  const nodes: CircuitNode[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < value.nodes.length; i++) {
    const node = parseNode(value.nodes[i], i, errors);
    if (!node) continue;
    if (seen.has(node.id)) errors.push(`duplicate node id "${node.id}"`);
    seen.add(node.id);
    nodes.push(node);
  }
  const edges: Edge[] = [];
  for (let i = 0; i < value.edges.length; i++) {
    const edge = parseEdge(value.edges[i], i, seen, errors);
    if (edge) edges.push(edge);
  }
  const inputs = parseInputs(value.inputs, nodes, system, errors);
  if (errors.length > 0 || !inputs) return fail(errors);
  return { ok: true, circuit: { system, nodes, edges, inputs } };
}

/**
 * Parse an untrusted payload. Accepts a version-1 envelope, a legacy circuit
 * object, or a JSON string of either. Never throws on malformed input.
 */
export function parseCircuit(value: unknown): PersistResult {
  if (typeof value === "string") {
    let decoded: unknown;
    try {
      decoded = JSON.parse(value);
    } catch (err) {
      const message = err instanceof Error ? err.message : "parse error";
      return fail([`invalid JSON: ${message}`]);
    }
    return parseCircuit(decoded);
  }
  if (!isRecord(value)) return fail(["circuit payload must be a JSON object"]);
  if ("version" in value) {
    if (value.version !== CIRCUIT_SCHEMA_VERSION) {
      return fail([`unsupported circuit schema version: ${String(value.version)}`]);
    }
    return parseCircuitBody(value.circuit);
  }
  return parseCircuitBody(value);
}

export function deserializeCircuit(json: string): PersistResult {
  if (typeof json !== "string") return fail(["circuit JSON must be a string"]);
  return parseCircuit(json);
}
