import { describe, expect, it } from "vitest";
import { gatesFor } from "./gates";
import { tritValues, type System, type Trit } from "./trit";
import type { Circuit } from "./circuit";
import {
  DEFAULT_MAX_EXHAUSTIVE_STEPS,
  assertTraceDomainClosure,
  evaluateLogicalWaveform,
  generateExhaustiveStimulus,
  getStepValues,
  holdStimulus,
  rampStimulus,
  sweepStimulus,
  traceIsDomainClosed,
  type StimulusFrame,
} from "./waveform";

function halfAdder(system: System): Circuit {
  return {
    system,
    inputs: { A: system === "balanced" ? 1 : 2, B: system === "balanced" ? 1 : 2 },
    nodes: [
      { id: "A", kind: "input", label: "A" },
      { id: "B", kind: "input", label: "B" },
      { id: "sum", kind: "gate", gate: "SUM" },
      { id: "carry", kind: "gate", gate: "CARRY" },
      { id: "S", kind: "output", label: "S" },
      { id: "C", kind: "output", label: "C" },
    ],
    edges: [
      { from: "A", to: "sum", port: 0 },
      { from: "B", to: "sum", port: 1 },
      { from: "A", to: "carry", port: 0 },
      { from: "B", to: "carry", port: 1 },
      { from: "sum", to: "S", port: 0 },
      { from: "carry", to: "C", port: 0 },
    ],
  };
}

function comparator(system: System): Circuit {
  return {
    system,
    inputs: { A: 0, B: 0 },
    nodes: [
      { id: "A", kind: "input", label: "A" },
      { id: "B", kind: "input", label: "B" },
      { id: "cmp", kind: "gate", gate: "COMPARE" },
      { id: "out", kind: "output", label: "CMP" },
    ],
    edges: [
      { from: "A", to: "cmp", port: 0 },
      { from: "B", to: "cmp", port: 1 },
      { from: "cmp", to: "out", port: 0 },
    ],
  };
}

function inverter(system: System): Circuit {
  return {
    system,
    inputs: { A: 0 },
    nodes: [
      { id: "A", kind: "input", label: "A" },
      { id: "not", kind: "gate", gate: "NOT" },
      { id: "out", kind: "output", label: "Y" },
    ],
    edges: [
      { from: "A", to: "not", port: 0 },
      { from: "not", to: "out", port: 0 },
    ],
  };
}

function byId(
  trace: ReturnType<typeof evaluateLogicalWaveform>,
): Record<string, readonly Trit[]> {
  return Object.fromEntries(trace.signals.map((s) => [s.signalId, s.values]));
}

const SYSTEMS: System[] = ["balanced", "unbalanced"];

describe("logical waveform evaluation", () => {
  for (const system of SYSTEMS) {
    it(`${system}: exhaustive half-adder sweep matches the gate oracle`, () => {
      const circuit = halfAdder(system);
      const stimulus = generateExhaustiveStimulus(circuit);
      expect(stimulus).toHaveLength(9);

      const trace = evaluateLogicalWaveform(circuit, stimulus);
      expect(trace.system).toBe(system);
      expect(trace.stepCount).toBe(9);
      expect(trace.summary.inputCount).toBe(2);
      expect(trace.summary.gateCount).toBe(2);
      expect(trace.summary.outputCount).toBe(2);
      expect(trace.summary.signalCount).toBe(6);
      expect(trace.summary.levels).toEqual(tritValues(system));

      const values = byId(trace);
      const gates = gatesFor(system);
      stimulus.forEach((frame, step) => {
        expect(values.A[step]).toBe(frame.A);
        expect(values.B[step]).toBe(frame.B);
        expect(values.sum[step]).toBe(gates.SUM(frame.A, frame.B));
        expect(values.carry[step]).toBe(gates.CARRY(frame.A, frame.B));
        expect(values.S[step]).toBe(gates.SUM(frame.A, frame.B));
        expect(values.C[step]).toBe(gates.CARRY(frame.A, frame.B));
      });
    });

    it(`${system}: COMPARE sweep stays inside the system domain`, () => {
      const circuit = comparator(system);
      const trace = evaluateLogicalWaveform(
        circuit,
        generateExhaustiveStimulus(circuit),
      );
      const values = byId(trace);
      const gates = gatesFor(system);
      const stimulus = generateExhaustiveStimulus(circuit);

      stimulus.forEach((frame, step) => {
        expect(values.cmp[step]).toBe(gates.COMPARE(frame.A, frame.B));
        expect(values.out[step]).toBe(gates.COMPARE(frame.A, frame.B));
      });
      expect(traceIsDomainClosed(trace)).toBe(true);
      expect(() => assertTraceDomainClosure(trace)).not.toThrow();
      for (const signal of trace.signals) {
        for (const value of signal.values) {
          expect(tritValues(system)).toContain(value);
        }
      }
    });

    it(`${system}: NOT sweep is the system complement`, () => {
      const circuit = inverter(system);
      const trace = evaluateLogicalWaveform(
        circuit,
        generateExhaustiveStimulus(circuit),
      );
      const values = byId(trace);
      const gates = gatesFor(system);
      const stimulus = generateExhaustiveStimulus(circuit);
      stimulus.forEach((frame, step) => {
        expect(values.not[step]).toBe(gates.NOT(frame.A, 0));
        expect(values.out[step]).toBe(gates.NOT(frame.A, 0));
      });
      expect(traceIsDomainClosed(trace)).toBe(true);
    });
  }

  it("is deterministic and does not mutate the circuit inputs", () => {
    const circuit = comparator("unbalanced");
    const before = JSON.stringify(circuit);
    const stimulus = generateExhaustiveStimulus(circuit);
    const first = evaluateLogicalWaveform(circuit, stimulus);
    const second = evaluateLogicalWaveform(circuit, stimulus);
    expect(first).toEqual(second);
    expect(JSON.stringify(circuit)).toBe(before);
  });

  it("missing frame inputs fall back to the circuit defaults", () => {
    const circuit = halfAdder("balanced"); // A=1, B=1
    const trace = evaluateLogicalWaveform(circuit, [{ A: 0 }]);
    const values = byId(trace);
    expect(values.A[0]).toBe(0);
    expect(values.B[0]).toBe(1);
    expect(values.sum[0]).toBe(gatesFor("balanced").SUM(0, 1));
  });

  it("getStepValues reads one level per signal", () => {
    const circuit = comparator("balanced");
    const trace = evaluateLogicalWaveform(circuit, [
      { A: -1, B: 1 },
      { A: 0, B: 0 },
    ]);
    expect(getStepValues(trace, 0)).toMatchObject({ A: -1, B: 1, out: -1 });
    expect(getStepValues(trace, 1)).toMatchObject({ A: 0, B: 0, out: 0 });
    expect(() => getStepValues(trace, 2)).toThrow(RangeError);
  });
});

describe("stimulus validation", () => {
  it("rejects an empty stimulus", () => {
    expect(() => evaluateLogicalWaveform(comparator("balanced"), [])).toThrow(
      RangeError,
    );
  });

  it("rejects a non-array stimulus", () => {
    expect(() =>
      evaluateLogicalWaveform(
        comparator("balanced"),
        undefined as unknown as StimulusFrame[],
      ),
    ).toThrow(TypeError);
  });

  it("rejects a non-object frame", () => {
    expect(() =>
      evaluateLogicalWaveform(
        comparator("balanced"),
        [null as unknown as StimulusFrame],
      ),
    ).toThrow(TypeError);
  });

  it("rejects trits outside the active system", () => {
    expect(() =>
      evaluateLogicalWaveform(comparator("balanced"), [{ A: 2, B: 0 }]),
    ).toThrow(/not a legal balanced trit/);
    expect(() =>
      evaluateLogicalWaveform(comparator("unbalanced"), [{ A: -1, B: 0 }]),
    ).toThrow(/not a legal unbalanced trit/);
    expect(() =>
      evaluateLogicalWaveform(comparator("balanced"), [
        { A: 0.5, B: 0 } as unknown as StimulusFrame,
      ]),
    ).toThrow(RangeError);
  });

  it("rejects unknown input ids", () => {
    expect(() =>
      evaluateLogicalWaveform(comparator("balanced"), [{ Z: 0 }]),
    ).toThrow(/unknown input/);
  });
});

describe("exhaustive stimulus generation", () => {
  it("enumerates 3^n combinations with the first input fastest", () => {
    const frames = generateExhaustiveStimulus(comparator("balanced"));
    expect(frames).toEqual([
      { A: -1, B: -1 },
      { A: 0, B: -1 },
      { A: 1, B: -1 },
      { A: -1, B: 0 },
      { A: 0, B: 0 },
      { A: 1, B: 0 },
      { A: -1, B: 1 },
      { A: 0, B: 1 },
      { A: 1, B: 1 },
    ]);
  });

  it("respects maxSteps and its default cap", () => {
    expect(generateExhaustiveStimulus(comparator("balanced"), 4)).toHaveLength(4);
    expect(
      generateExhaustiveStimulus(comparator("balanced"), 0),
    ).toHaveLength(0);
    expect(DEFAULT_MAX_EXHAUSTIVE_STEPS).toBeGreaterThan(0);
  });

  it("returns a single empty frame for a circuit with no inputs", () => {
    const empty: Circuit = { system: "balanced", inputs: {}, nodes: [], edges: [] };
    expect(generateExhaustiveStimulus(empty)).toEqual([{}]);
    const trace = evaluateLogicalWaveform(empty, [{}]);
    expect(trace.stepCount).toBe(1);
    expect(trace.signals).toHaveLength(0);
  });
});

describe("preset stimulus builders", () => {
  it("hold repeats the circuit defaults with independent frames", () => {
    const circuit = halfAdder("balanced");
    const frames = holdStimulus(circuit, 4);
    expect(frames).toHaveLength(4);
    for (const frame of frames) expect(frame).toEqual({ A: 1, B: 1 });
    frames[0].A = -1;
    expect(frames[1].A).toBe(1);
  });

  it("ramp walks every input through the logical levels", () => {
    const frames = rampStimulus(comparator("balanced"), 4);
    expect(frames).toEqual([
      { A: -1, B: -1 },
      { A: 0, B: 0 },
      { A: 1, B: 1 },
      { A: -1, B: -1 },
    ]);
  });

  it("sweep moves one input while the others hold", () => {
    const circuit = comparator("unbalanced"); // defaults A=0, B=0
    const frames = sweepStimulus(circuit, "B", 4);
    expect(frames).toEqual([
      { A: 0, B: 0 },
      { A: 0, B: 1 },
      { A: 0, B: 2 },
      { A: 0, B: 0 },
    ]);
    expect(() => sweepStimulus(circuit, "Z", 3)).toThrow(/not an input/);
  });

  it("sweep defaults to the first input node", () => {
    const frames = sweepStimulus(comparator("balanced"), undefined, 3);
    expect(frames.map((f) => f.A)).toEqual([-1, 0, 1]);
    expect(frames.every((f) => f.B === 0)).toBe(true);
  });
});
