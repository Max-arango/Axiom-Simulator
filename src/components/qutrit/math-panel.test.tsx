import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import {
  buildCircuitMathDerivation,
  type QutritCircuit,
} from "@/lib/qutrit";
import {
  MathPanel,
  isExpanded,
  selectStateLatex,
  topProbabilities,
} from "./math-panel";

const emptyCircuit: QutritCircuit = {
  id: "empty",
  name: "Empty",
  numQutrits: 1,
  steps: [],
};

const h3One: QutritCircuit = {
  id: "h3-one",
  name: "H3 on one qutrit",
  numQutrits: 1,
  steps: [{ kind: "single", gate: "H3", target: 0 }],
};

const bell: QutritCircuit = {
  id: "bell",
  name: "Bell",
  numQutrits: 2,
  steps: [
    { kind: "single", gate: "H3", target: 0 },
    { kind: "two", gate: "CSUM", control: 0, target: 1 },
  ],
};

const ghz3: QutritCircuit = {
  id: "ghz3",
  name: "GHZ3",
  numQutrits: 3,
  steps: [
    { kind: "single", gate: "H3", target: 0 },
    { kind: "two", gate: "CSUM", control: 0, target: 1 },
    { kind: "two", gate: "CSUM", control: 0, target: 2 },
  ],
};

const wide3: QutritCircuit = {
  id: "wide3",
  name: "Wide 3Q",
  numQutrits: 3,
  steps: [
    { kind: "single", gate: "H3", target: 0 },
    { kind: "single", gate: "H3", target: 1 },
    { kind: "single", gate: "H3", target: 2 },
    { kind: "single", gate: "X3", target: 0 },
  ],
};

function tagFor(markup: string, testId: string): string {
  const marker = `data-testid="${testId}"`;
  const at = markup.indexOf(marker);
  if (at < 0) throw new Error(`missing test id ${testId}`);
  const start = markup.lastIndexOf("<", at);
  const end = markup.indexOf(">", at);
  return markup.slice(start, end + 1);
}

describe("math panel pure helpers", () => {
  it("returns the top probabilities sorted descending with ket labels", () => {
    const top = topProbabilities([0.1, 0.7, 0.2, 0, 0, 0, 0, 0, 0.0], 2, 2);
    expect(top).toHaveLength(2);
    expect(top[0]).toEqual({ index: 1, ket: "|01⟩", probability: 0.7 });
    expect(top[1]).toEqual({ index: 2, ket: "|02⟩", probability: 0.2 });
    expect(topProbabilities([1, 0, 0], 1, 0)).toEqual([]);
    expect(topProbabilities([0, 0, 0], 1, 3)).toEqual([]);
  });

  it("selects symbolic or polar latex for steps and final state", () => {
    const derivation = buildCircuitMathDerivation(bell);
    const step = derivation.steps[0];
    expect(selectStateLatex(step, false)).toBe(step.outputStateLatex);
    expect(selectStateLatex(step, true)).toBe(step.outputPolarLatex);
    expect(selectStateLatex(derivation, false)).toBe(
      derivation.finalLinearCombinationLatex,
    );
    expect(selectStateLatex(derivation, true)).toBe(derivation.finalPolarLatex);
  });

  it("expands first and last by default, all or explicit indices", () => {
    expect(isExpanded(0, undefined, 4)).toBe(true);
    expect(isExpanded(1, undefined, 4)).toBe(false);
    expect(isExpanded(3, undefined, 4)).toBe(true);
    expect(isExpanded(1, "all", 4)).toBe(true);
    expect(isExpanded(2, [2], 4)).toBe(true);
    expect(isExpanded(1, [2], 4)).toBe(false);
    expect(isExpanded(0, undefined, 0)).toBe(false);
    expect(isExpanded(0, "all", 0)).toBe(false);
  });
});

describe("math panel SSR markup", () => {
  it("renders the empty note while keeping the initial state card", () => {
    const en = renderToString(<MathPanel circuit={emptyCircuit} lang="en" />);
    expect(en).toContain('data-testid="qutrit-math-panel"');
    expect(en).toContain('data-testid="math-empty"');
    expect(en).toContain("Add a gate to see the derivation");
    expect(en).toContain('data-testid="math-overview"');
    expect(en).toContain('data-testid="math-initial-state"');
    const es = renderToString(<MathPanel circuit={emptyCircuit} lang="es" />);
    expect(es).toContain("Agrega una compuerta para ver la derivación");
  });

  it("shows the total unitary and unitarity badge for a 1-qutrit circuit", () => {
    const markup = renderToString(<MathPanel circuit={h3One} lang="en" />);
    expect(markup).toContain('data-testid="math-total-unitary"');
    const badge = tagFor(markup, "math-unitary-badge");
    expect(badge).toContain('data-tone="ok"');
    expect(markup).toContain("Unitary");
    expect(markup).toContain("‖U†U−I‖ =");
    expect(markup).not.toContain("Not unitary");
  });

  it("renders both steps of a 2-qutrit Bell circuit with term actions", () => {
    const markup = renderToString(<MathPanel circuit={bell} lang="en" />);
    expect(markup).toContain('data-testid="math-step-0"');
    expect(markup).toContain('data-testid="math-step-1"');
    expect(markup).toContain('data-testid="math-step-actions-0"');
    expect(markup).toContain("katex");
    expect(markup).toContain('data-testid="math-final"');
    const step0 = tagFor(markup, "math-step-0");
    expect(step0).toContain("open");
    const step1 = tagFor(markup, "math-step-1");
    expect(step1).toContain("open");
  });

  it("expands only requested steps when initialExpandedSteps is given", () => {
    const markup = renderToString(
      <MathPanel circuit={bell} lang="en" initialExpandedSteps={[1]} />,
    );
    expect(tagFor(markup, "math-step-0")).not.toContain("open");
    expect(tagFor(markup, "math-step-1")).toContain("open");
    const all = renderToString(
      <MathPanel circuit={ghz3} lang="en" initialExpandedSteps="all" />,
    );
    expect(tagFor(all, "math-step-0")).toContain("open");
    expect(tagFor(all, "math-step-1")).toContain("open");
    expect(tagFor(all, "math-step-2")).toContain("open");
  });

  it("renders a 3-qutrit GHZ circuit without a total unitary", () => {
    const markup = renderToString(<MathPanel circuit={ghz3} lang="en" />);
    expect(markup).toContain('data-testid="qutrit-math-panel"');
    expect(markup).toContain('data-testid="math-step-2"');
    expect(markup).not.toContain('data-testid="math-total-unitary"');
    expect(markup).toContain('data-testid="math-final"');
  });

  it("toggles symbolic vs polar through initialPolar and aria-pressed", () => {
    const symbolic = renderToString(<MathPanel circuit={h3One} lang="en" />);
    const polar = renderToString(
      <MathPanel circuit={h3One} lang="en" initialPolar />,
    );
    expect(symbolic).not.toBe(polar);
    expect(tagFor(symbolic, "math-toggle-symbolic")).toContain(
      'aria-pressed="true"',
    );
    expect(tagFor(symbolic, "math-toggle-polar")).toContain(
      'aria-pressed="false"',
    );
    expect(tagFor(polar, "math-toggle-symbolic")).toContain(
      'aria-pressed="false"',
    );
    expect(tagFor(polar, "math-toggle-polar")).toContain(
      'aria-pressed="true"',
    );
  });

  it("renders EN and ES copy for toggles and headings", () => {
    const en = renderToString(<MathPanel circuit={h3One} lang="en" />);
    const es = renderToString(<MathPanel circuit={h3One} lang="es" />);
    expect(en).toContain("Symbolic");
    expect(en).toContain("Polar");
    expect(es).toContain("Simbólica");
    expect(es).toContain("Derivación simbólica");
    expect(es).toContain("Estado final");
    expect(es).toContain("Normalizada");
    expect(en).toContain("Normalized");
  });

  it("shows an omitted-actions notice when a step has more than 12 terms", () => {
    const en = renderToString(<MathPanel circuit={wide3} lang="en" />);
    expect(en).toContain("+15 more terms");
    const es = renderToString(<MathPanel circuit={wide3} lang="es" />);
    expect(es).toContain("+15 términos más");
  });
});

describe("math panel ADR-008 isolation", () => {
  it("stays client-safe, isolated from forbidden modules and free of prohibited suppressions", () => {
    const source = readFileSync(
      fileURLToPath(new URL("./math-panel.tsx", import.meta.url)),
      "utf8",
    );
    expect(source.startsWith('"use client";')).toBe(true);
    expect(source).not.toMatch(/from ["'][^"']*(cpu|ternary|simulator)/);
    expect(source.toLowerCase()).not.toContain("zod");
    expect(source).not.toMatch(/:\s*any\b/);
    expect(source).not.toMatch(/\bas\s+any\b/);
    expect(source).not.toContain("@ts-ignore");
    expect(source).not.toContain("@ts-expect-error");
    expect(source).not.toContain("eslint-disable");
    expect(source).not.toMatch(/\b(window|document|localStorage)\b/);
  });
});
