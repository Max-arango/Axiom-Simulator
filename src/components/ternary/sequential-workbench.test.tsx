import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import {
  SEQUENTIAL_PRESETS,
  gatesFor,
  type SequentialPresetId,
  type System,
  type Trit,
} from "@/lib/ternary";
import {
  SequentialWorkbench,
  buildCombinationalDemo,
  countMismatchRows,
  createSequentialWorkbenchState,
  resetSequentialWorkbench,
  runSequentialWorkbench,
  stepSequentialWorkbench,
} from "./sequential-workbench";

const SYSTEMS: readonly System[] = ["balanced", "unbalanced"];
const PRESET_IDS: readonly SequentialPresetId[] = [
  "mod3-counter",
  "shift-register-3",
  "memory-demo",
];

function presetName(id: SequentialPresetId): string {
  const preset = SEQUENTIAL_PRESETS.find((entry) => entry.id === id);
  if (!preset) throw new Error(`missing preset "${id}"`);
  return preset.name;
}

describe("SequentialWorkbench renders the sequential engine", () => {
  it("renders controls, cycle counter and a valid graph badge", () => {
    const html = renderToString(<SequentialWorkbench system="balanced" />);
    expect(html).toContain("Sequential workbench");
    expect(html).toContain("Classical logical trits");
    expect(html).toContain("Step");
    expect(html).toContain("Run (+4 cycles)");
    expect(html).toContain("Reset");
    expect(html).toContain("Cycle 0");
    expect(html).toContain('data-testid="seq-validation"');
    expect(html).toContain("valid");
    expect(html).toContain("balanced domain");
    expect(html).toContain("Register state");
    expect(html).toContain("Execution trace");
    expect(html).toContain("No cycles executed yet");
  });

  it("renders the unbalanced domain with the same controls", () => {
    const html = renderToString(<SequentialWorkbench system="unbalanced" />);
    expect(html).toContain("Sequential workbench");
    expect(html).toContain("unbalanced domain");
    expect(html).toContain('data-testid="seq-step"');
    expect(html).toContain('data-testid="seq-run"');
    expect(html).toContain('data-testid="seq-reset"');
    expect(html).toContain("valid");
  });

  it("exposes one preset selector per SEQUENTIAL_PRESETS entry", () => {
    expect(SEQUENTIAL_PRESETS).toHaveLength(PRESET_IDS.length);
    const html = renderToString(<SequentialWorkbench system="balanced" />);
    for (const preset of SEQUENTIAL_PRESETS) {
      expect(html).toContain(preset.name);
      expect(html).toContain(`data-testid="seq-preset-${preset.id}"`);
    }
  });

  it("switches to each preset and rebuilds a valid runner", () => {
    for (const system of SYSTEMS) {
      for (const id of PRESET_IDS) {
        const state = createSequentialWorkbenchState(system, id);
        expect(state.preset).toBe(id);
        expect(state.circuit.system).toBe(system);
        expect(state.runner.getState().cycle).toBe(0);
        expect(state.runner.getTrace().entries).toEqual([]);

        const html = renderToString(
          <SequentialWorkbench system={system} initialPreset={id} />,
        );
        expect(html).toContain(presetName(id));
        expect(html).toContain(`data-testid="seq-preset-${id}"`);
      }
    }
  });

  it("shows memory rows only for the memory preset", () => {
    const memoryHtml = renderToString(
      <SequentialWorkbench system="balanced" initialPreset="memory-demo" />,
    );
    expect(memoryHtml).toContain("Memory state");
    expect(memoryHtml).toContain('data-testid="seq-memory-row-0"');
    expect(memoryHtml).toContain('data-testid="seq-memory-row-2"');
    expect(memoryHtml).toContain("addr 0");

    const counterHtml = renderToString(
      <SequentialWorkbench system="balanced" initialPreset="mod3-counter" />,
    );
    expect(counterHtml).toContain("This preset has no ternary memory.");
  });
});

describe("SequentialWorkbench stepping, running and resetting", () => {
  it("Step advances exactly one cycle and records one trace entry", () => {
    for (const system of SYSTEMS) {
      let state = createSequentialWorkbenchState(system, "mod3-counter");
      state = stepSequentialWorkbench(state);
      expect(state.runner.getState().cycle).toBe(1);
      expect(state.runner.getTrace().entries).toHaveLength(1);
      expect(state.runner.getTrace().entries[0].cycle).toBe(1);
      expect(state.runner.getState().registers.state).toBe(1);

      const html = renderToString(
        <SequentialWorkbench
          system={system}
          initialPreset="mod3-counter"
          initialCycles={1}
        />,
      );
      expect(html).toContain("Cycle 1");
      expect(html).toContain('data-testid="seq-trace-cycle-1"');
    }
  });

  it("Run (+4 cycles) advances four cycles and keeps an ordered trace", () => {
    for (const system of SYSTEMS) {
      let state = createSequentialWorkbenchState(system, "mod3-counter");
      state = runSequentialWorkbench(state);
      const trace = state.runner.getTrace();
      expect(state.runner.getState().cycle).toBe(4);
      expect(trace.entries.map((entry) => entry.cycle)).toEqual([1, 2, 3, 4]);

      let expected: Trit = 0;
      const increment = gatesFor(system).SUM;
      for (const entry of trace.entries) {
        expected = increment(expected, 1);
        expect(entry.registers.state).toBe(expected);
      }

      const html = renderToString(
        <SequentialWorkbench
          system={system}
          initialPreset="mod3-counter"
          initialCycles={4}
        />,
      );
      expect(html).toContain("Cycle 4");
      expect(html).toContain('data-testid="seq-trace-cycle-4"');
    }
  });

  it("Reset returns to cycle 0 with initial state and an empty trace", () => {
    for (const system of SYSTEMS) {
      let state = createSequentialWorkbenchState(system, "shift-register-3");
      state = runSequentialWorkbench(state);
      expect(state.runner.getState().cycle).toBe(4);

      state = resetSequentialWorkbench(state);
      expect(state.runner.getState().cycle).toBe(0);
      expect(state.runner.getTrace().entries).toEqual([]);
      expect(state.runner.getState().registers.r0).toBe(0);
      expect(state.runner.getState().registers.r1).toBe(0);
      expect(state.runner.getState().registers.r2).toBe(0);
    }
  });

  it("renders trace rows with snapshots and change events", () => {
    const html = renderToString(
      <SequentialWorkbench
        system="balanced"
        initialPreset="mod3-counter"
        initialCycles={3}
      />,
    );
    expect(html).toContain('data-testid="seq-trace"');
    expect(html).toContain("cycle");
    expect(html).toContain("signals");
    expect(html).toContain("registers");
    expect(html).toContain("changes");
    for (const cycle of [1, 2, 3]) {
      expect(html).toContain(`data-testid="seq-trace-cycle-${cycle}"`);
    }
    expect(html).toContain("state");
    expect(html).toContain("→");
  });
});

describe("Combinational Graph Verification panel", () => {
  it("validates the built-in half adder in both systems", () => {
    for (const system of SYSTEMS) {
      const demo = buildCombinationalDemo(system);
      expect(demo.circuit.system).toBe(system);
      expect(demo.validation.ok).toBe(true);
      expect(demo.validation.diagnostics).toEqual([]);
      expect(demo.verification.ok).toBe(true);
      expect(demo.verification.inputCount).toBe(2);
      expect(demo.verification.checked).toBe(9);
      expect(demo.verification.diagnostics).toEqual([]);
      expect(countMismatchRows(demo.verification.diagnostics)).toBe(0);
    }
  });

  it("renders rows checked, match status and diagnostic count", () => {
    for (const system of SYSTEMS) {
      const html = renderToString(<SequentialWorkbench system={system} />);
      expect(html).toContain("Combinational Graph Verification");
      expect(html).toContain('data-testid="combinational-verification"');
      expect(html).toContain('data-testid="combinational-validation"');
      expect(html).toContain("9 / 3^2 rows checked");
      expect(html).toContain("match 9 · mismatch 0");
      expect(html).toContain("diagnostics 0");
      expect(html).toContain("all rows match");
    }
  });

  it("counts distinct mismatching input rows", () => {
    expect(
      countMismatchRows([
        {
          code: "expected-mismatch",
          severity: "error",
          nodeId: "S",
          message: 'inputs { A: -1, B: 0 }: node "S" expected 1, got 0',
        },
        {
          code: "expected-mismatch",
          severity: "error",
          nodeId: "C",
          message: 'inputs { A: -1, B: 0 }: node "C" expected 1, got 0',
        },
        {
          code: "reference-mismatch",
          severity: "error",
          nodeId: "S",
          message:
            'inputs { A: 0, B: 0 }: simulate 1 != reference 0 at node "S"',
        },
        {
          code: "floating-input",
          severity: "warning",
          message: "node \"x\" input port 0 is not connected",
        },
      ]),
    ).toBe(2);
  });
});
