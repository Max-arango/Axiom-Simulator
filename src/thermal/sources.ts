// Heat sources and sinks.
//
// Q is a volumetric power density [W/m³]. The temperature equation absorbs it as
//   s = Q / (ρ c)
// so ∂T/∂t = α ∇²T + s. Positive Q (and positive s) heats; negative Q is a sink.
// The lab also uses nondimensional temperature rates directly, when no SI material
// is in play. Both paths reject non-finite samples.

import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import type { Material } from "@/thermal/materials.ts";
import { compileThermalField, type ThermalField } from "@/thermal/field.ts";

export interface HeatPower {
  readonly name: string;
  /** Volumetric power Q(x, y, t) [W/m³]. Positive heats, negative cools. */
  readonly power: (x: number, y: number, t: number) => number;
}

export type TemperatureRate = (x: number, y: number, t: number) => number;

function assertFinitePoint(x: number, y: number, t: number): void {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(t)) {
    throw new InvalidInputError("heat source coordinates must be finite");
  }
}

/** s = Q / (ρ c) for a material's volumetric heat capacity. */
export function temperatureRateFromPower(source: HeatPower, material: Material): TemperatureRate {
  const capacity = material.density * material.specificHeat;
  if (!Number.isFinite(capacity) || !(capacity > 0)) {
    throw new InvalidInputError("material volumetric heat capacity ρ c must be finite and > 0");
  }
  return (x, y, t) => {
    assertFinitePoint(x, y, t);
    const power = source.power(x, y, t);
    if (!Number.isFinite(power)) {
      throw new InvalidInputError(`heat source '${source.name}' produced a non-finite power`);
    }
    const rate = power / capacity;
    if (!Number.isFinite(rate)) {
      throw new InvalidInputError(`heat source '${source.name}' produced a non-finite temperature rate`);
    }
    return rate;
  };
}

/** Constant temperature rate s [temperature / time]. Negative is a uniform sink. */
export function constantRate(rate: number): TemperatureRate {
  if (!Number.isFinite(rate)) {
    throw new InvalidInputError(`temperature rate must be finite (got ${rate})`);
  }
  return (x, y, t) => {
    assertFinitePoint(x, y, t);
    return rate;
  };
}

/** s = amplitude · exp(-(x² + y²) / 2). Amplitude may be negative (a central sink). */
export function gaussianRate(amplitude: number): TemperatureRate {
  if (!Number.isFinite(amplitude)) {
    throw new InvalidInputError(`gaussian source amplitude must be finite (got ${amplitude})`);
  }
  return (x, y, t) => {
    assertFinitePoint(x, y, t);
    const value = amplitude * Math.exp(-(x * x + y * y) / 2);
    if (!Number.isFinite(value)) {
      throw new InvalidInputError("gaussian source produced a non-finite temperature rate");
    }
    return value;
  };
}

/** Compile a source/sink temperature rate from an Axiom expression in x, y, t. */
export function compileSourceField(source: string): { field: ThermalField; rate: TemperatureRate } {
  const field = compileThermalField(source, ["x", "y", "t"]);
  const rate: TemperatureRate = (x, y, t) => field.evaluate(x, y, t);
  return { field, rate };
}
