/**
 * Topological invariants computed from a triangulated mesh.
 *
 * The combinatorics (V, E, F, χ, components, orientability) are EXACT integer
 * arithmetic on the merged vertex graph. The ONLY numeric step is the tol-based
 * vertex merge (step 1), with this contract:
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
 *     non-finite coordinate, or a face that REPEATS an index.
 *   - WELD COLLAPSE (`valid: true` + `weldCollapses` + `warnings`): a face
 *     whose three DISTINCT input indices quantize to fewer than 3 distinct
 *     cells (pole/seam slivers of the parametric meshes). It is excluded from
 *     E/F and reported — a surface built by buildTopoMesh stays valid.
 *
 * MANIFOLDNESS (FINDING-007)
 *   - edgeManifold: every undirected edge is used by exactly 2 faces
 *     (maxEdgeMultiplicity reports the worst offender).
 *   - vertexLinkManifold: the link of EVERY canonical vertex is a single
 *     cycle — a wedge of two surfaces at a vertex (or a bow-tie) has all edges
 *     ×2 yet fails this, and is NOT a closed manifold. A canonical vertex that
 *     lies on no surviving face has an empty link, so it fails too: a sphere
 *     disjoint from a point is not a closed 2-manifold.
 *   - components = (face-adjacency components) + (isolated canonical vertices).
 *     Isolated vertices are not dropped when the mesh also has faces.
 *   - closedManifold = edgeManifold && vertexLinkManifold.
 *   - orientable: on a closed mesh every undirected edge {u,v} is traversed
 *     once as u→v and once as v→u across its two faces; a single contradicted
 *     winding makes it false. Non-closed meshes report orientable: false.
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
  closedManifold: boolean;
  orientable: boolean;
  genus: number | null;
  /** Input is structurally sound (lengths, ranges, finiteness, no repeated-index faces). */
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
}

/** An invalid result with all counters zeroed and an explanatory reason. */
export function invalidMeshInvariants(reason: string): MeshInvariants {
  return {
    V: 0, E: 0, F: 0, euler: 0, components: 0, isolatedVertices: 0, boundaryEdges: 0,
    closedManifold: false, orientable: false, genus: null,
    valid: false, invalid_reason: reason, warnings: [],
    weldCollapses: 0, edgeManifold: false, vertexLinkManifold: false, maxEdgeMultiplicity: 0,
  };
}

/** The link of a vertex (given as undirected link-edge pairs) is a single cycle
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

export function meshInvariants(gridPos: Float32Array, indices: Uint32Array, tol = 1e-4): MeshInvariants {
  // --- 0. Input validation (FINDING-011/012): report, never mangle. ----------
  if (!Number.isFinite(tol) || tol <= 0)
    return invalidMeshInvariants(`invalid tolerance tol=${tol}: must be a finite number > 0`);
  if (gridPos.length % 3 !== 0)
    return invalidMeshInvariants(`invalid input: gridPos length ${gridPos.length} is not a multiple of 3`);
  const N = gridPos.length / 3;
  if (N === 0) return invalidMeshInvariants("invalid input: empty vertex buffer");
  if (indices.length % 3 !== 0)
    return invalidMeshInvariants(`invalid input: indices length ${indices.length} is not a multiple of 3 (incomplete triangle)`);
  if (indices.length === 0) return invalidMeshInvariants("invalid input: no triangles in mesh");
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] >= N)
      return invalidMeshInvariants(`invalid input: index ${indices[i]} at position ${i} is out of range (mesh has ${N} vertices)`);
  }
  for (let k = 0; k < N; k++) {
    if (!Number.isFinite(gridPos[k * 3]) || !Number.isFinite(gridPos[k * 3 + 1]) || !Number.isFinite(gridPos[k * 3 + 2]))
      return invalidMeshInvariants(`invalid input: vertex ${k} has a non-finite coordinate`);
  }
  const warnings: string[] = [];

  // --- 1. Merge coincident vertices by quantizing coords to `tol` (numeric step).
  const canon = new Map<string, number>();
  const idOf = new Int32Array(N);
  const q = (x: number) => Math.round(x / tol);
  for (let i = 0; i < N; i++) {
    const key = `${q(gridPos[i * 3])},${q(gridPos[i * 3 + 1])},${q(gridPos[i * 3 + 2])}`;
    let id = canon.get(key);
    if (id === undefined) { id = canon.size; canon.set(key, id); }
    idOf[i] = id;
  }
  const V = canon.size;

  // --- 2. Faces: repeated INDEX is invalid input; collapse after the weld is
  //        a counted warning (pole/seam slivers), never a silent discard.
  const tris: [number, number, number][] = [];
  let weldCollapses = 0;
  const faceCount = indices.length / 3;
  for (let t = 0; t < faceCount; t++) {
    const ia = indices[t * 3], ib = indices[t * 3 + 1], ic = indices[t * 3 + 2];
    if (ia === ib || ib === ic || ia === ic)
      return invalidMeshInvariants(`invalid input: face ${t} repeats vertex index (indices ${ia}, ${ib}, ${ic}); degenerate faces must not be part of the mesh`);
    const a = idOf[ia], b = idOf[ib], c = idOf[ic];
    if (a === b || b === c || a === c) { weldCollapses++; continue; } // pole/seam sliver
    tris.push([a, b, c]);
  }
  if (weldCollapses > 0)
    warnings.push(`${weldCollapses} of ${faceCount} faces collapsed to degenerate after the vertex weld (tol=${tol}); they are excluded from E/F — this is expected for pole/seam slivers of parametric meshes`);
  if (tris.length === 0)
    warnings.push(`all ${faceCount} faces collapsed after the weld: the mesh carries no usable surface`);
  const F = tris.length;

  // --- 3. Edges: undirected count + triangle multiplicity; directed for orientation.
  const key = (u: number, v: number) => (u < v ? `${u}_${v}` : `${v}_${u}`);
  const edgeCount = new Map<string, number>();
  const dirCount = new Map<string, number>(); // "u_v" directed traversals
  for (const [a, b, c] of tris) {
    for (const [u, v] of [[a, b], [b, c], [c, a]] as const) {
      edgeCount.set(key(u, v), (edgeCount.get(key(u, v)) ?? 0) + 1);
      dirCount.set(`${u}_${v}`, (dirCount.get(`${u}_${v}`) ?? 0) + 1);
    }
  }
  const E = edgeCount.size;
  let boundaryEdges = 0;
  let maxEdgeMultiplicity = 0;
  for (const c of edgeCount.values()) {
    if (c === 1) boundaryEdges++;
    if (c > maxEdgeMultiplicity) maxEdgeMultiplicity = c;
  }
  const edgeManifold = F > 0 && maxEdgeMultiplicity === 2 && boundaryEdges === 0;

  // --- 4. Euler + connected components via union-find over canonical ids.
  //        Vertices in no surviving face are isolated components. Counting only
  //        face roots dropped them, so S² ⊔ {pt} looked connected (χ = 3) and
  //        was fed to the classification theorem.
  const euler = V - E + F;
  const usedByFace = new Uint8Array(V);
  for (const [a, b, c] of tris) { usedByFace[a] = 1; usedByFace[b] = 1; usedByFace[c] = 1; }
  let isolatedVertices = 0;
  for (let i = 0; i < V; i++) if (!usedByFace[i]) isolatedVertices++;
  if (isolatedVertices > 0 && F > 0)
    warnings.push(`${isolatedVertices} isolated ${isolatedVertices === 1 ? "vertex is" : "vertices are"} not incident to any face; each is its own connected component, so the complex is not a pure 2-manifold`);
  const parent = new Int32Array(V);
  for (let i = 0; i < V; i++) parent[i] = i;
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const union = (a: number, b: number) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; };
  for (const [a, b, c] of tris) { union(a, b); union(b, c); }
  const roots = new Set<number>();
  for (const [a] of tris) roots.add(find(a));
  const components = roots.size + isolatedVertices;

  // --- 5. Vertex link (FINDING-007): with an edge-manifold mesh, the link of
  //        every vertex must be a SINGLE cycle; a wedge/bow-tie pinches it.
  let vertexLinkManifold = false;
  if (edgeManifold) {
    const link: [number, number][][] = Array.from({ length: V }, () => []);
    for (const [a, b, c] of tris) {
      link[a].push([b, c]);
      link[b].push([c, a]);
      link[c].push([a, b]);
    }
    vertexLinkManifold = true;
    for (let v = 0; v < V; v++) {
      if (!linkIsSingleCycle(link[v])) { vertexLinkManifold = false; break; }
    }
  }
  const closedManifold = edgeManifold && vertexLinkManifold;

  // --- 6. Orientable: on a closed mesh every undirected edge {u,v} is traversed
  //        once as u→v and once as v→u across its two faces.
  let orientable = closedManifold;
  if (closedManifold) {
    for (const [k, c] of edgeCount) {
      const [u, v] = k.split("_").map(Number);
      if (c !== 2 || (dirCount.get(`${u}_${v}`) ?? 0) !== 1 || (dirCount.get(`${v}_${u}`) ?? 0) !== 1) {
        orientable = false;
        break;
      }
    }
  }

  // --- 7. Genus only for a closed, orientable, connected surface, and only
  //        when χ = 2 − 2g for an integer g ≥ 0. A negative or fractional
  //        value is not a genus (χ = 4 was previously reported as g = −1).
  let genus: number | null = null;
  if (closedManifold && orientable && components === 1) {
    const g = (2 - euler) / 2;
    genus = Number.isInteger(g) && g >= 0 ? g : null;
  }

  return { V, E, F, euler, components, isolatedVertices, boundaryEdges, closedManifold, orientable, genus, valid: true, warnings, weldCollapses, edgeManifold, vertexLinkManifold, maxEdgeMultiplicity };
}
