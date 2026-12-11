import { describe, expect, it } from "vitest";
import { buildTopoMesh } from "./mesh.ts";
import { SURFACE_BY_ID, SURFACES, crosscapEuler, eulerChar } from "./surfaces.ts";
import { meshInvariants, type MeshInvariants } from "./invariants.ts";
import { homeomorphicMeshes, homeomorphicSurfaces } from "./topology.ts";
import { assessRealization } from "./embedding.ts";
import {
  annulus,
  disk,
  genus2Mesh,
  icosahedralSphere,
  kleinBottle,
  mobiusBand,
  nonOrientableOfCrosscap,
  orientableOfGenus,
  realProjectivePlane,
  tetrahedron,
  translateMesh,
} from "./constructions.ts";
import {
  continuousByBasis,
  derivedSnapshot,
  isBasis,
  isBasisOf,
  isQuotientMap,
  isSubbasisOf,
  pairPoint,
  productTopology,
  projectFirst,
  projectSecond,
  quotientTopology,
  subspaceInclusion,
  subspaceTopology,
  topologyFromBasis,
} from "./core/pointSet.ts";
import {
  isContinuous,
  isHomeomorphism,
  isOpen,
  preimage,
  typedKey,
  type FiniteSpace,
  type FMap,
  type Pt,
} from "./core/finiteSpace.ts";

const power = (points: Pt[]): Pt[][] =>
  points.reduce<Pt[][]>((acc, x) => acc.concat(acc.map((s) => [...s, x])), [[]]);

const discrete = (points: Pt[]): FiniteSpace => ({ points, opens: power(points) });
const indiscrete = (points: Pt[]): FiniteSpace => ({ points, opens: [[], [...points]] });
const sierpinski: FiniteSpace = { points: ["a", "b"], opens: [[], ["a"], ["a", "b"]] };

function raw(mesh: { gridPos: Float32Array; indices: Uint32Array }) {
  return { gridPos: mesh.gridPos, indices: mesh.indices };
}

function expectClosedOrientable(r: MeshInvariants, genus: number) {
  expect(r.valid).toBe(true);
  expect(r.pureSurface).toBe(true);
  expect(r.closedManifold).toBe(true);
  expect(r.components).toBe(1);
  expect(r.boundaryEdges).toBe(0);
  expect(r.boundaryComponents).toBe(0);
  expect(r.windingCoherent).toBe(true);
  expect(r.orientable).toBe(true);
  expect(r.intrinsicallyOrientable).toBe(true);
  expect(r.orientedBoundary).toBe(true);
  expect(r.euler).toBe(eulerChar(genus));
  expect(r.genus).toBe(genus);
  expect(r.crosscapNumber).toBeNull();
  expect(r.nonManifoldEdges).toBe(0);
  expect(r.nonManifoldVertices).toBe(0);
}

function expectClosedNonOrientable(r: MeshInvariants, crosscap: number) {
  expect(r.valid).toBe(true);
  expect(r.pureSurface).toBe(true);
  expect(r.closedManifold).toBe(true);
  expect(r.components).toBe(1);
  expect(r.boundaryEdges).toBe(0);
  expect(r.boundaryComponents).toBe(0);
  expect(r.orientable).toBe(false);
  expect(r.windingCoherent).toBe(false);
  expect(r.intrinsicallyOrientable).toBe(false);
  expect(r.orientedBoundary).toBe(false);
  expect(r.euler).toBe(crosscapEuler(crosscap));
  expect(r.genus).toBeNull();
  expect(r.crosscapNumber).toBe(crosscap);
}

describe("P1 boundary orientability", () => {
  it("a triangular disk is an orientable surface with one oriented boundary cycle", () => {
    const r = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      new Uint32Array([0, 1, 2]),
    );
    expect(r.valid).toBe(true);
    expect(r.euler).toBe(1);
    expect(r.pureSurface).toBe(true);
    expect(r.closedManifold).toBe(false);
    expect(r.orientable).toBe(false); // P0: closure is required for this flag
    expect(r.windingCoherent).toBe(true);
    expect(r.intrinsicallyOrientable).toBe(true);
    expect(r.boundaryEdges).toBe(3);
    expect(r.boundaryComponents).toBe(1);
    expect(r.orientedBoundary).toBe(true);
    expect(r.genus).toBeNull();
    expect(r.crosscapNumber).toBeNull();
  });

  it("disk(3) has χ = 1, 12 boundary edges, and one oriented boundary component", () => {
    const r = meshInvariants(disk(3).gridPos, disk(3).indices);
    expect(r.euler).toBe(1);
    expect(r.boundaryEdges).toBe(12);
    expect(r.boundaryComponents).toBe(1);
    expect(r.V).toBe(16);
    expect(r.F).toBe(18);
    expect(r.intrinsicallyOrientable).toBe(true);
    expect(r.orientedBoundary).toBe(true);
    expect(r.orientable).toBe(false);
    expect(r.pureSurface).toBe(true);
  });

  it("an annulus is orientable with two boundary cycles; a Möbius band is not", () => {
    const ann = meshInvariants(annulus(3).gridPos, annulus(3).indices);
    const mob = meshInvariants(mobiusBand(3).gridPos, mobiusBand(3).indices);
    expect(ann.euler).toBe(0);
    expect(ann.boundaryEdges).toBe(6);
    expect(ann.boundaryComponents).toBe(2);
    expect(ann.intrinsicallyOrientable).toBe(true);
    expect(ann.windingCoherent).toBe(true);
    expect(ann.orientedBoundary).toBe(true);
    expect(ann.orientable).toBe(false);
    expect(ann.pureSurface).toBe(true);

    expect(mob.euler).toBe(0);
    expect(mob.boundaryEdges).toBe(6);
    expect(mob.boundaryComponents).toBe(1);
    expect(mob.intrinsicallyOrientable).toBe(false);
    expect(mob.windingCoherent).toBe(false);
    expect(mob.orientedBoundary).toBe(false);
    expect(mob.orientable).toBe(false);
    expect(mob.pureSurface).toBe(true);
    expect(mob.crosscapNumber).toBeNull();
  });

  it("a flipped triangle in a two-triangle disk is intrinsically orientable but the boundary is not oriented", () => {
    const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]);
    const coherent = meshInvariants(pos, new Uint32Array([0, 1, 2, 1, 3, 2]));
    expect(coherent.intrinsicallyOrientable).toBe(true);
    expect(coherent.windingCoherent).toBe(true);
    expect(coherent.orientedBoundary).toBe(true);
    expect(coherent.boundaryComponents).toBe(1);
    const flipped = meshInvariants(pos, new Uint32Array([0, 1, 2, 1, 2, 3]));
    expect(flipped.pureSurface).toBe(true);
    expect(flipped.intrinsicallyOrientable).toBe(true);
    expect(flipped.windingCoherent).toBe(false);
    expect(flipped.orientedBoundary).toBe(false);
    expect(flipped.orientable).toBe(false);
  });

  it("two disks are not classified by the closed-surface theorem", () => {
    const d = raw(disk(2));
    const verdict = homeomorphicMeshes(d, d);
    expect(verdict.status).toBe("cannot_classify");
    expect(verdict.homeomorphic).toBeNull();
    expect(verdict.reason).toMatch(/boundary/i);
  });
});

describe("P1 closed non-orientable classification", () => {
  it("Klein bottle grid quotients at n = 3 and n = 4 have χ = 0 and crosscap 2", () => {
    for (const n of [3, 4]) {
      const r = meshInvariants(kleinBottle(n).gridPos, kleinBottle(n).indices);
      expect(r.V, `n=${n}`).toBe(n * n);
      expect(r.F, `n=${n}`).toBe(2 * n * n);
      expect(r.E, `n=${n}`).toBe(3 * n * n);
      expectClosedNonOrientable(r, 2);
    }
  });

  it("RP² is the antipodal quotient of the icosahedron: χ = 1, crosscap 1", () => {
    const sphere = meshInvariants(icosahedralSphere().gridPos, icosahedralSphere().indices);
    expectClosedOrientable(sphere, 0);
    expect(sphere.V).toBe(12);
    expect(sphere.F).toBe(20);
    const rp = meshInvariants(realProjectivePlane().gridPos, realProjectivePlane().indices);
    expect(rp.V).toBe(6);
    expect(rp.E).toBe(15);
    expect(rp.F).toBe(10);
    expectClosedNonOrientable(rp, 1);
  });

  it("#^k RP² has χ = 2 − k for k = 1, 2, 3, 4", () => {
    for (const k of [1, 2, 3, 4]) {
      const mesh = nonOrientableOfCrosscap(k);
      const r = meshInvariants(mesh.gridPos, mesh.indices);
      expectClosedNonOrientable(r, k);
    }
  });

  it("Klein ≇ torus despite χ = 0, and RP² ≅ RP²", () => {
    const klein = raw(kleinBottle(3));
    const torus = raw(orientableOfGenus(1, 4));
    const rp = raw(realProjectivePlane());
    const kleinVsTorus = homeomorphicMeshes(klein, torus);
    expect(kleinVsTorus.status).toBe("not_homeomorphic");
    expect(kleinVsTorus.homeomorphic).toBe(false);
    expect(kleinVsTorus.reason).toMatch(/orientability class/);
    expect(kleinVsTorus.reason).toMatch(/crosscap 2/);
    expect(kleinVsTorus.reason).toMatch(/genus 1/);
    expect(kleinVsTorus.a.euler).toBe(0);
    expect(kleinVsTorus.b.euler).toBe(0);

    const same = homeomorphicMeshes(rp, raw(realProjectivePlane()));
    expect(same.status).toBe("homeomorphic");
    expect(same.homeomorphic).toBe(true);
    expect(same.reason).toMatch(/crosscap k = 1/);

    const kleinVsKlein = homeomorphicMeshes(klein, raw(kleinBottle(4)));
    expect(kleinVsKlein.status).toBe("homeomorphic");
    expect(kleinVsKlein.homeomorphic).toBe(true);

    const kleinVsRp = homeomorphicMeshes(klein, rp);
    expect(kleinVsRp.status).toBe("not_homeomorphic");
    expect(kleinVsRp.homeomorphic).toBe(false);
    expect(kleinVsRp.reason).toMatch(/χ = 0 vs 1|χ = 1 vs 0/);
  });

  it("the grid Klein bottle is homeomorphic to RP² # RP²", () => {
    const verdict = homeomorphicMeshes(raw(kleinBottle(4)), raw(nonOrientableOfCrosscap(2)));
    expect(verdict.status).toBe("homeomorphic");
    expect(verdict.homeomorphic).toBe(true);
    expect(verdict.a.crosscapNumber).toBe(2);
    expect(verdict.b.crosscapNumber).toBe(2);
  });

  it("#^4 RP² and the genus-2 surface have χ = −2 and are not homeomorphic", () => {
    const verdict = homeomorphicMeshes(raw(nonOrientableOfCrosscap(4)), raw(orientableOfGenus(2, 4)));
    expect(verdict.a.euler).toBe(-2);
    expect(verdict.b.euler).toBe(-2);
    expect(verdict.status).toBe("not_homeomorphic");
    expect(verdict.homeomorphic).toBe(false);
    expect(verdict.reason).toMatch(/orientability class/);
  });
});

describe("P1 higher genus", () => {
  it("orientable genus g = 0, 1, 2, 3 has χ = 2 − 2g and classifies by genus", () => {
    const meshes = [0, 1, 2, 3].map((g) => raw(orientableOfGenus(g, 4)));
    meshes.forEach((mesh, g) => expectClosedOrientable(meshInvariants(mesh.gridPos, mesh.indices), g));
    expect(homeomorphicMeshes(meshes[2], raw(orientableOfGenus(2, 5))).status).toBe("homeomorphic");
    const mismatch = homeomorphicMeshes(meshes[2], meshes[3]);
    expect(mismatch.status).toBe("not_homeomorphic");
    expect(mismatch.homeomorphic).toBe(false);
    expect(mismatch.reason).toMatch(/χ = -2 vs -4/);
  });

  it("catalog pretzels are genus 2 at the resolutions the workspace builds", () => {
    for (const id of ["double-torus", "genus2-bent"]) {
      for (const res of [8, 12, 16]) {
        const built = buildTopoMesh(SURFACE_BY_ID[id], null, 0, [], res);
        const r = meshInvariants(built.gridPos, built.indices);
        expectClosedOrientable(r, 2);
      }
    }
    const same = homeomorphicSurfaces("double-torus", "genus2-bent", 12);
    expect(same.status).toBe("homeomorphic");
    expect(same.homeomorphic).toBe(true);
    expect(same.a.genus).toBe(2);
    expect(same.b.euler).toBe(-2);
    const mismatch = homeomorphicSurfaces("double-torus", "torus", 12);
    expect(mismatch.status).toBe("not_homeomorphic");
    expect(mismatch.reason).toMatch(/χ = -2 vs 0/);
  });

  it("a genus-2 morph keeps the combinatorics and matches its endpoints", () => {
    const src = buildTopoMesh(SURFACE_BY_ID["double-torus"], null, 0, [], 8);
    const dst = buildTopoMesh(SURFACE_BY_ID["genus2-bent"], null, 0, [], 8);
    const at0 = buildTopoMesh(SURFACE_BY_ID["double-torus"], SURFACE_BY_ID["genus2-bent"], 0, [], 8);
    const at1 = buildTopoMesh(SURFACE_BY_ID["double-torus"], SURFACE_BY_ID["genus2-bent"], 1, [], 8);
    expect(at0.indices.length).toBe(src.indices.length);
    expect(at1.gridPos.length).toBe(dst.gridPos.length);
    for (let i = 0; i < src.gridPos.length; i++) expect(at0.gridPos[i]).toBeCloseTo(src.gridPos[i], 5);
    for (let i = 0; i < dst.gridPos.length; i++) expect(at1.gridPos[i]).toBeCloseTo(dst.gridPos[i], 5);
    expect(meshInvariants(at0.gridPos, at0.indices).genus).toBe(2);
    expect(meshInvariants(at1.gridPos, at1.indices).genus).toBe(2);
  });
});

describe("P1 degenerate and non-manifold guards", () => {
  it("co-oriented duplicate faces are invalid, and the opposite pillow is a sphere", () => {
    const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const same = meshInvariants(pos, new Uint32Array([0, 1, 2, 0, 1, 2]));
    expect(same.valid).toBe(false);
    expect(same.invalid_reason).toMatch(/co-oriented duplicate/);
    const cycled = meshInvariants(pos, new Uint32Array([0, 1, 2, 1, 2, 0]));
    expect(cycled.valid).toBe(false);
    expect(cycled.invalid_reason).toMatch(/co-oriented duplicate/);
    const pillow = meshInvariants(pos, new Uint32Array([0, 1, 2, 0, 2, 1]));
    expectClosedOrientable(pillow, 0);
  });

  it("three collinear vertices are degenerate; a thin non-collinear triangle is not", () => {
    const line = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0]),
      new Uint32Array([0, 1, 2]),
    );
    expect(line.valid).toBe(false);
    expect(line.invalid_reason).toMatch(/zero-area|collinear/);
    const thin = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 0.5, 1e-3, 0]),
      new Uint32Array([0, 1, 2]),
    );
    expect(thin.valid).toBe(true);
    expect(thin.euler).toBe(1);
    expect(thin.pureSurface).toBe(true);
  });

  it("an open book is a non-manifold edge, and a bow-tie is a non-manifold vertex", () => {
    const book = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -1, 0]),
      new Uint32Array([0, 1, 2, 0, 1, 3, 0, 1, 4]),
    );
    expect(book.valid).toBe(true);
    expect(book.maxEdgeMultiplicity).toBe(3);
    expect(book.nonManifoldEdges).toBe(1);
    expect(book.edgeManifold).toBe(false);
    expect(book.pureSurface).toBe(false);
    expect(book.boundaryComponents).toBeNull();
    expect(book.intrinsicallyOrientable).toBeNull();
    const verdict = homeomorphicMeshes(
      { gridPos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -1, 0]), indices: new Uint32Array([0, 1, 2, 0, 1, 3, 0, 1, 4]) },
      raw(tetrahedron()),
    );
    expect(verdict.status).toBe("cannot_classify");
    expect(verdict.reason).toMatch(/more than 2 faces/);

    const bow = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, -1, 0, 0, 0, -1, 0]),
      new Uint32Array([0, 1, 2, 0, 3, 4]),
    );
    expect(bow.valid).toBe(true);
    expect(bow.nonManifoldEdges).toBe(0);
    expect(bow.nonManifoldVertices).toBeGreaterThan(0);
    expect(bow.pureSurface).toBe(false);
    expect(bow.intrinsicallyOrientable).toBeNull();
  });

  it("a flipped torus triangle is not reclassified as a Klein bottle", () => {
    const built = buildTopoMesh(SURFACE_BY_ID.torus, null, 0, [], 8);
    const flipped = built.indices.slice();
    const t = flipped.length - 3;
    const tmp = flipped[t + 1];
    flipped[t + 1] = flipped[t + 2];
    flipped[t + 2] = tmp;
    const r = meshInvariants(built.gridPos, flipped);
    expect(r.closedManifold).toBe(true);
    expect(r.orientable).toBe(false);
    expect(r.intrinsicallyOrientable).toBe(true);
    expect(r.genus).toBeNull();
    expect(r.crosscapNumber).toBeNull();
    expect(r.euler).toBe(0);
    const vsSphere = homeomorphicMeshes({ gridPos: built.gridPos, indices: flipped }, raw(tetrahedron()));
    expect(vsSphere.status).toBe("cannot_classify");
    expect(vsSphere.homeomorphic).toBeNull();
    expect(vsSphere.reason).toMatch(/orientation/);
    const vsTorus = homeomorphicMeshes(
      { gridPos: built.gridPos, indices: flipped },
      { gridPos: built.gridPos, indices: built.indices },
    );
    expect(vsTorus.status).toBe("cannot_classify");
    expect(vsTorus.homeomorphic).toBeNull();
  });

  it("reversing every face of the tetrahedron keeps it orientable of genus 0", () => {
    const tet = tetrahedron();
    const reversed = new Uint32Array(tet.indices.length);
    for (let t = 0; t < tet.indices.length; t += 3) {
      reversed[t] = tet.indices[t];
      reversed[t + 1] = tet.indices[t + 2];
      reversed[t + 2] = tet.indices[t + 1];
    }
    expectClosedOrientable(meshInvariants(tet.gridPos, reversed), 0);
  });
});

describe("P1 realizations in R³", () => {
  it("the tetrahedron, the icosahedron, and a disk embed", () => {
    for (const mesh of [tetrahedron(), icosahedralSphere(), disk(3)]) {
      const report = assessRealization(mesh.gridPos, mesh.indices);
      expect(report.kind, report.reason).toBe("embedded");
      expect(report.improperPairs).toBe(0);
    }
  });

  it("a flat annulus embeds; a standard Möbius band embeds and is still non-orientable", () => {
    const ann = assessRealization(annulus(6).gridPos, annulus(6).indices);
    expect(ann.kind, ann.reason).toBe("embedded");
    const mob = assessRealization(mobiusBand(8).gridPos, mobiusBand(8).indices);
    expect(mob.kind, mob.reason).toBe("embedded");
    expect(mob.invariants.intrinsicallyOrientable).toBe(false);
  });

  it("coplanar non-adjacent triangles that cross are immersed even when no vertex lies inside the other", () => {
    // Bases y=1 and y=2, apexes on opposite sides. The edges cross in the
    // shared plane; every vertex of each triangle is outside the other.
    const cross = assessRealization(
      new Float32Array([
        0, 1, 0, 3, 1, 0, 1.5, 3, 0,
        0, 2, 0, 3, 2, 0, 1.5, 0, 0,
      ]),
      new Uint32Array([0, 1, 2, 3, 4, 5]),
    );
    expect(cross.invariants.pureSurface).toBe(true);
    expect(cross.kind, cross.reason).toBe("immersed");
    expect(cross.improperPairs).toBeGreaterThan(0);

    // Positive-length overlap of boundary edges, no shared vertex of the complex.
    const overlap = assessRealization(
      new Float32Array([
        0, 0, 0, 2, 0, 0, 1, 1, 0,
        0.5, 0, 0, 1.5, 0, 0, 1, -1, 0,
      ]),
      new Uint32Array([0, 1, 2, 3, 4, 5]),
    );
    expect(overlap.invariants.pureSurface).toBe(true);
    expect(overlap.kind, overlap.reason).toBe("immersed");

    // One triangle strictly inside the other, edges do not cross.
    const contained = assessRealization(
      new Float32Array([
        0, 0, 0, 4, 0, 0, 0, 4, 0,
        0.4, 0.4, 0, 1.2, 0.4, 0, 0.4, 1.2, 0,
      ]),
      new Uint32Array([0, 1, 2, 3, 4, 5]),
    );
    expect(contained.invariants.pureSurface).toBe(true);
    expect(contained.kind, contained.reason).toBe("immersed");

    const apart = assessRealization(
      new Float32Array([
        0, 0, 0, 1, 0, 0, 0, 1, 0,
        3, 0, 0, 4, 0, 0, 3, 1, 0,
      ]),
      new Uint32Array([0, 1, 2, 3, 4, 5]),
    );
    expect(apart.invariants.pureSurface).toBe(true);
    expect(apart.kind, apart.reason).toBe("embedded");
  });

  it("two triangles that cross are immersed, and a folded pair is singular", () => {
    const cross = assessRealization(
      new Float32Array([
        0, 0, 0, 2, 0, 0, 1, 2, 0,
        1, 1, -1, 1, 1, 1, 1, -1, 0,
      ]),
      new Uint32Array([0, 1, 2, 3, 4, 5]),
    );
    expect(cross.invariants.pureSurface).toBe(true);
    expect(cross.kind, cross.reason).toBe("immersed");

    const fold = assessRealization(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0.2, 0.2, 0]),
      new Uint32Array([0, 1, 2, 0, 1, 3]),
    );
    expect(fold.kind, fold.reason).toBe("singular");

    const pillow = assessRealization(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      new Uint32Array([0, 1, 2, 0, 2, 1]),
    );
    expect(pillow.invariants.genus).toBe(0);
    expect(pillow.kind).toBe("singular");
  });

  it("no straight Klein bottle or RP² in this realization embeds in R³", () => {
    const klein = assessRealization(kleinBottle(4).gridPos, kleinBottle(4).indices);
    expect(klein.invariants.crosscapNumber).toBe(2);
    expect(klein.kind).not.toBe("embedded");
    const rp = assessRealization(realProjectivePlane().gridPos, realProjectivePlane().indices);
    expect(rp.invariants.crosscapNumber).toBe(1);
    expect(rp.kind).not.toBe("embedded");
  });

  it("the catalog pretzel at resolution 6 is an embedded genus-2 surface", () => {
    const mesh = genus2Mesh(6, { major: 1.05, minor: 0.32, gap: 0.05 });
    const report = assessRealization(mesh.gridPos, mesh.indices);
    expect(report.invariants.genus).toBe(2);
    expect(report.kind, report.reason).toBe("embedded");
  });

  it("an open book is singular as a realization because it is not a surface", () => {
    const report = assessRealization(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, -1, 0]),
      new Uint32Array([0, 1, 2, 0, 1, 3, 0, 1, 4]),
    );
    expect(report.kind).toBe("singular");
    expect(report.invariants.pureSurface).toBe(false);
    expect(report.invariants.nonManifoldEdges).toBeGreaterThan(0);
  });
});

describe("P1 catalog surfaces keep the closed orientable invariants", () => {
  it("every catalog surface is a pure closed orientable surface of its declared genus", () => {
    for (const s of SURFACES) {
      const built = buildTopoMesh(s, null, 0, [], 12);
      const r = meshInvariants(built.gridPos, built.indices);
      expectClosedOrientable(r, s.genus);
    }
  });
});

describe("P1 finite bases, subspaces, products, and quotients", () => {
  it("singleton sets are a basis of the discrete topology, and a cover failure is rejected", () => {
    const points = ["a", "b", "c"];
    const basis = points.map((p) => [p]);
    expect(isBasis(points, basis).valid).toBe(true);
    const generated = topologyFromBasis(points, basis);
    expect(generated.valid).toBe(true);
    expect(isBasisOf(discrete(points), basis).valid).toBe(true);
    expect(isBasisOf(indiscrete(points), basis).valid).toBe(false);
    const uncovered = isBasis(points, [["a"], ["b"]]);
    expect(uncovered.valid).toBe(false);
    expect(uncovered.reason).toMatch(/cover/);
  });

  it("{{a,b},{b,c}} is not a basis: the intersection condition fails at b", () => {
    const check = isBasis(["a", "b", "c"], [["a", "b"], ["b", "c"]]);
    expect(check.valid).toBe(false);
    expect(check.reason).toMatch(/intersection/);
  });

  it("a basis element outside X is rejected, and {{a}, X} generates the Sierpiński space", () => {
    expect(isBasis(["a", "b"], [["a"], ["c"]]).reason).toMatch(/not in X/);
    const generated = topologyFromBasis(["a", "b"], [["a"], ["a", "b"]]);
    expect(generated.valid).toBe(true);
    expect(isBasisOf(sierpinski, [["a"], ["a", "b"]]).valid).toBe(true);
  });

  it("{{a}} is a subbasis of Sierpiński, and {{a},{b}} is a subbasis of the discrete two-point space", () => {
    expect(isSubbasisOf(sierpinski, [["a"]]).valid).toBe(true);
    expect(isSubbasisOf(discrete(["a", "b"]), [["a"], ["b"]]).valid).toBe(true);
    expect(isSubbasisOf(indiscrete(["a", "b"]), [["a"], ["b"]]).valid).toBe(false);
    expect(isSubbasisOf(sierpinski, [["a", "c"]]).reason).toMatch(/not in X/);
  });

  it("subspaces of discrete, indiscrete, and Sierpiński spaces are the subspace topology", () => {
    const subD = subspaceTopology(discrete(["a", "b", "c"]), ["a", "c"]);
    expect(subD.valid).toBe(true);
    expect(isHomeomorphism(subspaceInclusion(subD.value!), subD.value!, discrete(["a", "c"])).homeomorphism).toBe(true);
    const subI = subspaceTopology(indiscrete(["a", "b", "c"]), ["a", "b"]);
    expect(isBasisOf(subI.value!, [[], ["a", "b"]]).valid).toBe(true);
    const onlyB = subspaceTopology(sierpinski, ["b"]);
    expect(onlyB.value!.opens.map((s) => s.length).sort()).toEqual([0, 1]);
    expect(isContinuous(subspaceInclusion(onlyB.value!), onlyB.value!, sierpinski)).toBe(true);
    expect(subspaceTopology(sierpinski, ["a", "a"]).reason).toMatch(/duplicate/);
    expect(subspaceTopology(sierpinski, ["c"]).reason).toMatch(/not in X/);
    expect(subspaceTopology({ points: ["a"], opens: [["a"]] }, ["a"]).valid).toBe(false);
  });

  it("a subspace of a subspace is the subspace of the original", () => {
    const X = discrete(["a", "b", "c"]);
    const mid = subspaceTopology(X, ["a", "b"]).value!;
    const twice = subspaceTopology(mid, ["a"]).value!;
    const once = subspaceTopology(X, ["a"]).value!;
    expect(isHomeomorphism(subspaceInclusion(twice), twice, once).homeomorphism).toBe(true);
  });

  it("products: discrete × discrete is discrete, projections are continuous, and the factors commute", () => {
    const X = discrete(["a", "b"]);
    const Y = discrete(["x", "y"]);
    const prod = productTopology(X, Y);
    expect(prod.valid).toBe(true);
    expect(prod.value!.points).toHaveLength(4);
    expect(prod.value!.opens).toHaveLength(16);
    expect(isContinuous(projectFirst(X, Y), prod.value!, X)).toBe(true);
    expect(isContinuous(projectSecond(X, Y), prod.value!, Y)).toBe(true);
    const swapped = productTopology(Y, X).value!;
    const map: Record<string, Pt> = {};
    for (const x of X.points) for (const y of Y.points) {
      Object.defineProperty(map, typedKey(pairPoint(x, y)), {
        value: pairPoint(y, x), enumerable: true, writable: true, configurable: true,
      });
    }
    const swap: FMap = { map };
    expect(isHomeomorphism(swap, prod.value!, swapped).homeomorphism).toBe(true);
  });

  it("Sierpiński × Sierpiński is not discrete, and 1 stays distinct from '1'", () => {
    const prod = productTopology(sierpinski, sierpinski);
    expect(prod.valid).toBe(true);
    expect(prod.value!.opens.length).toBeLessThan(16);
    expect(isContinuous(projectFirst(sierpinski, sierpinski), prod.value!, sierpinski)).toBe(true);
    const X = discrete([1, "1"]);
    const Y = discrete(["a"]);
    const mixed = productTopology(X, Y);
    expect(mixed.valid).toBe(true);
    expect(mixed.value!.points).toHaveLength(2);
    expect(new Set(mixed.value!.points).size).toBe(2);
    expect(pairPoint(1, "a")).not.toBe(pairPoint("1", "a"));
  });

  it("the discrete product of two 3-point spaces is the discrete 9-point space", () => {
    const X = discrete(["a", "b", "c"]);
    const Y = discrete(["x", "y", "z"]);
    const prod = productTopology(X, Y);
    expect(prod.valid).toBe(true);
    expect(prod.value!.points).toHaveLength(9);
    expect(prod.value!.opens).toHaveLength(512);
    const pi = projectFirst(X, Y);
    for (const U of X.opens) {
      expect(isOpen(
        prod.value!,
        preimage(pi, prod.value!, U),
      )).toBe(true);
    }
  });

  it("a product past the enumeration bound is refused, and a non-topology factor is refused", () => {
    const big = discrete(["a", "b", "c", "d"]);
    const refused = productTopology(big, big);
    expect(refused.valid).toBe(false);
    expect(refused.reason).toMatch(/enumeration bound/);
    const broken: FiniteSpace = { points: ["a", "b"], opens: [[], ["a"]] };
    expect(productTopology(broken, sierpinski).reason).toMatch(/not a topology/);
  });

  it("the product unit laws hold: X × {pt} and {pt} × X are homeomorphic to X", () => {
    const X = discrete(["a", "b", "c"]);
    const pt = discrete(["*"]);
    const right = productTopology(X, pt);
    const left = productTopology(pt, X);
    expect(right.valid && left.valid).toBe(true);
    const toRight: Record<string, Pt> = {};
    const toLeft: Record<string, Pt> = {};
    for (const x of X.points) {
      Object.defineProperty(toRight, typedKey(pairPoint(x, "*")), { value: x, enumerable: true, writable: true, configurable: true });
      Object.defineProperty(toLeft, typedKey(pairPoint("*", x)), { value: x, enumerable: true, writable: true, configurable: true });
    }
    expect(isHomeomorphism({ map: toRight }, right.value!, X).homeomorphism).toBe(true);
    expect(isHomeomorphism({ map: toLeft }, left.value!, X).homeomorphism).toBe(true);
  });

  it("quotients: singletons recover X, a collapse is continuous and not a homeomorphism, bad partitions are rejected", () => {
    const X = discrete(["a", "b", "c"]);
    const id = quotientTopology(X, [["a"], ["b"], ["c"]]);
    expect(id.valid).toBe(true);
    expect(isHomeomorphism(id.value!.projection, X, id.value!.space).homeomorphism).toBe(true);
    expect(isQuotientMap(X, id.value!).valid).toBe(true);

    const collapsed = quotientTopology(X, [["a", "b"], ["c"]]);
    expect(collapsed.valid).toBe(true);
    expect(collapsed.value!.space.points).toHaveLength(2);
    expect(isContinuous(collapsed.value!.projection, X, collapsed.value!.space)).toBe(true);
    expect(isHomeomorphism(collapsed.value!.projection, X, collapsed.value!.space).homeomorphism).toBe(false);
    expect(isQuotientMap(X, collapsed.value!).valid).toBe(true);

    expect(quotientTopology(X, [["a", "b"], ["b", "c"]]).reason).toMatch(/more than one class/);
    expect(quotientTopology(X, [["a", "b"]]).reason).toMatch(/no class/);
    expect(quotientTopology(X, [["a"], [], ["b", "c"]]).reason).toMatch(/empty/);
    expect(quotientTopology(X, [["a"], ["b"], ["z"]]).reason).toMatch(/not in X/);
    expect(quotientTopology(sierpinski, [["a"], ["b"]]).valid).toBe(true);
  });

  it("continuity on a basis agrees with continuity on every open, and a bad basis is not a verdict", () => {
    const X = discrete(["a", "b", "c"]);
    const basis = [["a"], ["b"], ["c"]];
    const ident = subspaceInclusion(X);
    const byBasis = continuousByBasis(ident, X, X, basis);
    expect(byBasis.valid).toBe(true);
    expect(byBasis.continuous).toBe(isContinuous(ident, X, X));
    const swap: FMap = { map: { "s:\"a\"": "b", "s:\"b\"": "a" } };
    const sierpinskiSwap = continuousByBasis(swap, sierpinski, sierpinski, [["a"], ["a", "b"]]);
    expect(sierpinskiSwap.valid).toBe(true);
    expect(sierpinskiSwap.continuous).toBe(false);
    expect(isContinuous(swap, sierpinski, sierpinski)).toBe(false);
    const notABasis = continuousByBasis(ident, X, X, [["a", "b"]]);
    expect(notABasis.valid).toBe(false);
    expect(notABasis.reason).toMatch(/invalid input/);
  });

  it("the abstract panel snapshot reports subspace, product, and singleton quotient", () => {
    const snap = derivedSnapshot(sierpinski, indiscrete(["a", "b"]));
    expect(snap.lines.join("\n")).toMatch(/Subspace on the first point: topology yes/);
    expect(snap.lines.join("\n")).toMatch(/Product X×Y: 4 points, topology yes, projection continuous yes/);
    expect(snap.lines.join("\n")).toMatch(/Quotient by singletons: homeomorphic to X/);
    const broken = derivedSnapshot({ points: ["a"], opens: [["b"]] }, sierpinski);
    expect(broken.lines[0]).toMatch(/need a topology on X/);
  });
});

describe("P1 constructions that must stay separated in space", () => {
  it("a translated copy is not welded into the original when the gap exceeds tol", () => {
    const a = tetrahedron();
    const b = translateMesh(a, 3, 0, 0);
    const glued = homeomorphicMeshes(raw(a), raw(b));
    expect(glued.status).toBe("homeomorphic");
    expect(glued.a.V).toBe(4);
    expect(glued.b.V).toBe(4);
  });
});
