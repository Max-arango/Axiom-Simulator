// Materials for the heat equation.
//
// Fourier's law and the storage term give the diffusivity that the solver marches:
//   ρ c ∂T/∂t = ∇·(k ∇T) + Q
//   α = k / (ρ c)
//   ∂T/∂t = α ∇²T + Q / (ρ c)
//
// k is thermal conductivity [W/(m·K)], ρ density [kg/m³], c specific heat [J/(kg·K)],
// α diffusivity [m²/s]. Every preset stores those four numbers with α computed from
// the identity, never typed in by hand. The "lab" preset is the nondimensional
// material α = 0.5 already used by the Thermal Lab controls.
//
// Nominal solid/fluid values are standard room-temperature (~300 K) figures
// (conductivity, density, specific heat) used as constants — not a temperature-
// dependent material model.

import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";

export interface Material {
  readonly id: string;
  readonly name: string;
  /** Thermal conductivity k [W/(m·K)]. */
  readonly conductivity: number;
  /** Density ρ [kg/m³]. */
  readonly density: number;
  /** Specific heat c [J/(kg·K)]. */
  readonly specificHeat: number;
  /** Thermal diffusivity α = k / (ρ c) [m²/s]. */
  readonly diffusivity: number;
}

export interface MaterialSpec {
  id: string;
  name: string;
  conductivity: number;
  density: number;
  specificHeat: number;
}

function assertPositive(name: string, value: number): void {
  if (!Number.isFinite(value) || !(value > 0)) {
    throw new InvalidInputError(`${name} must be finite and > 0 (got ${value})`);
  }
}

/** α = k / (ρ c). Rejects non-positive or non-finite inputs and a non-finite quotient. */
export function thermalDiffusivity(conductivity: number, density: number, specificHeat: number): number {
  assertPositive("conductivity k", conductivity);
  assertPositive("density ρ", density);
  assertPositive("specific heat c", specificHeat);
  const alpha = conductivity / (density * specificHeat);
  if (!Number.isFinite(alpha) || !(alpha > 0)) {
    throw new InvalidInputError(`diffusivity α = k/(ρ c) is not finite and positive (got ${alpha})`);
  }
  return alpha;
}

export function defineMaterial(spec: MaterialSpec): Material {
  if (typeof spec.id !== "string" || spec.id.trim() === "") {
    throw new InvalidInputError("material id must be a non-empty string");
  }
  if (typeof spec.name !== "string" || spec.name.trim() === "") {
    throw new InvalidInputError("material name must be a non-empty string");
  }
  const diffusivity = thermalDiffusivity(spec.conductivity, spec.density, spec.specificHeat);
  return Object.freeze({
    id: spec.id,
    name: spec.name,
    conductivity: spec.conductivity,
    density: spec.density,
    specificHeat: spec.specificHeat,
    diffusivity,
  });
}

const PRESET_SPECS: readonly MaterialSpec[] = [
  { id: "lab", name: "Lab", conductivity: 0.5, density: 1, specificHeat: 1 },
  { id: "copper", name: "Copper", conductivity: 401, density: 8960, specificHeat: 385 },
  { id: "aluminum", name: "Aluminum", conductivity: 237, density: 2700, specificHeat: 897 },
  { id: "water", name: "Water", conductivity: 0.598, density: 997, specificHeat: 4182 },
  { id: "air", name: "Air", conductivity: 0.0262, density: 1.177, specificHeat: 1005 },
  { id: "glass", name: "Glass", conductivity: 1.05, density: 2500, specificHeat: 840 },
];

export const MATERIAL_PRESETS: readonly Material[] = Object.freeze(PRESET_SPECS.map(defineMaterial));

export function materialById(id: string): Material | undefined {
  return MATERIAL_PRESETS.find((material) => material.id === id);
}
