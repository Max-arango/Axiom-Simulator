import { describe, expect, it } from "vitest";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { chartExtent, energyDrift, seriesPolyline, sliceTelemetry, thermalSeries } from "@/thermal/telemetry.ts";

describe("thermal telemetry", () => {
  const field = [
    [0, 2],
    [4, 6],
  ];

  it("reports min, max, mean, and the finite-volume energy", () => {
    const slice = sliceTelemetry(field, 1, 1);
    expect(slice.min).toBe(0);
    expect(slice.max).toBe(6);
    expect(slice.mean).toBe(3);
    // Weights: corners are 1/4, so E = (0+2+4+6)/4 = 3 when dx = dy = 1.
    expect(slice.energy).toBeCloseTo(3, 12);
  });

  it("tracks a probe and the drift from the first frame", () => {
    const volume = [field, field.map((row) => row.map((value) => value + 1))];
    const series = thermalSeries([0, 0.5], volume, 1, 1, { i: 1, j: 1 });
    expect(series).toHaveLength(2);
    expect(series[0].probe).toBe(6);
    expect(series[1].probe).toBe(7);
    expect(series[1].max).toBe(7);
    expect(energyDrift(series[0].energy, series[1].energy)).toBeCloseTo(series[1].energy - series[0].energy, 12);
    expect(() => energyDrift(Number.NaN, 1)).toThrow(InvalidInputError);
  });

  it("draws the hotter value toward the top of the chart", () => {
    const series = thermalSeries(
      [0, 1],
      [
        [
          [0, 0],
          [0, 0],
        ],
        [
          [2, 2],
          [2, 2],
        ],
      ],
      1,
      1,
      null,
    );
    const extent = chartExtent(series.flatMap((point) => [point.min, point.max, point.mean]));
    const path = seriesPolyline(series, "max", 100, 40, extent);
    expect(path.startsWith("M")).toBe(true);
    const ys = path.match(/ (\d+\.\d+)/g)?.map((part) => Number(part.trim())) ?? [];
    expect(ys[1]).toBeLessThan(ys[0]);
  });

  it("rejects a probe outside the frame", () => {
    expect(() => thermalSeries([0], [field], 1, 1, { i: 4, j: 0 })).toThrow(InvalidInputError);
  });
});
