import { describe, it, expect } from "vitest";
import { buildTopoMesh } from "./mesh.ts";
import { SURFACE_BY_ID } from "./surfaces.ts";
import { meshInvariants } from "./invariants.ts";

const inv = (id: string, res = 24) => {
  const m = buildTopoMesh(SURFACE_BY_ID[id], null, 0, [], res);
  return { m, r: meshInvariants(m.gridPos, m.indices) };
};

describe("meshInvariants on closed surfaces", () => {
  it("sphere: closed, connected, χ=2, genus 0", () => {
    const { r } = inv("sphere");
    expect(r.closedManifold).toBe(true);
    expect(r.components).toBe(1);
    expect(r.euler).toBe(2);
    expect(r.genus).toBe(0);
    expect(r.boundaryEdges).toBe(0);
  });

  it("torus: closed, χ=0, genus 1", () => {
    const { r } = inv("torus");
    expect(r.closedManifold).toBe(true);
    expect(r.euler).toBe(0);
    expect(r.genus).toBe(1);
  });

  it("genus-0 everyday objects (cup, plate): χ=2, genus 0", () => {
    for (const id of ["cup", "plate"]) {
      const { r } = inv(id);
      expect(r.euler, id).toBe(2);
      expect(r.genus, id).toBe(0);
    }
  });

  it("genus-1 everyday objects (mug, cd): χ=0, genus 1", () => {
    for (const id of ["mug", "cd"]) {
      const { r } = inv(id);
      expect(r.euler, id).toBe(0);
      expect(r.genus, id).toBe(1);
    }
  });
});

describe("torn mesh regression", () => {
  it("deleting a triangle opens a boundary, no longer closed", () => {
    const { m } = inv("torus");
    const torn = m.indices.slice(0, m.indices.length - 3); // drop last triangle
    const r = meshInvariants(m.gridPos, torn);
    expect(r.boundaryEdges).toBeGreaterThan(0);
    expect(r.closedManifold).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// P0-05: input validation — tol must be finite > 0; buffers, indices and
// coordinates are reported as `valid:false` with a reason, never mangled.
// ---------------------------------------------------------------------------

describe("meshInvariants rejects an invalid tolerance", () => {
  it("tol=0 is invalid", () => {
    const r = meshInvariants(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), new Uint32Array([0, 1, 2]), 0);
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/tol/i);
  });

  it("negative tol is invalid", () => {
    const r = meshInvariants(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), new Uint32Array([0, 1, 2]), -1e-4);
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/tol/i);
  });

  it("non-finite tol (NaN, ±Infinity) is invalid", () => {
    for (const tol of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const r = meshInvariants(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), new Uint32Array([0, 1, 2]), tol);
      expect(r.valid, `tol=${tol}`).toBe(false);
      expect(r.invalid_reason, `tol=${tol}`).toMatch(/tol/i);
    }
  });
});

describe("meshInvariants rejects malformed buffers", () => {
  it("gridPos length not a multiple of 3 is invalid", () => {
    const r = meshInvariants(new Float32Array([0, 0, 0, 1]), new Uint32Array([0, 0, 0]));
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/multiple of 3/);
  });

  it("empty vertex buffer is invalid", () => {
    const r = meshInvariants(new Float32Array(0), new Uint32Array(0));
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/empty vertex buffer/);
  });

  it("indices length not a multiple of 3 (incomplete triangle) is invalid", () => {
    const r = meshInvariants(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), new Uint32Array([0, 1]));
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/multiple of 3/);
  });

  it("empty triangle list is invalid", () => {
    const r = meshInvariants(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), new Uint32Array(0));
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/no triangles/);
  });

  it("an out-of-range index is invalid", () => {
    const { m } = inv("sphere", 8);
    const bad = m.indices.slice();
    bad[0] = m.gridPos.length / 3 + 10;
    const r = meshInvariants(m.gridPos, bad);
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/out of range/);
  });

  it("a non-finite coordinate is invalid", () => {
    const { m } = inv("sphere", 8);
    const pos = m.gridPos.slice();
    pos[3] = Number.NaN;
    const r = meshInvariants(pos, m.indices);
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/non-finite coordinate/);
  });
});

describe("meshInvariants rejects degenerate faces", () => {
  it("a face repeating an index is invalid input, not a weld collapse", () => {
    const r = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
      new Uint32Array([0, 0, 1]),
    );
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/repeats vertex index/);
  });
});

// ---------------------------------------------------------------------------
// P0-05: weld collapse is a WARNING (valid:true) — pole/seam slivers are
// excluded from E/F without invalidating the mesh.
// ---------------------------------------------------------------------------

describe("weld collapses are warnings, not invalidation", () => {
  it("a sliver face whose distinct indices quantize to one cell is counted and excluded", () => {
    // Vertex 1 lies 1e-6 from vertex 0 (same tol cell, distinct index); the
    // face is dropped from E/F, the mesh stays valid and reports the collapse.
    const pos = new Float32Array([0, 0, 0, 1e-6, 0, 0, 0, 1, 0]);
    const r = meshInvariants(pos, new Uint32Array([0, 1, 2]));
    expect(r.valid).toBe(true);
    expect(r.weldCollapses).toBe(1);
    expect(r.warnings.length).toBeGreaterThan(0);
    expect(r.warnings[0]).toMatch(/collapsed/i);
    expect(r.F).toBe(0);
    expect(r.closedManifold).toBe(false);
  });

  it("production sphere: pole slivers collapse as warnings without invalidating the poles", () => {
    const { r } = inv("sphere", 12);
    expect(r.valid).toBe(true);
    expect(r.weldCollapses).toBeGreaterThan(0); // pole fan slivers, counted
    expect(r.warnings[0]).toMatch(/collapsed/i);
    expect(r.closedManifold).toBe(true); // the weld never invalidates the surface
    expect(r.genus).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// P0-05 / FINDING-007: closedManifold = edgeManifold && vertexLinkManifold.
// ---------------------------------------------------------------------------

describe("manifoldness: edge multiplicity vs vertex link", () => {
  it("tetrahedron: minimal closed manifold, χ=2, genus 0", () => {
    const r = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
      new Uint32Array([0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2]),
    );
    expect(r.valid).toBe(true);
    expect(r.V).toBe(4);
    expect(r.E).toBe(6);
    expect(r.F).toBe(4);
    expect(r.euler).toBe(2);
    expect(r.edgeManifold).toBe(true);
    expect(r.vertexLinkManifold).toBe(true);
    expect(r.closedManifold).toBe(true);
    expect(r.orientable).toBe(true);
    expect(r.components).toBe(1);
    expect(r.genus).toBe(0);
    expect(r.maxEdgeMultiplicity).toBe(2);
  });

  it("wedge of two tetrahedra: all edges ×2 but a pinched link is NOT a closed manifold", () => {
    // Two tetrahedra sharing vertex 0. Every undirected edge lies in exactly
    // 2 faces, but the link of vertex 0 is two disjoint cycles.
    const r = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 2, 0, 0, 2, 1, 0, 2, 0, 1]),
      new Uint32Array([
        0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2,
        0, 4, 5, 0, 6, 4, 0, 5, 6, 4, 6, 5,
      ]),
    );
    expect(r.valid).toBe(true);
    expect(r.edgeManifold).toBe(true);
    expect(r.maxEdgeMultiplicity).toBe(2);
    expect(r.boundaryEdges).toBe(0);
    expect(r.vertexLinkManifold).toBe(false);
    expect(r.closedManifold).toBe(false);
    expect(r.components).toBe(1);
    expect(r.euler).toBe(3); // χ(S² ∨ S²) = 2 + 2 − 1
    expect(r.genus).toBeNull();
  });

  it("disjoint union of two spheres: 2 components, closed, but genus undefined", () => {
    const m = buildTopoMesh(SURFACE_BY_ID["sphere"], null, 0, [], 8);
    const N = m.gridPos.length / 3;
    const merged = new Float32Array(m.gridPos.length * 2);
    merged.set(m.gridPos, 0);
    for (let i = 0; i < N; i++) {
      merged[(N + i) * 3] = m.gridPos[i * 3] + 10;
      merged[(N + i) * 3 + 1] = m.gridPos[i * 3 + 1];
      merged[(N + i) * 3 + 2] = m.gridPos[i * 3 + 2];
    }
    const idx = new Uint32Array(m.indices.length * 2);
    idx.set(m.indices, 0);
    for (let i = 0; i < m.indices.length; i++) idx[m.indices.length + i] = m.indices[i] + N;

    const r = meshInvariants(merged, idx);
    expect(r.valid).toBe(true);
    expect(r.components).toBe(2);
    expect(r.closedManifold).toBe(true);
    expect(r.orientable).toBe(true);
    expect(r.euler).toBe(4);
    expect(r.genus).toBeNull(); // genus needs a single connected surface
  });

  it("a mesh with a boundary reports orientable:false (orientability needs closure)", () => {
    const { m } = inv("torus", 8);
    const torn = m.indices.slice(0, m.indices.length - 3);
    const r = meshInvariants(m.gridPos, torn);
    expect(r.valid).toBe(true);
    expect(r.boundaryEdges).toBe(3);
    expect(r.edgeManifold).toBe(false);
    expect(r.closedManifold).toBe(false);
    expect(r.orientable).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// P0-05: orientation contradiction and per-resolution exact metrics.
// ---------------------------------------------------------------------------

describe("orientation contradiction on a closed mesh", () => {
  it("flipping one triangle of the torus keeps it closed but breaks orientability", () => {
    const { m } = inv("torus", 8);
    const flipped = m.indices.slice();
    const t = flipped.length - 3;
    const tmp = flipped[t + 1];
    flipped[t + 1] = flipped[t + 2];
    flipped[t + 2] = tmp;
    const r = meshInvariants(m.gridPos, flipped);
    expect(r.valid).toBe(true);
    expect(r.closedManifold).toBe(true);
    expect(r.orientable).toBe(false);
    expect(r.genus).toBeNull();
  });
});

describe("V/E/F/χ per known resolution (exact integers)", () => {
  it("torus res 8: V=64, F=128, E=192, χ=0, genus 1; res 12: V=144, F=288", () => {
    const r8 = inv("torus", 8).r;
    expect(r8.V).toBe(64); // n² grid cells after seam weld
    expect(r8.F).toBe(128); // 2n² faces
    expect(r8.E).toBe(192); // 3n² edges
    expect(r8.euler).toBe(0);
    expect(r8.genus).toBe(1);
    const r12 = inv("torus", 12).r;
    expect(r12.V).toBe(144);
    expect(r12.F).toBe(288);
    expect(r12.euler).toBe(0);
    expect(r12.genus).toBe(1);
  });

  it("sphere res 8: V=58, F=112, E=168, χ=2, genus 0", () => {
    const r = inv("sphere", 8).r;
    expect(r.V).toBe(58); // (n−1)·n + 2 poles
    expect(r.F).toBe(112); // 2n² − 2n
    expect(r.E).toBe(168);
    expect(r.euler).toBe(2);
    expect(r.genus).toBe(0);
    expect(r.components).toBe(1);
    expect(r.boundaryEdges).toBe(0);
  });
});

describe("isolated vertices are their own components, not a closed surface", () => {
  const tetPos = [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1];
  const tetIdx = [0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2];

  it("a tetrahedron plus one disjoint point has χ=3, 2 components, and is not a closed manifold", () => {
    const r = meshInvariants(
      new Float32Array([...tetPos, 5, 0, 0]),
      new Uint32Array(tetIdx),
    );
    expect(r.valid).toBe(true);
    expect(r.V).toBe(5);
    expect(r.E).toBe(6);
    expect(r.F).toBe(4);
    expect(r.euler).toBe(3); // χ(S² ⊔ {pt}) = 2 + 1
    expect(r.isolatedVertices).toBe(1);
    expect(r.components).toBe(2);
    expect(r.edgeManifold).toBe(true); // every face-edge is still ×2
    expect(r.vertexLinkManifold).toBe(false); // the point's link is empty
    expect(r.closedManifold).toBe(false);
    expect(r.genus).toBeNull();
    expect(r.warnings.some((w) => /isolated/i.test(w))).toBe(true);
  });

  it("two isolated vertices do not yield genus −1 or a single component", () => {
    const r = meshInvariants(
      new Float32Array([...tetPos, 5, 0, 0, 6, 0, 0]),
      new Uint32Array(tetIdx),
    );
    expect(r.valid).toBe(true);
    expect(r.V).toBe(6);
    expect(r.euler).toBe(4);
    expect(r.isolatedVertices).toBe(2);
    expect(r.components).toBe(3);
    expect(r.closedManifold).toBe(false);
    expect(r.genus).toBeNull();
  });

  it("coincident extra vertices weld into one isolated component", () => {
    const r = meshInvariants(
      new Float32Array([...tetPos, 5, 0, 0, 5 + 1e-7, 0, 0]),
      new Uint32Array(tetIdx),
    );
    expect(r.valid).toBe(true);
    expect(r.V).toBe(5);
    expect(r.isolatedVertices).toBe(1);
    expect(r.components).toBe(2);
    expect(r.closedManifold).toBe(false);
  });

  it("a weld-collapsed sliver that introduces a new cell leaves that cell isolated", () => {
    const r = meshInvariants(
      new Float32Array([...tetPos, 5, 0, 0, 5 + 1e-6, 0, 0]),
      new Uint32Array([...tetIdx, 4, 5, 0]),
    );
    expect(r.valid).toBe(true);
    expect(r.weldCollapses).toBe(1);
    expect(r.F).toBe(4);
    expect(r.V).toBe(5);
    expect(r.isolatedVertices).toBe(1);
    expect(r.components).toBe(2);
    expect(r.closedManifold).toBe(false);
    expect(r.euler).toBe(3);
    expect(r.genus).toBeNull();
  });

  it("a triangle plus an isolated vertex counts the boundary and both components", () => {
    const r = meshInvariants(
      new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 4, 0, 0]),
      new Uint32Array([0, 1, 2]),
    );
    expect(r.valid).toBe(true);
    expect(r.euler).toBe(2); // χ(D² ⊔ {pt}) = 1 + 1
    expect(r.boundaryEdges).toBe(3);
    expect(r.isolatedVertices).toBe(1);
    expect(r.components).toBe(2);
    expect(r.closedManifold).toBe(false);
    expect(r.genus).toBeNull();
  });
});
