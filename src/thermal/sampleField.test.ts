import { describe, expect, it } from "vitest";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { bilinearTemperature } from "@/thermal/sampleField.ts";

describe("bilinearTemperature", () => {
  const field = [
    [0, 0, 0],
    [1, 1, 1],
    [2, 2, 2],
  ];

  it("recovers nodes and the bilinear mid-edge", () => {
    expect(bilinearTemperature(field, 0, 0)).toBe(0);
    expect(bilinearTemperature(field, 1, 1)).toBe(2);
    expect(bilinearTemperature(field, 0.5, 0)).toBeCloseTo(1, 12);
    expect(bilinearTemperature(field, 0.25, 0.5)).toBeCloseTo(0.5, 12);
  });

  it("clamps the unit square", () => {
    expect(bilinearTemperature(field, -0.2, 0.4)).toBe(bilinearTemperature(field, 0, 0.4));
    expect(bilinearTemperature(field, 1.4, 1.2)).toBe(2);
  });

  it("rejects a ragged or non-finite sample", () => {
    expect(() => bilinearTemperature([[0, 1]], 0, 0)).toThrow(InvalidInputError);
    expect(() => bilinearTemperature(field, Number.NaN, 0)).toThrow(InvalidInputError);
    expect(() => bilinearTemperature([[0, Number.NaN], [1, 1]], 0, 0)).toThrow(InvalidInputError);
    expect(() => bilinearTemperature([[0, 1], [Number.POSITIVE_INFINITY, 1]], 1, 0)).toThrow(InvalidInputError);
  });
});
