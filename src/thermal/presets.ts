// Curated Thermal Lab examples. Each one is a complete plate: material, grid,
// initial field, boundary, source, solver, and the picture that should open.
//
// FTCS examples sit at 80% of the CFL limit rx + ry = 1/2. The Crank–Nicolson
// showcase uses four times that limit, which explicit FTCS must refuse.
// Metal plates use room-temperature α = k / (ρ c) and a centimeter-scale
// domain so diffusion is visible in a short march. Lab plates stay nondimensional.

import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { buildGrid } from "@/simulator/mathlab/pde/grid.ts";
import type { Heat2DParams } from "@/simulator/mathlab/pde/heat2d.ts";
import type { Grid1D } from "@/simulator/mathlab/pde/types.ts";
import type { ColormapId } from "@/thermal/colormaps.ts";
import { compileThermalField } from "@/thermal/field.ts";
import { materialById } from "@/thermal/materials.ts";
import { constantRate, gaussianRate, type TemperatureRate } from "@/thermal/sources.ts";

export type ThermalSolverId = "ftcs" | "crank-nicolson";
export type ThermalSourceId = "none" | "center" | "sink" | "dipole" | "plate";
export type ThermalInitialId = "hot-center" | "hot-edge" | "uniform" | "expression";
export type ThermalBoundaryMode = "dirichlet" | "adiabatic";

export interface ThermalExample {
  readonly id: string;
  readonly title: { readonly en: string; readonly es: string };
  readonly summary: { readonly en: string; readonly es: string };
  readonly badges: readonly string[];
  readonly materialId: string;
  readonly solver: ThermalSolverId;
  readonly boundaryMode: ThermalBoundaryMode;
  readonly source: ThermalSourceId;
  readonly initialPreset: ThermalInitialId;
  readonly expression: string;
  readonly gridX: Grid1D;
  readonly gridY: Grid1D;
  readonly boundary: { readonly left: number; readonly right: number; readonly bottom: number; readonly top: number };
  readonly steps: number;
  /** Multiple of the FTCS stability limit. 0.8 is safe for FTCS; 4 is the stiff showcase. */
  readonly cflFraction: number;
  readonly showIsotherms: boolean;
  readonly showFlux: boolean;
  readonly colormap: ColormapId;
  readonly contourCount: number;
  readonly unit: string;
}

export const HOT_CENTER_INITIAL = (x: number, y: number): number => Math.exp(-(x * x + y * y) / 2);
export const HOT_EDGE_INITIAL = (x: number): number => Math.exp(-((x + 5) * (x + 5)) / 2);
export const UNIFORM_INITIAL = (): number => 1;

const BUILTIN_INITIAL: Record<Exclude<ThermalInitialId, "expression">, (x: number, y: number) => number> = {
  "hot-center": HOT_CENTER_INITIAL,
  "hot-edge": HOT_EDGE_INITIAL,
  uniform: UNIFORM_INITIAL,
};

function assertFinitePoint(x: number, y: number, t: number): void {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(t)) {
    throw new InvalidInputError("heat source coordinates must be finite");
  }
}

/** Paired Gaussians: a source at x = +1.6 and a sink at x = −1.6. */
export function dipoleTemperatureRate(x: number, y: number, t: number): number {
  assertFinitePoint(x, y, t);
  const hot = Math.exp(-((x - 1.6) * (x - 1.6) + y * y) / 1.2);
  const cold = Math.exp(-((x + 1.6) * (x + 1.6) + y * y) / 1.2);
  const rate = 0.28 * (hot - cold);
  if (!Number.isFinite(rate)) throw new InvalidInputError("dipole source produced a non-finite temperature rate");
  return rate;
}

/** Three local heaters on the 12 cm aluminum plate. */
export function plateTemperatureRate(x: number, y: number, t: number): number {
  assertFinitePoint(x, y, t);
  const spots = [
    { x: 0.03, y: 0.085, width: 0.00012, amplitude: 12 },
    { x: 0.09, y: 0.04, width: 0.0001, amplitude: 10 },
    { x: 0.065, y: 0.07, width: 0.00008, amplitude: 8 },
  ];
  let rate = 0;
  for (const spot of spots) {
    const dx = x - spot.x;
    const dy = y - spot.y;
    rate += spot.amplitude * Math.exp(-(dx * dx + dy * dy) / spot.width);
  }
  if (!Number.isFinite(rate)) throw new InvalidInputError("plate source produced a non-finite temperature rate");
  return rate;
}

const CENTER_SOURCE = gaussianRate(0.4);
const SINK_SOURCE = constantRate(-0.02);

export function thermalSourceRate(id: ThermalSourceId): TemperatureRate | undefined {
  if (id === "center") return CENTER_SOURCE;
  if (id === "sink") return SINK_SOURCE;
  if (id === "dipole") return dipoleTemperatureRate;
  if (id === "plate") return plateTemperatureRate;
  return undefined;
}

const WALL = (value: number) => ({ left: value, right: value, bottom: value, top: value });

export const THERMAL_EXAMPLES: readonly ThermalExample[] = [
  {
    id: "copper-conduction",
    title: { en: "Copper Heat Conduction", es: "Conducción en cobre" },
    summary: {
      en: "A hot spot in a 5 cm copper plate cools into 20 °C walls. Diffusivity is the measured α = k / (ρ c).",
      es: "Un punto caliente en una placa de cobre de 5 cm se enfría hacia paredes a 20 °C. La difusividad es el α = k / (ρ c) medido.",
    },
    badges: ["Copper", "Dirichlet", "FTCS"],
    materialId: "copper",
    solver: "ftcs",
    boundaryMode: "dirichlet",
    source: "none",
    initialPreset: "expression",
    expression: "20+100*exp(-((x-0.025)^2+(y-0.025)^2)/0.00002)",
    gridX: { xMin: 0, xMax: 0.05, nx: 41 },
    gridY: { xMin: 0, xMax: 0.05, nx: 41 },
    boundary: WALL(20),
    steps: 48,
    cflFraction: 0.8,
    showIsotherms: true,
    showFlux: true,
    colormap: "inferno",
    contourCount: 5,
    unit: "°C",
  },
  {
    id: "thermal-dipole",
    title: { en: "Thermal Dipole (Source & Sink)", es: "Dipolo térmico (fuente y sumidero)" },
    summary: {
      en: "A Gaussian heat source and a paired sink between cold walls. Isotherms and flux settle from hot toward cold.",
      es: "Una fuente gaussiana y un sumidero parejo entre paredes frías. Las isotermas y el flujo se asientan de caliente a frío.",
    },
    badges: ["Source + sink", "Isotherms", "q = −k∇T"],
    materialId: "lab",
    solver: "ftcs",
    boundaryMode: "dirichlet",
    source: "dipole",
    initialPreset: "expression",
    expression: "0",
    gridX: { xMin: -4, xMax: 4, nx: 33 },
    gridY: { xMin: -4, xMax: 4, nx: 33 },
    boundary: WALL(0),
    steps: 80,
    cflFraction: 0.8,
    showIsotherms: true,
    showFlux: true,
    colormap: "coolwarm",
    contourCount: 6,
    unit: "arb.",
  },
  {
    id: "adiabatic-hot-spot",
    title: { en: "Adiabatic Hot Spot", es: "Punto caliente adiabático" },
    summary: {
      en: "Insulated faces and no source. The spot spreads, and the discrete thermal energy stays constant.",
      es: "Caras aisladas y sin fuente. El punto se reparte y la energía térmica discreta permanece constante.",
    },
    badges: ["∂T/∂n = 0", "Energy", "FTCS"],
    materialId: "lab",
    solver: "ftcs",
    boundaryMode: "adiabatic",
    source: "none",
    initialPreset: "hot-center",
    expression: "exp(-(x^2+y^2)/2)",
    gridX: { xMin: -5, xMax: 5, nx: 41 },
    gridY: { xMin: -5, xMax: 5, nx: 41 },
    boundary: WALL(0),
    steps: 40,
    cflFraction: 0.8,
    showIsotherms: true,
    showFlux: true,
    colormap: "magma",
    contourCount: 4,
    unit: "arb.",
  },
  {
    id: "standing-wave",
    title: { en: "Standing Thermal Wave (AST Field)", es: "Onda térmica estacionaria (campo AST)" },
    summary: {
      en: "The AST field sin(π x) sin(π y) on the unit square is a Laplacian eigenmode, so the hump decays without changing shape.",
      es: "El campo AST sin(π x) sin(π y) en el cuadrado unidad es un modo propio del laplaciano: la joroba decae sin cambiar de forma.",
    },
    badges: ["AST", "Eigenmode", "Dirichlet"],
    materialId: "lab",
    solver: "ftcs",
    boundaryMode: "dirichlet",
    source: "none",
    initialPreset: "expression",
    expression: "sin(pi*x)*sin(pi*y)",
    gridX: { xMin: 0, xMax: 1, nx: 31 },
    gridY: { xMin: 0, xMax: 1, nx: 31 },
    boundary: WALL(0),
    steps: 180,
    cflFraction: 0.8,
    showIsotherms: true,
    showFlux: false,
    colormap: "viridis",
    contourCount: 4,
    unit: "arb.",
  },
  {
    id: "stiff-crank-nicolson",
    title: { en: "Stiff Large-Step Showcase (Crank-Nicolson)", es: "Paso largo rígido (Crank-Nicolson)" },
    summary: {
      en: "Δt is four times the FTCS limit, so rₓ + rᵧ = 2. Explicit FTCS refuses it. Crank–Nicolson stays stable.",
      es: "Δt es cuatro veces el límite FTCS, así que rₓ + rᵧ = 2. FTCS explícito lo rechaza. Crank–Nicolson sigue estable.",
    },
    badges: ["Crank–Nicolson", "rₓ + rᵧ > 0.5", "Implicit"],
    materialId: "lab",
    solver: "crank-nicolson",
    boundaryMode: "dirichlet",
    source: "none",
    initialPreset: "hot-center",
    expression: "exp(-(x^2+y^2)/2)",
    gridX: { xMin: -5, xMax: 5, nx: 41 },
    gridY: { xMin: -5, xMax: 5, nx: 41 },
    boundary: WALL(0),
    steps: 12,
    cflFraction: 4,
    showIsotherms: true,
    showFlux: true,
    colormap: "plasma",
    contourCount: 4,
    unit: "arb.",
  },
  {
    id: "aluminum-quench",
    title: { en: "Aluminum Quench / Multi-Source Plate", es: "Temple de aluminio / placa multifuente" },
    summary: {
      en: "Three hot spots on a 12 cm aluminum plate, still fed by local sources, quench into 20 °C cooling walls.",
      es: "Tres puntos calientes en una placa de aluminio de 12 cm, aún alimentados por fuentes locales, se templan contra paredes a 20 °C.",
    },
    badges: ["Aluminum", "Multi-source", "Quench"],
    materialId: "aluminum",
    solver: "ftcs",
    boundaryMode: "dirichlet",
    source: "plate",
    initialPreset: "expression",
    expression:
      "20+90*exp(-((x-0.03)^2+(y-0.085)^2)/0.00012)+75*exp(-((x-0.09)^2+(y-0.04)^2)/0.0001)+60*exp(-((x-0.065)^2+(y-0.07)^2)/0.00008)",
    gridX: { xMin: 0, xMax: 0.12, nx: 37 },
    gridY: { xMin: 0, xMax: 0.12, nx: 37 },
    boundary: WALL(20),
    steps: 36,
    cflFraction: 0.8,
    showIsotherms: true,
    showFlux: true,
    colormap: "inferno",
    contourCount: 5,
    unit: "°C",
  },
];

export function presetById(id: string): ThermalExample | undefined {
  return THERMAL_EXAMPLES.find((preset) => preset.id === id);
}

export function presetAlpha(preset: ThermalExample): number {
  const material = materialById(preset.materialId);
  if (!material) throw new InvalidInputError(`unknown thermal material '${preset.materialId}'`);
  return material.diffusivity;
}

/** Δt = cflFraction × (the FTCS limit). Fraction 1 sits exactly on rx + ry = 1/2. */
export function presetDt(preset: ThermalExample, alpha = presetAlpha(preset)): number {
  const x = buildGrid(preset.gridX);
  const y = buildGrid(preset.gridY);
  const dx = x[1] - x[0];
  const dy = y[1] - y[0];
  const maxDt = 0.5 / (alpha * (1 / (dx * dx) + 1 / (dy * dy)));
  const dt = preset.cflFraction * maxDt;
  if (!Number.isFinite(dt) || !(dt > 0)) {
    throw new InvalidInputError(`preset '${preset.id}' produced a non-finite time step`);
  }
  return dt;
}

export function presetInitial(preset: ThermalExample): (x: number, y: number) => number {
  if (preset.initialPreset !== "expression") return BUILTIN_INITIAL[preset.initialPreset];
  const field = compileThermalField(preset.expression, ["x", "y"]);
  return (x, y) => field.evaluate(x, y);
}

export function presetHeatParams(preset: ThermalExample): Heat2DParams {
  return {
    gridX: { ...preset.gridX },
    gridY: { ...preset.gridY },
    alpha: presetAlpha(preset),
    dt: presetDt(preset),
    steps: preset.steps,
    initial: presetInitial(preset),
    boundary: {
      left: preset.boundary.left,
      right: preset.boundary.right,
      bottom: preset.boundary.bottom,
      top: preset.boundary.top,
    },
  };
}
