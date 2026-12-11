export {
  ThermalFieldError,
  compileThermalField,
  sampleThermalField,
  MAX_FIELD_AST_NODES,
  MAX_FIELD_SOURCE_CHARS,
} from "@/thermal/field.ts";
export type { ThermalField, ThermalVariable } from "@/thermal/field.ts";

export { MATERIAL_PRESETS, defineMaterial, materialById, thermalDiffusivity } from "@/thermal/materials.ts";
export type { Material, MaterialSpec } from "@/thermal/materials.ts";

export {
  compileSourceField,
  constantRate,
  gaussianRate,
  temperatureRateFromPower,
} from "@/thermal/sources.ts";
export type { HeatPower, TemperatureRate } from "@/thermal/sources.ts";

export {
  FTCS_CFL_LIMIT,
  assertFtcsStable,
  assessBounds,
  assessEnergy,
  cellWeight,
  diffusionNumbers,
  fieldRange,
  integrateField,
  weightSum,
} from "@/thermal/invariants.ts";
export type { BoundReport, DiffusionNumbers, EnergyReport } from "@/thermal/invariants.ts";

export { defaultIsothermLevels, extractIsotherms, isothermCanvasPoint } from "@/thermal/isotherms.ts";
export type { Isotherm, IsothermPolyline, ThermalPoint } from "@/thermal/isotherms.ts";

export { PLAYBACK_FRAME_MS, createPlayback, nextPlaybackIndex } from "@/thermal/playback.ts";
export type { PlaybackClock, PlaybackController, PlaybackStep } from "@/thermal/playback.ts";

export { adiabaticBox, dirichletBox, solveThermal } from "@/thermal/solver.ts";
export type { BoundarySpec, ThermalBoundary, ThermalInvariants, ThermalResult, ThermalSolveParams } from "@/thermal/solver.ts";
