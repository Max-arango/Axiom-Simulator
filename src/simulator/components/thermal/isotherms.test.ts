import { describe, expect, it } from "vitest";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import {
  defaultIsothermLevels,
  extractIsotherms,
  isothermCanvasPoint,
  type IsothermPolyline,
} from "@/thermal/isotherms.ts";

function axis(min: number, max: number, n: number): number[] {
  const values: number[] = [];
  for (let i = 0; i < n; i++) values.push(min + (i / (n - 1)) * (max - min));
  return values;
}

function sample(x: number[], y: number[], f: (x: number, y: number) => number): number[][] {
  return x.map((xv) => y.map((yv) => f(xv, yv)));
}

function hasPair(lines: readonly IsothermPolyline[], ax: number, ay: number, bx: number, by: number): boolean {
  return lines.some((line) => {
    const hitA = line.points.some((point) => Math.abs(point.x - ax) < 1e-12 && Math.abs(point.y - ay) < 1e-12);
    const hitB = line.points.some((point) => Math.abs(point.x - bx) < 1e-12 && Math.abs(point.y - by) < 1e-12);
    return hitA && hitB;
  });
}

describe("defaultIsothermLevels", () => {
  it("places levels strictly inside a positive range", () => {
    const levels = defaultIsothermLevels(0, 10, 4);
    expect(levels).toHaveLength(4);
    expect(levels[0]).toBeGreaterThan(0);
    expect(levels[3]).toBeLessThan(10);
    for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeGreaterThan(levels[i - 1]);
  });

  it("returns no levels for a flat range", () => {
    expect(defaultIsothermLevels(2, 2, 3)).toEqual([]);
    expect(() => defaultIsothermLevels(0, 1, 0)).toThrow(InvalidInputError);
  });
});

describe("isothermCanvasPoint", () => {
  it("puts yMin at the top of the canvas", () => {
    expect(isothermCanvasPoint(0, -5, 0, 10, -5, 5, 100, 50)).toEqual({ x: 0, y: 0 });
    expect(isothermCanvasPoint(10, 5, 0, 10, -5, 5, 100, 50)).toEqual({ x: 100, y: 50 });
    expect(isothermCanvasPoint(5, 0, 0, 10, -5, 5, 100, 50)).toEqual({ x: 50, y: 25 });
  });
});

describe("extractIsotherms", () => {
  it("draws T = x as a vertical line at the level, exact on a linear field", () => {
    const x = axis(0, 1, 11);
    const y = axis(0, 1, 9);
    const lines = extractIsotherms(sample(x, y, (xv) => xv), x, y, [0.5])[0].lines;
    expect(lines).toHaveLength(1);
    const line = lines[0];
    expect(line.closed).toBe(false);
    for (const point of line.points) expect(point.x).toBeCloseTo(0.5, 12);
    const ys = line.points.map((point) => point.y);
    expect(Math.min(...ys)).toBeCloseTo(0, 12);
    expect(Math.max(...ys)).toBeCloseTo(1, 12);
  });

  it("orders a higher level of T = x to the right of a lower one", () => {
    const x = axis(0, 1, 11);
    const y = axis(0, 1, 5);
    const isotherms = extractIsotherms(sample(x, y, (xv) => xv), x, y, [0.25, 0.75]);
    const mean = (level: number) => {
      const line = isotherms.find((iso) => iso.level === level)?.lines[0];
      if (!line) throw new Error("missing isotherm");
      return line.points.reduce((sum, point) => sum + point.x, 0) / line.points.length;
    };
    expect(mean(0.25)).toBeLessThan(mean(0.75));
  });

  it("returns no curve for a constant field or a level outside the range", () => {
    const x = axis(0, 1, 4);
    const y = axis(0, 1, 4);
    expect(extractIsotherms(sample(x, y, () => 1), x, y, [0.5])[0].lines).toEqual([]);
    expect(extractIsotherms(sample(x, y, (xv) => xv), x, y, [2])[0].lines).toEqual([]);
  });

  it("closes a circular level set and stays within one cell of the radius", () => {
    const n = 31;
    const x = axis(-1, 1, n);
    const y = axis(-1, 1, n);
    const level = 0.25;
    const lines = extractIsotherms(sample(x, y, (xv, yv) => xv * xv + yv * yv), x, y, [level])[0].lines;
    const closed = lines.filter((line) => line.closed);
    expect(closed.length).toBeGreaterThanOrEqual(1);
    const spacing = 2 / (n - 1);
    for (const line of closed) {
      for (const point of line.points) {
        expect(Math.abs(Math.hypot(point.x, point.y) - Math.sqrt(level))).toBeLessThan(spacing);
      }
    }
  });

  it("connects the inside of a saddle when the bilinear center is inside", () => {
    const x = [0, 1];
    const y = [0, 1];
    // Opposite corners inside: (1, 0) and (0, 1). Center average is 0.5, on the level.
    const inside = extractIsotherms(
      [
        [0, 1],
        [1, 0],
      ],
      x,
      y,
      [0.5],
    )[0].lines;
    expect(hasPair(inside, 0.5, 0, 1, 0.5)).toBe(true);
    expect(hasPair(inside, 0, 0.5, 0.5, 1)).toBe(true);
    expect(hasPair(inside, 0.5, 0, 0, 0.5)).toBe(false);
  });

  it("connects the outside of a saddle when the bilinear center is outside", () => {
    const outside = extractIsotherms(
      [
        [0, 0.6],
        [0.6, 0],
      ],
      [0, 1],
      [0, 1],
      [0.5],
    )[0].lines;
    // Center is 0.3, below the level. Outside corners (0, 0) and (1, 1) are joined
    // through the bottom-left and right-top crossings.
    // Crossings from 0 up to 0.6 sit at t = 0.5/0.6. Crossings from 0.6 down to 0
    // sit at t = (0.6-0.5)/0.6 from the high vertex, which is y or x = 1/6.
    const fromLow = 0.5 / 0.6;
    const fromHigh = (0.6 - 0.5) / 0.6;
    expect(hasPair(outside, fromLow, 0, 0, fromLow)).toBe(true);
    expect(hasPair(outside, 1, fromHigh, fromHigh, 1)).toBe(true);
    expect(hasPair(outside, fromLow, 0, 1, fromHigh)).toBe(false);
  });

  it("rejects a non-finite sample and a decreasing axis", () => {
    expect(() => extractIsotherms([[0, Number.NaN]], [0, 1], [0, 1], [0])).toThrow(InvalidInputError);
    expect(() => extractIsotherms([[0, 1], [1, 0]], [0, 0], [0, 1], [0.5])).toThrow(InvalidInputError);
    expect(() => extractIsotherms([[0, 1], [1, 0]], [0, 1], [0, 1], [Number.POSITIVE_INFINITY])).toThrow(
      InvalidInputError,
    );
  });
});
