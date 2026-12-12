import { describe, expect, it } from "vitest";
import { gatesFor } from "./gates";
import { tritValues, type System, type Trit } from "./trit";
import {
  SEQUENTIAL_PRESETS,
  createSequentialRunner,
  memoryAddressWidth,
  tryteRegisterWidth,
  tritMemPortLayout,
  validateSequential,
  type SequentialCircuit,
  type SequentialEdge,
  type SequentialNode,
  type SequentialSignalValue,
  type SequentialState,
} from "./sequential.ts";

const SYSTEMS: readonly System[] = ["balanced", "unbalanced"];

const trueOf = (system: System): Trit => (system === "balanced" ? 1 : 2);
const falseOf = (system: System): Trit => (system === "balanced" ? -1 : 0);

function scalar(value: SequentialSignalValue | undefined): Trit {
  if (typeof value !== "number") {
    throw new Error(`expected a scalar trit, got ${JSON.stringify(value)}`);
  }
  return value;
}

function vector(value: SequentialSignalValue | undefined): readonly Trit[] {
  if (!Array.isArray(value)) {
    throw new Error(`expected a trit vector, got ${JSON.stringify(value)}`);
  }
  return value;
}

function registerValue(state: SequentialState, id: string): SequentialSignalValue {
  const value = state.registers[id];
  if (value === undefined) throw new Error(`missing register "${id}"`);
  return value;
}

function inputNode(id: string): SequentialNode {
  return { id, kind: "input" };
}

function dataRecord(width: number, values: readonly Trit[]): Record<string, Trit> {
  const record: Record<string, Trit> = {};
  for (let i = 0; i < width; i++) record[`d${i}`] = values[i] ?? 0;
  return record;
}

function controlledTritRegister(
  system: System,
  initialValue: Trit = 0,
): SequentialCircuit {
  return {
    system,
    inputs: {
      d: falseOf(system),
      en: falseOf(system),
      rst: falseOf(system),
    },
    nodes: [
      inputNode("d"),
      inputNode("en"),
      inputNode("rst"),
      { id: "r", kind: "TRIT_REG", initialValue },
      { id: "q", kind: "output" },
    ],
    edges: [
      { from: "d", to: "r", port: 0 },
      { from: "en", to: "r", port: 1 },
      { from: "rst", to: "r", port: 2 },
      { from: "r", to: "q", port: 0 },
    ],
  };
}

function bareTritRegister(
  system: System,
  initialValue: Trit = 0,
): SequentialCircuit {
  return {
    system,
    inputs: { d: falseOf(system) },
    nodes: [
      inputNode("d"),
      { id: "r", kind: "TRIT_REG", initialValue },
      { id: "q", kind: "output" },
    ],
    edges: [
      { from: "d", to: "r", port: 0 },
      { from: "r", to: "q", port: 0 },
    ],
  };
}

function tryteRegisterCircuit(
  system: System,
  width?: number,
  initialValues?: readonly Trit[],
): SequentialCircuit {
  const resolvedWidth = width ?? 6;
  const register: SequentialNode =
    width === undefined
      ? { id: "r", kind: "TRYTE_REG", initialValues }
      : { id: "r", kind: "TRYTE_REG", width, initialValues };

  const nodes: SequentialNode[] = [register];
  const edges: SequentialEdge[] = [];
  for (let i = 0; i < resolvedWidth; i++) {
    nodes.push(inputNode(`d${i}`));
    edges.push({ from: `d${i}`, to: "r", port: i });
  }
  nodes.push(inputNode("en"), inputNode("rst"));
  edges.push({ from: "en", to: "r", port: resolvedWidth });
  edges.push({ from: "rst", to: "r", port: resolvedWidth + 1 });

  const inputs: Record<string, Trit> = {
    en: falseOf(system),
    rst: falseOf(system),
  };
  for (let i = 0; i < resolvedWidth; i++) inputs[`d${i}`] = 0;

  return { system, nodes, edges, inputs };
}

interface MemoryFixture {
  readonly circuit: SequentialCircuit;
  readonly layout: ReturnType<typeof tritMemPortLayout>;
  readonly address: (index: number) => Record<string, Trit>;
  readonly data: (word: readonly Trit[]) => Record<string, Trit>;
  readonly controls: (we: boolean, re: boolean) => Record<string, Trit>;
}

function memoryFixture(
  system: System,
  depth: number,
  wordWidth: number,
  initialMemory?: readonly (readonly Trit[])[],
): MemoryFixture {
  const node: SequentialNode = {
    id: "mem",
    kind: "TRIT_MEM",
    depth,
    wordWidth,
    initialMemory,
  };
  const layout = tritMemPortLayout(node);
  const nodes: SequentialNode[] = [node];
  const edges: SequentialEdge[] = [];
  const inputs: Record<string, Trit> = {
    we: falseOf(system),
    re: falseOf(system),
  };

  for (let i = 0; i < layout.addressWidth; i++) {
    nodes.push(inputNode(`a${i}`));
    edges.push({ from: `a${i}`, to: "mem", port: i });
    inputs[`a${i}`] = 0;
  }
  for (let i = 0; i < layout.wordWidth; i++) {
    nodes.push(inputNode(`d${i}`));
    edges.push({
      from: `d${i}`,
      to: "mem",
      port: layout.dataStart + i,
    });
    inputs[`d${i}`] = 0;
  }
  nodes.push(inputNode("we"), inputNode("re"));
  edges.push({ from: "we", to: "mem", port: layout.we });
  edges.push({ from: "re", to: "mem", port: layout.re });

  const address = (index: number): Record<string, Trit> => {
    const record: Record<string, Trit> = {};
    let remaining = index;
    for (let i = 0; i < layout.addressWidth; i++) {
      const digit = remaining % 3;
      remaining = Math.floor(remaining / 3);
      record[`a${i}`] = (system === "balanced" ? digit - 1 : digit) as Trit;
    }
    return record;
  };

  const data = (word: readonly Trit[]): Record<string, Trit> => {
    const record: Record<string, Trit> = {};
    for (let i = 0; i < layout.wordWidth; i++) {
      record[`d${i}`] = word[i] ?? 0;
    }
    return record;
  };

  const controls = (we: boolean, re: boolean): Record<string, Trit> => ({
    we: we ? trueOf(system) : falseOf(system),
    re: re ? trueOf(system) : falseOf(system),
  });

  return {
    circuit: { system, nodes, edges, inputs },
    layout,
    address,
    data,
    controls,
  };
}

function userCircuit(): SequentialCircuit {
  return {
    system: "balanced",
    inputs: {},
    nodes: [
      { id: "a", kind: "gate", gate: "NOT" },
      { id: "b", kind: "gate", gate: "NOT" },
    ],
    edges: [
      { from: "a", to: "b", port: 0 },
      { from: "b", to: "a", port: 0 },
    ],
  };
}

describe("clocked state boundary validation (ADR-006)", () => {
  it("rejects a pure combinational cycle and reports the cycle path", () => {
    const circuit = userCircuit();
    const result = validateSequential(circuit);
    expect(result.ok).toBe(false);
    const cycleError = result.errors.find((error) => /cycle/.test(error));
    expect(cycleError).toBeDefined();
    expect(cycleError).toContain("a -> b -> a");
    expect(() => createSequentialRunner(circuit)).toThrow(/cycle/);
  });

  it("allows feedback broken by TRIT_REG in both systems", () => {
    for (const system of SYSTEMS) {
      const circuit: SequentialCircuit = {
        system,
        inputs: {},
        nodes: [
          {
            id: "r",
            kind: "TRIT_REG",
            initialValue: trueOf(system),
          },
          { id: "n", kind: "gate", gate: "NOT" },
          { id: "out", kind: "output" },
        ],
        edges: [
          { from: "r", to: "n", port: 0 },
          { from: "n", to: "r", port: 0 },
          { from: "r", to: "out", port: 0 },
        ],
      };
      expect(validateSequential(circuit).ok).toBe(true);
      const runner = createSequentialRunner(circuit);
      expect(scalar(runner.step().signals.out)).toBe(falseOf(system));
      expect(scalar(runner.step().signals.out)).toBe(trueOf(system));
    }
  });

  it("allows feedback broken by TRYTE_REG", () => {
    for (const system of SYSTEMS) {
      const circuit: SequentialCircuit = {
        system,
        inputs: { en: trueOf(system) },
        nodes: [
          inputNode("en"),
          {
            id: "r",
            kind: "TRYTE_REG",
            width: 1,
            initialValues: [trueOf(system)],
          },
          { id: "n", kind: "gate", gate: "NOT" },
        ],
        edges: [
          { from: "r", to: "n", port: 0 },
          { from: "n", to: "r", port: 0 },
          { from: "en", to: "r", port: 1 },
        ],
      };
      expect(validateSequential(circuit).ok).toBe(true);
      const runner = createSequentialRunner(circuit);
      expect(vector(runner.step().signals.r)).toEqual([falseOf(system)]);
      expect(vector(runner.step().signals.r)).toEqual([trueOf(system)]);
    }
  });

  it("allows feedback broken by TRIT_MEM", () => {
    for (const system of SYSTEMS) {
      const layout = tritMemPortLayout({
        id: "m",
        kind: "TRIT_MEM",
        depth: 3,
        wordWidth: 1,
      });
      const circuit: SequentialCircuit = {
        system,
        inputs: { d: 0, re: trueOf(system) },
        nodes: [
          inputNode("d"),
          inputNode("re"),
          { id: "m", kind: "TRIT_MEM", depth: 3, wordWidth: 1 },
          { id: "n", kind: "gate", gate: "NOT" },
        ],
        edges: [
          { from: "m", to: "n", port: 0 },
          { from: "n", to: "m", port: 0 },
          { from: "d", to: "m", port: layout.dataStart },
          { from: "re", to: "m", port: layout.re },
        ],
      };
      expect(validateSequential(circuit).ok).toBe(true);
      expect(() => createSequentialRunner(circuit).step()).not.toThrow();
    }
  });
});

describe("sequential structure validation", () => {
  it("rejects illegal register initial values", () => {
    const circuit = bareTritRegister("balanced");
    const node = circuit.nodes.find((entry) => entry.kind === "TRIT_REG");
    if (!node) throw new Error("fixture missing register");
    const mutable = node as { initialValue?: Trit };
    mutable.initialValue = 2;
    const result = validateSequential(circuit);
    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => /initialValue/.test(error))).toBe(true);
    expect(() => createSequentialRunner(circuit)).toThrow(/initialValue/);
  });

  it("rejects invalid TRYTE_REG width, initial length and illegal digits", () => {
    const widthZero = tryteRegisterCircuit("balanced", 0);
    expect(
      validateSequential(widthZero).errors.some((error) => /width/.test(error)),
    ).toBe(true);

    const tooWide = tryteRegisterCircuit("balanced", 34);
    expect(
      validateSequential(tooWide).errors.some((error) => /width/.test(error)),
    ).toBe(true);

    const shortInitial = tryteRegisterCircuit("balanced", 3, [0, 0]);
    expect(
      validateSequential(shortInitial).errors.some((error) =>
        /initialValues length/.test(error),
      ),
    ).toBe(true);

    const illegalDigit = tryteRegisterCircuit("balanced", 3, [1, 2, 0]);
    expect(
      validateSequential(illegalDigit).errors.some((error) =>
        /not a legal balanced trit/.test(error),
      ),
    ).toBe(true);
  });

  it("rejects invalid TRIT_MEM depth, word width and initial memory", () => {
    const badDepth = memoryFixture("balanced", 0, 2).circuit;
    expect(
      validateSequential(badDepth).errors.some((error) => /depth/.test(error)),
    ).toBe(true);

    const tooDeep = memoryFixture("balanced", 3 ** 7, 2).circuit;
    expect(
      validateSequential(tooDeep).errors.some((error) => /depth/.test(error)),
    ).toBe(true);

    const badWordWidth = memoryFixture("balanced", 2, 0).circuit;
    expect(
      validateSequential(badWordWidth).errors.some((error) =>
        /wordWidth/.test(error),
      ),
    ).toBe(true);

    const shortMemory = memoryFixture("balanced", 2, 2, [[0, 0]]).circuit;
    expect(
      validateSequential(shortMemory).errors.some((error) =>
        /initialMemory length/.test(error),
      ),
    ).toBe(true);

    const shortWord = memoryFixture("balanced", 2, 2, [[0], [0, 0]]).circuit;
    expect(
      validateSequential(shortWord).errors.some((error) =>
        /initialMemory\[0\] length/.test(error),
      ),
    ).toBe(true);

    const illegalDigit = memoryFixture("balanced", 2, 2, [[0, 2], [0, 0]])
      .circuit;
    expect(
      validateSequential(illegalDigit).errors.some((error) =>
        /not a legal balanced trit/.test(error),
      ),
    ).toBe(true);
  });

  it("reports missing required ports, duplicate ports and unknown endpoints", () => {
    const circuit: SequentialCircuit = {
      system: "balanced",
      inputs: { A: 0 },
      nodes: [
        inputNode("A"),
        { id: "g", kind: "gate", gate: "AND" },
      ],
      edges: [
        { from: "A", to: "g", port: 0 },
        { from: "A", to: "g", port: 0 },
        { from: "ghost", to: "g", port: 1 },
        { from: "A", to: "missing", port: 0 },
        { from: "A", to: "g", port: 9 },
      ],
    };
    const result = validateSequential(circuit);
    expect(result.ok).toBe(false);
    expect(result.errors.some((error) => /two edges/.test(error))).toBe(true);
    expect(
      result.errors.some((error) => /unknown node "ghost"/.test(error)),
    ).toBe(true);
    expect(
      result.errors.some((error) => /unknown node "missing"/.test(error)),
    ).toBe(true);
    expect(result.errors.some((error) => /out of range/.test(error))).toBe(true);
    expect(
      result.errors.some((error) => /missing required input on port 1/.test(error)),
    ).toBe(true);
  });

  it("validates tool defaults and address width", () => {
    const defaults: SequentialNode = { id: "r", kind: "TRYTE_REG" };
    expect(tryteRegisterWidth(defaults)).toBe(6);
    expect(memoryAddressWidth(1)).toBe(1);
    expect(memoryAddressWidth(3)).toBe(1);
    expect(memoryAddressWidth(4)).toBe(2);
    expect(memoryAddressWidth(9)).toBe(2);
    expect(memoryAddressWidth(10)).toBe(3);
  });
});

describe("TRIT_REG enable, reset and hold", () => {
  for (const system of SYSTEMS) {
    it(`${system}: en loads, no en holds, rst wins`, () => {
      const initial: Trit = 0;
      const runner = createSequentialRunner(
        controlledTritRegister(system, initial),
      );
      expect(scalar(registerValue(runner.getState(), "r"))).toBe(initial);

      let entry = runner.step({
        d: trueOf(system),
        en: falseOf(system),
        rst: falseOf(system),
      });
      expect(scalar(registerValue(entry, "r"))).toBe(initial);

      entry = runner.step({
        d: trueOf(system),
        en: trueOf(system),
        rst: falseOf(system),
      });
      expect(scalar(registerValue(entry, "r"))).toBe(trueOf(system));

      entry = runner.step({
        d: falseOf(system),
        en: falseOf(system),
        rst: falseOf(system),
      });
      expect(scalar(registerValue(entry, "r"))).toBe(trueOf(system));

      entry = runner.step({
        d: falseOf(system),
        en: trueOf(system),
        rst: trueOf(system),
      });
      expect(scalar(registerValue(entry, "r"))).toBe(initial);
    });

    it(`${system}: absent optional controls default to always-load`, () => {
      const runner = createSequentialRunner(bareTritRegister(system));
      expect(scalar(runner.step({ d: trueOf(system) }).signals.q)).toBe(
        trueOf(system),
      );
      expect(scalar(runner.step({ d: falseOf(system) }).signals.q)).toBe(
        falseOf(system),
      );
    });
  }
});

describe("TRIT_REG exhaustive control combinations", () => {
  for (const system of SYSTEMS) {
    it(`${system}: every d/en/rst combination matches the register model`, () => {
      const levels = tritValues(system);
      const initial: Trit = 0;
      for (const d of levels) {
        for (const en of levels) {
          for (const rst of levels) {
            const runner = createSequentialRunner(
              controlledTritRegister(system, initial),
            );
            const seeded = levels[2];
            runner.step({
              d: seeded,
              en: trueOf(system),
              rst: falseOf(system),
            });

            const expected =
              rst === trueOf(system)
                ? initial
                : en === trueOf(system)
                  ? d
                  : seeded;
            const entry = runner.step({ d, en, rst });
            expect(scalar(registerValue(entry, "r"))).toBe(expected);
          }
        }
      }
    });
  }
});

describe("TRYTE_REG configurable widths", () => {
  for (const system of SYSTEMS) {
    for (const width of [3, 6]) {
      it(`${system}: width ${width} loads, holds and resets`, () => {
        const levels = tritValues(system);
        const initial: Trit[] = Array.from({ length: width }, () => 0 as Trit);
        const data: Trit[] = Array.from(
          { length: width },
          (_, index) => levels[index % levels.length],
        );
        const runner = createSequentialRunner(
          tryteRegisterCircuit(system, width, initial),
        );
        expect(vector(registerValue(runner.getState(), "r"))).toEqual(initial);

        let entry = runner.step({
          ...dataRecord(width, data),
          en: trueOf(system),
          rst: falseOf(system),
        });
        expect(vector(registerValue(entry, "r"))).toEqual(data);

        entry = runner.step({
          ...dataRecord(width, initial),
          en: falseOf(system),
          rst: falseOf(system),
        });
        expect(vector(registerValue(entry, "r"))).toEqual(data);

        entry = runner.step({
          ...dataRecord(width, initial),
          en: trueOf(system),
          rst: trueOf(system),
        });
        expect(vector(registerValue(entry, "r"))).toEqual(initial);
      });
    }

    it(`${system}: default width is the six-trit tryte`, () => {
      const runner = createSequentialRunner(tryteRegisterCircuit(system));
      const register = registerValue(runner.getState(), "r");
      expect(vector(register)).toHaveLength(6);
      expect(vector(register)).toEqual([0, 0, 0, 0, 0, 0]);
    });
  }
});

describe("TRIT_MEM write, read, overwrite, reset and bounds safety", () => {
  for (const system of SYSTEMS) {
    it(`${system}: cycles addresses, writes, reads and overwrites`, () => {
      const levels = tritValues(system);
      const fixture = memoryFixture(system, 3, 3);
      const runner = createSequentialRunner(fixture.circuit);
      expect(fixture.layout.addressWidth).toBe(1);
      expect(runner.getState().memory.mem).toEqual([
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ]);

      const wordA = [levels[0], levels[1], levels[2]];
      const wordB = [levels[2], levels[0], levels[1]];

      let entry = runner.step({
        ...fixture.address(0),
        ...fixture.data(wordA),
        ...fixture.controls(true, false),
      });
      expect(vector(entry.signals.mem)).toEqual([0, 0, 0]);
      expect(runner.getState().memory.mem[0]).toEqual(wordA);

      entry = runner.step({
        ...fixture.address(0),
        ...fixture.controls(false, true),
      });
      expect(vector(entry.signals.mem)).toEqual(wordA);

      entry = runner.step({
        ...fixture.address(0),
        ...fixture.data(wordB),
        ...fixture.controls(true, false),
      });
      expect(runner.getState().memory.mem[0]).toEqual(wordB);

      entry = runner.step({
        ...fixture.address(0),
        ...fixture.controls(false, true),
      });
      expect(vector(entry.signals.mem)).toEqual(wordB);

      for (let index = 0; index < 3; index++) {
        const word = [
          levels[index % 3],
          levels[(index + 1) % 3],
          levels[(index + 2) % 3],
        ];
        runner.step({
          ...fixture.address(index),
          ...fixture.data(word),
          ...fixture.controls(true, false),
        });
        const read = runner.step({
          ...fixture.address(index),
          ...fixture.controls(false, true),
        });
        expect(vector(read.signals.mem)).toEqual(word);
      }
    });

    it(`${system}: out-of-bounds write is ignored and read is zero`, () => {
      const levels = tritValues(system);
      const fixture = memoryFixture(system, 2, 2);
      const runner = createSequentialRunner(fixture.circuit);
      const word = [levels[0], levels[1]];

      runner.step({
        ...fixture.address(0),
        ...fixture.data(word),
        ...fixture.controls(true, false),
      });
      const before = runner.getState().memory.mem;

      expect(() =>
        runner.step({
          ...fixture.address(2),
          ...fixture.data([levels[2], levels[2]]),
          ...fixture.controls(true, false),
        }),
      ).not.toThrow();
      expect(runner.getState().memory.mem).toEqual(before);

      const read = runner.step({
        ...fixture.address(2),
        ...fixture.controls(false, true),
      });
      expect(vector(read.signals.mem)).toEqual([0, 0]);
    });

    it(`${system}: decodes multi-trit addresses deterministically`, () => {
      const levels = tritValues(system);
      const fixture = memoryFixture(system, 4, 2);
      expect(fixture.layout.addressWidth).toBe(2);
      const runner = createSequentialRunner(fixture.circuit);
      const word = [levels[1], levels[2]];

      runner.step({
        ...fixture.address(3),
        ...fixture.data(word),
        ...fixture.controls(true, false),
      });
      expect(runner.getState().memory.mem[3]).toEqual(word);

      const read = runner.step({
        ...fixture.address(3),
        ...fixture.controls(false, true),
      });
      expect(vector(read.signals.mem)).toEqual(word);

      expect(() =>
        runner.step({
          ...fixture.address(4),
          ...fixture.data(word),
          ...fixture.controls(true, false),
        }),
      ).not.toThrow();
      expect(runner.getState().memory.mem).toHaveLength(4);
    });

    it(`${system}: reset restores configured memory and clears the trace`, () => {
      const levels = tritValues(system);
      const initialMemory: readonly (readonly Trit[])[] = [
        [levels[0], levels[1]],
        [levels[2], levels[0]],
      ];
      const fixture = memoryFixture(system, 2, 2, initialMemory);
      const runner = createSequentialRunner(fixture.circuit);
      expect(runner.getState().memory.mem).toEqual(initialMemory);

      runner.step({
        ...fixture.address(0),
        ...fixture.data([levels[2], levels[2]]),
        ...fixture.controls(true, false),
      });
      expect(runner.getState().memory.mem).not.toEqual(initialMemory);

      runner.reset();
      expect(runner.getState().cycle).toBe(0);
      expect(runner.getTrace().entries).toEqual([]);
      expect(runner.getState().memory.mem).toEqual(initialMemory);
      expect(vector(runner.getState().signals.mem)).toEqual([0, 0]);
    });
  }
});

describe("step, run, reset, determinism and trace fidelity", () => {
  it("is deterministic across independent runners and schedules", () => {
    for (const system of SYSTEMS) {
      const preset = SEQUENTIAL_PRESETS.find(
        (entry) => entry.id === "mod3-counter",
      );
      if (!preset) throw new Error("missing mod3-counter preset");
      const schedule: Record<string, Trit>[] = [
        { one: 1 },
        { one: 1 },
        { one: 1 },
        { one: 1 },
      ];
      const first = createSequentialRunner(preset.build(system)).run(
        schedule.length,
        schedule,
      );
      const second = createSequentialRunner(preset.build(system)).run(
        schedule.length,
        schedule,
      );
      expect(first).toEqual(second);
      expect(first.entries.map((entry) => entry.cycle)).toEqual([1, 2, 3, 4]);
      expect(first.cycleCount).toBe(4);
    }
  });

  it("records signal changes between consecutive committed snapshots", () => {
    for (const system of SYSTEMS) {
      const preset = SEQUENTIAL_PRESETS.find(
        (entry) => entry.id === "mod3-counter",
      );
      if (!preset) throw new Error("missing mod3-counter preset");
      const runner = createSequentialRunner(preset.build(system));
      const entry = runner.step();
      const stateChange = entry.changes.find(
        (change) => change.signalId === "state",
      );
      expect(stateChange).toEqual({
        signalId: "state",
        previous: 0,
        next: 1,
      });
      expect(entry.changes.some((change) => change.signalId === "one")).toBe(
        false,
      );
      expect(scalar(entry.signals.state)).toBe(1);
      expect(scalar(entry.signals.q)).toBe(1);
    }
  });

  it("increments cycle and reset returns to initial state with an empty trace", () => {
    const circuit = controlledTritRegister("balanced", 1);
    const runner = createSequentialRunner(circuit);
    runner.step({ d: 0, en: 1, rst: -1 });
    runner.step({ d: 1, en: 1, rst: -1 });
    expect(runner.getState().cycle).toBe(2);
    expect(runner.getTrace().entries).toHaveLength(2);

    runner.reset();
    expect(runner.getState().cycle).toBe(0);
    expect(scalar(registerValue(runner.getState(), "r"))).toBe(1);
    expect(runner.getTrace()).toEqual({
      system: "balanced",
      cycleCount: 0,
      entries: [],
    });
  });

  it("run accepts an input schedule and executes exactly N rising edges", () => {
    for (const system of SYSTEMS) {
      const levels = tritValues(system);
      const fixture = memoryFixture(system, 3, 1);
      const runner = createSequentialRunner(fixture.circuit);
      const schedule = [
        {
          ...fixture.address(0),
          ...fixture.data([levels[1]]),
          ...fixture.controls(true, false),
        },
        {
          ...fixture.address(0),
          ...fixture.controls(false, true),
        },
      ];
      const trace = runner.run(2, schedule);
      expect(trace.entries).toHaveLength(2);
      expect(trace.entries[0].cycle).toBe(1);
      expect(trace.entries[1].cycle).toBe(2);
      expect(vector(trace.entries[1].signals.mem)).toEqual([levels[1]]);
    }
  });

  it("rejects invalid run arguments", () => {
    const runner = createSequentialRunner(bareTritRegister("balanced"));
    expect(() => runner.run(-1)).toThrow(/non-negative integer/);
    expect(() => runner.run(1.5)).toThrow(/non-negative integer/);
    const bag = { run: runner.run } as {
      run: (
        cycles: number,
        schedule?: readonly (Record<string, Trit> | undefined)[],
      ) => unknown;
    };
    expect(() =>
      bag.run(1, "nope" as unknown as readonly (Record<string, Trit> | undefined)[]),
    ).toThrow(/array/);
  });

  it("returns immutable copies from getState, step and getTrace", () => {
    for (const system of SYSTEMS) {
      const levels = tritValues(system);
      const width = 3;
      const data: Trit[] = [levels[0], levels[1], levels[2]];
      const runner = createSequentialRunner(
        tryteRegisterCircuit(system, width),
      );
      const entry = runner.step({
        ...dataRecord(width, data),
        en: trueOf(system),
        rst: falseOf(system),
      });
      expect(vector(registerValue(entry, "r"))).toEqual(data);

      const snapshot = runner.getState();
      const mutableRegister = snapshot.registers.r as Trit[];
      mutableRegister[0] = levels[2];
      expect(vector(registerValue(runner.getState(), "r"))).toEqual(data);

      const trace = runner.getTrace();
      const mutableTraceRegister = trace.entries[0].registers.r as Trit[];
      mutableTraceRegister[1] = levels[0];
      expect(vector(registerValue(runner.getState(), "r"))).toEqual(data);
      expect(vector(trace.entries[0].registers.r)).not.toEqual(
        vector(registerValue(runner.getState(), "r")),
      );
    }
  });

  it("returns immutable memory snapshots", () => {
    for (const system of SYSTEMS) {
      const levels = tritValues(system);
      const fixture = memoryFixture(system, 2, 2);
      const runner = createSequentialRunner(fixture.circuit);
      const word = [levels[0], levels[1]];
      runner.step({
        ...fixture.address(0),
        ...fixture.data(word),
        ...fixture.controls(true, false),
      });

      const snapshot = runner.getState();
      const row = snapshot.memory.mem[0] as Trit[];
      row[0] = levels[2];
      expect(runner.getState().memory.mem[0]).toEqual(word);
    }
  });
});

describe("SEQUENTIAL_PRESETS work in balanced and unbalanced systems", () => {
  it("exports the three required, uniquely identified presets", () => {
    expect(SEQUENTIAL_PRESETS).toHaveLength(3);
    expect(new Set(SEQUENTIAL_PRESETS.map((preset) => preset.id)).size).toBe(3);
    expect(SEQUENTIAL_PRESETS.map((preset) => preset.id)).toEqual([
      "mod3-counter",
      "shift-register-3",
      "memory-demo",
    ]);
  });

  for (const system of SYSTEMS) {
    it(`${system}: every preset validates and starts at cycle 0`, () => {
      for (const preset of SEQUENTIAL_PRESETS) {
        const circuit = preset.build(system);
        expect(circuit.system).toBe(system);
        expect(validateSequential(circuit).errors).toEqual([]);
        const runner = createSequentialRunner(circuit);
        expect(runner.getState().cycle).toBe(0);
      }
    });

    it(`${system}: mod-3 counter follows the SUM gate oracle over a full cycle`, () => {
      const preset = SEQUENTIAL_PRESETS.find(
        (entry) => entry.id === "mod3-counter",
      );
      if (!preset) throw new Error("missing mod3-counter preset");
      const runner = createSequentialRunner(preset.build(system));
      const increment = gatesFor(system).SUM;
      let expected = scalar(registerValue(runner.getState(), "state"));
      for (let step = 0; step < 6; step++) {
        expected = increment(expected, 1);
        const entry = runner.step();
        expect(scalar(registerValue(entry, "state"))).toBe(expected);
        expect(scalar(entry.signals.q)).toBe(expected);
      }
    });

    it(`${system}: shift register passes the input through three stages`, () => {
      const preset = SEQUENTIAL_PRESETS.find(
        (entry) => entry.id === "shift-register-3",
      );
      if (!preset) throw new Error("missing shift-register-3 preset");
      const runner = createSequentialRunner(preset.build(system));
      const high = trueOf(system);
      const low = falseOf(system);

      let entry = runner.step({ din: high });
      expect(scalar(registerValue(entry, "r0"))).toBe(high);
      expect(scalar(registerValue(entry, "r1"))).toBe(0);
      expect(scalar(registerValue(entry, "r2"))).toBe(0);

      entry = runner.step({ din: high });
      expect(scalar(registerValue(entry, "r0"))).toBe(high);
      expect(scalar(registerValue(entry, "r1"))).toBe(high);
      expect(scalar(registerValue(entry, "r2"))).toBe(0);

      entry = runner.step({ din: low });
      expect(scalar(registerValue(entry, "r0"))).toBe(low);
      expect(scalar(registerValue(entry, "r1"))).toBe(high);
      expect(scalar(registerValue(entry, "r2"))).toBe(high);
      expect(scalar(entry.signals.q0)).toBe(low);
      expect(scalar(entry.signals.q1)).toBe(high);
      expect(scalar(entry.signals.q2)).toBe(high);
    });

    it(`${system}: memory demo writes and reads across cycled addresses`, () => {
      const preset = SEQUENTIAL_PRESETS.find(
        (entry) => entry.id === "memory-demo",
      );
      if (!preset) throw new Error("missing memory-demo preset");
      const levels = tritValues(system);
      const runner = createSequentialRunner(preset.build(system));

      for (let index = 0; index < 3; index++) {
        const word = [
          levels[index % 3],
          levels[(index + 1) % 3],
          levels[(index + 2) % 3],
        ];
        const address = levels[index];
        runner.step({
          addr: address,
          d0: word[0],
          d1: word[1],
          d2: word[2],
          we: trueOf(system),
          re: falseOf(system),
        });
        const read = runner.step({
          addr: address,
          we: falseOf(system),
          re: trueOf(system),
        });
        expect(vector(read.signals.mem)).toEqual(word);
        expect(runner.getState().memory.mem[index]).toEqual(word);
      }
    });
  }
});
