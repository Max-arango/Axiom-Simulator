import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import {
  QUTRIT_PRESETS,
  QUTRIT_PRESETS_3Q,
  analyzeQutritPhases,
  simulateQutritCircuit,
  type Matrix,
  type NumQutrits,
  type QutritCircuit,
  type Vector,
} from "@/lib/qutrit";
import {
  PhasePanel,
  filterRegisterEntries,
  formatPhaseDeg,
  phaseAngleToSvg,
  purityColor,
} from "./phase-panel";

interface SnapshotInput {
  readonly state: Vector;
  readonly numQutrits: NumQutrits;
  readonly reducedDensityMatrices: readonly Matrix[];
}

function simulate(circuit: QutritCircuit): SnapshotInput {
  const result = simulateQutritCircuit(circuit);
  const snapshot = result.snapshots[result.snapshots.length - 1];
  if (!snapshot) throw new Error("no snapshot");
  return {
    state: snapshot.state,
    numQutrits: circuit.numQutrits,
    reducedDensityMatrices: snapshot.reducedDensityMatrices,
  };
}

function presetCircuit(id: string, list = QUTRIT_PRESETS): QutritCircuit {
  const preset = list.find((item) => item.id === id || item.circuit.id === id);
  if (!preset) throw new Error(`missing preset ${id}`);
  return preset.circuit;
}

function tagFor(markup: string, testId: string): string {
  const marker = `data-testid="${testId}"`;
  const at = markup.indexOf(marker);
  if (at < 0) throw new Error(`missing test id ${testId}`);
  const start = markup.lastIndexOf("<", at);
  const end = markup.indexOf(">", at);
  return markup.slice(start, end + 1);
}

function countClocks(markup: string): number {
  const matches = markup.match(/data-testid="phase-clock-\d+"/g);
  return matches ? matches.length : 0;
}

const oneQ = simulate(presetCircuit("equal-superposition"));
const bell = simulate(presetCircuit("generalized-bell"));
const ghz = simulate(presetCircuit("preset-ghz3", QUTRIT_PRESETS_3Q));
const partiallyCoherent = simulate({
  id: "partial-coherence",
  name: "partial coherence",
  numQutrits: 2,
  initial: 0,
  steps: [
    { kind: "single", gate: "H3", target: 0 },
    { kind: "single", gate: "R01", target: 1, theta: Math.PI / 4 },
    { kind: "two", gate: "CZ3", control: 0, target: 1 },
  ],
});

describe("phase panel pure helpers", () => {
  it("maps math angles to flipped SVG coordinates", () => {
    const right = phaseAngleToSvg(0, 2);
    expect(right.x).toBeCloseTo(2, 12);
    expect(right.y).toBeCloseTo(0, 12);
    const up = phaseAngleToSvg(Math.PI / 2, 2);
    expect(up.x).toBeCloseTo(0, 12);
    expect(up.y).toBeCloseTo(-2, 12);
    const left = phaseAngleToSvg(Math.PI, 1);
    expect(left.x).toBeCloseTo(-1, 12);
    expect(left.y).toBeCloseTo(0, 12);
  });

  it("formats phase degrees and undefined text in both languages", () => {
    expect(formatPhaseDeg(90, "en")).toBe("90.0°");
    expect(formatPhaseDeg(-45, "es")).toBe("-45.0°");
    expect(formatPhaseDeg(null, "en")).toBe("—");
    expect(formatPhaseDeg(null, "es")).toBe("indefinida");
  });

  it("maps purity from teal/muted to vermilion", () => {
    const low = purityColor(1 / 3);
    const high = purityColor(1);
    expect(low.startsWith("hsl(")).toBe(true);
    expect(high.startsWith("hsl(")).toBe(true);
    expect(low).not.toBe(high);
    expect(purityColor(-2)).toBe(purityColor(0));
    expect(purityColor(2)).toBe(purityColor(1));
  });

  it("filters register entries by magnitude and keeps all when requested", () => {
    const analysis = analyzeQutritPhases(
      bell.state,
      bell.numQutrits,
      bell.reducedDensityMatrices,
    );
    expect(analysis.register).toHaveLength(9);
    const nonzero = filterRegisterEntries(analysis.register, false);
    expect(nonzero).toHaveLength(3);
    expect(nonzero.every((entry) => entry.mag > 1e-9)).toBe(true);
    const all = filterRegisterEntries(analysis.register, true);
    expect(all).toHaveLength(9);
    expect(all).not.toBe(analysis.register);
  });
});

describe("phase panel SSR markup", () => {
  it("renders one simplex dot per qutrit and three disks per qutrit", () => {
    const markup = renderToString(<PhasePanel {...oneQ} lang="en" />);
    expect(markup).toContain('data-testid="qutrit-phase-panel"');
    expect(tagFor(markup, "phase-simplex-q0")).toContain('viewBox="0 0 1 1"');
    expect(tagFor(markup, "phase-simplex-dot-q0")).toContain("cx=");
    for (const pair of ["01", "12", "02"]) {
      expect(tagFor(markup, `phase-disk-q0-${pair}`)).toContain("data-defined=");
    }
    const bellMarkup = renderToString(<PhasePanel {...bell} lang="en" />);
    for (const q of [0, 1]) {
      expect(tagFor(bellMarkup, `phase-simplex-dot-q${q}`)).toContain("cy=");
      for (const pair of ["01", "12", "02"]) {
        expect(tagFor(bellMarkup, `phase-disk-q${q}-${pair}`)).toContain(
          'data-defined="false"',
        );
      }
    }
  });

  it("marks Bell local phases undefined in EN and ES", () => {
    const en = renderToString(<PhasePanel {...bell} lang="en" />);
    const es = renderToString(<PhasePanel {...bell} lang="es" />);
    expect(en).toContain("—");
    expect(es).toContain("indefinida");
    expect(en).toContain("Undefined: no coherence or zero weight");
    expect(es).toContain("Indefinida: sin coherencia o peso nulo");
    expect(en).toMatch(/data-testid="phase-phi1-q0">—/);
    expect(es).toMatch(/data-testid="phase-phi2-q1">indefinida/);
    expect(en).toContain("Phase geometry");
    expect(es).toContain("Geometría de fase");
    expect(en).toContain("Qutrit");
  });

  it("dims the substate needle opacity with coherence for a partially coherent state", () => {
    const markup = renderToString(<PhasePanel {...partiallyCoherent} lang="en" />);
    const disk = tagFor(markup, "phase-disk-q0-01");
    expect(disk).toContain('data-defined="true"');
    const needle = tagFor(markup, "phase-needle-q0-01");
    const match = needle.match(/opacity:([0-9.eE+-]+)/);
    if (!match) throw new Error("missing needle opacity");
    const coherence = 0.5;
    expect(Number(match[1])).toBeCloseTo(0.25 + 0.75 * coherence, 6);
    expect(Number(match[1])).toBeLessThan(1);
  });

  it("renders the HSV phase wheel with quadrant labels", () => {
    const markup = renderToString(<PhasePanel {...oneQ} lang="en" />);
    expect(tagFor(markup, "phase-wheel")).toContain('aria-label=');
    expect(markup).toContain("π/2");
    expect(markup).toContain("-π/2");
    expect(markup).toMatch(/<text[^>]*>π<\/text>/);
    expect(markup).toMatch(/<text[^>]*>0<\/text>/);
    expect((markup.match(/<path /g) ?? []).length).toBeGreaterThanOrEqual(72);
  });

  it("shows only nonzero GHZ register clocks by default and all with initialShowAll", () => {
    const compact = renderToString(<PhasePanel {...ghz} lang="en" />);
    const full = renderToString(<PhasePanel {...ghz} lang="en" initialShowAll />);
    expect(countClocks(compact)).toBe(3);
    expect(countClocks(full)).toBe(27);
    const toggleCompact = tagFor(compact, "phase-show-all-toggle");
    expect(toggleCompact).toContain('aria-pressed="false"');
    expect(compact).toContain("Show all");
    const toggleFull = tagFor(full, "phase-show-all-toggle");
    expect(toggleFull).toContain('aria-pressed="true"');
    expect(full).toContain("Show nonzero only");
    expect(compact).toContain("|000⟩");
    expect(compact).toContain("|111⟩");
    expect(compact).toContain("|222⟩");
  });

  it("renders Spanish toggle copy", () => {
    const compact = renderToString(<PhasePanel {...ghz} lang="es" />);
    const full = renderToString(<PhasePanel {...ghz} lang="es" initialShowAll />);
    expect(compact).toContain("Mostrar todos");
    expect(full).toContain("Solo no nulas");
    expect(compact).toContain("Fases globales del registro");
  });

  it("renders an error note instead of throwing for mismatched state dimensions", () => {
    const markup = renderToString(
      <PhasePanel
        state={oneQ.state}
        numQutrits={2}
        reducedDensityMatrices={bell.reducedDensityMatrices}
        lang="en"
      />,
    );
    expect(markup).toContain('data-testid="phase-error"');
    expect(markup).toContain("Phase analysis unavailable");
  });
});

describe("phase panel ADR-008 isolation", () => {
  it("stays client-safe, isolated from forbidden modules and free of prohibited suppressions", () => {
    const source = readFileSync(
      fileURLToPath(new URL("./phase-panel.tsx", import.meta.url)),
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
