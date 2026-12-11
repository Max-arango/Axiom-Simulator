import { describe, expect, it } from "vitest";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { MATERIAL_PRESETS, defineMaterial, materialById, thermalDiffusivity } from "@/thermal/materials.ts";

describe("thermalDiffusivity", () => {
  it("computes α = k / (ρ c)", () => {
    expect(thermalDiffusivity(401, 8960, 385)).toBe(401 / (8960 * 385));
    expect(thermalDiffusivity(0.5, 1, 1)).toBe(0.5);
  });

  it("rejects non-positive and non-finite arguments", () => {
    expect(() => thermalDiffusivity(0, 1, 1)).toThrow(InvalidInputError);
    expect(() => thermalDiffusivity(-1, 1, 1)).toThrow(InvalidInputError);
    expect(() => thermalDiffusivity(1, Number.NaN, 1)).toThrow(InvalidInputError);
    expect(() => thermalDiffusivity(1, 1, Number.POSITIVE_INFINITY)).toThrow(InvalidInputError);
    expect(() => thermalDiffusivity(1, 0, 1)).toThrow(InvalidInputError);
    expect(() => thermalDiffusivity(1, 1, -2)).toThrow(InvalidInputError);
  });
});

describe("material presets", () => {
  it("stores α from the identity and keeps ids unique", () => {
    const ids = new Set<string>();
    for (const material of MATERIAL_PRESETS) {
      expect(ids.has(material.id)).toBe(false);
      ids.add(material.id);
      expect(material.diffusivity).toBe(
        thermalDiffusivity(material.conductivity, material.density, material.specificHeat),
      );
      expect(material.diffusivity * material.density * material.specificHeat).toBeCloseTo(material.conductivity, 8);
      expect(material.conductivity).toBeGreaterThan(0);
      expect(material.density).toBeGreaterThan(0);
      expect(material.specificHeat).toBeGreaterThan(0);
    }
  });

  it("uses the lab preset α = 0.5 and looks presets up by id", () => {
    expect(materialById("lab")?.diffusivity).toBe(0.5);
    expect(materialById("copper")?.conductivity).toBe(401);
    expect(materialById("missing")).toBeUndefined();
  });

  it("rejects a blank id", () => {
    expect(() => defineMaterial({ id: " ", name: "x", conductivity: 1, density: 1, specificHeat: 1 })).toThrow(
      InvalidInputError,
    );
  });
});
