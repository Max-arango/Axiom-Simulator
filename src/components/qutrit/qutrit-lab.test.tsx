// Render smoke + pure-model tests for the Qutrit lab UI. Like the ternary
// component tests, this uses react-dom/server (no jsdom) for the static markup
// and exercises the extracted pure model for interactive logic.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { QUTRIT_PRESETS } from "@/lib/qutrit";
import { QutritLab } from "./qutrit-lab";
import { QutritMetricsBar } from "./metrics-bar";
import { GellMannPanel } from "./gellmann-panel";
import { formatEntropyTrits } from "./format";
import {
  addSingleGate,
  clearGates,
  emptyQutritState,
  loadPreset,
  moveStep,
  insertStep,
  setInitialState,
  runQutritState,
  runNoisyQutritState,
  setNoiseChannel,
  setNoiseP,
  sampleSnapshot,
  snapshotAt,
} from "./qutrit-model";
import { parseCircuitDocument, serializeCircuit } from "@/lib/qutrit";

function finalSnapshot(presetId: string) {
  const state = loadPreset(presetId);
  const result = runQutritState(state);
  return {
    state,
    snapshot: snapshotAt(result, result.snapshots.length - 1),
  };
}

function collectFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? collectFiles(path) : [path];
  });
}

const BLOCKED_IMPORTS = [
  ["@/lib/", "tern", "ary"].join(""),
  ["@/components/", "tern", "ary"].join(""),
  ["lib/", "tern", "ary/"].join(""),
  ["components/", "tern", "ary/"].join(""),
];
const BLOCKED_RANDOM = ["Math.", "rand", "om"].join("");

describe("Qutrit lab presets", () => {
  it("loads and simulates all four curated presets", () => {
    expect(QUTRIT_PRESETS).toHaveLength(4);
    for (const preset of QUTRIT_PRESETS) {
      const state = loadPreset(preset.id);
      expect(state.mode).toBe(preset.circuit.numQutrits);
      expect(state.steps).toEqual(preset.circuit.steps);
      const result = runQutritState(state);
      expect(result.snapshots).toHaveLength(preset.circuit.steps.length + 1);
      expect(result.finalProbabilities).toHaveLength(state.mode === 1 ? 3 : 9);
    }
  });

  it("generalized Bell preset reports one trit of entropy", () => {
    const { state, snapshot } = finalSnapshot("generalized-bell");
    expect(formatEntropyTrits(snapshot.entropy.trits)).toBe("1.000 trits");
    const html = renderToString(
      <QutritMetricsBar mode={state.mode} snapshot={snapshot} depth={state.steps.length} />,
    );
    expect(html).toContain("1.000 trits");
    expect(html).toContain("ℂ⁹");
  });
});

describe("Qutrit lab circuit model", () => {
  it("adds a gate and clears the circuit", () => {
    let state = emptyQutritState(1);
    state = addSingleGate(state, "H3", 0, 0);
    expect(state.steps).toHaveLength(1);
    const result = runQutritState(state);
    expect(result.snapshots).toHaveLength(2);
    expect(result.finalProbabilities[0]).toBeCloseTo(1 / 3, 10);

    state = clearGates(state);
    expect(state.steps).toHaveLength(0);
    expect(runQutritState(state).snapshots).toHaveLength(1);
  });

  it("moves and inserts steps", () => {
    let state = emptyQutritState(1);
    state = addSingleGate(state, "X3", 0, 0);
    state = addSingleGate(state, "Z3", 0, 0);
    expect(state.steps[0].gate).toBe("X3");
    
    state = moveStep(state, 0, "down");
    expect(state.steps[0].gate).toBe("Z3");
    expect(state.steps[1].gate).toBe("X3");

    state = insertStep(state, 0, { kind: "single", gate: "H3", target: 0 });
    expect(state.steps).toHaveLength(3);
    expect(state.steps[0].gate).toBe("H3");
  });

  it("changes initial state", () => {
    let state = emptyQutritState(1);
    state = setInitialState(state, 2);
    expect(state.initial).toBe(2);
    const result = runQutritState(state);
    expect(result.snapshots[0].probabilities[2]).toBeCloseTo(1, 10);
  });

  it("serializes and parses circuit documents", () => {
    const state = loadPreset("equal-superposition");
    const doc = {
      schemaVersion: 1 as const,
      name: "Test",
      initial: state.initial,
      steps: [...state.steps],
    };
    const json = serializeCircuit(doc);
    const res = parseCircuitDocument(json);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.document.initial).toBe(0);
      expect(res.document.steps).toHaveLength(1);
    }
  });

  it("returns error on invalid circuit document JSON", () => {
    const res = parseCircuitDocument("{ invalid json }");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBeDefined();
    }
  });

  it("samples seeded shots deterministically", () => {
    const { snapshot } = finalSnapshot("equal-superposition");
    const first = sampleSnapshot(snapshot, 1024, 42);
    const again = sampleSnapshot(snapshot, 1024, 42);
    const different = sampleSnapshot(snapshot, 1024, 7);

    expect(first.counts).toEqual(again.counts);
    expect(first.counts.reduce((sum, count) => sum + count, 0)).toBe(1024);
    expect(different.counts).not.toEqual(first.counts);
  });
});

describe("Qutrit lab render", () => {
  it("renders the workbench heading, simulator link, metrics, noise controls and four tabs", () => {
    const html = renderToString(<QutritLab />);
    expect(html).toContain("Qutrit Lab");
    expect(html).toContain('data-testid="qutrit-workbench"');
    expect(html).toContain('data-testid="qutrit-metrics"');
    expect(html).toContain('href="/simulator"');
    expect(html).toContain('role="tablist"');
    expect((html.match(/role="tab"/g) ?? []).length).toBe(4);
    expect(html).toContain("Statevector");
    expect(html).toContain("Density Matrix");
    expect(html).toContain("Gell-Mann");
    expect(html).toContain("Research");
    expect(html).toContain('data-testid="qutrit-noise-channel"');
    expect(html).toContain('data-testid="qutrit-noise-p"');
  });

  it("renders persistence and measurement controls", () => {
    const html = renderToString(<QutritLab />);
    expect(html).toContain('data-testid="qutrit-save"');
    expect(html).toContain('data-testid="qutrit-export"');
    expect(html).toContain('data-testid="qutrit-import-trigger"');
    expect(html).toContain('data-testid="qutrit-measure-action"');
    expect(html).toContain('data-testid="qutrit-initial-0"');
    expect(html).toContain('data-testid="qutrit-initial-1"');
    expect(html).toContain('data-testid="qutrit-initial-2"');
  });

  it("handles noise state and noisy simulation pure helpers", () => {
    let state = emptyQutritState(1);
    state = addSingleGate(state, "H3", 0, 0);
    state = setNoiseChannel(state, "depolarizing");
    state = setNoiseP(state, 0.2);
    expect(state.noise.channel).toBe("depolarizing");
    expect(state.noise.p).toBe(0.2);

    const noisyResult = runNoisyQutritState(state);
    expect(noisyResult.finalPurity).toBeLessThan(1);
    expect(noisyResult.finalFidelity).toBeGreaterThan(0);
  });

  it("renders eight Gell-Mann components and the pure-state norm", () => {
    const { snapshot } = finalSnapshot("equal-superposition");
    expect(snapshot.blochVectors[0].norm).toBeCloseTo(Math.sqrt(4 / 3), 10);
    const html = renderToString(<GellMannPanel mode={1} snapshot={snapshot} />);
    const components = (html.match(/data-testid="qutrit-gellmann-component"/g) ?? []).length;
    expect(components).toBe(8);
    expect(html).toContain("1.1547");
  });

  it("renders the share button", () => {
    const html = renderToString(<QutritLab />);
    expect(html).toContain('data-testid="qutrit-share"');
  });
});

describe("Qutrit lab ADR-008 boundary", () => {
  it("keeps the qutrit UI free of legacy imports and nondeterministic sampling", () => {
    const root = fileURLToPath(new URL("../../", import.meta.url));
    const files = [
      ...collectFiles(join(root, "components/qutrit")),
      ...collectFiles(join(root, "app/qutrit")),
    ];
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const blocked of BLOCKED_IMPORTS) {
        expect(source.includes(blocked), `${file} imports ${blocked}`).toBe(false);
      }
      expect(source.includes(BLOCKED_RANDOM), `${file} uses ${BLOCKED_RANDOM}`).toBe(false);
    }
  });
});
