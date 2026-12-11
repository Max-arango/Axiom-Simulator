import { describe, expect, it } from "vitest";
import { InvalidInputError } from "../core/errors.ts";
import { heat2dCrankNicolson } from "./crankNicolson.ts";
import {
  FIELD_SNAPSHOT_FORMAT,
  fieldSnapshotCsv,
  fieldSnapshotFromVolume,
  fieldSnapshotJson,
} from "./fieldSnapshot.ts";

describe("field snapshot export", () => {
  const sample = {
    x: [0, 0.5],
    y: [0, 1],
    u: [[1, 2], [3, 4]],
    t: 0.25,
    method: "Crank-Nicolson",
  };

  it("writes JSON that round-trips and CSV in x-major order", () => {
    const json = fieldSnapshotJson(sample);
    const parsed = JSON.parse(json) as {
      format: string;
      method: string;
      t: number;
      x: number[];
      y: number[];
      u: number[][];
    };
    expect(parsed.format).toBe(FIELD_SNAPSHOT_FORMAT);
    expect(parsed.method).toBe("Crank-Nicolson");
    expect(parsed.t).toBe(0.25);
    expect(parsed.u).toEqual([[1, 2], [3, 4]]);
    const csv = fieldSnapshotCsv(sample);
    expect(csv.split("\n")).toEqual([
      "# method,Crank-Nicolson",
      "# t,0.25",
      "x,y,u",
      "0,0,1",
      "0,1,2",
      "0.5,0,3",
      "0.5,1,4",
    ]);
  });

  it("omits missing metadata and rejects a non-finite node", () => {
    const bare = fieldSnapshotJson({ x: [0], y: [1], u: [[2]] });
    const parsed = JSON.parse(bare) as { method?: string; t?: number; u: number[][] };
    expect(parsed.method).toBeUndefined();
    expect(parsed.t).toBeUndefined();
    expect(parsed.u).toEqual([[2]]);
    expect(() => fieldSnapshotCsv({ x: [0], y: [0], u: [[Number.NaN]] })).toThrow(InvalidInputError);
    expect(() => fieldSnapshotJson({ x: [0, 1], y: [0], u: [[1]] })).toThrow(InvalidInputError);
    expect(() => fieldSnapshotJson({ ...sample, method: "a,b" })).toThrow(InvalidInputError);
  });

  it("exports one time slice of a Crank–Nicolson volume", () => {
    const solved = heat2dCrankNicolson({
      gridX: { xMin: 0, xMax: 1, nx: 3 },
      gridY: { xMin: 0, xMax: 1, nx: 3 },
      alpha: 1,
      dt: 0.05,
      steps: 2,
      initial: () => 1,
      boundary: { left: 0, right: 0, bottom: 0, top: 0 },
    });
    const snap = fieldSnapshotFromVolume(solved.x, solved.y, solved.u, 2, { t: solved.t[2], method: solved.method });
    const parsed = JSON.parse(fieldSnapshotJson(snap)) as { t: number; method: string; u: number[][] };
    expect(parsed.method).toBe("Crank-Nicolson");
    expect(parsed.t).toBeCloseTo(0.1, 12);
    expect(parsed.u[1][1]).toBeCloseTo(solved.u[2][1][1], 12);
    expect(() => fieldSnapshotFromVolume(solved.x, solved.y, solved.u, 3)).toThrow(InvalidInputError);
  });
});
