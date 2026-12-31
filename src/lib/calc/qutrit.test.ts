import { describe, expect, it } from "vitest";
import {
  QutritCircuitDocumentSchema,
  parseCircuitDocument,
  serializeCircuit,
  type QutritCircuitDocument,
} from "@/lib/qutrit";
import { decodeSharePayload, readShareFragment } from "@/lib/share-url";
import { CALC_LIMITS } from "./types";
import type { CalcFailure, CalcResult, CalcStep, CalcSuccess } from "./types";
import { solveQutrit } from "./qutrit";

function expectOk(result: CalcResult | null): CalcSuccess {
  expect(result).not.toBeNull();
  if (result === null) throw new Error("expected a qutrit result");
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(`expected ok, got ${result.code}`);
  return result;
}

function expectFail(result: CalcResult | null): CalcFailure {
  expect(result).not.toBeNull();
  if (result === null) throw new Error("expected a qutrit result");
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error("expected a failure");
  return result;
}

function expectBilingualError(err: CalcFailure): void {
  expect(err.error.en.length).toBeGreaterThan(0);
  expect(err.error.es.length).toBeGreaterThan(0);
  expect(err.error.en).not.toBe(err.error.es);
}

function expectBilingualSteps(steps: readonly CalcStep[]): void {
  expect(steps.length).toBeGreaterThan(0);
  for (const step of steps) {
    expect(step.title.en.length).toBeGreaterThan(0);
    expect(step.title.es.length).toBeGreaterThan(0);
    expect(step.title.en).not.toBe(step.title.es);
    if (step.detail) {
      expect(step.detail.en.length).toBeGreaterThan(0);
      expect(step.detail.es.length).toBeGreaterThan(0);
    }
  }
}

function decodeLabDoc(success: CalcSuccess): QutritCircuitDocument {
  const lab = success.lab;
  expect(lab).toBeDefined();
  if (!lab) throw new Error("missing lab link");
  expect(lab.lab).toBe("qutrit");
  expect(lab.href.startsWith("/qutrit#s=")).toBe(true);
  const url = new URL(lab.href, "https://calc.test");
  const fragment = readShareFragment(url.hash);
  expect(fragment).not.toBeNull();
  const decoded = decodeSharePayload(fragment ?? "", {
    lab: "qutrit",
    schema: QutritCircuitDocumentSchema,
  });
  expect(decoded.ok).toBe(true);
  if (!decoded.ok) throw new Error(decoded.error);
  const parsed = parseCircuitDocument(serializeCircuit(decoded.data));
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) throw new Error(parsed.error);
  expect(parsed.document).toEqual(decoded.data);
  return decoded.data;
}

describe("solveQutrit detection", () => {
  it("returns null for non-qutrit domains", () => {
    const queries = [
      "",
      "   ",
      "2 + 3 * 4",
      "(1/3) + 1/6",
      "solve x^2 - 5x + 6 = 0",
      "3 to ternary",
      "1T0 + 11",
      "MIN(1, T)",
      "truth table consensus",
      "55 to t9",
      "decode t9 000000+0-",
      "LDI R1, 10",
      "ADD R1, R2, R3",
      "asm: LDI R1, 10; HALT",
      "x^3 - 2x + 1",
    ];
    for (const query of queries) {
      expect(solveQutrit(query)).toBeNull();
    }
  });

  it("accepts a bare qutrit gate with default |0>", () => {
    const result = expectOk(solveQutrit("H3"));
    expect(result.domain).toBe("qutrit");
    expect(result.result.en).toContain("1/√3");
    expect(result.result.en).toContain("|0⟩");
  });

  it("never throws on malformed input", () => {
    const messy = [
      "H3(",
      "H3|",
      "H3|0",
      "H3|abc>",
      "H3|00>|1>",
      "CSUM(q0)",
      "CSUM(q0,q0) |00>",
      "CSUM|00>",
      "H3(q9)|0>",
      "R01(1/0)|0>",
      "R01()|0>",
      "P1(pi/2, q0, extra)|0>",
      "normalize",
      "normalize ()",
      "normalize (1, 1, 1",
      "normalize (1, 1, 1) extra",
      "normalize (1, 2)",
      "normalize (1, x, 0)",
      "normalize (0, 0, 0)",
      "probabilities of",
      "amplitudes of",
      "circuit:",
      "circuit: ???",
      "|>",
      "|3>",
      "|0000>",
      "Z3 H3 |+>",
    ];
    for (const query of messy) {
      expect(() => solveQutrit(query)).not.toThrow();
      const result = solveQutrit(query);
      expect(result === null || typeof result.ok === "boolean").toBe(true);
    }
  });
});

describe("solveQutrit single-qutrit circuits", () => {
  it("computes H3|0> with symbolics, probabilities, norm, steps and latex", () => {
    const result = expectOk(solveQutrit("H3|0>"));
    expect(result.domain).toBe("qutrit");
    expect(result.query).toBe("H3|0>");
    expect(result.interpretation.en.startsWith("Interpreted as: ")).toBe(true);
    expect(result.interpretation.es.startsWith("Interpretado como: ")).toBe(true);
    expect(result.interpretation.en).toContain("right-to-left");
    expect(result.interpretation.es).toContain("derecha a izquierda");
    expect(result.result.en).toContain("1/√3");
    expect(result.result.en).toContain("|0⟩");
    expect(result.result.en).toContain("|1⟩");
    expect(result.result.en).toContain("|2⟩");
    expect(result.result.en).toContain("0.57735");
    expect(result.result.en).toContain("Numeric amplitudes:");
    expect(result.result.es).toContain("Amplitudes numéricas:");
    expect(result.result.en).toContain("Norm: 1");
    expect(result.result.es).toContain("Norma: 1");
    expect(result.latex).toContain("\\frac{1}{\\sqrt{3}}");
    expect(result.latex).toContain("|0\\rangle");
    expect(result.latex).toContain("|1\\rangle");
    expect(result.latex).toContain("|2\\rangle");

    expect(result.table).toBeDefined();
    const table = result.table;
    if (!table) throw new Error("missing table");
    expect(table.rows).toHaveLength(3);
    expect(table.rows[0][0]).toBe("|0⟩");
    expect(table.rows[0][1]).toContain("1/√3");
    expect(table.rows[0][1]).toContain("0.57735");
    expect(table.rows[0][2]).toBe("0.333333");
    expect(table.rows[1][2]).toBe("0.333333");
    expect(table.rows[2][2]).toBe("0.333333");
    expect(table.caption?.en).toContain("amplitudes");
    expect(table.caption?.es).toContain("Amplitudes");
    expect(table.headers.every((h) => h.en.length > 0 && h.es.length > 0)).toBe(true);

    expectBilingualSteps(result.steps);
    expect(result.steps.some((s) => s.title.en === "Initial state")).toBe(true);
    expect(result.steps.some((s) => s.title.es === "Estado inicial")).toBe(true);
    expect(result.steps.some((s) => s.title.en === "Apply H3 to q0")).toBe(true);
    expect(result.steps.some((s) => s.title.es === "Aplicar H3 a q0")).toBe(true);
    expect(result.steps.some((s) => s.title.en === "Norm check")).toBe(true);

    const doc = decodeLabDoc(result);
    expect(doc.schemaVersion).toBe(1);
    expect(doc.mode).toBe(1);
    expect(doc.initial).toBe(0);
    expect(doc.initialQutrits).toEqual(["0"]);
    expect(doc.steps).toEqual([{ kind: "single", gate: "H3", target: 0 }]);
    expect(doc.noise).toBeUndefined();
    expect(doc.createdAt).toBeUndefined();
  });

  it("accepts whitespace and is deterministic", () => {
    const spaced = expectOk(solveQutrit("H3 |0>"));
    const compact = expectOk(solveQutrit("H3|0>"));
    expect(spaced.result).toEqual(compact.result);
    expect(spaced.latex).toBe(compact.latex);
    expect(spaced.lab?.href).toBe(compact.lab?.href);
    expect(solveQutrit("H3 |0>")).toEqual(solveQutrit("H3 |0>"));
  });

  it("computes X3|1> = |2>", () => {
    const result = expectOk(solveQutrit("X3|1>"));
    expect(result.result.en).toContain("|2⟩");
    expect(result.result.en).not.toContain("|0⟩");
    expect(result.latex).toBe("|2\\rangle");
    expect(result.table?.rows).toHaveLength(3);
    expect(result.table?.rows[2][2]).toBe("1");
    expect(result.table?.rows[0][2]).toBe("0");
    expect(result.table?.rows[1][2]).toBe("0");
    const doc = decodeLabDoc(result);
    expect(doc.initial).toBe(1);
    expect(doc.initialQutrits).toEqual(["1"]);
    expect(doc.steps).toEqual([{ kind: "single", gate: "X3", target: 0 }]);
  });

  it("applies Z3 H3 right-to-left in math order and exposes omega symbols", () => {
    const result = expectOk(solveQutrit("Z3 H3 |0>"));
    expect(result.result.en).toContain("ω/√3");
    expect(result.result.en).toContain("ω²/√3");
    expect(result.latex).toContain("\\omega");
    expect(result.latex).toContain("\\omega^{2}");
    const doc = decodeLabDoc(result);
    expect(doc.steps).toEqual([
      { kind: "single", gate: "H3", target: 0 },
      { kind: "single", gate: "Z3", target: 0 },
    ]);
    const circuit = parseCircuitDocument(serializeCircuit(doc));
    expect(circuit.ok).toBe(true);
  });

  it("applies gates left-to-right with the circuit prefix", () => {
    const result = expectOk(solveQutrit("circuit: Z3 H3 |0>"));
    expect(result.interpretation.en).toContain("left-to-right");
    expect(result.interpretation.es).toContain("izquierda a derecha");
    expect(result.result.en).toContain("1/√3");
    const doc = decodeLabDoc(result);
    expect(doc.steps).toEqual([
      { kind: "single", gate: "Z3", target: 0 },
      { kind: "single", gate: "H3", target: 0 },
    ]);

    const mathOrder = expectOk(solveQutrit("Z3 H3 |0>"));
    const circuitOrder = expectOk(solveQutrit("circuit: H3 Z3 |0>"));
    expect(circuitOrder.result.en).toContain("ω/√3");
    expect(mathOrder.result.en).toContain("ω/√3");
    const circuitDoc = decodeLabDoc(circuitOrder);
    expect(circuitDoc.steps).toEqual([
      { kind: "single", gate: "H3", target: 0 },
      { kind: "single", gate: "Z3", target: 0 },
    ]);
  });

  it("composes repeated H3 gates (H3^2 swaps |1> and |2>)", () => {
    const fromZero = expectOk(solveQutrit("H3 H3 |0>"));
    expect(fromZero.result.en).toContain("|0⟩");
    expect(fromZero.result.en).not.toContain("ω");
    const fromOne = expectOk(solveQutrit("H3 H3 |1>"));
    expect(fromOne.result.en).toContain("|2⟩");
    expect(fromOne.latex).toBe("|2\\rangle");
  });

  it("supports the |+> initial state", () => {
    const result = expectOk(solveQutrit("Z3|+>"));
    expect(result.result.en).toContain("ω");
    expect(result.table?.rows[0][2]).toBe("0.333333");
    const doc = decodeLabDoc(result);
    expect(doc.initial).toBe(0);
    expect(doc.initialQutrits).toEqual(["+"]);
    expect(doc.steps).toEqual([{ kind: "single", gate: "Z3", target: 0 }]);
  });

  it("supports the full single-qutrit gate set", () => {
    const checks: readonly [string, string][] = [
      ["I3|1>", "|1⟩"],
      ["X3_DAG|0>", "|2⟩"],
      ["Z3_DAG|1>", "ω²"],
      ["H3_DAG|0>", "1/√3"],
      ["SWAP01|1>", "|0⟩"],
      ["SWAP12|1>", "|2⟩"],
      ["SWAP02|0>", "|2⟩"],
    ];
    for (const [query, expected] of checks) {
      const result = expectOk(solveQutrit(query));
      expect(result.result.en).toContain(expected);
      expect(result.lab?.href.startsWith("/qutrit#s=")).toBe(true);
    }
  });
});

describe("solveQutrit parametric gates", () => {
  it("applies R01(pi/2)|0> = |1>", () => {
    const result = expectOk(solveQutrit("R01(pi/2)|0>"));
    expect(result.result.en).toContain("|1⟩");
    expect(result.result.en).not.toContain("ω");
    expect(result.latex).toBe("|1\\rangle");
    expect(result.table?.rows[1][2]).toBe("1");
    const doc = decodeLabDoc(result);
    expect(doc.steps).toHaveLength(1);
    const step = doc.steps[0];
    expect(step.kind).toBe("single");
    if (step.kind !== "single") throw new Error("expected single step");
    expect(step.gate).toBe("R01");
    expect(step.target).toBe(0);
    expect(step.theta).toBeDefined();
    expect(step.theta ?? 0).toBeCloseTo(Math.PI / 2, 10);
  });

  it("applies P1(pi/2)|1> = i|1>", () => {
    const result = expectOk(solveQutrit("P1(pi/2)|1>"));
    expect(result.result.en).toContain("i|1⟩");
    expect(result.latex).toContain("i|1\\rangle");
    expect(result.table?.rows[1][1]).toContain("i");
    const doc = decodeLabDoc(result);
    const step = doc.steps[0];
    expect(step.kind).toBe("single");
    if (step.kind !== "single") throw new Error("expected single step");
    expect(step.gate).toBe("P1");
    expect(step.phi).toBeDefined();
    expect(step.phi ?? 0).toBeCloseTo(Math.PI / 2, 10);
  });

  it("accepts target qutrit on a parametric gate", () => {
    const result = expectOk(solveQutrit("P1(q1, pi/2)|01>"));
    expect(result.result.en).toContain("|01⟩");
    expect(result.result.en).toContain("i");
    const doc = decodeLabDoc(result);
    expect(doc.mode).toBe(2);
    const step = doc.steps[0];
    expect(step.kind).toBe("single");
    if (step.kind !== "single") throw new Error("expected single step");
    expect(step.target).toBe(1);
    expect(step.phi ?? 0).toBeCloseTo(Math.PI / 2, 10);
  });

  it("defaults missing parametric angles to 0", () => {
    const bare = expectOk(solveQutrit("R01|0>"));
    expect(bare.result.en).toContain("|0⟩");
    const zero = expectOk(solveQutrit("R01(0)|0>"));
    expect(zero.result.en).toContain("|0⟩");
    const doc = decodeLabDoc(bare);
    expect(doc.steps).toEqual([{ kind: "single", gate: "R01", target: 0, theta: 0 }]);
  });
});

describe("solveQutrit multi-qutrit circuits", () => {
  it("builds the generalized Bell state with H3 and CSUM", () => {
    const result = expectOk(solveQutrit("H3(q0); CSUM(q0,q1) |00>"));
    expect(result.result.en).toContain("|00⟩");
    expect(result.result.en).toContain("|11⟩");
    expect(result.result.en).toContain("|22⟩");
    expect(result.latex).toContain("|00\\rangle");
    expect(result.latex).toContain("|11\\rangle");
    expect(result.latex).toContain("|22\\rangle");
    expect(result.interpretation.en).toContain("2 qutrits");
    expect(result.interpretation.en).toContain("2 gates");
    expect(result.table?.rows).toHaveLength(9);
    expect(result.table?.rows[0][2]).toBe("0.333333");
    expect(result.table?.rows[4][2]).toBe("0.333333");
    expect(result.table?.rows[8][2]).toBe("0.333333");
    expect(result.table?.rows[1][2]).toBe("0");
    const doc = decodeLabDoc(result);
    expect(doc.mode).toBe(2);
    expect(doc.initialQutrits).toEqual(["0", "0"]);
    expect(doc.steps).toEqual([
      { kind: "single", gate: "H3", target: 0 },
      { kind: "two", gate: "CSUM", control: 0, target: 1 },
    ]);
  });

  it("builds a 3-qutrit GHZ state", () => {
    const result = expectOk(
      solveQutrit("H3(q0); CSUM(q0,q1); CSUM(q1,q2) |000>"),
    );
    expect(result.table?.rows).toHaveLength(27);
    expect(result.latex).toContain("|000\\rangle");
    expect(result.latex).toContain("|111\\rangle");
    expect(result.latex).toContain("|222\\rangle");
    expect(result.interpretation.en).toContain("3 qutrits");
    expect(result.interpretation.en).toContain("3 gates");
    const doc = decodeLabDoc(result);
    expect(doc.mode).toBe(3);
    expect(doc.initialQutrits).toEqual(["0", "0", "0"]);
    expect(doc.steps).toHaveLength(3);
  });

  it("implements CSUM, CSUM_DAG, CZ3 and SWAP3", () => {
    const csum = expectOk(solveQutrit("CSUM(q0,q1) |10>"));
    expect(csum.result.en).toContain("|11⟩");

    const csumDag = expectOk(solveQutrit("CSUM_DAG(q0,q1) |10>"));
    expect(csumDag.result.en).toContain("|12⟩");

    const cz3 = expectOk(solveQutrit("CZ3(q0,q1) |11>"));
    expect(cz3.result.en).toContain("ω|11⟩");
    expect(cz3.latex).toContain("\\omega|11\\rangle");

    const swap = expectOk(solveQutrit("SWAP3(q0,q1) |12>"));
    expect(swap.result.en).toContain("|21⟩");
  });

  it("defaults to |00> for two-qutrit gates without a ket", () => {
    const result = expectOk(solveQutrit("CSUM(q0,q1)"));
    expect(result.result.en).toContain("|00⟩");
    const doc = decodeLabDoc(result);
    expect(doc.mode).toBe(2);
    expect(doc.initialQutrits).toEqual(["0", "0"]);
  });

  it("handles an explicit multi-qutrit basis ket", () => {
    const result = expectOk(solveQutrit("X3(q0) |10>"));
    expect(result.result.en).toContain("|20⟩");
    const doc = decodeLabDoc(result);
    expect(doc.mode).toBe(2);
    expect(doc.initialQutrits).toEqual(["1", "0"]);
    expect(doc.initial).toBe(0);
  });
});

describe("solveQutrit normalization and tuple queries", () => {
  it("normalizes (1, 1, 1) with steps and a lab link", () => {
    const result = expectOk(solveQutrit("normalize (1, 1, 1)"));
    expect(result.interpretation.en).toContain("normalize");
    expect(result.interpretation.es).toContain("normalizar");
    expect(result.result.en).toContain("1/√3");
    expect(result.latex).toContain("\\frac{1}{\\sqrt{3}}");
    expect(result.table?.rows).toHaveLength(3);
    expect(result.table?.rows[0][2]).toBe("0.333333");
    expectBilingualSteps(result.steps);
    expect(result.steps.some((s) => s.title.en === "Compute squared norm")).toBe(true);
    expect(result.steps.some((s) => s.title.es === "Normalizar")).toBe(true);
    expect(result.steps.some((s) => s.title.en === "Norm check")).toBe(true);
    const doc = decodeLabDoc(result);
    expect(doc.mode).toBe(1);
    expect(doc.initialQutrits).toEqual(["+"]);
    expect(doc.steps).toEqual([]);
  });

  it("computes probabilities of (1, i, 0)", () => {
    const result = expectOk(solveQutrit("probabilities of (1, i, 0)"));
    expect(result.interpretation.en).toContain("probabilities");
    expect(result.interpretation.es).toContain("probabilidades");
    expect(result.result.en).toContain("P(|0⟩) = 0.5");
    expect(result.result.en).toContain("P(|1⟩) = 0.5");
    expect(result.result.en).toContain("P(|2⟩) = 0");
    expect(result.table?.rows).toHaveLength(3);
    expect(result.table?.rows[0][1]).toContain("1/√2");
    expect(result.table?.rows[1][1]).toContain("i/√2");
    expect(result.table?.rows[1][1]).toContain("0.707107i");
    expect(result.table?.rows[2][1]).toBe("0");
    expect(result.table?.rows[0][2]).toBe("0.5");
    expect(result.table?.rows[1][2]).toBe("0.5");
    expect(result.latex).toContain("\\frac{i}{\\sqrt{2}}");
    expect(result.steps.some((s) => s.title.en === "Probabilities")).toBe(true);
    expect(result.lab?.href).toBe("/qutrit");
  });

  it("handles amplitudes H3|0> like the circuit query", () => {
    const result = expectOk(solveQutrit("amplitudes H3|0>"));
    expect(result.result.en).toContain("1/√3");
    expect(result.latex).toContain("|0\\rangle");
    const doc = decodeLabDoc(result);
    expect(doc.steps).toEqual([{ kind: "single", gate: "H3", target: 0 }]);
  });

  it("handles Spanish normalization keywords and tuple expressions", () => {
    const result = expectOk(solveQutrit("normalizar (1, 2, 0)"));
    expect(result.interpretation.es.startsWith("Interpretado como: ")).toBe(true);
    expect(result.table?.rows[0][2]).toBe("0.2");
    expect(result.table?.rows[1][2]).toBe("0.8");
    expect(result.table?.rows[2][2]).toBe("0");

    const radicals = expectOk(solveQutrit("normalize (1/2, sqrt(3)/2, 0)"));
    expect(radicals.table?.rows[1][1]).toContain("√3/2");
    expect(radicals.latex).toContain("\\frac{\\sqrt{3}}{2}");
  });

  it("reports translated errors for invalid tuples", () => {
    const tooFew = expectFail(solveQutrit("normalize (1, 2)"));
    expect(tooFew.code).toBe("domain");
    expect(tooFew.error.en).toContain("exactly 3");
    expect(tooFew.error.es).toContain("exactamente 3");
    expectBilingualError(tooFew);

    const badAmp = expectFail(solveQutrit("normalize (1, x, 0)"));
    expect(badAmp.code).toBe("syntax");
    expect(badAmp.error.en).toContain("Invalid amplitude");
    expect(badAmp.error.es).toContain("amplitud");
    expectBilingualError(badAmp);

    const zero = expectFail(solveQutrit("normalize (0, 0, 0)"));
    expect(zero.code).toBe("domain");
    expect(zero.error.en).toContain("all zeros");
    expect(zero.error.es).toContain("ceros");
    expectBilingualError(zero);

    const trailing = expectFail(solveQutrit("normalize (1, 1, 1) extra"));
    expect(trailing.error.en).toContain("Unexpected text");
    expect(trailing.error.es).toContain("Texto inesperado");
    expectBilingualError(trailing);

    const missing = expectFail(solveQutrit("normalize"));
    expect(missing.error.en).toContain("Provide");
    expect(missing.error.es).toContain("Proporciona");
    expectBilingualError(missing);
  });
});

describe("solveQutrit errors and limits", () => {
  it("translates unknown gates", () => {
    const err = expectFail(solveQutrit("Q3|0>"));
    expect(err.code).toBe("syntax");
    expect(err.error.en).toContain("Unknown qutrit gate");
    expect(err.error.en).toContain("Q3");
    expect(err.error.es).toContain("Compuerta qutrit desconocida");
    expectBilingualError(err);
  });

  it("rejects out-of-range qutrit indices with translated limit errors", () => {
    const err = expectFail(solveQutrit("H3(q3)|0>"));
    expect(err.code).toBe("limit");
    expect(err.error.en).toContain("0, 1, or 2");
    expect(err.error.es).toContain("0, 1 o 2");
    expectBilingualError(err);
  });

  it("rejects malformed gate calls", () => {
    const tooMany = expectFail(solveQutrit("H3(q0,q1)|0>"));
    expect(tooMany.error.en).toContain("at most one");
    expect(tooMany.error.es).toContain("como máximo un");
    expectBilingualError(tooMany);

    const same = expectFail(solveQutrit("CSUM(q0,q0) |00>"));
    expect(same.error.en).toContain("different qutrits");
    expect(same.error.es).toContain("diferentes");
    expectBilingualError(same);

    const missing = expectFail(solveQutrit("CSUM(q0) |00>"));
    expect(missing.error.en).toContain("requires two qutrit indices");
    expect(missing.error.es).toContain("requiere dos índices");
    expectBilingualError(missing);

    const unclosed = expectFail(solveQutrit("H3("));
    expect(unclosed.error.en).toContain("Unclosed");
    expect(unclosed.error.es).toContain("Falta");
    expectBilingualError(unclosed);
  });

  it("rejects invalid initial states", () => {
    const bad = expectFail(solveQutrit("|3>"));
    expect(bad.code).toBe("syntax");
    expect(bad.error.en).toContain("Invalid initial state");
    expect(bad.error.es).toContain("Estado inicial no válido");
    expectBilingualError(bad);

    const unclosed = expectFail(solveQutrit("H3|0"));
    expect(unclosed.error.en).toContain("Ket must end with");
    expect(unclosed.error.es).toContain("ket debe terminar");
    expectBilingualError(unclosed);
  });

  it("limits qutrit count and gate count", () => {
    const tooManyQutrits = expectFail(solveQutrit("|0000>"));
    expect(tooManyQutrits.code).toBe("limit");
    expect(tooManyQutrits.error.en).toContain("at most 3");
    expect(tooManyQutrits.error.es).toContain("máximo 3");
    expectBilingualError(tooManyQutrits);

    const tooManyGates = expectFail(solveQutrit(`${"H3 ".repeat(513)}|0>`));
    expect(tooManyGates.code).toBe("limit");
    expect(tooManyGates.error.en).toContain("Too many gates");
    expect(tooManyGates.error.es).toContain("Demasiadas compuertas");
    expectBilingualError(tooManyGates);
  });

  it("rejects too-long queries", () => {
    const long = `H3 ${" ".repeat(CALC_LIMITS.maxInputChars)}|0>`;
    const err = expectFail(solveQutrit(long));
    expect(err.code).toBe("too-long");
    expect(err.error.en).toContain("too long");
    expect(err.error.es).toContain("demasiado larga");
    expectBilingualError(err);
  });

  it("translates invalid angle expressions", () => {
    for (const query of ["R01(x)|0>", "P1(1/0)|0>"]) {
      const err = expectFail(solveQutrit(query));
      expect(err.code).toBe("syntax");
      expect(err.error.en).toContain("Invalid angle");
      expect(err.error.es).toContain("ángulo");
      expectBilingualError(err);
    }
  });

  it("caps displayed steps and appends a bilingual truncation notice", () => {
    const result = expectOk(solveQutrit(`${"H3 ".repeat(65)}|0>`));
    expect(result.steps).toHaveLength(CALC_LIMITS.maxSteps);
    const last = result.steps[result.steps.length - 1];
    expect(last.title.en).toBe("Steps truncated");
    expect(last.title.es).toBe("Pasos truncados");
    expectBilingualSteps(result.steps);
  });
});
