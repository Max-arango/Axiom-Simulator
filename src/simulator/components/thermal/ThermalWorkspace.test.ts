import { describe, it, expect } from "vitest";
import { computeGridIndex, temperatureColor, indexToCanvasPoint, parseFiniteInput } from "@/simulator/components/thermal/ThermalWorkspace";

/** Pure mapping canvas coord (0..1) → clamped grid index (gridSize=50 → 0..49). */
describe("computeGridIndex", () => {
  it("maps 0 to the first index", () => {
    expect(computeGridIndex(0, 50)).toBe(0);
  });

  it("maps 1 to the last index with gridSize 50", () => {
    expect(computeGridIndex(1, 50)).toBe(49);
  });

  it("maps 0.5 to the middle index (floor of 24.5)", () => {
    expect(computeGridIndex(0.5, 50)).toBe(24);
  });

  it("clamps negative coordinates to the first index", () => {
    expect(computeGridIndex(-0.2, 50)).toBe(0);
  });

  it("clamps coordinates above 1 to the last index", () => {
    expect(computeGridIndex(1.5, 50)).toBe(49);
  });

  it("with gridSize 1 every coordinate maps to index 0", () => {
    expect(computeGridIndex(0, 1)).toBe(0);
    expect(computeGridIndex(1, 1)).toBe(0);
  });

  it("with gridSize 2 maps the range onto indices 0 and 1", () => {
    expect(computeGridIndex(0, 2)).toBe(0);
    expect(computeGridIndex(1, 2)).toBe(1);
  });

  it("returns -1 for an invalid gridSize (0)", () => {
    expect(computeGridIndex(0.5, 0)).toBe(-1);
  });

  it("returns -1 for a non-finite coordinate (NaN)", () => {
    expect(computeGridIndex(Number.NaN, 50)).toBe(-1);
  });
});

/** Color mapping: value → rgb(min→max gradient). */
describe("temperatureColor", () => {
  it("maps minimum value to blue", () => {
    expect(temperatureColor(0, 0, 100)).toBe("rgb(0,0,255)");
  });

  it("maps maximum value to red", () => {
    expect(temperatureColor(100, 0, 100)).toBe("rgb(255,0,0)");
  });

  it("maps middle value to purple", () => {
    expect(temperatureColor(50, 0, 100)).not.toBe("rgb(0,0,255)");
    expect(temperatureColor(50, 0, 100)).not.toBe("rgb(255,0,0)");
  });

  it("handles zero range (min === max)", () => {
    expect(temperatureColor(5, 5, 5)).toBe("rgb(128,0,128)");
  });

  it("clamps out-of-range values", () => {
    expect(temperatureColor(-10, 0, 100)).toBe(temperatureColor(0, 0, 100)); // clamped to min
    expect(temperatureColor(110, 0, 100)).toBe(temperatureColor(100, 0, 100)); // clamped to max
  });
});

/** Canonical index → normalized canvas position (0..1) using vertex formula index/(gridSize-1). */
describe("indexToCanvasPoint", () => {
  it("maps index 0 to 0 (first vertex)", () => {
    expect(indexToCanvasPoint(0, 50)).toBe(0);
  });

  it("maps last index to 1 (last vertex)", () => {
    expect(indexToCanvasPoint(49, 50)).toBe(1);
  });

  it("with gridSize 1 returns 0", () => {
    expect(indexToCanvasPoint(0, 1)).toBe(0);
  });

  it("maps index 0 to 0 and index 1 to 1 with gridSize 2", () => {
    expect(indexToCanvasPoint(0, 2)).toBe(0);
    expect(indexToCanvasPoint(1, 2)).toBe(1);
  });

  it("returns NaN for invalid gridSize", () => {
    expect(indexToCanvasPoint(0, 0)).toBe(NaN);
  });

  it("returns NaN for out-of-range index", () => {
    expect(indexToCanvasPoint(-1, 50)).toBe(NaN);
    expect(indexToCanvasPoint(50, 50)).toBe(NaN);
  });
});

/** Parse numeric text input: valid→number, empty/NaN/Infinity→null. */
describe("parseFiniteInput", () => {
  it("parses valid number string", () => {
    expect(parseFiniteInput("42")).toBe(42);
    expect(parseFiniteInput("3.14")).toBe(3.14);
  });

  it("returns null for empty string", () => {
    expect(parseFiniteInput("")).toBeNull();
  });

  it("returns null for whitespace-only string", () => {
    expect(parseFiniteInput("   ")).toBeNull();
  });

  it("returns null for NaN", () => {
    expect(parseFiniteInput("NaN")).toBeNull();
  });

  it("returns null for Infinity", () => {
    expect(parseFiniteInput("Infinity")).toBeNull();
  });

  it("returns null for -Infinity", () => {
    expect(parseFiniteInput("-Infinity")).toBeNull();
  });

  it("returns null for non-numeric text", () => {
    expect(parseFiniteInput("hello")).toBeNull();
  });

  it("returns null for undefined input", () => {
    expect(parseFiniteInput(undefined)).toBeNull();
  });

  it("returns null for null input", () => {
    expect(parseFiniteInput(null)).toBeNull();
  });
});
