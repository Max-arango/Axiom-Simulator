import { buildTopoMesh } from "./mesh.ts";
import { meshInvariants, invalidMeshInvariants, type MeshInvariants } from "./invariants.ts";
import { SURFACE_BY_ID } from "./surfaces.ts";

// Classification results are static per (id, res) — meshes are rebuilt per
// resolution and their invariants differ — so the cache is keyed by BOTH.
const cache = new Map<string, MeshInvariants>();

const RES_MIN = 2;
const RES_MAX = 8192;
const validRes = (res: number) => Number.isInteger(res) && res >= RES_MIN && res <= RES_MAX;

/**
 * Build the surface mesh (no bumps, t=0) and compute its invariants.
 *
 * `res` is part of the identity of the result: V/E/F grow with it while χ and
 * genus stay invariant. Unknown ids and invalid resolutions return a
 * `valid: false` MeshInvariants with an explanatory `invalid_reason` instead
 * of throwing or returning metrics of a different resolution (cached or not).
 */
export function classifySurface(id: string, res = 40): MeshInvariants {
  if (!SURFACE_BY_ID[id]) return invalidMeshInvariants(`invalid input: unknown surface id ${JSON.stringify(id)}`);
  if (!validRes(res)) return invalidMeshInvariants(`invalid input: resolution res=${res} must be an integer in [${RES_MIN}, ${RES_MAX}]`);
  const cacheKey = `${id}@${res}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const m = buildTopoMesh(SURFACE_BY_ID[id], null, 0, [], res);
  const r = meshInvariants(m.gridPos, m.indices);
  cache.set(cacheKey, r);
  return r;
}

// --- Engine verdicts (FINDING-013) --------------------------------------------
//
// homeomorphicSurfaces / homeomorphicMeshes never use homeomorphic:false as a
// catch-all: an unclassifiable input is reported as homeomorphic:null with an
// explicit status and reason.

export type HomeoStatus = "homeomorphic" | "not_homeomorphic" | "cannot_classify" | "invalid_input";

export interface HomeoVerdict {
  /** true / false ONLY for two classifiable meshes; null otherwise. */
  homeomorphic: boolean | null;
  status: HomeoStatus;
  reason: string;
  a: MeshInvariants;
  b: MeshInvariants;
}

/** Raw position/index buffers, e.g. straight out of buildTopoMesh. */
export interface RawMesh {
  gridPos: Float32Array;
  indices: Uint32Array;
}

const classifiable = (m: MeshInvariants) =>
  m.closedManifold && m.components === 1 && m.orientable && m.genus !== null && m.genus >= 0;

const whyUnclassifiable = (m: MeshInvariants): string => {
  const problems: string[] = [];
  if (!m.closedManifold) {
    if (!m.edgeManifold)
      problems.push(m.maxEdgeMultiplicity > 2 ? "an edge is shared by more than 2 faces" : `it has ${m.boundaryEdges} boundary edge(s)`);
    else if (m.isolatedVertices > 0)
      problems.push(m.isolatedVertices === 1
        ? "1 isolated vertex is not incident to any face (not a pure 2-manifold)"
        : `${m.isolatedVertices} isolated vertices are not incident to any face (not a pure 2-manifold)`);
    else problems.push("a vertex link is not a single cycle (pinched / non-manifold vertex)");
  }
  if (m.components !== 1) problems.push(`it has ${m.components} connected components`);
  // `orientable: false` on a non-closed mesh means "no closed coherent orientation
  // was established", not "this surface is non-orientable". Only say the latter
  // when the mesh actually is a closed manifold with a contradictory winding.
  if (!m.orientable && m.closedManifold) problems.push("it is not orientable");
  if (m.closedManifold && m.components === 1 && m.orientable && (m.genus === null || m.genus < 0))
    problems.push(`Euler characteristic χ = ${m.euler} is not 2 − 2g for an integer genus g ≥ 0`);
  return problems.join("; ");
};

function verdictFromInvariants(ia: MeshInvariants, ib: MeshInvariants): HomeoVerdict {
  if (!ia.valid || !ib.valid) {
    const bad = !ia.valid ? `mesh A: ${ia.invalid_reason}` : `mesh B: ${ib.invalid_reason}`;
    return { homeomorphic: null, status: "invalid_input", reason: `invalid input: ${bad}`, a: ia, b: ib };
  }
  const okA = classifiable(ia);
  const okB = classifiable(ib);
  if (!okA || !okB) {
    const why = !okA ? `mesh A: ${whyUnclassifiable(ia)}` : `mesh B: ${whyUnclassifiable(ib)}`;
    return {
      homeomorphic: null,
      status: "cannot_classify",
      reason: `cannot classify: ${why} — the classification theorem requires closed, connected, orientable surfaces`,
      a: ia,
      b: ib,
    };
  }
  const homeomorphic = ia.euler === ib.euler;
  return {
    homeomorphic,
    status: homeomorphic ? "homeomorphic" : "not_homeomorphic",
    reason: homeomorphic
      ? `equal Euler characteristic (χ = ${ia.euler}) ⇒ homeomorphic`
      : `different Euler characteristic (χ = ${ia.euler} vs ${ib.euler}) ⇒ not homeomorphic`,
    a: ia,
    b: ib,
  };
}

/**
 * Classification theorem of closed surfaces over raw meshes: two CLOSED,
 * CONNECTED, ORIENTABLE 2-manifolds are homeomorphic iff they have equal Euler
 * characteristic (equivalently equal genus). The verdict is derived entirely
 * from COMPUTED invariants — no declared flag. Invalid or unclassifiable
 * meshes yield status invalid_input / cannot_classify with homeomorphic:null.
 */
export function homeomorphicMeshes(a: RawMesh, b: RawMesh, tol = 1e-4): HomeoVerdict {
  const ia = meshInvariants(a.gridPos, a.indices, tol);
  const ib = meshInvariants(b.gridPos, b.indices, tol);
  return verdictFromInvariants(ia, ib);
}

/**
 * Id-based entry point: builds both meshes at `res` and classifies. Unknown
 * ids or an invalid `res` produce status "invalid_input" (homeomorphic null).
 *
 * CONTRACT FOR THE UI (P0-06, not changed here): render status —
 *   "homeomorphic"    ⇒ positive verdict (homeomorphic === true),
 *   "not_homeomorphic"⇒ negative verdict (homeomorphic === false),
 *   "cannot_classify" ⇒ neutral panel with `reason` (homeomorphic === null),
 *   "invalid_input"   ⇒ error panel with `reason` (homeomorphic === null).
 * The boolean must not be used as a two-state signal anymore.
 */
export function homeomorphicSurfaces(aId: string, bId: string, res = 40): HomeoVerdict {
  const a = classifySurface(aId, res);
  const b = classifySurface(bId, res);
  return verdictFromInvariants(a, b);
}
