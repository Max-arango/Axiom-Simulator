import { describe, it, expect } from "vitest";
import { Circuit, CircuitNode, Edge, simulate } from "./circuit.ts";
import { GATE_ARITY, GateName, gatesFor } from "./gates.ts";
import { System, Trit, tritValues } from "./trit.ts";
import {
  evaluateReferenceCombinational,
  validateCircuitGraph,
  verifyCircuitAgainstTruthTable,
} from "./circuit-validator.ts";

const SYSTEMS: System[] = ["balanced", "unbalanced"];

function wire(from: string, to: string, port: number, id?: string): Edge {
  if (id === undefined) return { from, to, port };
  return { from, to, port, id } as Edge;
}

function halfAdder(system: System, a: Trit = 0, b: Trit = 0): Circuit {
  return {
    nodes: [
      { id: "A", kind: "input" },
      { id: "B", kind: "input" },
      { id: "S", kind: "gate", gate: "SUM" },
      { id: "C", kind: "gate", gate: "CARRY" },
      { id: "outS", kind: "output" },
      { id: "outC", kind: "output" },
    ],
    edges: [
      wire("A", "S", 0),
      wire("B", "S", 1),
      wire("A", "C", 0),
      wire("B", "C", 1),
      wire("S", "outS", 0),
      wire("C", "outC", 0),
    ],
    inputs: { A: a, B: b },
    system,
  };
}

function gateCircuit(system: System, gate: GateName): Circuit {
  const arity = GATE_ARITY[gate];
  const nodes: CircuitNode[] = [{ id: "A", kind: "input" }];
  const edges: Edge[] = [wire("A", "G", 0)];
  const inputs: Record<string, Trit> = { A: 0 };
  if (arity === 2) {
    nodes.push({ id: "B", kind: "input" });
    edges.push(wire("B", "G", 1));
    inputs.B = 0;
  }
  nodes.push({ id: "G", kind: "gate", gate }, { id: "out", kind: "output" });
  edges.push(wire("G", "out", 0));
  return { nodes, edges, inputs, system };
}

function inputIdsOf(circuit: Circuit): string[] {
  return circuit.nodes
    .filter((node) => node.kind === "input")
    .map((node) => node.id);
}

function combinations(
  system: System,
  ids: readonly string[],
): Record<string, Trit>[] {
  const result: Record<string, Trit>[] = [];
  const combo: Record<string, Trit> = {};
  const values = tritValues(system);
  const walk = (position: number): void => {
    if (position === ids.length) {
      result.push({ ...combo });
      return;
    }
    for (const value of values) {
      combo[ids[position]] = value;
      walk(position + 1);
    }
  };
  walk(0);
  return result;
}

function sixInputIdentity(): Circuit {
  const nodes: CircuitNode[] = [];
  const edges: Edge[] = [];
  const inputs: Record<string, Trit> = {};
  for (let index = 0; index < 6; index++) {
    nodes.push(
      { id: `in${index}`, kind: "input" },
      { id: `out${index}`, kind: "output" },
    );
    edges.push(wire(`in${index}`, `out${index}`, 0));
    inputs[`in${index}`] = 0;
  }
  return { nodes, edges, inputs, system: "unbalanced" };
}

function identityExpected(
  values: Readonly<Record<string, Trit>>,
): Readonly<Record<string, Trit>> {
  const expected: Record<string, Trit> = {};
  for (let index = 0; index < 6; index++) {
    expected[`out${index}`] = values[`in${index}`];
  }
  return expected;
}

describe("validateCircuitGraph accepts valid combinational circuits", () => {
  for (const system of SYSTEMS) {
    it(`${system}: half-adder is structurally valid with no diagnostics`, () => {
      const result = validateCircuitGraph(halfAdder(system));
      expect(result.ok).toBe(true);
      expect(result.diagnostics).toEqual([]);
    });
  }

  it("every known gate has a valid wiring for its declared arity", () => {
    const gates = Object.keys(GATE_ARITY) as GateName[];
    for (const system of SYSTEMS) {
      for (const gate of gates) {
        const result = validateCircuitGraph(gateCircuit(system, gate));
        expect(result.ok, `${system} ${gate}`).toBe(true);
        expect(result.diagnostics, `${system} ${gate}`).toEqual([]);
      }
    }
  });
});

describe("validateCircuitGraph rejects missing node references", () => {
  it("reports unknown source and target nodes with wire ids", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "out", kind: "output" },
      ],
      edges: [
        wire("ghost", "out", 0, "wire-source"),
        wire("A", "phantom", 0, "wire-target"),
      ],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "unknown-wire-source" &&
          diagnostic.wireId === "wire-source",
      ),
    ).toBe(true);
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "unknown-wire-target" &&
          diagnostic.wireId === "wire-target",
      ),
    ).toBe(true);
  });
});

describe("validateCircuitGraph checks port bounds per node kind", () => {
  it("rejects a wire into an input node, an output node's port 1, and a unary gate's port 1", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "not", kind: "gate", gate: "NOT" },
        { id: "out", kind: "output" },
      ],
      edges: [
        wire("A", "A", 0, "into-input"),
        wire("A", "not", 1, "unary-port-1"),
        wire("A", "out", 1, "output-port-1"),
      ],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    const outOfBounds = result.diagnostics.filter(
      (diagnostic) => diagnostic.code === "port-out-of-bounds",
    );
    expect(outOfBounds.map((diagnostic) => diagnostic.wireId)).toEqual(
      expect.arrayContaining(["into-input", "unary-port-1", "output-port-1"]),
    );
  });

  it("rejects negative and non-integer ports", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "and", kind: "gate", gate: "AND" },
        { id: "out", kind: "output" },
      ],
      edges: [
        wire("A", "and", -1, "negative"),
        wire("A", "and", 0.5, "fractional"),
        wire("A", "out", 0, "ok"),
      ],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    const invalid = result.diagnostics.filter(
      (diagnostic) => diagnostic.code === "invalid-port",
    );
    expect(invalid.map((diagnostic) => diagnostic.wireId)).toEqual(
      expect.arrayContaining(["negative", "fractional"]),
    );
  });
});

describe("validateCircuitGraph detects duplicate drivers and wire ids", () => {
  it("reports the second wire driving the same input port", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "B", kind: "input" },
        { id: "G", kind: "gate", gate: "AND" },
        { id: "out", kind: "output" },
      ],
      edges: [
        wire("A", "G", 0, "first"),
        wire("B", "G", 0, "second"),
        wire("G", "out", 0, "third"),
      ],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    const duplicate = result.diagnostics.find(
      (diagnostic) => diagnostic.code === "duplicate-driver",
    );
    expect(duplicate?.nodeId).toBe("G");
    expect(duplicate?.wireId).toBe("second");
  });

  it("reports duplicate wire ids", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "B", kind: "input" },
        { id: "n1", kind: "gate", gate: "NOT" },
        { id: "n2", kind: "gate", gate: "NOT" },
        { id: "out1", kind: "output" },
        { id: "out2", kind: "output" },
      ],
      edges: [
        wire("A", "n1", 0, "shared"),
        wire("B", "n2", 0, "shared"),
        wire("n1", "out1", 0, "w1"),
        wire("n2", "out2", 0, "w2"),
      ],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "duplicate-wire-id" &&
          diagnostic.wireId === "shared",
      ),
    ).toBe(true);
  });

  it("reports duplicate node ids", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "A", kind: "input" },
        { id: "out", kind: "output" },
      ],
      edges: [wire("A", "out", 0)],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "duplicate-node-id" && diagnostic.nodeId === "A",
      ),
    ).toBe(true);
  });
});

describe("validateCircuitGraph detects combinational cycles with the exact path", () => {
  it("returns the closed 3-node cycle path", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "a", kind: "gate", gate: "NOT" },
        { id: "b", kind: "gate", gate: "NOT" },
        { id: "c", kind: "gate", gate: "NOT" },
      ],
      edges: [
        wire("a", "b", 0),
        wire("b", "c", 0),
        wire("c", "a", 0),
      ],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    const cycle = result.diagnostics.find(
      (diagnostic) => diagnostic.code === "cycle",
    );
    expect(cycle).toBeDefined();
    expect(cycle?.cyclePath).toEqual(["a", "b", "c", "a"]);
  });

  it("returns a self-loop as [node, node]", () => {
    const circuit: Circuit = {
      nodes: [{ id: "a", kind: "gate", gate: "NOT" }],
      edges: [wire("a", "a", 0)],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    const cycle = result.diagnostics.find(
      (diagnostic) => diagnostic.code === "cycle",
    );
    expect(cycle?.cyclePath).toEqual(["a", "a"]);
  });
});

describe("validateCircuitGraph enforces the active system domain", () => {
  it("rejects balanced inputs containing an unbalanced digit", () => {
    const circuit = halfAdder("balanced", 2, 0);
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "invalid-input-trit" &&
          diagnostic.nodeId === "A",
      ),
    ).toBe(true);
  });

  it("rejects unbalanced inputs containing a balanced digit", () => {
    const circuit = halfAdder("unbalanced", -1, 0);
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "invalid-input-trit" &&
          diagnostic.nodeId === "A",
      ),
    ).toBe(true);
  });

  it("rejects an unknown system", () => {
    const circuit: Circuit = {
      ...halfAdder("balanced"),
      system: "ternary" as unknown as System,
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    expect(
      result.diagnostics.some(
        (diagnostic) => diagnostic.code === "invalid-system",
      ),
    ).toBe(true);
  });

  it("rejects an unknown gate", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "G", kind: "gate", gate: "BOGUS" as unknown as GateName },
        { id: "out", kind: "output" },
      ],
      edges: [wire("A", "G", 0), wire("G", "out", 0)],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(false);
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "invalid-gate" && diagnostic.nodeId === "G",
      ),
    ).toBe(true);
  });

  it("warns about floating inputs without failing the graph", () => {
    const circuit: Circuit = {
      nodes: [
        { id: "A", kind: "input" },
        { id: "G", kind: "gate", gate: "AND" },
        { id: "out", kind: "output" },
      ],
      edges: [wire("A", "G", 0), wire("G", "out", 0)],
      inputs: {},
      system: "balanced",
    };
    const result = validateCircuitGraph(circuit);
    expect(result.ok).toBe(true);
    expect(
      result.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "floating-input" &&
          diagnostic.severity === "warning" &&
          diagnostic.nodeId === "G",
      ),
    ).toBe(true);
  });
});

describe("evaluateReferenceCombinational matches simulate exhaustively", () => {
  for (const system of SYSTEMS) {
    it(`${system}: every gate and every input combination`, () => {
      const gates = Object.keys(GATE_ARITY) as GateName[];
      for (const gate of gates) {
        const circuit = gateCircuit(system, gate);
        const ids = inputIdsOf(circuit);
        for (const combo of combinations(system, ids)) {
          const simulated = simulate({ ...circuit, inputs: combo }).values;
          const reference = evaluateReferenceCombinational(circuit, combo);
          expect(reference.order.length, `${system} ${gate}`).toBe(
            circuit.nodes.length,
          );
          for (const node of circuit.nodes) {
            expect(
              reference.values[node.id],
              `${system} ${gate} inputs ${JSON.stringify(combo)} node ${node.id}`,
            ).toBe(simulated[node.id]);
          }
        }
      }
    });
  }
});

describe("verifyCircuitAgainstTruthTable exhaustively checks 3^n combinations", () => {
  for (const system of SYSTEMS) {
    it(`${system}: half-adder passes reference and expected-function checks`, () => {
      const circuit = halfAdder(system);
      const gates = gatesFor(system);
      const expectedFn = (
        inputs: Readonly<Record<string, Trit>>,
      ): Readonly<Record<string, Trit>> => {
        const a = inputs.A ?? 0;
        const b = inputs.B ?? 0;
        const sum = gates.SUM(a, b);
        const carry = gates.CARRY(a, b);
        return { S: sum, C: carry, outS: sum, outC: carry };
      };
      const result = verifyCircuitAgainstTruthTable(circuit, expectedFn);
      expect(result.ok).toBe(true);
      expect(result.diagnostics).toEqual([]);
      expect(result.inputCount).toBe(2);
      expect(result.checked).toBe(9);
    });
  }

  it("reports an exact mismatch against the expected function", () => {
    const circuit = halfAdder("balanced");
    const expectedFn = (): Readonly<Record<string, Trit>> => ({
      outS: 0,
      outC: 0,
    });
    const result = verifyCircuitAgainstTruthTable(circuit, expectedFn);
    expect(result.ok).toBe(false);
    const mismatch = result.diagnostics.find(
      (diagnostic) => diagnostic.code === "expected-mismatch",
    );
    expect(mismatch).toBeDefined();
    expect(mismatch?.nodeId).toBe("outS");
    expect(mismatch?.message).toContain("expected 0");
  });

  it("enforces the default input cap for 6 inputs", () => {
    const result = verifyCircuitAgainstTruthTable(
      sixInputIdentity(),
      identityExpected,
    );
    expect(result.ok).toBe(false);
    expect(result.inputCount).toBe(6);
    expect(result.checked).toBe(0);
    expect(
      result.diagnostics.some(
        (diagnostic) => diagnostic.code === "input-cap-exceeded",
      ),
    ).toBe(true);
  });

  it("allows a configurable cap above the number of inputs", () => {
    const result = verifyCircuitAgainstTruthTable(
      sixInputIdentity(),
      identityExpected,
      { maxInputs: 6 },
    );
    expect(result.ok).toBe(true);
    expect(result.diagnostics).toEqual([]);
    expect(result.inputCount).toBe(6);
    expect(result.checked).toBe(729);
  });

  it("rejects an unsafe or invalid configured cap", () => {
    const circuit = halfAdder("balanced");
    const expectedFn = (): Readonly<Record<string, Trit>> => ({});
    const negative = verifyCircuitAgainstTruthTable(circuit, expectedFn, -1);
    expect(negative.ok).toBe(false);
    expect(negative.diagnostics[0].code).toBe("invalid-input-cap");
    const oversized = verifyCircuitAgainstTruthTable(circuit, expectedFn, 99);
    expect(oversized.ok).toBe(false);
    expect(oversized.diagnostics[0].code).toBe("invalid-input-cap");
  });
});
