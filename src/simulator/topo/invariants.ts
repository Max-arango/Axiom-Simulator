/**
 * Topological invariants computed from a triangulated mesh.
 *
 * The combinatorics (V, E, F, χ, components, orientability) are EXACT integer
 * arithmetic on the merged vertex graph. The ONLY numeric step is the tol-based
 * vertex merge (step 1), plus a geometric degeneracy test on surviving faces:
 *
 * NUMERICAL CONTRACT — vertex weld (quantization)
 *   Two vertices are the SAME mesh vertex iff
 *       round(x/tol), round(y/tol), round(z/tol)   are identical triples,
 *   i.e. the axis-aligned grid of cubic cells of side `tol` anchored at 0 with
 *   half-up rounding on cell ties. Consequences (documented, tested):
 *     - It is a cell test, NOT a metric: points closer than `tol` that straddle
 *       a cell boundary stay split, and points up to √3·tol apart in the same
 *       cell merge. Coincident seam/pole vertices emitted by buildTopoMesh are
 *       bit-identical (Float32) so they always land in one cell.
 *   `tol` must be a finite number > 0; anything else (0, negative, NaN,
 *   ±Infinity) makes the result `valid: false` with an explanatory
 *   `invalid_reason` — never silently garbage counts.
 *
 * INPUT VALIDITY vs WELD COLLAPSE (both explicit, nothing discarded silently)
 *   - INVALID input (`valid: false` + `invalid_reason`): buffer lengths not
 *     multiples of 3, empty triangle list, an index out of range, a
 *     non-finite coordinate, a face that REPEATS an index, a surviving face
 *     whose three canonical vertices are collinear (zero area), or a second
 *     face on the same three vertices with the SAME orientation.
 *   - WELD COLLAPSE (`valid: true` + `weldCollapses` + `warnings`): a face
 *     whose three DISTINCT input indices quantize to fewer than 3 distinct
 *     cells (pole/seam slivers of the parametric meshes). It is excluded from
 *     E/F and reported — a surface built by buildTopoMesh stays valid.
 *   - Opposite orientations of the same three vertices are the combinatorial
 *     pillow (a sphere). They stay valid. Co-oriented copies do not.
 *
 * MANIFOLDNESS
 *   - edgeManifold: every undirected edge is used by exactly 2 faces
 *     (maxEdgeMultiplicity reports the worst offender). This is the CLOSED
 *     condition. A boundary edge (multiplicity 1) fails it on purpose.
 *   - pureSurface: every edge has multiplicity 1 or 2, no vertex is isolated,
 *     and every vertex link is a single cycle (interior) or a single path
 *     (boundary). Disks, annuli, and Möbius bands are pure; open books and
 *     bow-ties are not.
 *   - vertexLinkManifold: the link of EVERY canonical vertex is a single
 *     cycle — a wedge of two surfaces at a vertex (or a bow-tie) has all edges
 *     ×2 yet fails this, and is NOT a closed manifold. A canonical vertex that
 *     lies on no surviving face has an empty link, so it fails too.
 *   - components = (face-adjacency components) + (isolated canonical vertices).
 *   - closedManifold = edgeManifold && vertexLinkManifold.
 *
 * ORIENTABILITY (two different statements, both computed)
 *   - `windingCoherent` / the closed flag `orientable`: the SUBMITTED face
 *     windings already agree (each interior edge is traversed once each way).
 *     A single flipped triangle is not repaired. `orientable` is that fact
 *     AND closure — a boundary mesh stays `orientable: false`, matching the
 *     P0 contract, even when the boundary surface admits an orientation.
 *   - `intrinsicallyOrientable`: a coherent orientation EXISTS, possibly after
 *     flipping some submitted faces. True for a disk, an annulus, a sphere,
 *     and a torus with one flipped triangle. False for a Möbius band, a Klein
 *     bottle, and RP². Null when the complex is not a pure surface.
 *   - `orientedBoundary`: the submitted winding is coherent and induces a
 *     disjoint union of directed cycles, one per boundary component. Vacuous
 *     (true) for a closed coherently oriented surface. False for Möbius.
 *
 * CLASSIFICATION NUMBERS
 *   - genus g = (2 − χ) / 2 is stored only for a closed, connected surface
 *     whose SUBMITTED winding is already coherent, and only when g is an
 *     integer ≥ 0. A flipped torus does not receive a genus.
 *   - crosscap number k = 2 − χ is stored only for a closed, connected,
 *     intrinsically non-orientable surface when k is an integer ≥ 1
 *     (χ = 2 − k for #^k RP²). A contradictory winding on an orientable
 *     surface is not reported as a crosscap.
 */

export interface MeshInvariants {
  V: number;
  E: number;
  F: number;
  euler: number;
  components: number;
  /** Canonical vertices that lie on no surviving face. Each is its own component. */
  isolatedVertices: number;
  boundaryEdges: number;
  /**
   * Connected components of the multiplicity-1 edges.
   * 0 on a closed surface. Null when some edge is shared by 3 or more faces
   * (the boundary is not a 1-complex of a surface) or there is no face.
   */
  boundaryComponents: number | null;
  /**
   * The submitted winding is coherent and every boundary component is an
   * oriented cycle induced by that winding. Vacuously true when the surface
   * is pure, coherently oriented, and has empty boundary.
   */
  orientedBoundary: boolean;
  closedManifold: boolean;
  /**
   * Closed manifold whose submitted windings are already coherent.
   * False for every mesh with boundary, and for a closed mesh with one flipped face.
   */
  orientable: boolean;
  /**
   * Every interior edge is traversed once in each direction by the submitted faces.
   * True for a coherently oriented disk; false for Möbius and for a flipped triangle.
   */
  windingCoherent: boolean;
  /**
   * Some choice of face flips makes every interior edge agree.
   * Null when the complex is not a pure surface (with or without boundary).
   */
  intrinsicallyOrientable: boolean | null;
  /** Closed, connected, submitted-orientable, and χ = 2 − 2g for an integer g ≥ 0. */
  genus: number | null;
  /** Closed, connected, intrinsically non-orientable, and χ = 2 − k for an integer k ≥ 1. */
  crosscapNumber: number | null;
  /** Input is structurally sound (lengths, ranges, finiteness, no repeated-index / zero-area / co-oriented faces). */
  valid: boolean;
  /** Explanatory reason when valid === false. */
  invalid_reason?: string;
  /** Non-fatal observations, e.g. weld-collapsed faces. */
  warnings: string[];
  /** Faces whose three distinct input indices quantized to < 3 distinct cells. */
  weldCollapses: number;
  /** Every undirected edge is used by exactly 2 faces. */
  edgeManifold: boolean;
  /** Every vertex link is a single cycle (requires edgeManifold). */
  vertexLinkManifold: boolean;
  /** Largest number of faces sharing one undirected edge. */
  maxEdgeMultiplicity: number;
  /** Edges shared by 3 or more faces. */
  nonManifoldEdges: number;
  /** Vertices incident to a face whose link is neither a cycle nor a path. */
  nonManifoldVertices: number;
  /**
   * 2-manifold, possibly with boundary: edges have multiplicity 1 or 2,
   * no isolated vertices, every link is one cycle or one path.
   */
  pureSurface: boolean;
}

/** Canonical complex the invariants were computed from. Empty when invalid. */
export interface RealizedMesh {
  invariants: MeshInvariants;
  /** Canonical vertex positions, length `V * 3`. */
  positions: Float32Array;
  /** Surviving faces as triples of canonical vertex ids. */
  faces: [number, number, number][];
}

/** An invalid result with all counters zeroed and an explanatory reason. */
export function invalidMeshInvariants(reason: string): MeshInvariants {
  return {
    V: 0, E: 0, F: 0, euler: 0, components: 0, isolatedVertices: 0, boundaryEdges: 0,
    boundaryComponents: null, orientedBoundary: false,
    closedManifold: false, orientable: false, windingCoherent: false, intrinsicallyOrientable: null,
    genus: null, crosscapNumber: null,
    valid: false, invalid_reason: reason, warnings: [],
    weldCollapses: 0, edgeManifold: false, vertexLinkManifold: false, maxEdgeMultiplicity: 0,
    nonManifoldEdges: 0, nonManifoldVertices: 0, pureSurface: false,
  };
}

const emptyRealized = (reason: string): RealizedMesh => ({
  invariants: invalidMeshInvariants(reason),
  positions: new Float32Array(0),
  faces: [],
});

/** The link of a vertex (undirected link-edge pairs) is a single cycle
 *  iff every neighbor has degree 2, #edges === #neighbors, and one walk
 *  consumes every edge and returns to its start. Handles 2-cycles (pillow). */
function linkIsSingleCycle(pairs: [number, number][]): boolean {
  const deg = new Map<number, number>();
  for (const [u, w] of pairs) {
    deg.set(u, (deg.get(u) ?? 0) + 1);
    deg.set(w, (deg.get(w) ?? 0) + 1);
  }
  if (pairs.length === 0 || pairs.length !== deg.size) return false;
  for (const d of deg.values()) if (d !== 2) return false;
  const used = new Array<boolean>(pairs.length).fill(false);
  const nextEdge = (v: number) => pairs.findIndex((p, i) => !used[i] && (p[0] === v || p[1] === v));
  let cur = pairs[0][0];
  let steps = 0;
  for (;;) {
    const i = nextEdge(cur);
    if (i === -1) break;
    used[i] = true;
    steps++;
    cur = pairs[i][0] === cur ? pairs[i][1] : pairs[i][0];
  }
  return steps === pairs.length && cur === pairs[0][0];
}

/** Cycle (interior vertex), path (boundary vertex), or neither (pinch / empty). */
function linkKind(pairs: [number, number][]): "cycle" | "path" | "other" {
  if (pairs.length === 0) return "other";
  const deg = new Map<number, number>();
  for (const [u, w] of pairs) {
    deg.set(u, (deg.get(u) ?? 0) + 1);
    deg.set(w, (deg.get(w) ?? 0) + 1);
  }
  let deg1 = 0;
  for (const d of deg.values()) {
    if (d === 1) deg1++;
    else if (d !== 2) return "other";
  }
  if (deg1 === 0) return linkIsSingleCycle(pairs) ? "cycle" : "other";
  if (deg1 !== 2 || pairs.length !== deg.size - 1) return "other";
  let start = -1;
  for (const [v, d] of deg) if (d === 1) { start = v; break; }
  const used = new Array<boolean>(pairs.length).fill(false);
  let cur = start;
  let steps = 0;
  for (;;) {
    const i = pairs.findIndex((p, k) => !used[k] && (p[0] === cur || p[1] === cur));
    if (i === -1) break;
    used[i] = true;
    steps++;
    cur = pairs[i][0] === cur ? pairs[i][1] : pairs[i][0];
  }
  if (steps !== pairs.length || cur === start || deg.get(cur) !== 1) return "other";
  return "path";
}

/** Sign of the permutation (a, b, c) relative to sorted order. Equal signs ⇒ equal orientation. */
function orientationSign(a: number, b: number, c: number): 0 | 1 {
  let inv = 0;
  if (a > b) inv++;
  if (a > c) inv++;
  if (b > c) inv++;
  return (inv % 2) as 0 | 1;
}

/**
 * Collinear / zero-area test. `scale` is the largest squared edge length.
 * The threshold is far below a genuine mesh triangle and catches exact
 * collinearity (area 0) without rejecting pole-free catalog faces.
 */
function isZeroArea(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  cx: number, cy: number, cz: number,
): boolean {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const acx = cx - ax, acy = cy - ay, acz = cz - az;
  const crx = aby * acz - abz * acy;
  const cry = abz * acx - abx * acz;
  const crz = abx * acy - aby * acx;
  const area2 = crx * crx + cry * cry + crz * crz;
  const ab2 = abx * abx + aby * aby + abz * abz;
  const ac2 = acx * acx + acy * acy + acz * acz;
  const bcx = cx - bx, bcy = cy - by, bcz = cz - bz;
  const bc2 = bcx * bcx + bcy * bcy + bcz * bcz;
  const scale = Math.max(ab2, ac2, bc2);
  if (scale === 0) return true;
  return area2 <= 1e-16 * scale * scale;
}

/**
 * A pure surface admits an orientation iff face flips exist so that every
 * interior edge is traversed in opposite directions. Propagation is per
 * connected component of the dual graph; a constraint that disagrees with
 * one already assigned is a crosscap.
 */
function admitsOrientation(tris: [number, number, number][]): boolean {
  const faceCount = tris.length;
  if (faceCount === 0) return false;
  const incidence = new Map<string, { face: number; from: number; to: number }[]>();
  const touch = (face: number, u: number, v: number) => {
    const key = u < v ? `${u}_${v}` : `${v}_${u}`;
    const list = incidence.get(key);
    const rec = { face, from: u, to: v };
    if (list) list.push(rec);
    else incidence.set(key, [rec]);
  };
  for (let f = 0; f < faceCount; f++) {
    const [a, b, c] = tris[f];
    touch(f, a, b);
    touch(f, b, c);
    touch(f, c, a);
  }
  const adj: { nb: number; differ: boolean }[][] = Array.from({ length: faceCount }, () => []);
  for (const list of incidence.values()) {
    if (list.length !== 2) continue;
    const p = list[0];
    const q = list[1];
    const same = p.from === q.from && p.to === q.to;
    if (p.face === q.face) {
      if (same) return false;
      continue;
    }
    adj[p.face].push({ nb: q.face, differ: same });
    adj[q.face].push({ nb: p.face, differ: same });
  }
  const assigned = new Array<boolean>(faceCount).fill(false);
  const flip = new Array<boolean>(faceCount).fill(false);
  for (let s = 0; s < faceCount; s++) {
    if (assigned[s]) continue;
    assigned[s] = true;
    const stack = [s];
    while (stack.length > 0) {
      const f = stack.pop();
      if (f === undefined) break;
      for (const { nb, differ } of adj[f]) {
        const desired = differ ? !flip[f] : flip[f];
        if (!assigned[nb]) {
          assigned[nb] = true;
          flip[nb] = desired;
          stack.push(nb);
        } else if (flip[nb] !== desired) {
          return false;
        }
      }
    }
  }
  return true;
}

function boundaryCyclesOriented(
  tris: [number, number, number][],
  edgeCount: Map<string, number>,
  boundaryEdges: number,
): boolean {
  if (boundaryEdges === 0) return true;
  const undirected = (u: number, v: number) => (u < v ? `${u}_${v}` : `${v}_${u}`);
  const out = new Map<number, number>();
  let directed = 0;
  for (const [a, b, c] of tris) {
    for (const [u, v] of [[a, b], [b, c], [c, a]] as const) {
      if ((edgeCount.get(undirected(u, v)) ?? 0) !== 1) continue;
      if (out.has(u)) return false;
      out.set(u, v);
      directed++;
    }
  }
  if (directed !== boundaryEdges) return false;
  const indeg = new Map<number, number>();
  for (const v of out.values()) indeg.set(v, (indeg.get(v) ?? 0) + 1);
  for (const u of out.keys()) if (indeg.get(u) !== 1) return false;
  const seen = new Set<number>();
  for (const start of out.keys()) {
    if (seen.has(start)) continue;
    let cur = start;
    let guard = 0;
    do {
      if (seen.has(cur)) return false;
      seen.add(cur);
      const nxt = out.get(cur);
      if (nxt === undefined) return false;
      cur = nxt;
      guard++;
    } while (cur !== start && guard <= directed);
    if (cur !== start) return false;
  }
  return seen.size === out.size;
}

/**
 * Weld, validate, and compute invariants. `positions` / `faces` are the
 * canonical complex (post-weld, post-sliver). Invalid input yields an empty complex.
 */
export function realizeMesh(gridPos: Float32Array, indices: Uint32Array, tol = 1e-4): RealizedMesh {
  if (!Number.isFinite(tol) || tol <= 0)
    return emptyRealized(`invalid tolerance tol=${tol}: must be a finite number > 0`);
  if (gridPos.length % 3 !== 0)
    return emptyRealized(`invalid input: gridPos length ${gridPos.length} is not a multiple of 3`);
  const N = gridPos.length / 3;
  if (N === 0) return emptyRealized("invalid input: empty vertex buffer");
  if (indices.length % 3 !== 0)
    return emptyRealized(`invalid input: indices length ${indices.length} is not a multiple of 3 (incomplete triangle)`);
  if (indices.length === 0) return emptyRealized("invalid input: no triangles in mesh");
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] >= N)
      return emptyRealized(`invalid input: index ${indices[i]} at position ${i} is out of range (mesh has ${N} vertices)`);
  }
  for (let k = 0; k < N; k++) {
    if (!Number.isFinite(gridPos[k * 3]) || !Number.isFinite(gridPos[k * 3 + 1]) || !Number.isFinite(gridPos[k * 3 + 2]))
      return emptyRealized(`invalid input: vertex ${k} has a non-finite coordinate`);
  }
  const warnings: string[] = [];

  const canon = new Map<string, number>();
  const idOf = new Int32Array(N);
  const stored = new Float32Array(N * 3);
  const q = (x: number) => Math.round(x / tol);
  for (let i = 0; i < N; i++) {
    const key = `${q(gridPos[i * 3])},${q(gridPos[i * 3 + 1])},${q(gridPos[i * 3 + 2])}`;
    let id = canon.get(key);
    if (id === undefined) {
      id = canon.size;
      canon.set(key, id);
      stored[id * 3] = gridPos[i * 3];
      stored[id * 3 + 1] = gridPos[i * 3 + 1];
      stored[id * 3 + 2] = gridPos[i * 3 + 2];
    }
    idOf[i] = id;
  }
  const V = canon.size;
  const positions = stored.slice(0, V * 3);

  const tris: [number, number, number][] = [];
  let weldCollapses = 0;
  const faceCount = indices.length / 3;
  const tripleSeen = new Map<string, [number, number]>();
  for (let t = 0; t < faceCount; t++) {
    const ia = indices[t * 3], ib = indices[t * 3 + 1], ic = indices[t * 3 + 2];
    if (ia === ib || ib === ic || ia === ic)
      return emptyRealized(`invalid input: face ${t} repeats vertex index (indices ${ia}, ${ib}, ${ic}); degenerate faces must not be part of the mesh`);
    const a = idOf[ia], b = idOf[ib], c = idOf[ic];
    if (a === b || b === c || a === c) { weldCollapses++; continue; }
    if (isZeroArea(
      positions[a * 3], positions[a * 3 + 1], positions[a * 3 + 2],
      positions[b * 3], positions[b * 3 + 1], positions[b * 3 + 2],
      positions[c * 3], positions[c * 3 + 1], positions[c * 3 + 2],
    )) {
      return emptyRealized(`invalid input: face ${t} is degenerate (collinear / zero-area) on canonical vertices ${a}, ${b}, ${c}`);
    }
    const sign = orientationSign(a, b, c);
    const sorted = [a, b, c].sort((x, y) => x - y);
    const triple = `${sorted[0]},${sorted[1]},${sorted[2]}`;
    const rec = tripleSeen.get(triple) ?? [0, 0];
    rec[sign] += 1;
    if (rec[sign] >= 2)
      return emptyRealized(`invalid input: co-oriented duplicate faces on canonical vertices ${sorted[0]}, ${sorted[1]}, ${sorted[2]} (face ${t} repeats an earlier orientation)`);
    tripleSeen.set(triple, rec);
    tris.push([a, b, c]);
  }
  if (weldCollapses > 0)
    warnings.push(`${weldCollapses} of ${faceCount} faces collapsed to degenerate after the vertex weld (tol=${tol}); they are excluded from E/F — this is expected for pole/seam slivers of parametric meshes`);
  if (tris.length === 0)
    warnings.push(`all ${faceCount} faces collapsed after the weld: the mesh carries no usable surface`);
  const F = tris.length;

  const key = (u: number, v: number) => (u < v ? `${u}_${v}` : `${v}_${u}`);
  const edgeCount = new Map<string, number>();
  const dirCount = new Map<string, number>();
  for (const [a, b, c] of tris) {
    for (const [u, v] of [[a, b], [b, c], [c, a]] as const) {
      edgeCount.set(key(u, v), (edgeCount.get(key(u, v)) ?? 0) + 1);
      dirCount.set(`${u}_${v}`, (dirCount.get(`${u}_${v}`) ?? 0) + 1);
    }
  }
  const E = edgeCount.size;
  let boundaryEdges = 0;
  let maxEdgeMultiplicity = 0;
  let nonManifoldEdges = 0;
  for (const c of edgeCount.values()) {
    if (c === 1) boundaryEdges++;
    if (c >= 3) nonManifoldEdges++;
    if (c > maxEdgeMultiplicity) maxEdgeMultiplicity = c;
  }
  const edgeManifold = F > 0 && maxEdgeMultiplicity === 2 && boundaryEdges === 0;

  const euler = V - E + F;
  const usedByFace = new Uint8Array(V);
  for (const [a, b, c] of tris) { usedByFace[a] = 1; usedByFace[b] = 1; usedByFace[c] = 1; }
  let isolatedVertices = 0;
  for (let i = 0; i < V; i++) if (!usedByFace[i]) isolatedVertices++;
  if (isolatedVertices > 0 && F > 0)
    warnings.push(`${isolatedVertices} isolated ${isolatedVertices === 1 ? "vertex is" : "vertices are"} not incident to any face; each is its own connected component, so the complex is not a pure 2-manifold`);
  const parent = new Int32Array(V);
  for (let i = 0; i < V; i++) parent[i] = i;
  const find = (x: number): number => {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  const union = (a: number, b: number) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };
  for (const [a, b, c] of tris) { union(a, b); union(b, c); }
  const roots = new Set<number>();
  for (const [a] of tris) roots.add(find(a));
  const components = roots.size + isolatedVertices;

  const vertexLinks: [number, number][][] = Array.from({ length: V }, () => []);
  for (const [a, b, c] of tris) {
    vertexLinks[a].push([b, c]);
    vertexLinks[b].push([c, a]);
    vertexLinks[c].push([a, b]);
  }
  let vertexLinkManifold = false;
  if (edgeManifold) {
    vertexLinkManifold = true;
    for (let v = 0; v < V; v++) {
      if (!linkIsSingleCycle(vertexLinks[v])) { vertexLinkManifold = false; break; }
    }
  }
  const closedManifold = edgeManifold && vertexLinkManifold;

  let nonManifoldVertices = 0;
  if (F > 0) {
    for (let v = 0; v < V; v++) {
      if (!usedByFace[v]) continue;
      const kind = linkKind(vertexLinks[v]);
      if (kind !== "cycle" && kind !== "path") nonManifoldVertices++;
    }
  }
  const pureSurface = F > 0 && isolatedVertices === 0 && nonManifoldEdges === 0 && nonManifoldVertices === 0;

  let windingCoherent = F > 0 && nonManifoldEdges === 0;
  if (windingCoherent) {
    for (const [k, c] of edgeCount) {
      if (c !== 2) continue;
      const [u, v] = k.split("_").map(Number);
      if ((dirCount.get(`${u}_${v}`) ?? 0) !== 1 || (dirCount.get(`${v}_${u}`) ?? 0) !== 1) {
        windingCoherent = false;
        break;
      }
    }
  }
  // P0: `orientable` is closure AND a coherent submitted winding. Boundary stays false.
  const orientable = closedManifold && windingCoherent;
  const intrinsicallyOrientable = pureSurface ? admitsOrientation(tris) : null;

  let boundaryComponents: number | null = null;
  if (F > 0 && nonManifoldEdges === 0) {
    if (boundaryEdges === 0) boundaryComponents = 0;
    else {
      const bParent = new Int32Array(V);
      for (let i = 0; i < V; i++) bParent[i] = i;
      const bFind = (x: number): number => {
        while (bParent[x] !== x) { bParent[x] = bParent[bParent[x]]; x = bParent[x]; }
        return x;
      };
      const bUnion = (a: number, b: number) => {
        const ra = bFind(a), rb = bFind(b);
        if (ra !== rb) bParent[ra] = rb;
      };
      const seen = new Set<number>();
      for (const [k, c] of edgeCount) {
        if (c !== 1) continue;
        const [u, v] = k.split("_").map(Number);
        bUnion(u, v);
        seen.add(u);
        seen.add(v);
      }
      const broots = new Set<number>();
      for (const v of seen) broots.add(bFind(v));
      boundaryComponents = broots.size;
    }
  }
  const orientedBoundary = pureSurface && windingCoherent && boundaryCyclesOriented(tris, edgeCount, boundaryEdges);

  let genus: number | null = null;
  if (closedManifold && orientable && components === 1) {
    const g = (2 - euler) / 2;
    genus = Number.isInteger(g) && g >= 0 ? g : null;
  }
  let crosscapNumber: number | null = null;
  if (closedManifold && components === 1 && intrinsicallyOrientable === false) {
    const k = 2 - euler;
    crosscapNumber = Number.isInteger(k) && k >= 1 ? k : null;
  }

  return {
    positions,
    faces: tris,
    invariants: {
      V, E, F, euler, components, isolatedVertices, boundaryEdges, boundaryComponents, orientedBoundary,
      closedManifold, orientable, windingCoherent, intrinsicallyOrientable, genus, crosscapNumber,
      valid: true, warnings, weldCollapses, edgeManifold, vertexLinkManifold, maxEdgeMultiplicity,
      nonManifoldEdges, nonManifoldVertices, pureSurface,
    },
  };
}

export function meshInvariants(gridPos: Float32Array, indices: Uint32Array, tol = 1e-4): MeshInvariants {
  return realizeMesh(gridPos, indices, tol).invariants;
}
