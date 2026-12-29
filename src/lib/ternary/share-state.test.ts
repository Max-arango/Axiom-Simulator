import { describe, expect, it } from "vitest";
import { decodeTernaryHash } from "./share-state";
import type { Circuit } from "./circuit";

function encode(data: unknown): string {
  const json = JSON.stringify({ v: 1, lab: "ternary", data });
  return "v1b." + Buffer.from(json, "utf8").toString("base64url");
}

const halfAdder: Circuit = {
  system: "balanced",
  inputs: { n1: 1, n2: -1 },
  nodes: [
    { id: "n1", kind: "input", label: "A" },
    { id: "n2", kind: "input", label: "B" },
    { id: "n3", kind: "gate", gate: "SUM" },
    { id: "n4", kind: "output", label: "S" },
  ],
  edges: [
    { from: "n1", to: "n3", port: 0 },
    { from: "n2", to: "n3", port: 1 },
    { from: "n3", to: "n4", port: 0 },
  ],
};

const selfLoop: Circuit = {
  system: "balanced",
  inputs: {},
  nodes: [
    { id: "g1", kind: "gate", gate: "NOT" },
    { id: "o1", kind: "output", label: "Y" },
  ],
  edges: [
    { from: "g1", to: "g1", port: 0 },
    { from: "g1", to: "o1", port: 0 },
  ],
};

const outputCycle: Circuit = {
  system: "balanced",
  inputs: { a: 0 },
  nodes: [
    { id: "a", kind: "input", label: "A" },
    { id: "g1", kind: "gate", gate: "AND" },
    { id: "o1", kind: "output", label: "Y" },
  ],
  edges: [
    { from: "a", to: "g1", port: 0 },
    { from: "o1", to: "g1", port: 1 },
    { from: "g1", to: "o1", port: 0 },
  ],
};

describe("ternary share-link decoding", () => {
  it("returns null when the hash has no share fragment", () => {
    expect(decodeTernaryHash("")).toBeNull();
    expect(decodeTernaryHash("#other=1")).toBeNull();
  });

  it("loads a valid shared circuit", () => {
    const state = decodeTernaryHash("#s=" + encode({ version: 1, circuit: halfAdder }));
    expect(state?.notice).toEqual({ kind: "loaded" });
    expect(state?.module).toBe("circuits");
    expect(state?.initialCircuit?.nodes).toHaveLength(4);
  });

  it("reports an empty share link with a code instead of raw text", () => {
    expect(decodeTernaryHash("#s=")?.notice).toEqual({ kind: "invalid-link", reason: "empty" });
  });

  it("never exposes validator JSON for schema failures", () => {
    for (const data of [[1], "x", null, undefined]) {
      const state = decodeTernaryHash("#s=" + encode(data));
      expect(state?.notice).toEqual({ kind: "invalid-link", reason: "unreadable" });
      expect(state?.initialCircuit).toBeUndefined();
    }
    expect(decodeTernaryHash("#s=v1b.@@@")?.notice).toEqual({
      kind: "invalid-link",
      reason: "unreadable",
    });
  });

  it("reports payloads that are not circuits", () => {
    const state = decodeTernaryHash("#s=" + encode({ version: 1, circuit: [1, 2] }));
    expect(state?.notice).toEqual({ kind: "invalid-circuit" });
  });

  it("loads cyclic shared circuits with a cycle warning", () => {
    for (const circuit of [selfLoop, outputCycle]) {
      const state = decodeTernaryHash("#s=" + encode({ version: 1, circuit }));
      expect(state?.notice).toEqual({ kind: "loaded-with-cycle" });
      expect(state?.initialCircuit).toBeDefined();
    }
  });

  it("warns when a shared circuit has other validation errors", () => {
    const unwired: Circuit = { ...halfAdder, edges: halfAdder.edges.slice(1) };
    const state = decodeTernaryHash("#s=" + encode({ version: 1, circuit: unwired }));
    expect(state?.notice).toEqual({ kind: "loaded-invalid" });
  });
});
