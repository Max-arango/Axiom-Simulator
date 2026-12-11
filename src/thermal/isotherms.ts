// Isotherms of a nodal temperature field by marching squares.
//
// Each cell is the bilinear patch of its four corners. A level L crosses an edge
// when the corners lie on opposite sides of L, with `value >= L` treated as inside.
// The crossing is the linear interpolant, or the vertex itself when that vertex
// equals L. The two ambiguous saddles (opposite corners inside) are resolved by
// the bilinear value at the cell center, (c00 + c10 + c11 + c01) / 4, which is
// Nielson's asymptotic decider: the inside region is connected through the center
// when that average is inside, and the outside region is connected otherwise.
//
// Segments are keyed by the grid edge they sit on and stitched into polylines.
// A level set with area (a flat plateau equal to L) produces no curve, which is
// the correct marching-squares result: there is no crossing, only a filled region.
//
// Screen mapping uses the Thermal Lab convention: physical y increases downward,
// so yMin is the top of the canvas.

import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";

export interface ThermalPoint {
  x: number;
  y: number;
}

export interface IsothermPolyline {
  points: ThermalPoint[];
  closed: boolean;
}

export interface Isotherm {
  level: number;
  lines: IsothermPolyline[];
}

interface Segment {
  a: string;
  b: string;
  used: boolean;
}

function assertAxis(name: string, axis: readonly number[]): void {
  if (axis.length < 2) throw new InvalidInputError(`${name} axis needs at least 2 nodes`);
  for (let i = 0; i < axis.length; i++) {
    if (!Number.isFinite(axis[i])) throw new InvalidInputError(`${name}[${i}] is not finite`);
    if (i > 0 && !(axis[i] > axis[i - 1])) {
      throw new InvalidInputError(`${name} must be strictly increasing`);
    }
  }
}

function edgePoint(
  level: number,
  v0: number,
  v1: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): ThermalPoint {
  if (v0 === level) return { x: x0, y: y0 };
  if (v1 === level) return { x: x1, y: y1 };
  const t = (level - v0) / (v1 - v0);
  return {
    x: x0 + t * (x1 - x0),
    y: y0 + t * (y1 - y0),
  };
}

/**
 * Levels strictly between min and max, at k / (count + 1).
 * An empty range (max ≤ min) has no separating contour and returns [].
 */
export function defaultIsothermLevels(min: number, max: number, count: number): number[] {
  if (!Number.isInteger(count) || count < 1) {
    throw new InvalidInputError(`isotherm count must be a positive integer (got ${count})`);
  }
  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    throw new InvalidInputError("isotherm range must be finite");
  }
  if (!(max > min)) return [];
  const levels: number[] = [];
  for (let k = 1; k <= count; k++) {
    levels.push(min + (k / (count + 1)) * (max - min));
  }
  return levels;
}

/**
 * Map a physical point into the canvas. yMin is the top edge (screen Y down),
 * matching the thermal bitmap and probe.
 */
export function isothermCanvasPoint(
  x: number,
  y: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  width: number,
  height: number,
): ThermalPoint {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(xMin) ||
    !Number.isFinite(xMax) ||
    !Number.isFinite(yMin) ||
    !Number.isFinite(yMax) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    throw new InvalidInputError("isotherm canvas mapping received a non-finite value");
  }
  if (!(xMax > xMin) || !(yMax > yMin) || !(width > 0) || !(height > 0)) {
    throw new InvalidInputError("isotherm canvas mapping needs a positive domain and canvas");
  }
  return {
    x: ((x - xMin) / (xMax - xMin)) * width,
    y: ((y - yMin) / (yMax - yMin)) * height,
  };
}

/**
 * Extract the level sets of `u[i][j]` on the nodes `(x[i], y[j])`.
 * Levels that do not separate the field return an empty line list.
 */
export function extractIsotherms(
  u: readonly (readonly number[])[],
  x: readonly number[],
  y: readonly number[],
  levels: readonly number[],
): Isotherm[] {
  assertAxis("x", x);
  assertAxis("y", y);
  const nx = x.length;
  const ny = y.length;
  if (u.length !== nx) throw new InvalidInputError(`temperature grid has ${u.length} columns, expected ${nx}`);
  for (let i = 0; i < nx; i++) {
    if (!u[i] || u[i].length !== ny) {
      throw new InvalidInputError(`temperature row ${i} has length ${u[i] ? u[i].length : 0}, expected ${ny}`);
    }
    for (let j = 0; j < ny; j++) {
      if (!Number.isFinite(u[i][j])) {
        throw new InvalidInputError(`temperature sample (${i}, ${j}) is not finite`);
      }
    }
  }
  for (const level of levels) {
    if (!Number.isFinite(level)) throw new InvalidInputError("isotherm level must be finite");
  }

  return levels.map((level) => ({ level, lines: contoursAt(u, x, y, level) }));
}

function contoursAt(
  u: readonly (readonly number[])[],
  x: readonly number[],
  y: readonly number[],
  level: number,
): IsothermPolyline[] {
  const nx = x.length;
  const ny = y.length;
  const points = new Map<string, ThermalPoint>();
  const segments: Segment[] = [];

  const inside = (value: number) => value >= level;

  const crossing = (
    key: string,
    v0: number,
    v1: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): string | null => {
    if (inside(v0) === inside(v1)) return null;
    if (!points.has(key)) points.set(key, edgePoint(level, v0, v1, x0, y0, x1, y1));
    return key;
  };

  const addSegment = (a: string | null, b: string | null) => {
    if (a === null || b === null || a === b) return;
    segments.push({ a, b, used: false });
  };

  for (let i = 0; i < nx - 1; i++) {
    for (let j = 0; j < ny - 1; j++) {
      const c00 = u[i][j];
      const c10 = u[i + 1][j];
      const c11 = u[i + 1][j + 1];
      const c01 = u[i][j + 1];
      let code = 0;
      if (inside(c00)) code |= 1;
      if (inside(c10)) code |= 2;
      if (inside(c11)) code |= 4;
      if (inside(c01)) code |= 8;

      if (code === 0 || code === 15) continue;

      const x0 = x[i];
      const x1 = x[i + 1];
      const y0 = y[j];
      const y1 = y[j + 1];
      const bottom = crossing(`h:${i}:${j}`, c00, c10, x0, y0, x1, y0);
      const right = crossing(`v:${i + 1}:${j}`, c10, c11, x1, y0, x1, y1);
      const top = crossing(`h:${i}:${j + 1}`, c01, c11, x0, y1, x1, y1);
      const left = crossing(`v:${i}:${j}`, c00, c01, x0, y0, x0, y1);

      if (code === 5 || code === 10) {
        const center = (c00 + c10 + c11 + c01) / 4;
        // Equality counts as inside: the two regions meet at the center point.
        const centerInside = center >= level;
        // Asymptotic decider: inside corners are joined through the center when
        // the center is inside, so the segments isolate the outside corners.
        // The opposite pairing isolates the inside corners.
        if (code === 5) {
          // c00 and c11 inside; c10 and c01 outside.
          if (centerInside) {
            addSegment(bottom, right);
            addSegment(left, top);
          } else {
            addSegment(left, bottom);
            addSegment(right, top);
          }
        } else if (centerInside) {
          // c10 and c01 inside; c00 and c11 outside.
          addSegment(left, bottom);
          addSegment(right, top);
        } else {
          addSegment(bottom, right);
          addSegment(left, top);
        }
        continue;
      }

      switch (code) {
        case 1:
          addSegment(left, bottom);
          break;
        case 2:
          addSegment(bottom, right);
          break;
        case 3:
          addSegment(left, right);
          break;
        case 4:
          addSegment(right, top);
          break;
        case 6:
          addSegment(bottom, top);
          break;
        case 7:
          addSegment(left, top);
          break;
        case 8:
          addSegment(left, top);
          break;
        case 9:
          addSegment(bottom, top);
          break;
        case 11:
          addSegment(right, top);
          break;
        case 12:
          addSegment(left, right);
          break;
        case 13:
          addSegment(bottom, right);
          break;
        case 14:
          addSegment(left, bottom);
          break;
        default:
          break;
      }
    }
  }

  const byEnd = new Map<string, Segment[]>();
  const degree = new Map<string, number>();
  for (const segment of segments) {
    for (const end of [segment.a, segment.b]) {
      const list = byEnd.get(end);
      if (list) list.push(segment);
      else byEnd.set(end, [segment]);
      degree.set(end, (degree.get(end) ?? 0) + 1);
    }
  }

  const pointAt = (key: string): ThermalPoint => {
    const point = points.get(key);
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) {
      throw new InvalidInputError("isotherm vertex is not finite");
    }
    return point;
  };

  const walk = (start: string): IsothermPolyline => {
    const line: ThermalPoint[] = [];
    let current = start;
    let closed = false;
    for (let guard = 0; guard < segments.length + 2; guard++) {
      line.push(pointAt(current));
      const nextSeg = (byEnd.get(current) ?? []).find((segment) => !segment.used);
      if (!nextSeg) break;
      nextSeg.used = true;
      const next = nextSeg.a === current ? nextSeg.b : nextSeg.a;
      current = next;
      if (current === start) {
        line.push(pointAt(current));
        closed = true;
        break;
      }
    }
    return { points: line, closed };
  };

  const lines: IsothermPolyline[] = [];
  for (const [key, deg] of degree) {
    if (deg === 1 && (byEnd.get(key) ?? []).some((segment) => !segment.used)) {
      lines.push(walk(key));
    }
  }
  for (const segment of segments) {
    if (!segment.used) lines.push(walk(segment.a));
  }
  return lines.filter((line) => line.points.length >= 2);
}
