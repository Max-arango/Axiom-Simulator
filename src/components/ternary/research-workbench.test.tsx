// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  RESEARCH_EXPERIMENT_PRESETS,
  compareWithBinaryBaseline,
  computeConversionCost,
  runExperiment,
  serializeExperimentResult,
  type ExperimentConfig,
  type System,
} from "@/lib/ternary";
import { ResearchWorkbench } from "./research-workbench";

const SYSTEMS: readonly System[] = ["balanced", "unbalanced"];
const DEFAULT_PRESET = RESEARCH_EXPERIMENT_PRESETS[0];

function presetFor(id: string): ExperimentConfig {
  const preset = RESEARCH_EXPERIMENT_PRESETS.find((entry) => entry.id === id);
  if (!preset) throw new Error(`missing research preset "${id}"`);
  return preset;
}

function configFor(
  id: string,
  seed: number,
  system: System,
): ExperimentConfig {
  return { ...presetFor(id), seed, system };
}

afterEach(() => {
  cleanup();
});

describe("ResearchWorkbench experiment runner", () => {
  it("runs presets with the edited seed and system in both modes", () => {
    for (const system of SYSTEMS) {
      cleanup();
      render(<ResearchWorkbench system={system} />);

      const initial = runExperiment(
        configFor(DEFAULT_PRESET.id, DEFAULT_PRESET.seed, system),
      );
      expect(screen.getByTestId("research-digest").textContent).toBe(
        initial.digest,
      );
      expect(screen.getByTestId("research-row-count").textContent).toBe(
        `${initial.rows.length} rows`,
      );

      fireEvent.change(screen.getByTestId("research-preset-select"), {
        target: { value: "preset-gate-distribution" },
      });
      const gatePreset = presetFor("preset-gate-distribution");
      const seedInput = screen.getByTestId("research-seed-input");
      expect((seedInput as HTMLInputElement).value).toBe(
        String(gatePreset.seed),
      );

      fireEvent.change(seedInput, { target: { value: "42" } });
      fireEvent.click(screen.getByTestId("research-run"));

      const expected = runExperiment(
        configFor("preset-gate-distribution", 42, system),
      );
      expect(screen.getByTestId("research-digest").textContent).toBe(
        expected.digest,
      );
      expect(screen.getByTestId("research-result-kind").textContent).toBe(
        "gate-distribution",
      );
      expect(screen.getByTestId("research-row-count").textContent).toBe(
        `${expected.rows.length} rows`,
      );
      expect(screen.getByTestId("research-sweep-table").textContent).toContain(
        "NOT",
      );
      expect(screen.getByTestId("research-system").textContent).toBe(
        `${system} system`,
      );
    }
  });

  it("marks the exact canonical digest reproducible and detects mismatches", () => {
    render(<ResearchWorkbench system="balanced" />);
    const initial = runExperiment(
      configFor(DEFAULT_PRESET.id, DEFAULT_PRESET.seed, "balanced"),
    );

    fireEvent.click(screen.getByTestId("research-verify"));
    expect(screen.getByTestId("research-reproducibility").textContent).toBe(
      "Reproducible",
    );
    expect(screen.getByTestId("research-digest-match").textContent).toBe(
      "digestMatch true · diffs 0",
    );
    expect(screen.getByTestId("research-digest").textContent).toBe(
      initial.digest,
    );

    const changedSeed = (initial.config.seed + 1) >>> 0;
    fireEvent.change(screen.getByTestId("research-seed-input"), {
      target: { value: String(changedSeed) },
    });
    fireEvent.click(screen.getByTestId("research-verify"));

    expect(screen.getByTestId("research-reproducibility").textContent).toBe(
      "Mismatch",
    );
    expect(screen.getByTestId("research-digest-match").textContent).toContain(
      "digestMatch false",
    );
    expect(screen.getByTestId("research-diffs").textContent).toContain(
      "config.seed",
    );
  });
});

describe("ResearchWorkbench export", () => {
  it("shows the canonical serialized JSON and a guarded download control", () => {
    render(<ResearchWorkbench system="balanced" />);
    const initial = runExperiment(
      configFor(DEFAULT_PRESET.id, DEFAULT_PRESET.seed, "balanced"),
    );

    expect(screen.getByTestId("research-json").textContent).toBe(
      serializeExperimentResult(initial),
    );

    const download = screen.getByTestId("research-download");
    expect(download.textContent).toBe("Download");
    fireEvent.click(download);
    expect(screen.getByTestId("research-download-status").textContent).toMatch(
      /Download/,
    );
  });
});

describe("ResearchWorkbench binary baseline comparator", () => {
  it("switches trit width and benchmark against the library comparison", () => {
    render(<ResearchWorkbench system="balanced" />);

    const initial = compareWithBinaryBaseline("n-trit-adder", {
      system: "balanced",
      width: 6,
    });
    expect(screen.getByTestId("research-baseline-target").textContent).toBe(
      "n-trit-adder",
    );
    expect(
      screen.getByTestId("research-baseline-ternary-width").textContent,
    ).toBe("6 trits");
    expect(
      screen.getByTestId("research-baseline-binary-width").textContent,
    ).toBe(`${initial.binaryWordWidth} bits`);
    expect(screen.getByTestId("research-baseline-table").textContent).toContain(
      "gate count",
    );

    fireEvent.change(screen.getByTestId("research-width-select"), {
      target: { value: "3" },
    });
    const widthThree = compareWithBinaryBaseline("n-trit-adder", {
      system: "balanced",
      width: 3,
    });
    expect(
      screen.getByTestId("research-baseline-ternary-width").textContent,
    ).toBe("3 trits");
    expect(
      screen.getByTestId("research-baseline-binary-width").textContent,
    ).toBe(`${widthThree.binaryWordWidth} bits`);

    fireEvent.change(screen.getByTestId("research-benchmark-select"), {
      target: { value: "shift-register" },
    });
    const shiftRegister = compareWithBinaryBaseline("shift-register", {
      system: "balanced",
      width: 3,
    });
    expect(screen.getByTestId("research-baseline-target").textContent).toBe(
      "shift-register",
    );
    expect(
      screen.getByTestId("research-baseline-ternary-width").textContent,
    ).toBe("3 trits");
    expect(
      screen.getByTestId("research-methodology").textContent,
    ).toBe(shiftRegister.methodologyNote);
    expect(screen.getByTestId("research-assumptions").textContent).toContain(
      "TRIT_REG",
    );
    expect(screen.getByTestId("research-baseline-table").textContent).toContain(
      "state elements",
    );
  });

  it("renders system-specific baseline counts in both modes", () => {
    for (const system of SYSTEMS) {
      cleanup();
      render(<ResearchWorkbench system={system} />);
      const cost = computeConversionCost(6, system);
      expect(screen.getByTestId("research-system").textContent).toBe(
        `${system} system`,
      );
      expect(screen.getByTestId("research-baseline-wasted").textContent).toBe(
        String(cost.wastedBinaryStates),
      );
      expect(
        screen.getByTestId("research-baseline-conversion-ops").textContent,
      ).toBe(String(cost.conversionOperations));
    }
  });
});
