import { describe, expect, it } from "vitest";
import { compileThermalField, sampleThermalField, ThermalFieldError } from "@/thermal/field.ts";

describe("compileThermalField", () => {
  it("evaluates a polynomial exactly and repeats the same bits", () => {
    const field = compileThermalField("x^2 + 3*y - t", ["x", "y", "t"]);
    const again = compileThermalField("  x^2 + 3*y - t  ", ["x", "y", "t"]);
    expect(field.variables).toEqual(["t", "x", "y"]);
    expect(field.ast.t).toBe("sub");
    const value = field.evaluate(2, -1, 0.5);
    expect(value).toBe(4 + 3 * -1 - 0.5);
    expect(again.evaluate(2, -1, 0.5)).toBe(value);
    expect(field.evaluate(2, -1, 0.5)).toBe(value);
  });

  it("matches the math library on a transcendental expression", () => {
    const field = compileThermalField("sin(x) + cos(y) + t*pi", ["x", "y", "t"]);
    const x = 0.3;
    const y = -0.2;
    const t = 1.5;
    expect(field.evaluate(x, y, t)).toBeCloseTo(Math.sin(x) + Math.cos(y) + t * Math.PI, 12);
  });

  it("defaults time to 0 and allows a constant field", () => {
    const field = compileThermalField("2 + pi", []);
    expect(field.variables).toEqual([]);
    expect(field.evaluate(10, -4)).toBeCloseTo(2 + Math.PI, 12);
  });

  it("rejects an empty expression, an assignment, and an equation", () => {
    expect(() => compileThermalField("   ", ["x", "y"])).toThrow(ThermalFieldError);
    expect(() => compileThermalField("a = x", ["x"])).toThrow(/assignment or equation/);
    expect(() => compileThermalField("x^2 = 1", ["x"])).toThrow(/assignment or equation/);
  });

  it("rejects a free variable outside the allowed set", () => {
    expect(() => compileThermalField("sin(y)", ["x"])).toThrow(/not allowed/);
    expect(() => compileThermalField("t", ["x", "y"])).toThrow(/not allowed/);
    const boundary = compileThermalField("sin(y)", ["y"]);
    expect(boundary.evaluate(99, 0)).toBeCloseTo(0, 12);
    expect(boundary.variables).toEqual(["y"]);
  });

  it("does not evaluate the source as JavaScript", () => {
    expect(() => compileThermalField("eval(1)", ["x", "y"])).not.toThrow();
    const evil = compileThermalField("eval(1)", ["x", "y"]);
    expect(() => evil.evaluate(0, 0)).toThrow(/Unknown function/);
    expect(() => compileThermalField("constructor", ["x"])).toThrow(/not allowed/);
    expect(Object.hasOwn(globalThis, "__axiomThermalPwned")).toBe(false);
  });

  it("rejects non-finite literals and non-finite results", () => {
    expect(() => compileThermalField("1e999", ["x"])).toThrow(/non-finite literal/);
    const infinite = compileThermalField("1/x", ["x"]);
    expect(() => infinite.evaluate(0, 0)).toThrow(/non-finite/);
    const nan = compileThermalField("sqrt(-1)", []);
    expect(() => nan.evaluate(0, 0)).toThrow(/non-finite/);
  });

  it("rejects non-finite coordinates and an over-long source", () => {
    const field = compileThermalField("x", ["x"]);
    expect(() => field.evaluate(Number.NaN, 0)).toThrow(ThermalFieldError);
    expect(() => field.evaluate(0, Number.POSITIVE_INFINITY)).toThrow(ThermalFieldError);
    expect(() => compileThermalField("x".repeat(501), ["x"])).toThrow(/exceeds 500/);
  });

  it("samples a grid in x-major order and stops on a singular sample", () => {
    const field = compileThermalField("x + 2*y", ["x", "y"]);
    const grid = sampleThermalField(field, [0, 1], [-1, 2], 0);
    expect(grid).toEqual([
      [0 + 2 * -1, 0 + 2 * 2],
      [1 + 2 * -1, 1 + 2 * 2],
    ]);
    const singular = compileThermalField("1/(x - 1)", ["x"]);
    expect(() => sampleThermalField(singular, [0, 1], [0], 0)).toThrow(ThermalFieldError);
  });
});
