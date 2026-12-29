import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { TERNARY_STRINGS } from "./workbench/preferences";
import { TERNARY_MODULE_STRINGS } from "./workbench/module-strings";
import { CircuitEditor, halfAdderSeed, reevaluateAfterInputChange } from "./circuit/circuit-editor";
import { translateCircuitErrorEs } from "./workbench/module-strings";
import type { Circuit } from "@/lib/ternary";
import { buildSchematicLayout } from "./circuit/circuit-layout";
import {
  SequentialWorkbench,
  createSequentialWorkbenchState,
  nextSequentialInput,
  sequentialInputNodes,
  setSequentialInput,
  stepSequentialWorkbench,
} from "./sequential-workbench";
import { TernaryLab } from "./ternary-lab";

function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.keys(value)
    .sort()
    .flatMap((key) => keyPaths((value as Record<string, unknown>)[key], prefix ? `${prefix}.${key}` : key));
}

describe("ternary i18n key parity", () => {
  it("every EN shell key has an ES key and vice versa", () => {
    expect(keyPaths(TERNARY_STRINGS.es)).toEqual(keyPaths(TERNARY_STRINGS.en));
  });

  it("every EN module key has an ES key and vice versa", () => {
    expect(keyPaths(TERNARY_MODULE_STRINGS.es)).toEqual(keyPaths(TERNARY_MODULE_STRINGS.en));
  });

  it("Spanish module strings differ from English for the QA-reported labels", () => {
    const en = TERNARY_MODULE_STRINGS.en;
    const es = TERNARY_MODULE_STRINGS.es;
    expect(es.circuits.intro).not.toBe(en.circuits.intro);
    expect(es.circuits.validReady).toBe("Circuito válido y listo");
    expect(es.circuits.edges).toBe("conexiones");
    expect(es.gateDescriptions.AND).toContain("mínimo");
    expect(es.converter.hintBalanced).toContain("Cada dígito");
    expect(es.sequential.title).not.toBe(en.sequential.title);
    expect(es.waveform.title).not.toBe(en.waveform.title);
    expect(es.research.title).not.toBe(en.research.title);
  });
});

describe("circuit editor empty state and controls", () => {
  it("renders the seeded editor with Clear results and Reset circuit", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    expect(html).toContain("Clear results");
    expect(html).toContain("Reset circuit");
    expect(html).toContain("Circuit valid and ready");
  });

  it("does not nest buttons inside role=button nodes", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    expect(html).not.toContain('role="button"');
    expect(html).toContain('aria-label="Select SUM(n3)"');
  });

  it("renders a clean empty state with Run disabled", () => {
    const html = renderToString(
      <CircuitEditor
        system="balanced"
        initialCircuit={{ system: "balanced", inputs: {}, nodes: [], edges: [] }}
      />,
    );
    expect(html).toContain("ternary-empty-circuit");
    expect(html).toContain("This circuit is empty");
    expect(html).not.toContain(">t1<");
    expect(html).toContain("Empty circuit");
    const runButton = /<button[^>]*disabled=""[^>]*>Run<\/button>/.test(html);
    expect(runButton).toBe(true);
  });

  it("omits the t1 column when a circuit has no gates", () => {
    const layout = buildSchematicLayout({
      system: "balanced",
      inputs: { a: 0 },
      nodes: [
        { id: "a", kind: "input", label: "A" },
        { id: "y", kind: "output", label: "Y" },
      ],
      edges: [{ from: "a", to: "y", port: 0 }],
    });
    expect(layout.columns.map((column) => column.label)).toEqual(["IN", "OUT"]);
  });
});

describe("sequential preset input controls", () => {
  it("exposes din for the shift register and drives the first stage", () => {
    let state = createSequentialWorkbenchState("balanced", "shift-register-3");
    expect(sequentialInputNodes(state.circuit).map((node) => node.id)).toEqual(["din"]);
    state = setSequentialInput(state, "din", 1);
    state = stepSequentialWorkbench(state);
    expect(state.runner.getState().registers.r0).toBe(1);
    state = setSequentialInput(state, "din", -1);
    state = stepSequentialWorkbench(state);
    const registers = state.runner.getState().registers;
    expect(registers.r0).toBe(-1);
    expect(registers.r1).toBe(1);
  });

  it("lets the memory preset write and read a word", () => {
    let state = createSequentialWorkbenchState("balanced", "memory-demo");
    expect(sequentialInputNodes(state.circuit).map((node) => node.id)).toEqual([
      "addr",
      "d0",
      "d1",
      "d2",
      "we",
      "re",
    ]);
    state = setSequentialInput(state, "addr", 1);
    state = setSequentialInput(state, "d0", 1);
    state = setSequentialInput(state, "d1", -1);
    state = setSequentialInput(state, "we", 1);
    state = stepSequentialWorkbench(state);
    expect(state.runner.getState().memory.mem[2]).toEqual([1, -1, 0]);
  });

  it("cycles input values through the system alphabet", () => {
    expect(nextSequentialInput(-1, "balanced")).toBe(0);
    expect(nextSequentialInput(1, "balanced")).toBe(-1);
    expect(nextSequentialInput(2, "unbalanced")).toBe(0);
  });

  it("renders input controls for the default preset", () => {
    const html = renderToString(<SequentialWorkbench system="balanced" />);
    expect(html).toContain("seq-inputs");
  });
});

describe("ternary lab shell", () => {
  it("opens on Circuits and sets the lab language", () => {
    const html = renderToString(<TernaryLab />);
    expect(html).toContain('lang="en"');
    expect(html).toContain("ternary-circuit-canvas");
  });
});

describe("auto-evaluation after an input change", () => {
  it("recomputes outputs when an input trit changes", () => {
    const seed = halfAdderSeed("balanced");
    const before = reevaluateAfterInputChange(seed);
    expect(before).not.toBeNull();
    const flipped: Circuit = {
      ...seed,
      inputs: { ...seed.inputs, n1: seed.inputs.n1 === 1 ? -1 : 1 },
    };
    const after = reevaluateAfterInputChange(flipped);
    expect(after).not.toBeNull();
    expect(after).not.toEqual(before);
  });

  it("clears results for an empty or cyclic circuit instead of keeping stale values", () => {
    const empty: Circuit = { system: "balanced", inputs: {}, nodes: [], edges: [] };
    expect(reevaluateAfterInputChange(empty)).toBeNull();
    const cyclic: Circuit = {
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
    expect(reevaluateAfterInputChange(cyclic)).toBeNull();
  });
});

describe("Spanish circuit validation errors", () => {
  it("translates known engine validation messages", () => {
    expect(translateCircuitErrorEs("circuit has a cycle (combinational only)")).toContain("ciclo");
    expect(translateCircuitErrorEs('node n3 expects 2 input(s), got 1')).toContain("espera");
    expect(translateCircuitErrorEs("too many nodes: 101 > 100")).toContain("demasiados nodos");
    expect(translateCircuitErrorEs("something unknown")).toBe("something unknown");
  });
});
