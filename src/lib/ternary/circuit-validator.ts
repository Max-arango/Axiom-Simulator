import {
  Circuit,
  CircuitNode,
  Edge,
  simulate,
} from "./circuit.ts";
import {
  GATE_ARITY,
  GateName,
  gatesFor,
  isGateName,
  truthTableFor,
} from "./gates.ts";
import {
  System,
  Trit,
  isBalancedTrit,
  isSystem,
  isUnbalancedTrit,
  tritValues,
} from "./trit.ts";

export interface CircuitDiagnostic {
  code: string;
  severity: "error" | "warning";
  nodeId?: string;
  wireId?: string;
  cyclePath?: string[];
  message: string;
}

export interface CircuitValidationResult {
  ok: boolean;
  diagnostics: CircuitDiagnostic[];
}

export interface ReferenceEvaluation {
  values: Record<string, Trit>;
  order: string[];
}

export type ExpectedCircuitFunction = (
  inputValues: Readonly<Record<string, Trit>>,
) => Readonly<Record<string, Trit>>;

export interface VerifyCircuitOptions {
  maxInputs?: number;
}

export interface CircuitVerificationResult {
  ok: boolean;
  diagnostics: CircuitDiagnostic[];
  checked: number;
  inputCount: number;
}

export const DEFAULT_MAX_TRUTH_TABLE_INPUTS = 5;
export const MAX_TRUTH_TABLE_INPUTS = 12;

interface EdgeWithOptionalIds extends Edge {
  id?: unknown;
  wireId?: unknown;
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLegalTrit(value: unknown, system: System): value is Trit {
  if (typeof value !== "number") return false;
  return system === "balanced"
    ? isBalancedTrit(value)
    : isUnbalancedTrit(value);
}

function isNodeKind(value: unknown): value is "input" | "gate" | "output" {
  return value === "input" || value === "gate" || value === "output";
}

function inputPortCount(node: CircuitNode): number {
  if (node.kind === "input") return 0;
  if (node.kind === "output") return 1;
  if (
    node.kind === "gate" &&
    typeof node.gate === "string" &&
    isGateName(node.gate)
  ) {
    return GATE_ARITY[node.gate];
  }
  return 0;
}

function explicitWireId(edge: Edge): string | null {
  const candidate = edge as EdgeWithOptionalIds;
  if (typeof candidate.id === "string" && candidate.id.length > 0) {
    return candidate.id;
  }
  if (typeof candidate.wireId === "string" && candidate.wireId.length > 0) {
    return candidate.wireId;
  }
  return null;
}

function wireIdOf(edge: Edge, index: number): string {
  return explicitWireId(edge) ?? `wire-${index}`;
}

function cyclePathFor(
  circuit: Circuit,
  nodeIds: readonly string[],
): string[] | null {
  const known = new Set(nodeIds);
  const adjacency = new Map<string, string[]>();
  for (const id of nodeIds) adjacency.set(id, []);
  for (const edge of circuit.edges) {
    if (!known.has(edge.from) || !known.has(edge.to)) continue;
    const list = adjacency.get(edge.from);
    if (list) list.push(edge.to);
  }

  const color = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const stackIndex = new Map<string, number>();

  const visit = (id: string): string[] | null => {
    color.set(id, 1);
    stackIndex.set(id, stack.length);
    stack.push(id);
    for (const next of adjacency.get(id) ?? []) {
      const state = color.get(next) ?? 0;
      if (state === 0) {
        const found = visit(next);
        if (found) return found;
      } else if (state === 1) {
        const start = stackIndex.get(next) ?? 0;
        return [...stack.slice(start), next];
      }
    }
    stack.pop();
    stackIndex.delete(id);
    color.set(id, 2);
    return null;
  };

  for (const id of nodeIds) {
    if ((color.get(id) ?? 0) !== 0) continue;
    const found = visit(id);
    if (found) return found;
  }
  return null;
}

function compareDiagnostics(
  a: CircuitDiagnostic,
  b: CircuitDiagnostic,
): number {
  const severityRank = (diagnostic: CircuitDiagnostic): number =>
    diagnostic.severity === "error" ? 0 : 1;
  return (
    severityRank(a) - severityRank(b) ||
    compareStrings(a.code, b.code) ||
    compareStrings(a.nodeId ?? "", b.nodeId ?? "") ||
    compareStrings(a.wireId ?? "", b.wireId ?? "") ||
    compareStrings(a.message, b.message) ||
    compareStrings(
      a.cyclePath?.join("\u0000") ?? "",
      b.cyclePath?.join("\u0000") ?? "",
    )
  );
}

export function validateCircuitGraph(circuit: Circuit): CircuitValidationResult {
  const diagnostics: CircuitDiagnostic[] = [];
  const add = (diagnostic: CircuitDiagnostic): void => {
    diagnostics.push(diagnostic);
  };

  const systemKnown = isSystem(circuit.system);
  const system: System | null = systemKnown ? circuit.system : null;
  if (!system) {
    add({
      code: "invalid-system",
      severity: "error",
      message: `unknown ternary system ${JSON.stringify(circuit.system)}`,
    });
  }

  const nodeMap = new Map<string, CircuitNode>();
  for (const node of circuit.nodes) {
    if (nodeMap.has(node.id)) {
      add({
        code: "duplicate-node-id",
        severity: "error",
        nodeId: node.id,
        message: `duplicate node id "${node.id}"`,
      });
    } else {
      nodeMap.set(node.id, node);
    }

    if (!isNodeKind(node.kind)) {
      add({
        code: "invalid-node-kind",
        severity: "error",
        nodeId: node.id,
        message: `node "${node.id}" has unknown kind ${JSON.stringify(node.kind)}`,
      });
    }

    if (node.kind === "gate") {
      if (typeof node.gate !== "string" || !isGateName(node.gate)) {
        add({
          code: "invalid-gate",
          severity: "error",
          nodeId: node.id,
          message:
            typeof node.gate === "string"
              ? `node "${node.id}" has unknown gate "${node.gate}"`
              : `gate node "${node.id}" has no gate`,
        });
      }
    } else if (node.gate !== undefined) {
      add({
        code: "unexpected-gate",
        severity: "error",
        nodeId: node.id,
        message: `node "${node.id}" is ${node.kind} but carries a gate`,
      });
    }
  }

  if (system) {
    const inputsValue: unknown = circuit.inputs;
    if (!isPlainRecord(inputsValue)) {
      add({
        code: "invalid-inputs",
        severity: "error",
        message: "inputs must be an object",
      });
    } else {
      const inputNodeIds = new Set(
        circuit.nodes
          .filter((node) => node.kind === "input")
          .map((node) => node.id),
      );
      for (const [id, value] of Object.entries(inputsValue)) {
        if (!inputNodeIds.has(id)) {
          add({
            code: "unknown-input-value",
            severity: "error",
            nodeId: id,
            message: `input value for unknown input "${id}"`,
          });
          continue;
        }
        if (!isLegalTrit(value, system)) {
          add({
            code: "invalid-input-trit",
            severity: "error",
            nodeId: id,
            message: `input "${id}" trit ${String(value)} is illegal for ${system}`,
          });
        }
      }
    }
  }

  const seenWireIds = new Map<string, number>();
  const drivenPorts = new Map<string, Set<number>>();
  const outgoing = new Set<string>();
  const nodeIds = [...nodeMap.keys()];

  for (let index = 0; index < circuit.edges.length; index++) {
    const edge = circuit.edges[index];
    const wireId = wireIdOf(edge, index);
    const explicitId = explicitWireId(edge);
    if (explicitId !== null || !seenWireIds.has(wireId)) {
      const previousIndex = seenWireIds.get(wireId);
      if (previousIndex !== undefined) {
        add({
          code: "duplicate-wire-id",
          severity: "error",
          wireId,
          message: `duplicate wire id "${wireId}" (first seen at edge ${previousIndex})`,
        });
      } else {
        seenWireIds.set(wireId, index);
      }
    }

    if (!nodeMap.has(edge.from)) {
      add({
        code: "unknown-wire-source",
        severity: "error",
        wireId,
        message: `edge from unknown node "${edge.from}"`,
      });
    } else {
      outgoing.add(edge.from);
    }

    const target = nodeMap.get(edge.to);
    if (!target) {
      add({
        code: "unknown-wire-target",
        severity: "error",
        wireId,
        message: `edge to unknown node "${edge.to}"`,
      });
      continue;
    }

    if (!Number.isInteger(edge.port) || edge.port < 0) {
      add({
        code: "invalid-port",
        severity: "error",
        nodeId: edge.to,
        wireId,
        message: `edge into "${edge.to}" has invalid port ${String(edge.port)}`,
      });
      continue;
    }

    const requiredPorts = inputPortCount(target);
    if (edge.port >= requiredPorts) {
      add({
        code: "port-out-of-bounds",
        severity: "error",
        nodeId: edge.to,
        wireId,
        message: `edge into "${edge.to}" has port ${edge.port} out of range [0..${requiredPorts - 1}]`,
      });
      continue;
    }

    const ports = drivenPorts.get(edge.to) ?? new Set<number>();
    if (ports.has(edge.port)) {
      add({
        code: "duplicate-driver",
        severity: "error",
        nodeId: edge.to,
        wireId,
        message: `two wires drive input "${edge.to}" port ${edge.port}`,
      });
      continue;
    }
    ports.add(edge.port);
    drivenPorts.set(edge.to, ports);
  }

  for (const node of nodeMap.values()) {
    if (node.kind === "input") continue;
    const requiredPorts = inputPortCount(node);
    const ports = drivenPorts.get(node.id) ?? new Set<number>();
    for (let port = 0; port < requiredPorts; port++) {
      if (ports.has(port)) continue;
      add({
        code: "floating-input",
        severity: "warning",
        nodeId: node.id,
        message: `node "${node.id}" input port ${port} is not connected`,
      });
    }
  }

  for (const node of nodeMap.values()) {
    if (node.kind !== "input" || outgoing.has(node.id)) continue;
    add({
      code: "unconnected-input",
      severity: "warning",
      nodeId: node.id,
      message: `input node "${node.id}" has no outgoing wire`,
    });
  }

  if (system) {
    for (const node of nodeMap.values()) {
      if (
        node.kind !== "gate" ||
        typeof node.gate !== "string" ||
        !isGateName(node.gate)
      ) {
        continue;
      }
      try {
        const table = truthTableFor(system, node.gate);
        for (const row of table) {
          if (isLegalTrit(row.output, system)) continue;
          add({
            code: "domain-closure",
            severity: "error",
            nodeId: node.id,
            message: `gate "${node.gate}" produced ${String(row.output)} outside the ${system} trit domain`,
          });
          break;
        }
      } catch (error) {
        add({
          code: "gate-domain-error",
          severity: "error",
          nodeId: node.id,
          message: `cannot evaluate gate "${node.gate}" for ${system}: ${errorMessage(error)}`,
        });
      }
    }
  }

  const path = cyclePathFor(circuit, nodeIds);
  if (path) {
    add({
      code: "cycle",
      severity: "error",
      nodeId: path[0],
      cyclePath: path,
      message: `circuit has a combinational cycle: ${path.join(" -> ")}`,
    });
  }

  diagnostics.sort(compareDiagnostics);
  return {
    ok: diagnostics.every((diagnostic) => diagnostic.severity !== "error"),
    diagnostics,
  };
}

function referenceTopologicalOrder(
  circuit: Circuit,
  nodeIds: readonly string[],
): string[] {
  const known = new Set(nodeIds);
  const indegree = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const id of nodeIds) {
    indegree.set(id, 0);
    outgoing.set(id, []);
  }
  for (const edge of circuit.edges) {
    if (!known.has(edge.from)) {
      throw new Error(`edge from unknown node "${edge.from}"`);
    }
    if (!known.has(edge.to)) {
      throw new Error(`edge to unknown node "${edge.to}"`);
    }
    indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1);
    const list = outgoing.get(edge.from);
    if (list) list.push(edge.to);
  }

  const queue = nodeIds.filter((id) => (indegree.get(id) ?? 0) === 0);
  const order: string[] = [];
  let head = 0;
  while (head < queue.length) {
    const id = queue[head];
    head++;
    order.push(id);
    for (const next of outgoing.get(id) ?? []) {
      const remaining = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }
  if (order.length !== nodeIds.length) {
    throw new Error("circuit has a combinational cycle");
  }
  return order;
}

function canonicalTrit(value: Trit): Trit {
  return value === 0 ? 0 : value;
}

function incomingByPort(circuit: Circuit): Map<string, Map<number, Edge>> {
  const incoming = new Map<string, Map<number, Edge>>();
  for (const edge of circuit.edges) {
    let ports = incoming.get(edge.to);
    if (!ports) {
      ports = new Map<number, Edge>();
      incoming.set(edge.to, ports);
    }
    if (ports.has(edge.port)) {
      throw new Error(
        `two wires drive node "${edge.to}" port ${edge.port}`,
      );
    }
    ports.set(edge.port, edge);
  }
  return incoming;
}

export function evaluateReferenceCombinational(
  circuit: Circuit,
  inputValues: Readonly<Record<string, Trit>> = {},
): ReferenceEvaluation {
  if (!isSystem(circuit.system)) {
    throw new Error(`unknown ternary system: ${String(circuit.system)}`);
  }
  const system = circuit.system;

  const nodeMap = new Map<string, CircuitNode>();
  const nodeIds: string[] = [];
  for (const node of circuit.nodes) {
    if (nodeMap.has(node.id)) {
      throw new Error(`duplicate node id "${node.id}"`);
    }
    nodeMap.set(node.id, node);
    nodeIds.push(node.id);
  }

  const order = referenceTopologicalOrder(circuit, nodeIds);
  const incoming = incomingByPort(circuit);
  const gates = gatesFor(system);
  const values: Record<string, Trit> = {};

  const readPort = (nodeId: string, port: number, arity: number): Trit => {
    const ports = incoming.get(nodeId);
    if (!ports || ports.size !== arity) {
      throw new Error(
        `node "${nodeId}" expects ${arity} input(s), got ${ports?.size ?? 0}`,
      );
    }
    const edge = ports.get(port);
    if (!edge) {
      throw new Error(`node "${nodeId}" is missing input port ${port}`);
    }
    const value = values[edge.from];
    if (value === undefined) {
      throw new Error(`node "${nodeId}" reads unevaluated node "${edge.from}"`);
    }
    return value;
  };

  for (const id of order) {
    const node = nodeMap.get(id);
    if (!node) throw new Error(`unknown node "${id}"`);

    if (node.kind === "input") {
      const value = inputValues[id] ?? circuit.inputs[id] ?? 0;
      values[id] = canonicalTrit(value);
    } else if (node.kind === "output") {
      values[id] = canonicalTrit(readPort(id, 0, 1));
    } else if (node.kind === "gate") {
      if (typeof node.gate !== "string" || !isGateName(node.gate)) {
        throw new Error(`node "${id}" has no valid gate`);
      }
      const gate: GateName = node.gate;
      const arity = GATE_ARITY[gate];
      const fn = gates[gate];
      const a = readPort(id, 0, arity);
      const b = arity === 1 ? 0 : readPort(id, 1, arity);
      values[id] = canonicalTrit(fn(a, b));
    } else {
      throw new Error(`node "${id}" has unknown kind`);
    }
  }

  return { values, order };
}

function uniqueInputNodeIds(circuit: Circuit): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const node of circuit.nodes) {
    if (node.kind !== "input" || seen.has(node.id)) continue;
    seen.add(node.id);
    ids.push(node.id);
  }
  return ids;
}

function uniqueNodeIds(circuit: Circuit): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const node of circuit.nodes) {
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    ids.push(node.id);
  }
  return ids;
}

function formatInputs(inputValues: Readonly<Record<string, Trit>>): string {
  const keys = Object.keys(inputValues).sort(compareStrings);
  const parts = keys.map((key) => `${key}: ${String(inputValues[key])}`);
  return `{ ${parts.join(", ")} }`;
}

function formatTrit(value: Trit | undefined): string {
  return value === undefined ? "undefined" : String(value);
}

function resolveMaxInputs(
  options: VerifyCircuitOptions | number,
): { value: number } | { error: string } {
  let requested: number | undefined;
  if (typeof options === "number") {
    requested = options;
  } else {
    requested = options.maxInputs;
  }
  if (requested === undefined) {
    return { value: DEFAULT_MAX_TRUTH_TABLE_INPUTS };
  }
  if (!Number.isInteger(requested) || requested < 0) {
    return {
      error: `maxInputs must be a non-negative integer, got ${String(requested)}`,
    };
  }
  if (requested > MAX_TRUTH_TABLE_INPUTS) {
    return {
      error: `maxInputs ${requested} exceeds the safe limit of ${MAX_TRUTH_TABLE_INPUTS}`,
    };
  }
  return { value: requested };
}

export function verifyCircuitAgainstTruthTable(
  circuit: Circuit,
  expectedFn: ExpectedCircuitFunction,
  options: VerifyCircuitOptions | number = {},
): CircuitVerificationResult {
  const inputIds = uniqueInputNodeIds(circuit);
  const inputCount = inputIds.length;
  const maxInputs = resolveMaxInputs(options);
  if ("error" in maxInputs) {
    return {
      ok: false,
      diagnostics: [
        {
          code: "invalid-input-cap",
          severity: "error",
          message: maxInputs.error,
        },
      ],
      checked: 0,
      inputCount,
    };
  }

  const validation = validateCircuitGraph(circuit);
  if (!validation.ok) {
    return {
      ok: false,
      diagnostics: validation.diagnostics,
      checked: 0,
      inputCount,
    };
  }

  if (inputCount > maxInputs.value) {
    return {
      ok: false,
      diagnostics: [
        {
          code: "input-cap-exceeded",
          severity: "error",
          message: `circuit has ${inputCount} inputs; the configured safety cap is ${maxInputs.value}`,
        },
      ],
      checked: 0,
      inputCount,
    };
  }

  if (!isSystem(circuit.system)) {
    return {
      ok: false,
      diagnostics: [
        {
          code: "invalid-system",
          severity: "error",
          message: `unknown ternary system ${JSON.stringify(circuit.system)}`,
        },
      ],
      checked: 0,
      inputCount,
    };
  }
  const system = circuit.system;

  const diagnostics: CircuitDiagnostic[] = validation.diagnostics.filter(
    (diagnostic) => diagnostic.severity === "warning",
  );
  const add = (diagnostic: CircuitDiagnostic): void => {
    diagnostics.push(diagnostic);
  };
  const nodeIds = uniqueNodeIds(circuit);
  const combinations = tritValues(system);
  let checked = 0;

  const evaluateCombination = (
    combination: Readonly<Record<string, Trit>>,
  ): void => {
    checked++;

    let simulatedValues: Record<string, Trit>;
    try {
      simulatedValues = simulate({ ...circuit, inputs: combination }).values;
    } catch (error) {
      add({
        code: "simulation-error",
        severity: "error",
        message: `simulate failed for inputs ${formatInputs(combination)}: ${errorMessage(error)}`,
      });
      return;
    }

    let referenceValues: Record<string, Trit>;
    try {
      referenceValues = evaluateReferenceCombinational(
        circuit,
        combination,
      ).values;
    } catch (error) {
      add({
        code: "reference-error",
        severity: "error",
        message: `reference evaluator failed for inputs ${formatInputs(combination)}: ${errorMessage(error)}`,
      });
      return;
    }

    for (const nodeId of nodeIds) {
      const simulated = simulatedValues[nodeId];
      const reference = referenceValues[nodeId];
      if (simulated === reference) continue;
      add({
        code: "reference-mismatch",
        severity: "error",
        nodeId,
        message: `inputs ${formatInputs(combination)}: simulate ${formatTrit(simulated)} != reference ${formatTrit(reference)} at node "${nodeId}"`,
      });
    }

    let expectedResult: unknown;
    try {
      expectedResult = expectedFn({ ...combination });
    } catch (error) {
      add({
        code: "expected-error",
        severity: "error",
        message: `expectedFn failed for inputs ${formatInputs(combination)}: ${errorMessage(error)}`,
      });
      return;
    }

    if (!isPlainRecord(expectedResult)) {
      add({
        code: "invalid-expected-result",
        severity: "error",
        message: `expectedFn must return an object for inputs ${formatInputs(combination)}`,
      });
      return;
    }

    for (const [nodeId, expectedValue] of Object.entries(expectedResult)) {
      const simulated = simulatedValues[nodeId];
      if (simulated === undefined) {
        add({
          code: "expected-unknown-node",
          severity: "error",
          nodeId,
          message: `expectedFn referenced unknown node "${nodeId}" for inputs ${formatInputs(combination)}`,
        });
        continue;
      }
      if (typeof expectedValue !== "number" || simulated !== expectedValue) {
        add({
          code: "expected-mismatch",
          severity: "error",
          nodeId,
          message: `inputs ${formatInputs(combination)}: node "${nodeId}" expected ${String(expectedValue)}, got ${formatTrit(simulated)}`,
        });
      }
    }
  };

  const combination: Record<string, Trit> = {};
  const walk = (position: number): void => {
    if (position === inputIds.length) {
      evaluateCombination({ ...combination });
      return;
    }
    const id = inputIds[position];
    for (const value of combinations) {
      combination[id] = value;
      walk(position + 1);
    }
  };
  walk(0);

  return {
    ok: diagnostics.every((diagnostic) => diagnostic.severity !== "error"),
    diagnostics,
    checked,
    inputCount,
  };
}
