import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { validate, type System } from "@/lib/ternary";
import {
  LogicalWaveform,
  WAVEFORM_PRESETS,
  presetCircuit,
  type WaveformPresetId,
} from "./logical-waveform";

function tritLabels(html: string): string[] {
  return Array.from(
    html.matchAll(/inline-flex[^"]*tabular-nums[^"]*"[^>]*>([^<]+)</g),
    (match) => match[1],
  );
}

const SYSTEMS: System[] = ["balanced", "unbalanced"];
const PRESETS: WaveformPresetId[] = ["half-adder", "comparator", "inverter-chain"];

describe("LogicalWaveform renders and integrates the waveform engine", () => {
  it("renders the balanced half-adder trace with an accessible SVG", () => {
    const html = renderToString(<LogicalWaveform system="balanced" />);
    expect(html).toContain("Logical waveform");
    expect(html).toContain("Logical Levels (non-physical)");
    expect(html).toContain("Half Adder");
    expect(html).toContain("Comparator");
    expect(html).toContain("Inverter Chain");
    expect(html).toContain("Exhaustive");
    expect(html).toContain("Ramp");
    expect(html).toContain("Sweep");
    expect(html).toContain("Hold");
    expect(html).toContain("9 steps");
    expect(html).toContain("6 signals");
    expect(html).toContain("balanced domain");
    expect(html).toContain("Step 1 / 9");
    expect(html).toContain("<svg");
    expect(html).toContain('role="img"');
    expect(html).toContain("Step cursor");
    expect(html).toContain("Stimulus frame");
  });

  it("balanced trit cells stay inside {-1, 0, +1}", () => {
    const html = renderToString(<LogicalWaveform system="balanced" />);
    const labels = tritLabels(html);
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(["-1", "0", "+1"]).toContain(label);
    }
  });

  it("renders the unbalanced trace in the 0/1/2 alphabet", () => {
    const html = renderToString(<LogicalWaveform system="unbalanced" />);
    expect(html).toContain("unbalanced domain");
    expect(html).toContain("Logical Levels (non-physical)");
    const labels = tritLabels(html);
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(["0", "1", "2"]).toContain(label);
    }
    expect(labels).not.toContain("+1");
  });

  it("every built-in preset is a valid circuit in both systems", () => {
    expect(WAVEFORM_PRESETS).toHaveLength(PRESETS.length);
    for (const system of SYSTEMS) {
      for (const id of PRESETS) {
        const circuit = presetCircuit(id, system);
        expect(circuit.system).toBe(system);
        expect(validate(circuit).ok).toBe(true);
      }
    }
  });
});
