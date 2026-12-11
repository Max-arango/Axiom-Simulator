import { describe, expect, it } from "vitest";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { defineMaterial } from "@/thermal/materials.ts";
import {
  compileSourceField,
  constantRate,
  gaussianRate,
  temperatureRateFromPower,
} from "@/thermal/sources.ts";

const water = defineMaterial({
  id: "water-test",
  name: "Water",
  conductivity: 0.598,
  density: 997,
  specificHeat: 4182,
});

describe("temperatureRateFromPower", () => {
  it("converts power to s = Q / (ρ c), with a negative power as a sink", () => {
    const heat = temperatureRateFromPower({ name: "heater", power: () => 1000 }, water);
    const sink = temperatureRateFromPower({ name: "cooler", power: () => -500 }, water);
    const capacity = water.density * water.specificHeat;
    expect(heat(1, 2, 3)).toBe(1000 / capacity);
    expect(sink(0, 0, 0)).toBe(-500 / capacity);
    expect(heat(1, 2, 3)).toBeGreaterThan(0);
    expect(sink(0, 0, 0)).toBeLessThan(0);
  });

  it("rejects a non-finite power or coordinate", () => {
    const source = temperatureRateFromPower({ name: "bad", power: () => Number.NaN }, water);
    expect(() => source(0, 0, 0)).toThrow(InvalidInputError);
    const steady = temperatureRateFromPower({ name: "ok", power: () => 1 }, water);
    expect(() => steady(Number.POSITIVE_INFINITY, 0, 0)).toThrow(InvalidInputError);
  });
});

describe("temperature-rate presets", () => {
  it("holds a constant rate, including a uniform sink", () => {
    const sink = constantRate(-0.02);
    expect(sink(4, -2, 1)).toBe(-0.02);
    expect(() => constantRate(Number.NaN)).toThrow(InvalidInputError);
  });

  it("peaks a gaussian at the origin and is radially even", () => {
    const source = gaussianRate(0.4);
    expect(source(0, 0, 0)).toBeCloseTo(0.4, 12);
    expect(source(0.5, -0.25, 1)).toBeCloseTo(source(-0.5, 0.25, 9), 12);
    expect(source(1, 1, 0)).toBeLessThan(source(0.2, 0, 0));
    const cooling = gaussianRate(-1);
    expect(cooling(0, 0, 0)).toBeCloseTo(-1, 12);
  });

  it("compiles a source expression in x, y, and t", () => {
    const { field, rate } = compileSourceField("x + 2*y + 3*t");
    expect(field.variables).toEqual(["t", "x", "y"]);
    expect(rate(1, 2, 3)).toBe(1 + 4 + 9);
    expect(() => compileSourceField("z")).toThrow(InvalidInputError);
  });
});
