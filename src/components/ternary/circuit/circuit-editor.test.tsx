// Render smoke + engine-integration tests for the circuit editor.
//
// Mirrors ../render.test.tsx: renderToString (no jsdom / testing-library) proves
// the editor mounts, and we assert the ENGINE result for the seed circuit to
// prove the seed is valid and correct. Interactivity (Step/Run clicks) isn't
// reachable via renderToString, so we exercise the engine directly instead.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { simulate, validate, type Circuit, type System, type Trit } from "@/lib/ternary";
import { CircuitEditor, halfAdderSeed } from "./circuit-editor";

function compareCircuit(system: System, a: Trit, b: Trit): Circuit {
  return {
    system,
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
  };
}

/** Rendered TritCell labels (the only spans carrying `tabular-nums`). */
function tritCellLabels(html: string): string[] {
  return Array.from(
    html.matchAll(/inline-flex[^"]*tabular-nums[^"]*"[^>]*>([^<]+)</g),
    (match) => match[1],
  );
}

describe("Circuit editor renders and integrates the engine", () => {
  it("renders the seeded half-adder editor without throwing", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    // input labels, gate names, and controls appear
    expect(html).toContain("A");
    expect(html).toContain("B");
    expect(html).toContain("SUM");
    expect(html).toContain("CARRY");
    expect(html).toContain("Run");
    expect(html).toContain("Step");
  });

  it("seed circuit is valid and simulates a correct half-adder (1+1)", () => {
    const seed = halfAdderSeed("balanced");
    expect(validate(seed).ok).toBe(true);

    const { values } = simulate(seed);
    const sumNode = seed.nodes.find((n) => n.gate === "SUM")!;
    const carryNode = seed.nodes.find((n) => n.gate === "CARRY")!;
    // A=1, B=1 → SUM digit -1, CARRY +1  (decimal 2 = balanced [-1,+1])
    expect(values[sumNode.id]).toBe(-1);
    expect(values[carryNode.id]).toBe(1);
  });

  it("seed values are shown on first paint (SSR contains the computed trits)", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    expect(html).toContain("-1"); // SUM cell
    expect(html).toContain("+1"); // CARRY cell (balanced +1 label)
  });

  it("seed is also structurally valid under the unbalanced system", () => {
    expect(validate(halfAdderSeed("unbalanced")).ok).toBe(true);
  });

  it("renders a COMPARE output in the active unbalanced system", () => {
    // A=B → unbalanced COMPARE = 1. A balanced renderer would show "+1".
    const circuit = compareCircuit("unbalanced", 0, 0);
    const { values } = simulate(circuit);
    expect([0, 1, 2]).toContain(values.cmp);
    expect(values.cmp).toBe(1);

    const html = renderToString(
      <CircuitEditor system="unbalanced" initialCircuit={circuit} />,
    );
    const labels = tritCellLabels(html);
    expect(labels).toContain("1");
    expect(labels).not.toContain("+1");
    for (const label of labels) expect(["0", "1", "2"]).toContain(label);
  });

  it("keeps a SUM/CARRY circuit in its system and shows a notice instead of crashing", () => {
    const html = renderToString(
      <CircuitEditor system="unbalanced" initialCircuit={halfAdderSeed("balanced")} />,
    );
    expect(html).toContain("SUM");
    expect(html).toContain("CARRY");
    expect(html).toContain("switching between balanced and unbalanced is blocked");
    expect(html).toContain("It stays in the");
  });

  it("renders the ternary share button", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    expect(html).toContain('data-testid="ternary-share"');
  });

  it("renders topological column headers IN, t1, OUT", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    expect(html).toContain('data-testid="ternary-column-header"');
    expect(html).toContain('data-col="in"');
    expect(html).toContain('data-col="t1"');
    expect(html).not.toContain('data-col="t2"');
    expect(html).toContain('data-col="out"');
  });

  it("renders the SVG wire overlay", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    expect(html).toContain('data-testid="ternary-circuit-wires"');
    expect(html).toContain("<path");
  });

  it("renders input rail trit buttons", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    expect(html).toContain('data-testid="ternary-input-trit-n1"');
    expect(html).toContain('data-testid="ternary-input-trit-n2"');
  });

  it("renders the inspector hint when nothing is selected", () => {
    const html = renderToString(<CircuitEditor system="balanced" />);
    expect(html).toContain("Select a node to wire its ports");
  });
});
