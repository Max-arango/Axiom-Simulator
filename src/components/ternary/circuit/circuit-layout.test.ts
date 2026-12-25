import { describe, expect, it } from "vitest";
import type { Circuit } from "@/lib/ternary";
import {
  buildSchematicLayout,
  computeDepths,
  routeWires,
  STUB_LENGTH,
} from "./circuit-layout";
import { halfAdderSeed } from "./circuit-editor";

describe("ternary schematic layout", () => {
  it("assigns IN, t1..tK, OUT columns for the half-adder seed", () => {
    const seed = halfAdderSeed("balanced");
    const layout = buildSchematicLayout(seed);
    expect(layout.columns.map((c) => c.label)).toEqual(["IN", "t1", "OUT"]);
    // Outputs live in OUT, so no empty trailing t-column is emitted.
    expect(layout.columns.every((c) => c.kind !== "gate" || c.nodes.length > 0)).toBe(true);
    expect(layout.nodes.n1.col).toBe(0);
    expect(layout.nodes.n2.col).toBe(0);
    expect(layout.nodes.n3.col).toBe(1);
    expect(layout.nodes.n4.col).toBe(1);
    expect(layout.nodes.n5.col).toBe(2);
    expect(layout.nodes.n6.col).toBe(2);
    expect(layout.columns[0].nodes.map((n) => n.id)).toEqual(["n1", "n2"]);
    expect(layout.columns[1].nodes.map((n) => n.id)).toEqual(["n3", "n4"]);
    expect(layout.columns[2].nodes.map((n) => n.id)).toEqual(["n5", "n6"]);
  });

  it("puts an unwired gate at depth 0 into t1", () => {
    const circuit: Circuit = {
      system: "balanced",
      inputs: {},
      nodes: [{ id: "g1", kind: "gate", gate: "NOT" }],
      edges: [],
    };
    expect(computeDepths(circuit).g1).toBe(0);
    const layout = buildSchematicLayout(circuit);
    expect(layout.columns.map((c) => c.label)).toEqual(["IN", "t1", "OUT"]);
    expect(layout.nodes.g1.col).toBe(1);
  });

  it("always places outputs in the OUT column", () => {
    const circuit: Circuit = {
      system: "balanced",
      inputs: { a: 0 },
      nodes: [
        { id: "a", kind: "input", label: "A" },
        { id: "g", kind: "gate", gate: "NOT" },
        { id: "o", kind: "output", label: "Y" },
      ],
      edges: [
        { from: "a", to: "g", port: 0 },
        { from: "g", to: "o", port: 0 },
      ],
    };
    const layout = buildSchematicLayout(circuit);
    const outColumn = layout.columns[layout.columns.length - 1];
    expect(outColumn.label).toBe("OUT");
    expect(outColumn.nodes.map((n) => n.id)).toEqual(["o"]);
    expect(layout.nodes.o.col).toBe(outColumn.index);
  });

  it("orders rows deterministically by average source row", () => {
    const circuit: Circuit = {
      system: "balanced",
      inputs: { a: 0, b: 0 },
      nodes: [
        { id: "a", kind: "input", label: "A" },
        { id: "b", kind: "input", label: "B" },
        { id: "g1", kind: "gate", gate: "NOT" },
        { id: "g2", kind: "gate", gate: "NOT" },
      ],
      edges: [
        { from: "b", to: "g1", port: 0 },
        { from: "a", to: "g2", port: 0 },
      ],
    };
    const first = buildSchematicLayout(circuit);
    const second = buildSchematicLayout(circuit);
    expect(first).toEqual(second);
    expect(first.nodes.g2.row).toBe(0);
    expect(first.nodes.g1.row).toBe(1);
  });

  it("routes orthogonal wires for the half-adder seed with staggered channels", () => {
    const seed = halfAdderSeed("balanced");
    const layout = buildSchematicLayout(seed);
    const routing = routeWires(layout, seed);
    expect(routing.wires).toHaveLength(6);
    expect(routing.stubs).toHaveLength(0);
    for (const wire of routing.wires) {
      expect(wire.path).toMatch(
        /^M -?\d+ -?\d+ H -?\d+ V -?\d+ H -?\d+$/,
      );
      expect(wire.warning).toBe(false);
    }
    const inputToGateChannels = routing.wires
      .filter((w) => w.from === "n1" || w.from === "n2")
      .map((w) => w.channelX);
    expect(new Set(inputToGateChannels).size).toBe(inputToGateChannels.length);
    expect(routing.junctions.map((j) => j.source).sort()).toEqual([
      "n1",
      "n2",
    ]);
  });

  it("emits dashed stubs for unwired ports", () => {
    const circuit: Circuit = {
      system: "balanced",
      inputs: { a: 0 },
      nodes: [
        { id: "a", kind: "input", label: "A" },
        { id: "g", kind: "gate", gate: "AND" },
        { id: "o", kind: "output", label: "Y" },
      ],
      edges: [],
    };
    const layout = buildSchematicLayout(circuit);
    const routing = routeWires(layout, circuit);
    expect(routing.stubs).toHaveLength(3);
    const gateStubs = routing.stubs.filter((s) => s.to === "g");
    expect(gateStubs.map((s) => s.port).sort()).toEqual([0, 1]);
    for (const stub of routing.stubs) {
      expect(stub.path).toBe(
        `M ${stub.x} ${stub.y} H ${stub.x - STUB_LENGTH}`,
      );
    }
  });

  it("draws cycles without throwing and marks them as warnings", () => {
    const circuit: Circuit = {
      system: "balanced",
      inputs: {},
      nodes: [
        { id: "g1", kind: "gate", gate: "NOT" },
        { id: "g2", kind: "gate", gate: "NOT" },
      ],
      edges: [
        { from: "g1", to: "g2", port: 0 },
        { from: "g2", to: "g1", port: 0 },
      ],
    };
    const layout = buildSchematicLayout(circuit);
    const routing = routeWires(layout, circuit);
    expect(routing.wires).toHaveLength(2);
    expect(routing.wires.every((w) => w.warning)).toBe(true);
    expect(routing.wires.some((w) => w.backward)).toBe(true);
  });

  it("adds a fan-out junction where one source feeds multiple ports", () => {
    const circuit: Circuit = {
      system: "balanced",
      inputs: { a: 0 },
      nodes: [
        { id: "a", kind: "input", label: "A" },
        { id: "g1", kind: "gate", gate: "NOT" },
        { id: "g2", kind: "gate", gate: "NOT" },
      ],
      edges: [
        { from: "a", to: "g1", port: 0 },
        { from: "a", to: "g2", port: 0 },
      ],
    };
    const layout = buildSchematicLayout(circuit);
    const routing = routeWires(layout, circuit);
    expect(routing.wires).toHaveLength(2);
    expect(routing.junctions).toHaveLength(1);
    expect(routing.junctions[0].source).toBe("a");
  });
});
