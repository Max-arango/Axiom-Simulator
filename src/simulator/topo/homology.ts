/**
 * Simplicial homology of a realized triangle mesh, over ℤ₂ and over ℚ.
 *
 * Chain groups are the canonical vertices, the undirected edges of the
 * surviving faces, and those faces. Boundary matrices:
 *   ∂₁(lo → hi) = hi − lo          (both endpoints, over ℤ₂)
 *   ∂₂(a, b, c) = (b − a) + (c − b) + (a − c)
 * with each edge oriented from the lower vertex id to the higher one.
 * Ranks are exact: XOR elimination over ℤ₂, and rational elimination
 * (bigint fractions in lowest terms) over ℚ. No floating-point pivot.
 *
 * Betti numbers β_k = dim ker ∂_k − dim im ∂_{k+1}, with ∂₀ = ∂₃ = 0:
 *   β₀ = V − rank ∂₁
 *   β₁ = (E − rank ∂₁) − rank ∂₂
 *   β₂ = F − rank ∂₂
 * Rank-nullity gives the Euler–Poincaré identity χ = β₀ − β₁ + β₂ on every
 * finite complex. A failure of that identity is an implementation error.
 *
 * Closed orientable surfaces have the same Betti numbers over both fields.
 * A closed non-orientable surface has β₂ = 1 over ℤ₂ (the mod-2 fundamental
 * class) and β₂ = 0 over ℚ (no coherent orientation). The Klein bottle is
 * (1, 2, 1) over ℤ₂ and (1, 1, 0) over ℚ.
 */

import { buildTopoMesh } from "./mesh.ts";
import { realizeMesh } from "./invariants.ts";
import { SURFACE_BY_ID } from "./surfaces.ts";

export type HomologyField = "Z2" | "Q";

export interface BettiNumbers {
  field: HomologyField;
  beta0: number;
  beta1: number;
  beta2: number;
  /** V − E + F of the chain groups. */
  euler: number;
  /** β₀ − β₁ + β₂. Equals `euler` when the ranks are correct. */
  eulerFromBetti: number;
  V: number;
  E: number;
  F: number;
  rankBoundary1: number;
  rankBoundary2: number;
}

export type HomologyResult =
  | { ok: true; z2: BettiNumbers; q: BettiNumbers }
  | { ok: false; reason: string };

/** Faces above this are refused. Resolution 8 of every catalog surface is far below it. */
export const HOMOLOGY_FACE_CAP = 4096;

/** Triangulation used for the catalog display. Betti numbers do not depend on it. */
export const HOMOLOGY_RESOLUTION = 8;

interface Rational {
  n: bigint;
  d: bigint;
}

const ZERO: Rational = { n: 0n, d: 1n };
const ONE: Rational = { n: 1n, d: 1n };

function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

function rat(n: bigint, d: bigint): Rational {
  if (d === 0n) throw new Error("homology: zero denominator in rational elimination");
  if (n === 0n) return ZERO;
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

function qadd(a: Rational, b: Rational): Rational {
  return rat(a.n * b.d + b.n * a.d, a.d * b.d);
}

function qsub(a: Rational, b: Rational): Rational {
  return rat(a.n * b.d - b.n * a.d, a.d * b.d);
}

function qmul(a: Rational, b: Rational): Rational {
  return rat(a.n * b.n, a.d * b.d);
}

function qdiv(a: Rational, b: Rational): Rational {
  return rat(a.n * b.d, a.d * b.n);
}

function rankZ2(columns: number[][]): number {
  const pivots = new Map<number, Set<number>>();
  let rank = 0;
  for (const raw of columns) {
    const col = new Set(raw);
    for (;;) {
      let row: number | null = null;
      for (const r of col) if (row === null || r < row) row = r;
      if (row === null) break;
      const pivot = pivots.get(row);
      if (!pivot) {
        pivots.set(row, col);
        rank++;
        break;
      }
      for (const r of pivot) {
        if (col.has(r)) col.delete(r);
        else col.add(r);
      }
    }
  }
  return rank;
}

function rankQ(columns: Map<number, Rational>[]): number {
  const pivots = new Map<number, Map<number, Rational>>();
  let rank = 0;
  for (const raw of columns) {
    const col = new Map(raw);
    for (;;) {
      let row: number | null = null;
      for (const [r, value] of col) {
        if (value.n === 0n) continue;
        if (row === null || r < row) row = r;
      }
      if (row === null) break;
      const pivot = pivots.get(row);
      if (!pivot) {
        const scale = col.get(row) ?? ONE;
        if (scale.n !== 1n || scale.d !== 1n) {
          for (const [r, value] of col) col.set(r, qdiv(value, scale));
        }
        pivots.set(row, col);
        rank++;
        break;
      }
      const factor = col.get(row) ?? ZERO;
      for (const [r, value] of pivot) {
        const next = qsub(col.get(r) ?? ZERO, qmul(factor, value));
        if (next.n === 0n) col.delete(r);
        else col.set(r, next);
      }
    }
  }
  return rank;
}

function bettiFromRanks(
  field: HomologyField,
  V: number,
  E: number,
  F: number,
  rank1: number,
  rank2: number,
): BettiNumbers {
  const beta0 = V - rank1;
  const beta1 = (E - rank1) - rank2;
  const beta2 = F - rank2;
  const euler = V - E + F;
  const eulerFromBetti = beta0 - beta1 + beta2;
  if (eulerFromBetti !== euler) {
    throw new Error(
      `Euler–Poincaré identity failed over ${field}: β₀−β₁+β₂ = ${eulerFromBetti}, V−E+F = ${euler}`,
    );
  }
  return {
    field, beta0, beta1, beta2, euler, eulerFromBetti, V, E, F,
    rankBoundary1: rank1, rankBoundary2: rank2,
  };
}

/**
 * Betti numbers of the canonical complex, over both fields.
 * An invalid mesh or a complex above `HOMOLOGY_FACE_CAP` is `{ ok: false }`.
 */
export function simplicialHomology(gridPos: Float32Array, indices: Uint32Array, tol = 1e-4): HomologyResult {
  const realized = realizeMesh(gridPos, indices, tol);
  if (!realized.invariants.valid) {
    return { ok: false, reason: realized.invariants.invalid_reason ?? "invalid mesh" };
  }
  const faces = realized.faces;
  if (faces.length > HOMOLOGY_FACE_CAP) {
    return {
      ok: false,
      reason: `simplicial homology is refused above ${HOMOLOGY_FACE_CAP} faces (this mesh has ${faces.length})`,
    };
  }
  const V = realized.invariants.V;
  const edgeId = new Map<string, number>();
  const edgeEnds: [number, number][] = [];
  const idOf = (u: number, v: number): number => {
    const lo = u < v ? u : v;
    const hi = u < v ? v : u;
    const key = `${lo}_${hi}`;
    const existing = edgeId.get(key);
    if (existing !== undefined) return existing;
    const id = edgeEnds.length;
    edgeId.set(key, id);
    edgeEnds.push([lo, hi]);
    return id;
  };

  const d2z: number[][] = [];
  const d2q: Map<number, Rational>[] = [];
  for (const [a, b, c] of faces) {
    const oriented: [number, number][] = [[a, b], [b, c], [c, a]];
    const zRows: number[] = [];
    const qCol = new Map<number, Rational>();
    for (const [from, to] of oriented) {
      const edge = idOf(from, to);
      const [lo, hi] = edgeEnds[edge];
      zRows.push(edge);
      const sign: Rational = from === lo && to === hi ? ONE : { n: -1n, d: 1n };
      const prev = qCol.get(edge) ?? ZERO;
      const next = qadd(prev, sign);
      if (next.n === 0n) qCol.delete(edge);
      else qCol.set(edge, next);
    }
    d2z.push(zRows);
    d2q.push(qCol);
  }
  const E = edgeEnds.length;
  const F = faces.length;
  if (E !== realized.invariants.E || F !== realized.invariants.F || V !== realized.invariants.V) {
    throw new Error(
      `chain groups (V=${V}, E=${E}, F=${F}) do not match the realized complex ` +
        `(V=${realized.invariants.V}, E=${realized.invariants.E}, F=${realized.invariants.F})`,
    );
  }

  const d1z: number[][] = edgeEnds.map(([lo, hi]) => [lo, hi]);
  const d1q: Map<number, Rational>[] = edgeEnds.map(([lo, hi]) => {
    const col = new Map<number, Rational>();
    col.set(lo, { n: -1n, d: 1n });
    col.set(hi, ONE);
    return col;
  });

  const z2 = bettiFromRanks("Z2", V, E, F, rankZ2(d1z), rankZ2(d2z));
  const q = bettiFromRanks("Q", V, E, F, rankQ(d1q), rankQ(d2q));
  return { ok: true, z2, q };
}

/** One field. Prefer `simplicialHomology` when both are needed. */
export function simplicialBetti(
  gridPos: Float32Array,
  indices: Uint32Array,
  field: HomologyField,
  tol = 1e-4,
): { ok: true } & BettiNumbers | { ok: false; reason: string } {
  const both = simplicialHomology(gridPos, indices, tol);
  if (!both.ok) return both;
  const numbers = field === "Z2" ? both.z2 : both.q;
  return { ok: true, ...numbers };
}

export function formatBetti(b: BettiNumbers): string {
  return `${b.beta0}, ${b.beta1}, ${b.beta2}`;
}

export interface SurfaceHomology {
  id: string;
  resolution: number;
  z2: BettiNumbers;
  q: BettiNumbers;
}

const surfaceCache = new Map<string, SurfaceHomology | null>();

/**
 * Betti numbers of a catalog surface, computed on its resolution-8 triangulation.
 * The numbers are homeomorphism invariants of these surfaces, so they agree with
 * any finer catalog mesh of the same id. Unknown ids and meshes that fail the
 * face cap return null.
 */
export function surfaceHomology(id: string, res = HOMOLOGY_RESOLUTION): SurfaceHomology | null {
  const key = `${id}@${res}`;
  const hit = surfaceCache.get(key);
  if (hit !== undefined) return hit;
  const surf = SURFACE_BY_ID[id];
  if (!surf || !Number.isInteger(res) || res < 2) {
    surfaceCache.set(key, null);
    return null;
  }
  const mesh = buildTopoMesh(surf, null, 0, [], res);
  const computed = simplicialHomology(mesh.gridPos, mesh.indices);
  if (!computed.ok) {
    surfaceCache.set(key, null);
    return null;
  }
  const value: SurfaceHomology = { id, resolution: res, z2: computed.z2, q: computed.q };
  surfaceCache.set(key, value);
  return value;
}
