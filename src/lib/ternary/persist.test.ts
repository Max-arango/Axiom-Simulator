import { describe, expect, it } from "vitest";
import { simulate, validate, type Circuit } from "./circuit.ts";
import { balancedGates, gatesFor, unbalancedGates, type GateName } from "./gates.ts";
import {
  SystemSwitchBlockedError,
  canRetargetCircuit,
  canonicalCircuit,
  deserializeCircuit,
  isPersistableName,
  nextNodeSerial,
  parseCircuit,
  retargetCircuit,
  serializeCircuit,
  shiftTrit,
} from "./persist.ts";
import { tritValues, type System, type Trit } from "./trit.ts";

function halfAdder(system: System, a: Trit, b: Trit): Circuit {
  return {
    nodes: [
      { id: "A", kind: "input", label: "A" },
      { id: "B", kind: "input", label: "B" },
      { id: "S", kind: "gate", gate: "SUM" },
      { id: "C", kind: "gate", gate: "CARRY" },
      { id: "outS", kind: "output", label: "S" },
      { id: "outC", kind: "output", label: "C" },
    ],
    edges: [
      { from: "A", to: "S", port: 0 },
      { from: "B", to: "S", port: 1 },
      { from: "A", to: "C", port: 0 },
      { from: "B", to: "C", port: 1 },
      { from: "S", to: "outS", port: 0 },
      { from: "C", to: "outC", port: 0 },
    ],
    inputs: { A: a, B: b },
    system,
  };
}

function compareCircuit(system: System, a: Trit, b: Trit): Circuit {
  return {
    nodes: [
      { id: "A", kind: "input", label: "A" },
      { id: "B", kind: "input", label: "B" },
      { id: "cmp", kind: "gate", gate: "COMPARE" },
      { id: "out", kind: "output", label: "cmp" },
    ],
    edges: [
      { from: "A", to: "cmp", port: 0 },
      { from: "B", to: "cmp", port: 1 },
      { from: "cmp", to: "out", port: 0 },
    ],
    inputs: { A: a, B: b },
    system,
  };
}

const LOGIC: GateName[] = ["NOT", "AND", "OR", "NAND", "NOR", "XOR", "XNOR", "MIN", "MAX"];

describe("circuit document round-trip", () => {
  it("serialize → deserialize preserves a valid circuit and its simulation", () => {
    for (const system of ["balanced", "unbalanced"] as const) {
      for (const a of tritValues(system)) {
        for (const b of tritValues(system)) {
          const circuit = halfAdder(system, a, b);
          const parsed = deserializeCircuit(serializeCircuit(circuit));
          expect(parsed.ok).toBe(true);
          if (!parsed.ok) continue;
          expect(parsed.circuit).toEqual(canonicalCircuit(circuit));
          expect(simulate(parsed.circuit).values).toEqual(simulate(circuit).values);
          expect(validate(parsed.circuit).ok).toBe(true);
        }
      }
    }
  });

  it("is idempotent and accepts the historical unversioned object", () => {
    const circuit = halfAdder("balanced", 1, -1);
    const once = deserializeCircuit(serializeCircuit(circuit));
    expect(once.ok).toBe(true);
    if (!once.ok) return;
    const twice = deserializeCircuit(serializeCircuit(once.circuit));
    expect(twice).toEqual(once);

    const legacy = JSON.stringify(circuit);
    const fromLegacy = parseCircuit(legacy);
    expect(fromLegacy.ok).toBe(true);
    if (!fromLegacy.ok) return;
    expect(fromLegacy.circuit).toEqual(canonicalCircuit(circuit));
  });

  it("round-trips a half-wired circuit the editor is allowed to save", () => {
    const wip: Circuit = {
      system: "balanced",
      nodes: [
        { id: "A", kind: "input" },
        { id: "g", kind: "gate", gate: "NOT" },
      ],
      edges: [],
      inputs: { A: 0 },
    };
    expect(validate(wip).ok).toBe(false);
    const parsed = deserializeCircuit(serializeCircuit(wip));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.circuit).toEqual(canonicalCircuit(wip));
  });

  it("normalizes -0 to 0 so a signed zero cannot break trit equality", () => {
    const circuit = halfAdder("balanced", 0, 1);
    const negZero = -0;
    circuit.inputs.A = Object.is(negZero, -0) ? negZero : 0;
    const parsed = deserializeCircuit(serializeCircuit(circuit));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(Object.is(parsed.circuit.inputs.A, -0)).toBe(false);
    expect(parsed.circuit.inputs.A).toBe(0);
  });
});

describe("malformed payloads", () => {
  const circuit = halfAdder("unbalanced", 2, 1);

  function rejects(payload: unknown, pattern: RegExp) {
    const parsed = parseCircuit(payload);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.errors.some((e) => pattern.test(e))).toBe(true);
  }

  it("refuses invalid JSON, non-objects, and an unknown schema version", () => {
    const badJson = deserializeCircuit("{");
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) expect(badJson.errors[0]).toMatch(/invalid JSON/);
    rejects(null, /JSON object/);
    rejects([], /JSON object/);
    rejects(4, /JSON object/);
    rejects({ version: 2, circuit }, /unsupported circuit schema version/);
    rejects({ version: 1 }, /JSON object/);
  });

  it("refuses an unknown system, an unknown gate, and an illegal trit", () => {
    rejects({ ...circuit, system: "nope" }, /unknown system/);
    const nodes = circuit.nodes.map((node) =>
      node.kind === "gate" && node.gate === "SUM" ? { ...node, gate: "DROP" } : node,
    );
    rejects({ ...circuit, nodes }, /unknown gate/);
    rejects({ ...circuit, inputs: { A: 1.5, B: 1 } }, /illegal/);
    rejects({ ...circuit, inputs: { A: -1, B: 1 } }, /illegal/);
    rejects({ ...circuit, inputs: { A: Number.NaN, B: 1 } }, /illegal/);
    rejects({ ...circuit, inputs: { A: 2, ghost: 1 } }, /unknown input/);
  });

  it("refuses broken edges, duplicate ids, and over-cap documents", () => {
    rejects({ ...circuit, edges: [{ from: "A", to: "S", port: "0" }] }, /illegal port/);
    rejects({ ...circuit, edges: [{ from: "A", to: "missing", port: 0 }] }, /unknown target/);
    rejects({ ...circuit, edges: [{ from: "nope", to: "S", port: 0 }] }, /unknown source/);
    const dup = {
      ...circuit,
      nodes: [circuit.nodes[0], circuit.nodes[0], ...circuit.nodes.slice(1)],
    };
    rejects(dup, /duplicate node id/);
    const nodes = Array.from({ length: 101 }, (_, i) => ({ id: `n${i + 1}`, kind: "input" }));
    rejects({ system: "balanced", nodes, edges: [], inputs: {} }, /too many nodes/);
  });

  it("does not adopt prototype keys as node ids or input names", () => {
    rejects(
      {
        system: "balanced",
        nodes: [{ id: "__proto__", kind: "input" }],
        edges: [],
        inputs: {},
      },
      /illegal id/,
    );
    rejects(
      {
        system: "balanced",
        nodes: [{ id: "A", kind: "input" }],
        edges: [],
        inputs: { A: 0, constructor: 1 },
      },
      /not allowed/,
    );
  });

  it("refuses a non-object node and a gate stuffed onto an input", () => {
    rejects({ ...circuit, nodes: [null, ...circuit.nodes.slice(1)] }, /must be an object/);
    const nodes = circuit.nodes.map((node) =>
      node.kind === "input" && node.id === "A" ? { ...node, gate: "NOT" } : node,
    );
    rejects({ ...circuit, nodes }, /carries a gate/);
  });
});

describe("system retarget", () => {
  it("conjugates every legal trit and is an involution", () => {
    for (const trit of tritValues("balanced")) {
      const shifted = shiftTrit(trit, "unbalanced");
      expect(shifted).toBe(trit + 1);
      expect(shiftTrit(shifted, "balanced")).toBe(trit);
    }
  });

  it("refuses a trit that is not in the source alphabet", () => {
    expect(() => shiftTrit(2, "unbalanced")).toThrow(/cannot retarget/);
    expect(() => shiftTrit(-1, "balanced")).toThrow(/cannot retarget/);
  });

  it("logic gates commute with the shift", () => {
    for (const name of LOGIC) {
      const balanced = balancedGates[name];
      const unbalanced = unbalancedGates[name];
      for (const a of tritValues("balanced")) {
        for (const b of tritValues("balanced")) {
          expect(unbalanced(shiftTrit(a, "unbalanced"), shiftTrit(b, "unbalanced"))).toBe(
            shiftTrit(balanced(a, b), "unbalanced"),
          );
        }
      }
    }
  });

  it("retarget keeps a NOT chain's output in the conjugated alphabet", () => {
    const circuit: Circuit = {
      system: "balanced",
      nodes: [
        { id: "A", kind: "input" },
        { id: "n", kind: "gate", gate: "NOT" },
        { id: "out", kind: "output" },
      ],
      edges: [
        { from: "A", to: "n", port: 0 },
        { from: "n", to: "out", port: 0 },
      ],
      inputs: { A: -1 },
    };
    const moved = retargetCircuit(circuit, "unbalanced");
    expect(moved.system).toBe("unbalanced");
    expect(moved.inputs.A).toBe(0);
    expect(simulate(moved).values.out).toBe(gatesFor("unbalanced").NOT(0, 0));
    expect(simulate(moved).values.out).toBe(shiftTrit(simulate(circuit).values.out, "unbalanced"));
    expect(retargetCircuit(moved, "balanced").inputs.A).toBe(-1);
    expect(retargetCircuit(circuit, "balanced")).toBe(circuit);
  });

  it("retargets a COMPARE circuit cleanly and keeps its output in-domain", () => {
    const circuit = compareCircuit("balanced", 1, -1);
    expect(canRetargetCircuit(circuit, "unbalanced")).toBe(true);

    const moved = retargetCircuit(circuit, "unbalanced");
    expect(moved.system).toBe("unbalanced");
    expect(moved.inputs).toEqual({ A: 2, B: 0 });

    const values = simulate(moved).values;
    expect(tritValues("unbalanced")).toContain(values.cmp);
    expect(values.cmp).toBe(shiftTrit(simulate(circuit).values.cmp, "unbalanced"));
    expect(values.out).toBe(values.cmp);
  });

  it("blocks retargeting SUM/CARRY with a typed error", () => {
    const circuit = halfAdder("balanced", 1, 1);
    expect(canRetargetCircuit(circuit, "unbalanced")).toBe(false);
    expect(canRetargetCircuit(circuit, "balanced")).toBe(true);
    expect(retargetCircuit(circuit, "balanced")).toBe(circuit);

    try {
      retargetCircuit(circuit, "unbalanced");
      expect.unreachable("SUM/CARRY retarget should throw");
    } catch (err) {
      expect(err).toBeInstanceOf(SystemSwitchBlockedError);
      if (!(err instanceof SystemSwitchBlockedError)) throw err;
      expect(err.circuitSystem).toBe("balanced");
      expect(err.targetSystem).toBe("unbalanced");
      expect(err.name).toBe("SystemSwitchBlockedError");
      expect(err.message).toMatch(/SUM\/CARRY/);
    }
  });

  it("blocks a CARRY-only circuit even without SUM", () => {
    const carryOnly: Circuit = {
      system: "unbalanced",
      nodes: [
        { id: "A", kind: "input" },
        { id: "B", kind: "input" },
        { id: "C", kind: "gate", gate: "CARRY" },
        { id: "out", kind: "output" },
      ],
      edges: [
        { from: "A", to: "C", port: 0 },
        { from: "B", to: "C", port: 1 },
        { from: "C", to: "out", port: 0 },
      ],
      inputs: { A: 2, B: 2 },
    };
    expect(canRetargetCircuit(carryOnly, "balanced")).toBe(false);
    expect(() => retargetCircuit(carryOnly, "balanced")).toThrow(SystemSwitchBlockedError);
  });
});

describe("names and node serials", () => {
  it("accepts an ordinary save name and rejects blanks, controls, and prototype keys", () => {
    expect(isPersistableName("my-circuit")).toBe(true);
    expect(isPersistableName("A")).toBe(true);
    expect(isPersistableName("")).toBe(false);
    expect(isPersistableName("  ")).toBe(false);
    expect(isPersistableName(" a")).toBe(false);
    expect(isPersistableName("a\nb")).toBe(false);
    expect(isPersistableName("__proto__")).toBe(false);
    expect(isPersistableName("constructor")).toBe(false);
    expect(isPersistableName("x".repeat(65))).toBe(false);
  });

  it("picks the next n-id past the ones already stored", () => {
    expect(nextNodeSerial([{ id: "n1" }, { id: "n6" }])).toBe(7);
    expect(nextNodeSerial([{ id: "A" }, { id: "n10" }])).toBe(11);
    expect(nextNodeSerial([])).toBe(1);
    expect(nextNodeSerial([{ id: "n007" }])).toBe(8);
  });

  it("unknown system does not select the unbalanced table", () => {
    expect(() => gatesFor("nope")).toThrow(/unknown ternary system/);
  });
});
