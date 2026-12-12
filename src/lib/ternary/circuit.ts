// Pure-math ternary CIRCUIT ENGINE — the simulation core for the Phase E
// editor. Zero deps, no React/DB. A circuit is a DAG of nodes wired by edges;
// this module topologically evaluates it into a trit per node.
//
// COMBINATIONAL ONLY (MVP): no feedback loops. A cycle is a validation error.
//
// DOMAIN CLOSURE: every node output is a trit of the circuit's own system
// ({-1,0,1} for balanced, {0,1,2} for unbalanced). Gates are called from the
// matching table via gatesFor(c.system), and each computed value is checked
// against the active alphabet before it can propagate downstream — a gate that
// ever leaked a foreign digit (historically COMPARE in unbalanced mode) would
// fail loudly here instead of poisoning downstream gates.
//
// SUM/CARRY are the half-adder pair of the *active* alphabet and are NOT
// invariant under the u = b + 1 conjugation that maps balanced logic onto
// unbalanced logic. Re-expressing a circuit that contains them by shifting its
// inputs alone (see persist.retargetCircuit) changes its numeric meaning, so a
// system switch must rebuild or reject such circuits; see
// hasSystemSwitchSensitiveGates() below.

import { GateName, GATE_ARITY, gatesFor, isGateName } from "./gates";
import { System, Trit, isBalancedTrit, isSystem, isUnbalancedTrit } from "./trit";

export type NodeKind = "input" | "gate" | "output";

/** A node. `gate` is required iff kind === "gate". `label` is UI-only. */
export interface CircuitNode {
  id: string;
  kind: NodeKind;
  gate?: GateName;
  label?: string;
}

/** A wire: `from` is a node's single output, `to` the target node, `port` the
 *  target's 0-based input index. */
export interface Edge {
  from: string;
  to: string;
  port: number;
}

export interface Circuit {
  nodes: CircuitNode[];
  edges: Edge[];
  inputs: Record<string, Trit>; // input-node id → its trit (default 0 if unset)
  system: System;
}

// Anti-abuse caps (§33). Simulation is O(nodes + edges); these bound it.
export const MAX_CIRCUIT_NODES = 100;
export const MAX_CIRCUIT_EDGES = 300;

/** Required input count: input=0, output=1, gate=its GATE_ARITY. Unknown gates count as 0. */
function arityOf(node: CircuitNode): number {
  if (node.kind === "input") return 0;
  if (node.kind === "output") return 1;
  if (node.kind !== "gate" || typeof node.gate !== "string" || !isGateName(node.gate)) return 0;
  return GATE_ARITY[node.gate];
}

function isLegalInputTrit(trit: number, system: System): boolean {
  return system === "balanced" ? isBalancedTrit(trit) : isUnbalancedTrit(trit);
}

/** Gates whose meaning is not preserved by the balanced↔unbalanced conjugation
 *  u = b + 1. SUM/CARRY are half-adder digits of their own alphabet, so moving
 *  such a circuit to the other system requires rebuilding it (or refusing the
 *  switch), not merely shifting its input constants. */
export const SYSTEM_SWITCH_SENSITIVE_GATES: readonly GateName[] = ["SUM", "CARRY"];

/** True when `c` contains a gate whose semantics do not commute with a system
 *  retarget; callers switching systems can use this to reject/rebuild instead
 *  of silently producing a different circuit. */
export function hasSystemSwitchSensitiveGates(c: Circuit): boolean {
  return c.nodes.some(
    (n) =>
      n.kind === "gate" &&
      n.gate !== undefined &&
      SYSTEM_SWITCH_SENSITIVE_GATES.includes(n.gate),
  );
}

function isInputRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Kahn topological order over known nodes; null if a cycle prevents covering
 *  every (distinct) node id. Edges touching unknown ids are ignored so callers
 *  can run this on a structurally-invalid circuit without it throwing. */
function topoOrder(c: Circuit): string[] | null {
  const ids = new Set(c.nodes.map((n) => n.id));
  const indeg = new Map<string, number>();
  const out = new Map<string, string[]>();
  for (const id of ids) indeg.set(id, 0);
  for (const e of c.edges) {
    if (!ids.has(e.from) || !ids.has(e.to)) continue;
    indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1);
    let lst = out.get(e.from);
    if (!lst) out.set(e.from, (lst = []));
    lst.push(e.to);
  }
  const queue = [...ids].filter((id) => indeg.get(id) === 0);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const t of out.get(id) ?? []) {
      const d = indeg.get(t)! - 1;
      indeg.set(t, d);
      if (d === 0) queue.push(t);
    }
  }
  return order.length === ids.size ? order : null;
}

/** Incoming edges per target node, each list sorted by port ascending. */
function incomingByPort(c: Circuit): Map<string, Edge[]> {
  const m = new Map<string, Edge[]>();
  for (const e of c.edges) {
    let lst = m.get(e.to);
    if (!lst) m.set(e.to, (lst = []));
    lst.push(e);
  }
  for (const lst of m.values()) lst.sort((x, y) => x.port - y.port);
  return m;
}

/** Structural check. Never throws — returns every problem it finds so the UI
 *  can list them. simulate() calls this and throws the joined message. */
export function validate(c: Circuit): { ok: boolean; errors: string[] } {
  const errors: string[] = [];

  if (c.nodes.length > MAX_CIRCUIT_NODES)
    errors.push(`too many nodes: ${c.nodes.length} > ${MAX_CIRCUIT_NODES}`);
  if (c.edges.length > MAX_CIRCUIT_EDGES)
    errors.push(`too many edges: ${c.edges.length} > ${MAX_CIRCUIT_EDGES}`);

  const system = isSystem(c.system) ? c.system : null;
  if (!system) errors.push(`unknown system ${JSON.stringify(c.system)}`);

  const nodeMap = new Map<string, CircuitNode>();
  let hasDup = false;
  for (const n of c.nodes) {
    if (nodeMap.has(n.id)) {
      errors.push(`duplicate node id "${n.id}"`);
      hasDup = true;
    }
    nodeMap.set(n.id, n);
    if (n.kind === "gate") {
      const gate = n.gate;
      if (typeof gate !== "string") errors.push(`gate node "${n.id}" has no gate`);
      else if (!isGateName(gate)) errors.push(`node "${n.id}" has unknown gate "${gate}"`);
    } else if (n.gate) {
      errors.push(`node "${n.id}" is ${n.kind} but carries a gate`);
    }
  }

  if (system && !isInputRecord(c.inputs)) {
    errors.push("inputs must be an object");
  } else if (system && isInputRecord(c.inputs)) {
    const inputIds = new Set(
      c.nodes.filter((n) => n.kind === "input").map((n) => n.id),
    );
    for (const [id, trit] of Object.entries(c.inputs)) {
      if (!inputIds.has(id)) {
        errors.push(`input value for unknown input "${id}"`);
        continue;
      }
      if (typeof trit !== "number" || !isLegalInputTrit(trit, system)) {
        errors.push(`input "${id}" trit ${String(trit)} is illegal for ${system}`);
      }
    }
  }

  // Edge validity: existing endpoints, in-range distinct ports.
  const seen = new Set<string>(); // `${to}#${port}`
  const wired = new Map<string, number>(); // to → count of accepted edges
  for (const e of c.edges) {
    if (!nodeMap.has(e.from)) errors.push(`edge from unknown node "${e.from}"`);
    const to = nodeMap.get(e.to);
    if (!to) {
      errors.push(`edge to unknown node "${e.to}"`);
      continue;
    }
    const need = arityOf(to);
    if (!Number.isInteger(e.port) || e.port < 0 || e.port >= need) {
      errors.push(
        `edge into "${e.to}" has port ${e.port} out of range [0..${need - 1}]`,
      );
      continue;
    }
    const key = `${e.to}#${e.port}`;
    if (seen.has(key)) {
      errors.push(`two edges into "${e.to}" port ${e.port}`);
      continue;
    }
    seen.add(key);
    wired.set(e.to, (wired.get(e.to) ?? 0) + 1);
  }

  // Every gate/output node must have exactly its required inputs wired.
  for (const n of c.nodes) {
    if (n.kind === "input") continue;
    const need = arityOf(n);
    const got = wired.get(n.id) ?? 0;
    if (got !== need)
      errors.push(`node ${n.id} expects ${need} input(s), got ${got}`);
  }

  // Cycle check last; skip when duplicate ids make the node/order counts lie.
  if (!hasDup && topoOrder(c) === null)
    errors.push("circuit has a cycle (combinational only)");

  return { ok: errors.length === 0, errors };
}

function prepare(c: Circuit): {
  nodeMap: Map<string, CircuitNode>;
  inEdges: Map<string, Edge[]>;
  order: string[];
} {
  const v = validate(c);
  if (!v.ok) throw new Error(v.errors.join("; "));
  return {
    nodeMap: new Map(c.nodes.map((n) => [n.id, n] as const)),
    inEdges: incomingByPort(c),
    order: topoOrder(c)!, // validated acyclic
  };
}

function valueOf(
  node: CircuitNode,
  ins: Trit[], // upstream values in port order
  gates: Record<GateName, (a: Trit, b: Trit) => Trit>,
  inputs: Record<string, Trit>,
  system: System,
): Trit {
  let out: Trit;
  if (node.kind === "input") out = inputs[node.id] ?? 0;
  else if (node.kind === "output") out = ins[0];
  else {
    const fn = gates[node.gate!];
    // Unary gates are called (a, 0), matching gates.ts's own convention.
    out = GATE_ARITY[node.gate!] === 1 ? fn(ins[0], 0) : fn(ins[0], ins[1]);
  }
  // Keep zero canonical (+0) and enforce the active alphabet at the boundary.
  if (out === 0) return 0;
  if (!isLegalInputTrit(out, system))
    throw new Error(
      `node "${node.id}" produced ${out}, outside the ${system} trit domain`,
    );
  return out;
}

/** One evaluation pass. `record` collects a cumulative snapshot after each
 *  node so simulateSteps can animate propagation; simulate skips it. */
function run(
  c: Circuit,
  record: boolean,
): { values: Record<string, Trit>; order: string[]; frames: Record<string, Trit>[] } {
  const { nodeMap, inEdges, order } = prepare(c);
  const gates = gatesFor(c.system);
  const values: Record<string, Trit> = {};
  const frames: Record<string, Trit>[] = [];
  for (const id of order) {
    const ins = (inEdges.get(id) ?? []).map((e) => values[e.from]);
    values[id] = valueOf(nodeMap.get(id)!, ins, gates, c.inputs, c.system);
    if (record) frames.push({ ...values });
  }
  return { values, order, frames };
}

/** Evaluate every node. `values[id]` = that node's output trit; `order` = the
 *  topological evaluation order. Throws (via validate) on invalid circuits. */
export function simulate(c: Circuit): {
  values: Record<string, Trit>;
  order: string[];
} {
  const { values, order } = run(c, false);
  return { values, order };
}

/** Step mode (§17): `frames[k]` is the cumulative values snapshot right after
 *  evaluating `order[k]`. frames.length === node count and the last frame
 *  equals simulate(c).values. */
export function simulateSteps(c: Circuit): {
  order: string[];
  frames: Record<string, Trit>[];
} {
  const { order, frames } = run(c, true);
  return { order, frames };
}
