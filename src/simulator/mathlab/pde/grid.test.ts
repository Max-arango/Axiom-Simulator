import { describe, expect, it } from "vitest";
import { InvalidInputError } from "../core/errors.ts";
import { heat1d } from "./heat1d.ts";
import { buildGrid } from "./grid.ts";

describe("buildGrid", () => {
  it("returns strictly increasing nodes with snapped endpoints", () => {
    const x = buildGrid({ xMin: 0, xMax: 1, nx: 5 });
    expect(x).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });

  it("rejects a span whose width overflows to infinity", () => {
    expect(() => buildGrid({ xMin: -1e308, xMax: 1e308, nx: 5 })).toThrow(InvalidInputError);
  });

  it("rejects a span too narrow to separate the nodes", () => {
    expect(() => buildGrid({ xMin: 1e16, xMax: 1e16 + 2, nx: 9 })).toThrow(InvalidInputError);
  });

  it("heat1d refuses such a grid instead of returning stable:true with NaN", () => {
    expect(() =>
      heat1d({
        grid: { xMin: -1e308, xMax: 1e308, nx: 5 },
        alpha: 1,
        dt: 1e-3,
        steps: 2,
        initial: () => 1,
        boundary: { left: 0, right: 0 },
      }),
    ).toThrow(InvalidInputError);
  });
});
