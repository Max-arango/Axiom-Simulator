// Time-series telemetry for the thermal plate: extrema, the mean, the
// finite-volume energy, and an optional probe node. The solver already stores
// every frame, so the chart reads the volume instead of inventing a second march.

import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { integrateField } from "@/thermal/invariants.ts";

export interface SliceTelemetry {
  min: number;
  max: number;
  mean: number;
  energy: number;
}

export interface SeriesPoint {
  time: number;
  min: number;
  max: number;
  mean: number;
  energy: number;
  probe: number | null;
}

export function sliceTelemetry(
  field: readonly (readonly number[])[],
  dx: number,
  dy: number,
): SliceTelemetry {
  const nx = field.length;
  if (nx < 1) throw new InvalidInputError("slice telemetry needs a field");
  const ny = field[0]?.length ?? 0;
  if (ny < 1) throw new InvalidInputError("slice telemetry needs a field");
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < nx; i++) {
    const row = field[i];
    if (!row || row.length !== ny) throw new InvalidInputError(`slice telemetry row ${i} is ragged`);
    for (let j = 0; j < ny; j++) {
      const value = row[j];
      if (!Number.isFinite(value)) {
        throw new InvalidInputError(`slice telemetry sample (${i}, ${j}) is not finite`);
      }
      if (value < min) min = value;
      if (value > max) max = value;
      sum += value;
      count += 1;
    }
  }
  return {
    min,
    max,
    mean: sum / count,
    energy: integrateField(field, dx, dy),
  };
}

export function thermalSeries(
  time: readonly number[],
  volume: readonly (readonly (readonly number[])[])[],
  dx: number,
  dy: number,
  probe: { i: number; j: number } | null,
): SeriesPoint[] {
  if (time.length !== volume.length) {
    throw new InvalidInputError(`telemetry has ${volume.length} frames for ${time.length} times`);
  }
  if (time.length < 1) throw new InvalidInputError("telemetry needs at least one frame");
  const points: SeriesPoint[] = [];
  for (let n = 0; n < volume.length; n++) {
    if (!Number.isFinite(time[n])) throw new InvalidInputError(`telemetry time ${n} is not finite`);
    const slice = sliceTelemetry(volume[n], dx, dy);
    let probeValue: number | null = null;
    if (probe) {
      const row = volume[n][probe.i];
      const value = row ? row[probe.j] : undefined;
      if (value === undefined || !Number.isFinite(value)) {
        throw new InvalidInputError(`probe (${probe.i}, ${probe.j}) is outside frame ${n}`);
      }
      probeValue = value;
    }
    points.push({ time: time[n], ...slice, probe: probeValue });
  }
  return points;
}

/** E(t) − E(0). Zero, within roundoff, on a source-free adiabatic plate. */
export function energyDrift(initial: number, current: number): number {
  if (!Number.isFinite(initial) || !Number.isFinite(current)) {
    throw new InvalidInputError("energy drift requires finite energies");
  }
  return current - initial;
}

export interface ChartPoint {
  x: number;
  y: number;
}

export function chartExtent(values: readonly number[]): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1 };
  if (max - min < 1e-12) return { min: min - 1, max: max + 1 };
  const pad = (max - min) * 0.08;
  return { min: min - pad, max: max + pad };
}

/** Map a series onto a viewBox. y grows downward, so the max temperature is at the top. */
export function seriesPolyline(
  series: readonly SeriesPoint[],
  key: "min" | "max" | "mean" | "probe",
  width: number,
  height: number,
  extent: { min: number; max: number },
): string {
  if (!(width > 0) || !(height > 0)) throw new InvalidInputError("chart size must be positive");
  const span = extent.max - extent.min;
  if (!(span > 0)) throw new InvalidInputError("chart extent must be positive");
  const usable = series.filter((point) => {
    const value = point[key];
    return typeof value === "number" && Number.isFinite(value);
  });
  if (usable.length === 0) return "";
  const lastTime = usable[usable.length - 1].time;
  const firstTime = usable[0].time;
  const timeSpan = lastTime - firstTime;
  const parts: string[] = [];
  for (let i = 0; i < usable.length; i++) {
    const point = usable[i];
    const value = point[key];
    if (typeof value !== "number") continue;
    const x = timeSpan > 0 ? ((point.time - firstTime) / timeSpan) * width : width / 2;
    const y = height - ((value - extent.min) / span) * height;
    parts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return parts.join(" ");
}
