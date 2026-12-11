/**
 * Straight-line realization of a triangulated pure surface in R³.
 *
 * A realization is:
 *   - singular, when the complex is not a pure surface, a face is degenerate,
 *     two faces are the same triangle, or two faces that share an edge have
 *     overlapping interiors (the link of that edge is not embedded);
 *   - immersed, when it is locally embedded but two faces that do not share
 *     an edge meet in more than a shared vertex (a self-intersection);
 *   - embedded, when the only intersections of faces are shared edges and
 *     shared vertices of the complex.
 *
 * Theorems used by the tests, not assumed by the checker:
 *   - every closed orientable surface admits some embedding in R³;
 *   - no closed non-orientable surface embeds in R³;
 *   - a particular vertex placement may still fail to be that embedding.
 * The checker reports the placement it is given. It does not search for a
 * better one, and it refuses meshes above a pairwise bound rather than
 * sampling them.
 */

import { realizeMesh, type MeshInvariants } from "./invariants.ts";

export type RealizationKind = "embedded" | "immersed" | "singular" | "unchecked";

export interface RealizationReport {
  kind: RealizationKind;
  reason: string;
  /** Face pairs whose geometric intersection is not a shared simplex of the complex. */
  improperPairs: number;
  invariants: MeshInvariants;
}

type V3 = [number, number, number];

const PAIR_BOUND = 2500;

function at(pos: Float32Array, i: number): V3 {
  return [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
}

function sub(a: V3, b: V3): V3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function dot(a: V3, b: V3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm(a: V3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

function meshScale(pos: Float32Array): number {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  return Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) || 1;
}

function bary(p: V3, a: V3, b: V3, c: V3): [number, number, number] | null {
  const v0 = sub(b, a), v1 = sub(c, a), v2 = sub(p, a);
  const d00 = dot(v0, v0), d01 = dot(v0, v1), d11 = dot(v1, v1);
  const d20 = dot(v2, v0), d21 = dot(v2, v1);
  const denom = d00 * d11 - d01 * d01;
  const scale = Math.max(d00, d11, 1);
  if (Math.abs(denom) <= 1e-18 * scale * scale) return null;
  const v = (d11 * d20 - d01 * d21) / denom;
  const w = (d00 * d21 - d01 * d20) / denom;
  return [1 - v - w, v, w];
}

function pointInTriangle(p: V3, a: V3, b: V3, c: V3, slack: number): boolean {
  const bc = bary(p, a, b, c);
  if (!bc) return false;
  return bc[0] >= -slack && bc[1] >= -slack && bc[2] >= -slack;
}

function samePoint(a: V3, b: V3, eps: number): boolean {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= eps;
}

/** Möller–Trumbore. Returns the hit point, or null. Endpoints count. */
function segmentHit(p0: V3, p1: V3, a: V3, b: V3, c: V3, eps: number): V3 | null {
  const dir = sub(p1, p0);
  const ab = sub(b, a), ac = sub(c, a);
  const pvec = cross(dir, ac);
  const det = dot(ab, pvec);
  const area = norm(cross(ab, ac));
  const dirLen = norm(dir) || 1;
  if (Math.abs(det) <= 1e-12 * (area || 1) * dirLen) {
    const n = cross(ab, ac);
    if (Math.abs(dot(n, sub(p0, a))) > eps * (area || 1)) return null;
    if (pointInTriangle(p0, a, b, c, 1e-7)) return p0;
    if (pointInTriangle(p1, a, b, c, 1e-7)) return p1;
    return null;
  }
  const invDet = 1 / det;
  const tvec = sub(p0, a);
  const u = dot(tvec, pvec) * invDet;
  if (u < -1e-7 || u > 1 + 1e-7) return null;
  const qvec = cross(tvec, ab);
  const v = dot(dir, qvec) * invDet;
  if (v < -1e-7 || u + v > 1 + 1e-7) return null;
  const t = dot(ac, qvec) * invDet;
  if (t < -1e-8 || t > 1 + 1e-8) return null;
  return [p0[0] + dir[0] * t, p0[1] + dir[1] * t, p0[2] + dir[2] * t];
}

function projectAxis(n: V3): 0 | 1 | 2 {
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
  if (ax >= ay && ax >= az) return 0;
  if (ay >= az) return 1;
  return 2;
}

function project(p: V3, axis: 0 | 1 | 2): [number, number] {
  if (axis === 0) return [p[1], p[2]];
  if (axis === 1) return [p[0], p[2]];
  return [p[0], p[1]];
}

function orient2(a: [number, number], b: [number, number], c: [number, number]): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment2(a: [number, number], b: [number, number], p: [number, number], eps: number): boolean {
  return p[0] >= Math.min(a[0], b[0]) - eps && p[0] <= Math.max(a[0], b[0]) + eps
    && p[1] >= Math.min(a[1], b[1]) - eps && p[1] <= Math.max(a[1], b[1]) + eps;
}

type SegHit = "none" | "touch" | "cross" | "overlap";

function segmentClass2(
  a: [number, number], b: [number, number],
  c: [number, number], d: [number, number],
  eps: number,
): SegHit {
  const o1 = orient2(a, b, c);
  const o2 = orient2(a, b, d);
  const o3 = orient2(c, d, a);
  const o4 = orient2(c, d, b);
  const areaScale = Math.max(
    Math.hypot(b[0] - a[0], b[1] - a[1]),
    Math.hypot(d[0] - c[0], d[1] - c[1]),
    1,
  );
  const tol = eps * areaScale;
  const z = (v: number) => Math.abs(v) <= tol;
  if (z(o1) && z(o2) && z(o3) && z(o4)) {
    const touch = onSegment2(a, b, c, eps) || onSegment2(a, b, d, eps) || onSegment2(c, d, a, eps) || onSegment2(c, d, b, eps);
    return touch ? "overlap" : "none";
  }
  if (o1 * o2 < 0 && o3 * o4 < 0) return "cross";
  const endpoint =
    (z(o1) && onSegment2(a, b, c, eps)) ||
    (z(o2) && onSegment2(a, b, d, eps)) ||
    (z(o3) && onSegment2(c, d, a, eps)) ||
    (z(o4) && onSegment2(c, d, b, eps));
  return endpoint ? "touch" : "none";
}

function edgeKey(u: number, v: number): string {
  return u < v ? `${u}_${v}` : `${v}_${u}`;
}

function boxesDisjoint(
  A: [V3, V3, V3], B: [V3, V3, V3], pad: number,
): boolean {
  for (let axis = 0; axis < 3; axis++) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const p of A) {
      if (p[axis] < a0) a0 = p[axis];
      if (p[axis] > a1) a1 = p[axis];
    }
    for (const p of B) {
      if (p[axis] < b0) b0 = p[axis];
      if (p[axis] > b1) b1 = p[axis];
    }
    if (a1 < b0 - pad || b1 < a0 - pad) return true;
  }
  return false;
}

type PairClass = "ok" | "singular" | "immersed";

function sharedIds(a: [number, number, number], b: [number, number, number]): number[] {
  const sb = new Set(b);
  return a.filter((v) => sb.has(v));
}

/**
 * How the images of two faces meet.
 * Shared edges may meet along that edge. Anything else is improper.
 */
function classifyPair(
  idsA: [number, number, number],
  idsB: [number, number, number],
  pos: Float32Array,
  eps: number,
): PairClass {
  const shared = sharedIds(idsA, idsB);
  const A: [V3, V3, V3] = [at(pos, idsA[0]), at(pos, idsA[1]), at(pos, idsA[2])];
  const B: [V3, V3, V3] = [at(pos, idsB[0]), at(pos, idsB[1]), at(pos, idsB[2])];
  if (boxesDisjoint(A, B, eps)) return "ok";
  if (shared.length === 3) return "singular";

  const sharedSet = new Set(shared);
  const nA = cross(sub(A[1], A[0]), sub(A[2], A[0]));
  const areaA = norm(nA);

  if (shared.length === 2) {
    const apexA = idsA.find((v) => !sharedSet.has(v));
    const apexB = idsB.find((v) => !sharedSet.has(v));
    if (apexA === undefined || apexB === undefined) return "singular";
    const C = at(pos, apexA);
    const D = at(pos, apexB);
    const height = Math.abs(dot(nA, sub(D, A[0])));
    const coplanar = height <= eps * (areaA || 1);
    if (!coplanar) return "ok";
    // Coplanar neighborhood of a shared edge: interiors may overlap.
    const axis = projectAxis(nA);
    const edgesA: [number, number][] = [[idsA[0], idsA[1]], [idsA[1], idsA[2]], [idsA[2], idsA[0]]];
    const edgesB: [number, number][] = [[idsB[0], idsB[1]], [idsB[1], idsB[2]], [idsB[2], idsB[0]]];
    for (const [u, v] of edgesA) for (const [p, q] of edgesB) {
      if (edgeKey(u, v) === edgeKey(p, q)) continue;
      const hit = segmentClass2(
        project(at(pos, u), axis), project(at(pos, v), axis),
        project(at(pos, p), axis), project(at(pos, q), axis),
        eps,
      );
      // A crossing or a positive-length overlap of edges that are not the shared
      // edge means the two triangles cover a common interior point.
      if (hit === "cross" || hit === "overlap") return "singular";
    }
    if (pointInTriangle(C, B[0], B[1], B[2], 1e-7) || pointInTriangle(D, A[0], A[1], A[2], 1e-7)) return "singular";
    return "ok";
  }

  // 0 or 1 shared vertices: a hit that is not exactly that vertex is a self-intersection.
  const sharedPts = shared.map((id) => at(pos, id));
  const isSharedPoint = (p: V3) => sharedPts.some((s) => samePoint(p, s, eps));
  const edgesOf = (ids: [number, number, number]): [number, number][] => [[ids[0], ids[1]], [ids[1], ids[2]], [ids[2], ids[0]]];
  for (const [u, v] of edgesOf(idsA)) {
    if (sharedSet.has(u) && sharedSet.has(v)) continue;
    const hit = segmentHit(at(pos, u), at(pos, v), B[0], B[1], B[2], eps);
    if (hit && !isSharedPoint(hit)) return "immersed";
  }
  for (const [u, v] of edgesOf(idsB)) {
    if (sharedSet.has(u) && sharedSet.has(v)) continue;
    const hit = segmentHit(at(pos, u), at(pos, v), A[0], A[1], A[2], eps);
    if (hit && !isSharedPoint(hit)) return "immersed";
  }
  return "ok";
}

export function assessRealization(gridPos: Float32Array, indices: Uint32Array, tol = 1e-4): RealizationReport {
  const realized = realizeMesh(gridPos, indices, tol);
  const invariants = realized.invariants;
  if (!invariants.valid) {
    return {
      kind: "singular",
      reason: invariants.invalid_reason ?? "invalid mesh",
      improperPairs: 0,
      invariants,
    };
  }
  if (!invariants.pureSurface) {
    const why = invariants.nonManifoldEdges > 0
      ? `${invariants.nonManifoldEdges} edge(s) lie in 3 or more faces`
      : invariants.nonManifoldVertices > 0
        ? `${invariants.nonManifoldVertices} vertex link(s) are not a cycle or a path`
        : invariants.isolatedVertices > 0
          ? `${invariants.isolatedVertices} isolated vertex(s) lie on no face`
          : "the complex is not a pure surface";
    return { kind: "singular", reason: why, improperPairs: 0, invariants };
  }
  const faces = realized.faces;
  if (faces.length > PAIR_BOUND) {
    return {
      kind: "unchecked",
      reason: `exact realization check is refused above ${PAIR_BOUND} faces (this mesh has ${faces.length}); the combinatorial invariants are still reported`,
      improperPairs: 0,
      invariants,
    };
  }
  const scale = meshScale(realized.positions);
  const eps = 1e-8 * scale;
  let singular = 0;
  let immersed = 0;
  for (let i = 0; i < faces.length; i++) {
    for (let j = i + 1; j < faces.length; j++) {
      const cls = classifyPair(faces[i], faces[j], realized.positions, eps);
      if (cls === "singular") singular++;
      else if (cls === "immersed") immersed++;
    }
  }
  if (singular > 0) {
    return {
      kind: "singular",
      reason: `${singular} face pair(s) overlap on a shared edge or coincide, so the map is not an immersion`,
      improperPairs: singular + immersed,
      invariants,
    };
  }
  if (immersed > 0) {
    return {
      kind: "immersed",
      reason: `${immersed} face pair(s) meet outside a shared simplex, so the map is not an embedding`,
      improperPairs: immersed,
      invariants,
    };
  }
  return {
    kind: "embedded",
    reason: "face images meet only along shared edges and vertices",
    improperPairs: 0,
    invariants,
  };
}
