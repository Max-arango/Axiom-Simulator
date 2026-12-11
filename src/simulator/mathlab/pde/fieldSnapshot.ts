// JSON and CSV snapshots of a scalar field on a uniform tensor grid.
// u[i][j] is the value at (x[i], y[j]). Every number must be finite.
// The JSON document is the canonical record; the CSV is the same nodes,
// one per line, in x-major then y order.

import { InvalidInputError } from "../core/errors.ts";

export interface FieldSnapshot {
  x: readonly number[];
  y: readonly number[];
  /** u[xIndex][yIndex]. */
  u: readonly (readonly number[])[];
  t?: number;
  method?: string;
}

export const FIELD_SNAPSHOT_FORMAT = "axiom.field-snapshot/1";

function assertSnapshot(s: FieldSnapshot): void {
  if (!Array.isArray(s.x) || !Array.isArray(s.y) || !Array.isArray(s.u)) {
    throw new InvalidInputError("field snapshot needs x, y, and u arrays");
  }
  if (s.x.length < 1 || s.y.length < 1) throw new InvalidInputError("field snapshot grid is empty");
  if (s.u.length !== s.x.length) {
    throw new InvalidInputError(`field snapshot has ${s.u.length} rows for ${s.x.length} x-nodes`);
  }
  for (let i = 0; i < s.x.length; i++) {
    if (!Number.isFinite(s.x[i])) throw new InvalidInputError(`x[${i}] is not finite`);
  }
  for (let j = 0; j < s.y.length; j++) {
    if (!Number.isFinite(s.y[j])) throw new InvalidInputError(`y[${j}] is not finite`);
  }
  for (let i = 0; i < s.u.length; i++) {
    const row = s.u[i];
    if (!Array.isArray(row) || row.length !== s.y.length) {
      throw new InvalidInputError(`u[${i}] must have length ${s.y.length}`);
    }
    for (let j = 0; j < row.length; j++) {
      if (typeof row[j] !== "number" || !Number.isFinite(row[j])) {
        throw new InvalidInputError(`u[${i}][${j}] is not finite`);
      }
    }
  }
  if (s.t !== undefined && !Number.isFinite(s.t)) throw new InvalidInputError("snapshot time is not finite");
  if (s.method !== undefined && (s.method.length === 0 || /[,\n\r]/.test(s.method))) {
    throw new InvalidInputError("snapshot method must be a non-empty single token");
  }
}

function num(n: number): string {
  return JSON.stringify(n);
}

/** Canonical JSON snapshot. Keys are format, method, t, x, y, u. method and t are omitted when absent. */
export function fieldSnapshotJson(s: FieldSnapshot): string {
  assertSnapshot(s);
  const doc: {
    format: string;
    method?: string;
    t?: number;
    x: readonly number[];
    y: readonly number[];
    u: readonly (readonly number[])[];
  } = {
    format: FIELD_SNAPSHOT_FORMAT,
    ...(s.method !== undefined ? { method: s.method } : {}),
    ...(s.t !== undefined ? { t: s.t } : {}),
    x: s.x,
    y: s.y,
    u: s.u,
  };
  return JSON.stringify(doc);
}

/**
 * CSV of the same nodes. Optional metadata is `# method,…` and `# t,…` so a
 * reader can skip comment lines. The header is `x,y,u`.
 */
export function fieldSnapshotCsv(s: FieldSnapshot): string {
  assertSnapshot(s);
  const lines: string[] = [];
  if (s.method !== undefined) lines.push(`# method,${s.method}`);
  if (s.t !== undefined) lines.push(`# t,${num(s.t)}`);
  lines.push("x,y,u");
  for (let i = 0; i < s.x.length; i++) {
    for (let j = 0; j < s.y.length; j++) {
      lines.push(`${num(s.x[i])},${num(s.y[j])},${num(s.u[i][j])}`);
    }
  }
  return lines.join("\n");
}

/** One time slice of a heat-style volume u[time][x][y]. */
export function fieldSnapshotFromVolume(
  x: readonly number[],
  y: readonly number[],
  volume: readonly (readonly (readonly number[])[])[],
  timeIndex: number,
  meta: { t?: number; method?: string } = {},
): FieldSnapshot {
  if (!Number.isInteger(timeIndex) || timeIndex < 0 || timeIndex >= volume.length) {
    throw new InvalidInputError(`time index ${timeIndex} is outside 0..${volume.length - 1}`);
  }
  const slice = volume[timeIndex];
  return { x, y, u: slice, t: meta.t, method: meta.method };
}
