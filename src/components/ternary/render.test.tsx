// Render smoke + engine-integration tests for the Ternary lab UI.
//
// Uses react-dom/server (renderToString) — no jsdom / testing-library dependency
// — to render each component to static HTML and assert the engine-derived
// content appears. This proves the lab renders without crashing and is wired to
// the already-tested engine, WITHOUT needing the access gate deployed or a live
// Supabase session (the gate lives in the server page, not these components).
//
// Note: renderToString captures each component's INITIAL state. Radix portals
// (Select dropdown items) render out-of-tree and are intentionally not asserted;
// we assert on the engine-derived markup (trit cells, truth tables, results).
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { GATE_DOC, type System } from "@/lib/ternary";
import { Converter } from "./converter";
import { GateExplorer } from "./gate-explorer";
import { ArithmeticTrace } from "./arithmetic-trace";
import { TernaryLab } from "./ternary-lab";
import { TritRow } from "./trit-cell";
import { TryteInspector } from "./tryte-inspector";
import { TruthTableExplorer } from "./truth-table-explorer";
import { MultiTritArith } from "./multi-trit-arith";
import { LogicalWaveform } from "./logical-waveform";
import { SequentialWorkbench } from "./sequential-workbench";
import { ResearchWorkbench } from "./research-workbench";

const TAB_LABELS = [
  "Converter",
  "Tryte",
  "Gates",
  "Truth Table",
  "Arithmetic",
  "Multi-Trit",
  "Circuits",
  "Waveform",
  "Sequential",
  "Research",
] as const;

describe("Ternary lab renders and integrates the engine", () => {
  it("TritRow renders a balanced vector MSB-first with place captions", () => {
    // 5 balanced = [-1,-1,1] little-endian -> +1 (3^2), -1, -1
    const html = renderToString(<TritRow trits={[-1, -1, 1]} system="balanced" />);
    expect(html).toContain("+1");
    expect(html).toContain("-1");
    // place captions render as `3^{i}` (React inserts a comment node between the
    // literal and the expression in SSR, so match tolerantly).
    expect(html).toMatch(/3\^(<!-- -->)?2/);
  });

  it("Converter round-trips balanced 5 (decode(encode(n)) === n)", () => {
    const html = renderToString(<Converter system="balanced" />);
    expect(html).toContain("decode(encode(");
    expect(html).toContain("✓"); // matched
    expect(html).not.toContain("✗"); // never mismatched on a valid value
  });

  it("Converter renders the unbalanced view for a representable value", () => {
    const html = renderToString(<Converter system="unbalanced" />);
    expect(html).toContain("unbalanced");
    expect(html).toContain("✓");
  });

  it("GateExplorer renders AND's definition and the standard badge", () => {
    const html = renderToString(<GateExplorer system="balanced" />);
    expect(html).toContain(GATE_DOC.AND); // "min(a,b)"
    expect(html).toContain("standard");
  });

  it("ArithmeticTrace computes 5 + -3 = 2 with a per-digit trace", () => {
    const html = renderToString(<ArithmeticTrace />);
    expect(html).toContain("carryIn");
    expect(html).toContain("carryOut");
    expect(html).toMatch(/3\^(<!-- -->)?0/); // per-digit place captions
    expect(html).toContain(">2</span>"); // 5 + -3 = 2 (result value rendered)
    expect(html).toContain("✓"); // sum matched the decimal oracle
  });

  it("TernaryLab mounts with all ten tabs", () => {
    const html = renderToString(<TernaryLab />);
    expect(html).toContain("Ternary Lab");
    expect(TAB_LABELS).toHaveLength(10);
    for (const label of TAB_LABELS) {
      expect(html).toContain(label);
    }
  });

  it("engine data drives the AXIOM-defined badge branch", () => {
    expect(GATE_DOC.XOR).toContain("AXIOM-defined");
    expect(GATE_DOC.XNOR).toContain("AXIOM-defined");
    expect(GATE_DOC.AND).not.toContain("AXIOM-defined");
  });
});

describe("P1 explorers render engine-derived HTML in both systems", () => {
  const systems: System[] = ["balanced", "unbalanced"];

  it("TryteInspector renders the default tryte in both systems", () => {
    for (const system of systems) {
      const html = renderToString(<TryteInspector system={system} />);
      expect(html.length).toBeGreaterThan(0);
      expect(html).toContain("Exact decimal value");
      expect(html).toContain(`${system} → ${system === "balanced" ? "unbalanced" : "balanced"}`);
    }
  });

  it("TruthTableExplorer renders the AND table in both systems", () => {
    for (const system of systems) {
      const html = renderToString(<TruthTableExplorer system={system} />);
      expect(html.length).toBeGreaterThan(0);
      expect(html).toContain("MIN(a,b)");
      expect(html).toContain(
        system === "balanced"
          ? "Domain-closed: { -1, 0, 1 }"
          : "Domain-closed: { 0, 1, 2 }",
      );
    }
  });

  it("MultiTritArith renders 5 + B in both systems", () => {
    const expected: Record<System, string> = {
      balanced: "5 + -3 = 2",
      unbalanced: "5 + 3 = 8",
    };
    for (const system of systems) {
      const html = renderToString(<MultiTritArith system={system} />);
      expect(html.length).toBeGreaterThan(0);
      expect(html).toContain("Multi-trit arithmetic");
      expect(html).toContain(expected[system]);
    }
  });

  it("LogicalWaveform renders the half-adder trace in both systems", () => {
    for (const system of systems) {
      const html = renderToString(<LogicalWaveform system={system} />);
      expect(html.length).toBeGreaterThan(0);
      expect(html).toContain("Logical waveform");
      expect(html).toContain("9 steps");
      expect(html).toContain("6 signals");
      expect(html).toContain(`${system} domain`);
    }
  });

  it("SequentialWorkbench renders in both systems", () => {
    for (const system of systems) {
      const html = renderToString(<SequentialWorkbench system={system} />);
      expect(html.length).toBeGreaterThan(0);
      expect(html).toContain("Sequential workbench");
      expect(html).toContain("Step");
      expect(html).toContain("Run (+4 cycles)");
      expect(html).toContain("Reset");
      expect(html).toContain("Combinational Graph Verification");
      expect(html).toContain(`${system} domain`);
    }
  });

  it("ResearchWorkbench renders experiment, sweep, export and baseline panels in both systems", () => {
    for (const system of systems) {
      const html = renderToString(<ResearchWorkbench system={system} />);
      expect(html.length).toBeGreaterThan(0);
      expect(html).toContain("Research workbench");
      expect(html).toContain("Experiment runner");
      expect(html).toContain("Sweep results");
      expect(html).toContain("Export JSON");
      expect(html).toContain("Equivalent Binary Baseline Comparator");
      expect(html).toContain(`${system} system`);
    }
  });
});
