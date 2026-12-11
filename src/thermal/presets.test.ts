import { describe, expect, it } from "vitest";
import { NumericalInstabilityError } from "@/simulator/mathlab/core/errors.ts";
import { heat2dCrankNicolson } from "@/simulator/mathlab/pde/crankNicolson.ts";
import { heat2d } from "@/simulator/mathlab/pde/heat2d.ts";
import { compileThermalField } from "@/thermal/field.ts";
import { materialById } from "@/thermal/materials.ts";
import {
  THERMAL_EXAMPLES,
  dipoleTemperatureRate,
  plateTemperatureRate,
  presetAlpha,
  presetById,
  presetDt,
  presetHeatParams,
  presetInitial,
  thermalSourceRate,
} from "@/thermal/presets.ts";
import { adiabaticBox, solveThermal } from "@/thermal/solver.ts";
import type { ThermalBoundary } from "@/thermal/solver.ts";

function wall(preset: (typeof THERMAL_EXAMPLES)[number]): ThermalBoundary {
  const value = preset.boundary.left;
  const side = { kind: "dirichlet" as const, value };
  return { left: side, right: side, bottom: side, top: side };
}

function nearest(axis: readonly number[], target: number): number {
  let best = 0;
  let distance = Infinity;
  for (let i = 0; i < axis.length; i++) {
    const gap = Math.abs(axis[i] - target);
    if (gap < distance) {
      distance = gap;
      best = i;
    }
  }
  return best;
}

describe("thermal examples", () => {
  it("publishes six distinct, badged physical presets", () => {
    expect(THERMAL_EXAMPLES).toHaveLength(6);
    const ids = THERMAL_EXAMPLES.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(6);
    expect(ids).toEqual([
      "copper-conduction",
      "thermal-dipole",
      "adiabatic-hot-spot",
      "standing-wave",
      "stiff-crank-nicolson",
      "aluminum-quench",
    ]);
    for (const preset of THERMAL_EXAMPLES) {
      expect(preset.title.en.length).toBeGreaterThan(8);
      expect(preset.title.es.length).toBeGreaterThan(8);
      expect(preset.summary.en.length).toBeGreaterThan(20);
      expect(preset.badges.length).toBeGreaterThanOrEqual(2);
      expect(presetById(preset.id)?.id).toBe(preset.id);
      expect(materialById(preset.materialId)).toBeDefined();
    }
    expect(presetById("missing")).toBeUndefined();
  });

  it("keeps every FTCS example inside rx + ry ≤ 0.5 and the stiff example outside it", () => {
    for (const preset of THERMAL_EXAMPLES) {
      const alpha = presetAlpha(preset);
      const dt = presetDt(preset, alpha);
      const params = presetHeatParams(preset);
      expect(params.dt).toBeCloseTo(dt, 12);
      expect(params.alpha).toBe(alpha);
      const xSpan = preset.gridX.xMax - preset.gridX.xMin;
      const dx = xSpan / (preset.gridX.nx - 1);
      const dy = (preset.gridY.xMax - preset.gridY.xMin) / (preset.gridY.nx - 1);
      const sum = alpha * dt * (1 / (dx * dx) + 1 / (dy * dy));
      expect(sum).toBeCloseTo(preset.cflFraction * 0.5, 8);
      if (preset.solver === "ftcs") expect(sum).toBeLessThanOrEqual(0.5);
      else expect(sum).toBeGreaterThan(0.5);
    }
  });

  it("cools a copper hot spot into 20 °C walls", () => {
    const preset = presetById("copper-conduction");
    if (!preset) throw new Error("missing copper preset");
    expect(preset.materialId).toBe("copper");
    expect(materialById("copper")?.conductivity).toBe(401);
    const params = presetHeatParams(preset);
    const result = heat2d(params);
    const i = nearest(result.x, 0.025);
    const j = nearest(result.y, 0.025);
    const initial = result.u[0][i][j];
    const final = result.u[result.u.length - 1][i][j];
    expect(initial).toBeGreaterThan(100);
    expect(final).toBeLessThan(initial - 15);
    expect(result.u[result.u.length - 1][0][0]).toBe(20);
    expect(result.stable).toBe(true);
  });

  it("builds a dipole that is hot on the source and cold on the sink", () => {
    const preset = presetById("thermal-dipole");
    if (!preset) throw new Error("missing dipole preset");
    expect(dipoleTemperatureRate(1.6, 0, 0)).toBeGreaterThan(0);
    expect(dipoleTemperatureRate(-1.6, 0, 0)).toBeLessThan(0);
    expect(thermalSourceRate("dipole")).toBe(dipoleTemperatureRate);
    const params = presetHeatParams(preset);
    const result = solveThermal({
      ...params,
      boundary: wall(preset),
      source: thermalSourceRate(preset.source),
    });
    const hot = nearest(result.x, 1.6);
    const cold = nearest(result.x, -1.6);
    const mid = nearest(result.y, 0);
    const last = result.u[result.u.length - 1];
    expect(last[hot][mid]).toBeGreaterThan(last[cold][mid]);
    expect(last[hot][mid]).toBeGreaterThan(0);
    expect(last[cold][mid]).toBeLessThan(0);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
  });

  it("conserves discrete energy for the adiabatic hot spot", () => {
    const preset = presetById("adiabatic-hot-spot");
    if (!preset) throw new Error("missing adiabatic preset");
    const params = presetHeatParams(preset);
    const result = solveThermal({
      ...params,
      boundary: adiabaticBox(),
      source: undefined,
    });
    expect(result.invariants.energy.applicable).toBe(true);
    expect(result.invariants.energy.held).toBe(true);
    expect(result.invariants.energy.absoluteError).toBeLessThan(1e-8);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
  });

  it("decays the standing AST wave while keeping its shape", () => {
    const preset = presetById("standing-wave");
    if (!preset) throw new Error("missing standing-wave preset");
    const field = compileThermalField(preset.expression, ["x", "y"]);
    expect(field.evaluate(0.5, 0.5)).toBeCloseTo(1, 8);
    expect(field.evaluate(0, 0.5)).toBeCloseTo(0, 8);
    const params = presetHeatParams(preset);
    const result = heat2d(params);
    const i = nearest(result.x, 0.5);
    const j = nearest(result.y, 0.5);
    const initial = result.u[0][i][j];
    const final = result.u[result.u.length - 1][i][j];
    expect(initial).toBeGreaterThan(0.9);
    expect(final).toBeLessThan(initial * 0.5);
    expect(final).toBeGreaterThan(0);
    const quarter = nearest(result.x, 0.25);
    const ratio = result.u[result.u.length - 1][quarter][quarter] / result.u[0][quarter][quarter];
    expect(ratio).toBeCloseTo(final / initial, 2);
  });

  it("refuses the stiff step with FTCS and accepts it with Crank–Nicolson", () => {
    const preset = presetById("stiff-crank-nicolson");
    if (!preset) throw new Error("missing stiff preset");
    expect(preset.solver).toBe("crank-nicolson");
    const params = presetHeatParams(preset);
    expect(() => heat2d(params)).toThrow(NumericalInstabilityError);
    const result = heat2dCrankNicolson(params);
    expect(result.stable).toBe(true);
    expect(result.method).toBe("Crank-Nicolson");
    expect(result.stabilityNumber).toBeGreaterThan(0.5);
    expect(result.warnings[0]).toMatch(/Crank–Nicolson stays stable/);
    const i = nearest(result.x, 0);
    const j = nearest(result.y, 0);
    expect(result.u[result.u.length - 1][i][j]).toBeLessThan(result.u[0][i][j]);
    for (const slice of result.u) {
      for (const row of slice) {
        for (const value of row) expect(Number.isFinite(value)).toBe(true);
      }
    }
  });

  it("quenches an aluminum plate into cold walls while the sources stay hot", () => {
    const preset = presetById("aluminum-quench");
    if (!preset) throw new Error("missing aluminum preset");
    expect(preset.materialId).toBe("aluminum");
    expect(plateTemperatureRate(0.03, 0.085, 0)).toBeGreaterThan(8);
    expect(thermalSourceRate("plate")).toBe(plateTemperatureRate);
    const params = presetHeatParams(preset);
    const initialField = presetInitial(preset);
    expect(initialField(0.03, 0.085)).toBeGreaterThan(80);
    const result = solveThermal({
      ...params,
      boundary: wall(preset),
      source: thermalSourceRate(preset.source),
    });
    const last = result.u[result.u.length - 1];
    expect(last[0][0]).toBe(20);
    const i = nearest(result.x, 0.03);
    const j = nearest(result.y, 0.085);
    expect(last[i][j]).toBeGreaterThan(20);
    expect(last[i][j]).toBeLessThan(result.u[0][i][j]);
    expect(result.invariants.maximumPrinciple.held).toBe(true);
  });
});
