import { describe, it, expect } from "vitest";
import {
  isTopology,
  isHomeomorphism,
  isContinuous,
  isBijective,
  inverseMap,
  identity,
  compose,
  apply,
  isOpen,
  subsetKey,
  type FiniteSpace,
  type FMap,
} from "./core/finiteSpace.ts";
import { meshInvariants } from "./invariants.ts";
import { classifySurface, homeomorphicSurfaces, homeomorphicMeshes } from "./topology.ts";
import { buildTopoMesh } from "./mesh.ts";
import { SURFACE_BY_ID, SURFACES } from "./surfaces.ts";

// ---------------------------------------------------------------------------
// 1. isTopology must REJECT a family that is not closed under intersection.
// ---------------------------------------------------------------------------
describe("finiteSpace: isTopology rejects missing intersection-closure", () => {
  it("{∅,{a,b},{b,c},X} is NOT a topology: {a,b}∩{b,c}={b}∉τ", () => {
    const space: FiniteSpace = {
      points: ["a", "b", "c"],
      opens: [[], ["a", "b"], ["b", "c"], ["a", "b", "c"]],
    };
    const r = isTopology(space);
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/intersection/);
  });
});

// ---------------------------------------------------------------------------
// 2. Sierpiński space: swap is a bijection but NOT a homeomorphism.
// ---------------------------------------------------------------------------
describe("finiteSpace: Sierpiński swap is a non-homeomorphic bijection", () => {
  const S: FiniteSpace = { points: ["a", "b"], opens: [[], ["a"], ["a", "b"]] };
  const swap: FMap = { map: { a: "b", b: "a" } };

  it("swap is bijective", () => {
    expect(isBijective(swap, S, S).bijective).toBe(true);
  });
  it("swap is NOT continuous (preimage of {a} is {b}∉τ)", () => {
    expect(isContinuous(swap, S, S)).toBe(false);
  });
  it("swap is NOT a homeomorphism", () => {
    expect(isHomeomorphism(swap, S, S).homeomorphism).toBe(false);
  });
  it("identity on S IS a homeomorphism", () => {
    expect(isHomeomorphism(identity(S), S, S).homeomorphism).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 3. A homeomorphism's inverse is itself a homeomorphism; compose(f,inv)=id.
// ---------------------------------------------------------------------------
describe("finiteSpace: inverse of a homeomorphism is a homeomorphism", () => {
  // Two-point space {a,b} with the SAME topology on both sides; f = swap on the
  // indiscrete topology (a genuine non-identity homeomorphism).
  const X: FiniteSpace = { points: ["a", "b"], opens: [[], ["a", "b"]] };
  const f: FMap = { map: { a: "b", b: "a" } };

  it("f is a homeomorphism (indiscrete: only ∅,X open ⇒ every bijection continuous)", () => {
    expect(isHomeomorphism(f, X, X).homeomorphism).toBe(true);
  });
  it("its inverse is also a homeomorphism", () => {
    const inv = inverseMap(f, X, X)!;
    expect(inv).not.toBeNull();
    expect(isHomeomorphism(inv, X, X).homeomorphism).toBe(true);
  });
  it("compose(f, inverse) = identity on every point", () => {
    const inv = inverseMap(f, X, X)!;
    const round = compose(f, inv);
    const id = identity(X);
    for (const p of X.points) expect(apply(round, p)).toBe(apply(id, p));
  });
});

// ---------------------------------------------------------------------------
// 4. Continuity is direction-sensitive: discrete X vs indiscrete Y.
// ---------------------------------------------------------------------------
describe("finiteSpace: continuity direction (discrete vs indiscrete)", () => {
  const pts = ["a", "b", "c"];
  // discrete: every subset open (power set).
  const discrete: FiniteSpace = {
    points: pts,
    opens: [
      [], ["a"], ["b"], ["c"], ["a", "b"], ["a", "c"], ["b", "c"], ["a", "b", "c"],
    ],
  };
  const indiscrete: FiniteSpace = { points: pts, opens: [[], ["a", "b", "c"]] };
  const id: FMap = { map: { a: "a", b: "b", c: "c" } };

  it("id: X(discrete) → Y(indiscrete) IS continuous", () => {
    expect(isContinuous(id, discrete, indiscrete)).toBe(true);
  });
  it("id: Y(indiscrete) → X(discrete) is NOT continuous", () => {
    expect(isContinuous(id, indiscrete, discrete)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 5. Disjoint union of two spheres ⇒ components === 2, not classifiable.
// ---------------------------------------------------------------------------
describe("invariants: disjoint union of two spheres has 2 components", () => {
  it("merged mesh reports components===2 and is not a single closed surface", () => {
    const m = buildTopoMesh(SURFACE_BY_ID["sphere"], null, 0, [], 40);
    const N = m.gridPos.length / 3;

    // Second sphere: same positions offset by +10 in x.
    const merged = new Float32Array(m.gridPos.length * 2);
    merged.set(m.gridPos, 0);
    for (let i = 0; i < N; i++) {
      merged[(N + i) * 3] = m.gridPos[i * 3] + 10;
      merged[(N + i) * 3 + 1] = m.gridPos[i * 3 + 1];
      merged[(N + i) * 3 + 2] = m.gridPos[i * 3 + 2];
    }

    // Indices: original, then original with +N vertex offset.
    const idx = new Uint32Array(m.indices.length * 2);
    idx.set(m.indices, 0);
    for (let i = 0; i < m.indices.length; i++) idx[m.indices.length + i] = m.indices[i] + N;

    const r = meshInvariants(merged, idx);
    expect(r.components).toBe(2);
    // Classification theorem requires a single connected surface.
    expect(r.components === 1).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// 6. Tolerance sanity + EXACT integer Euler characteristic.
// ---------------------------------------------------------------------------
describe("invariants: no over-merge, exact Euler characteristic", () => {
  it("sphere V is large (not collapsed by tol merge)", () => {
    // res=40 sphere: (n-1)*n + 2 poles = 39*40+2 = 1562 distinct vertices.
    expect(classifySurface("sphere").V).toBeGreaterThan(1000);
  });
  it("sphere χ is EXACTLY 2 (integer)", () => {
    const s = classifySurface("sphere");
    expect(s.euler).toBe(2);
    expect(Number.isInteger(s.euler)).toBe(true);
  });
  it("torus χ is EXACTLY 0 (integer)", () => {
    const t = classifySurface("torus");
    expect(t.euler).toBe(0);
    expect(Number.isInteger(t.euler)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 7. Self-homeomorphism + genus equivalence classes across all SURFACES.
// ---------------------------------------------------------------------------
describe("topology: homeomorphism equivalence classes match genus", () => {
  it("every surface is homeomorphic to itself", () => {
    for (const s of SURFACES) {
      expect(homeomorphicSurfaces(s.id, s.id).homeomorphic).toBe(true);
    }
  });

  it("same-genus ⇔ homeomorphic across all pairs (0 with 0, 1 with 1, none across)", () => {
    for (const a of SURFACES)
      for (const b of SURFACES) {
        const got = homeomorphicSurfaces(a.id, b.id).homeomorphic;
        const expected = a.genus === b.genus; // all surfaces here are closed/orientable
        expect(
          got,
          `${a.id}(g${a.genus}) vs ${b.id}(g${b.genus}) expected ${expected} got ${got}`,
        ).toBe(expected);
      }
  });
});

// ---------------------------------------------------------------------------
// 8. Twisted torus ≅ plain torus: different geometry, equal topology.
// ---------------------------------------------------------------------------
describe("topology: twisted torus is homeomorphic to the plain torus", () => {
  it("twisted ↔ torus homeomorphic (both χ=0)", () => {
    const r = homeomorphicSurfaces("twisted", "torus");
    expect(r.homeomorphic).toBe(true);
    expect(r.a.euler).toBe(0);
    expect(r.b.euler).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// P0-04 adversarial: delimiters/NUL/prototype-name keys, ambiguous legacy
// tables, and compose/inverse over typed vs legacy tables.
// ---------------------------------------------------------------------------

const discreteA = (pts: FiniteSpace["points"]): FiniteSpace => ({
  points: pts,
  opens: pts.reduce<FiniteSpace["opens"]>((acc, x) => acc.concat(acc.map((s) => [...s, x])), [[]]),
});

describe("finiteSpace: keys distinguish delimiters, NUL and prototype names", () => {
  const pts = ["a", "b", "a|b", "a\u0000b", "__proto__", "constructor"];
  const X = discreteA(pts);

  it("subsetKey separates ['a','b'] from ['a|b'] and from ['a\\u0000b']", () => {
    expect(subsetKey(["a", "b"])).not.toBe(subsetKey(["a|b"]));
    expect(subsetKey(["a", "b"])).not.toBe(subsetKey(["a\u0000b"]));
    expect(subsetKey(["a|b"])).not.toBe(subsetKey(["a\u0000b"]));
  });
  it("every delimiter/NUL/proto point survives identity round-trip", () => {
    const id = identity(X);
    for (const p of pts) expect(apply(id, p)).toBe(p);
  });
  it("discrete topology over those points is valid (no false duplicate/omit)", () => {
    expect(isTopology(X).valid).toBe(true);
    for (const p of pts) expect(isOpen(X, [p])).toBe(true);
  });
  it("a table with an own '__proto__' key read via apply works", () => {
    const f = JSON.parse('{"map":{"__proto__":"y"}}') as FMap; // JSON.parse ⇒ own property, not prototype set
    expect(apply(f, "__proto__")).toBe("y");
    const X1: FiniteSpace = { points: ["__proto__"], opens: [[], ["__proto__"]] };
    const Y1: FiniteSpace = { points: ["y"], opens: [[], ["y"]] };
    expect(isHomeomorphism(f, X1, Y1).homeomorphism).toBe(true);
  });
});

describe("finiteSpace: ambiguous legacy tables are rejected, valid ones work", () => {
  it("raw key '1' shared by points 1 and '1' ⇒ invalid input, not a verdict", () => {
    const X = discreteA([1, "1"]);
    const Y = discreteA(["a", "b"]);
    const f: FMap = { map: { "1": "a" } };
    expect(isContinuous(f, X, Y)).toBe(false);
    expect(isBijective(f, X, Y).bijective).toBe(false);
    const r = isHomeomorphism(f, X, Y);
    expect(r.reason).toMatch(/^invalid input:/);
    expect(r.invalid_input).toBeTruthy();
  });
  it("unambiguous legacy swap table still yields a homeomorphism", () => {
    const X: FiniteSpace = { points: ["a", "b"], opens: [[], ["a", "b"]] };
    const f: FMap = { map: { a: "b", b: "a" } };
    expect(isHomeomorphism(f, X, X).homeomorphism).toBe(true);
  });
});

describe("finiteSpace: known homeomorphisms and inverse continuity", () => {
  it("discrete rename: f and inverseMap(f) are homeomorphisms, round-trip holds", () => {
    const X = discreteA(["a", "b", "c"]);
    const Y = discreteA(["x", "y", "z"]);
    const f: FMap = { map: { a: "x", b: "y", c: "z" } };
    expect(isHomeomorphism(f, X, Y).homeomorphism).toBe(true);
    const inv = inverseMap(f, X, Y)!;
    expect(isHomeomorphism(inv, Y, X).homeomorphism).toBe(true);
    for (const p of X.points) expect(apply(inv, apply(f, p))).toBe(p);
  });
  it("id: discrete→indiscrete fails ONLY on inverse continuity (no invalid_input)", () => {
    const X = discreteA(["a", "b"]);
    const Y: FiniteSpace = { points: ["a", "b"], opens: [[], ["a", "b"]] };
    const id: FMap = { map: { a: "a", b: "b" } };
    const r = isHomeomorphism(id, X, Y);
    expect(r.bijective).toBe(true);
    expect(r.continuous).toBe(true);
    expect(r.inverseContinuous).toBe(false);
    expect(r.reason).toBe("inverse map is not continuous");
    expect(r.invalid_input).toBeUndefined();
  });
});

describe("finiteSpace: compose/inverse over typed and legacy tables", () => {
  const XT: FiniteSpace = { points: [1, "1"], opens: [[], [1], ["1"], [1, "1"]] };

  it("compose(id, id) preserves the 1 vs '1' distinction (typed keys kept)", () => {
    const id = identity(XT);
    const round = compose(id, id);
    expect(apply(round, 1)).toBe(1);
    expect(apply(round, "1")).toBe("1");
  });
  it("inverseMap distinguishes 1 from '1' and round-trips through compose", () => {
    const id = identity(XT);
    const inv = inverseMap(id, XT, XT)!;
    expect(apply(inv, 1)).toBe(1);
    expect(apply(inv, "1")).toBe("1");
    expect(apply(compose(id, inv), 1)).toBe(1);
    expect(apply(compose(id, inv), "1")).toBe("1");
  });
  it("legacy g resolved through typed f: compose(g, f) keeps typed keys working", () => {
    const X: FiniteSpace = { points: ["a", "b"], opens: [[], ["a", "b"]] };
    const f = identity(X); // typed keys
    const g: FMap = { map: { a: "b", b: "a" } }; // legacy raw keys
    const gf = compose(g, f);
    expect(isHomeomorphism(gf, X, X).homeomorphism).toBe(true);
    for (const p of X.points) expect(apply(gf, p)).toBe(g.map[p]);
  });
  it("legacy f inverted: compose(f, inverseMap(f)) equals identity pointwise", () => {
    const X: FiniteSpace = { points: ["a", "b"], opens: [[], ["a", "b"]] };
    const f: FMap = { map: { a: "b", b: "a" } };
    const inv = inverseMap(f, X, X)!;
    const back = compose(f, inv);
    const id = identity(X);
    for (const p of X.points) expect(apply(back, p)).toBe(apply(id, p));
  });
});

// ---------------------------------------------------------------------------
// P0-05: classifySurface cache keyed by resolution, res validation, engine
// verdict statuses (FINDING-013) and mesh validity plumbing (FINDING-011/012).
// ---------------------------------------------------------------------------

describe("topology: classifySurface cache is keyed by id+resolution", () => {
  it("res 8 and res 12 give their own exact metrics in ANY query order", () => {
    const a = classifySurface("torus", 8);
    const b = classifySurface("torus", 12);
    expect(a.V).toBe(64);   // n² cells
    expect(a.F).toBe(128);  // 2n² faces
    expect(a.euler).toBe(0);
    expect(b.V).toBe(144);
    expect(b.F).toBe(288);
    expect(b.euler).toBe(0);
    const b2 = classifySurface("torus", 12); // queried after res 8 — must not be contaminated
    expect(b2.V).toBe(144);
    expect(b2.F).toBe(288);
    const a2 = classifySurface("torus", 8);
    expect(a2.V).toBe(64);
  });
  it("sphere metrics scale with res (cache does not freeze V/E/F)", () => {
    const s8 = classifySurface("sphere", 8);
    const s16 = classifySurface("sphere", 16);
    expect(s8.V).toBe(58);   // (n-1)·n + 2
    expect(s8.F).toBe(112);  // 2n² − 2n
    expect(s8.euler).toBe(2);
    expect(s16.V).toBe(242); // 15·16 + 2
    expect(s16.F).toBe(480); // 2·256 − 32
    expect(s16.euler).toBe(2);
  });
  it("invalid res is reported, not garbled", () => {
    expect(classifySurface("sphere", 0).valid).toBe(false);
    expect(classifySurface("sphere", 0).invalid_reason).toMatch(/res/i);
    expect(classifySurface("sphere", 12.5).valid).toBe(false);
    expect(classifySurface("sphere", Number.NaN).valid).toBe(false);
  });
  it("unknown surface id is reported, not a crash", () => {
    const r = classifySurface("no-such-surface", 12);
    expect(r.valid).toBe(false);
    expect(r.invalid_reason).toMatch(/unknown/i);
  });
});

describe("topology: homeomorphicSurfaces verdict statuses (FINDING-013)", () => {
  it("valid classifiable pairs keep boolean verdicts", () => {
    const same = homeomorphicSurfaces("sphere", "cube");
    expect(same.status).toBe("homeomorphic");
    expect(same.homeomorphic).toBe(true);
    const diff = homeomorphicSurfaces("sphere", "torus");
    expect(diff.status).toBe("not_homeomorphic");
    expect(diff.homeomorphic).toBe(false);
  });
  it("unknown id ⇒ invalid_input with homeomorphic null (no throw)", () => {
    const r = homeomorphicSurfaces("no-such-surface", "sphere");
    expect(r.status).toBe("invalid_input");
    expect(r.homeomorphic).toBeNull();
    expect(r.reason).toMatch(/invalid input/i);
    expect(r.reason).toMatch(/no-such-surface/);
  });
  it("invalid res ⇒ invalid_input with homeomorphic null (no false χ equality)", () => {
    const r = homeomorphicSurfaces("sphere", "torus", 0);
    expect(r.status).toBe("invalid_input");
    expect(r.homeomorphic).toBeNull();
    expect(r.reason).toMatch(/res/i);
  });
});

describe("topology: orientation contradiction is detected on a closed mesh", () => {
  it("flipping one triangle of the torus breaks orientability but keeps it a manifold", () => {
    const m = buildTopoMesh(SURFACE_BY_ID["torus"], null, 0, [], 8);
    const flipped = m.indices.slice();
    const t = flipped.length - 3;
    const tmp = flipped[t + 1];
    flipped[t + 1] = flipped[t + 2];
    flipped[t + 2] = tmp;
    const r = meshInvariants(m.gridPos, flipped);
    expect(r.valid).toBe(true);
    expect(r.closedManifold).toBe(true);   // still a closed manifold topologically
    expect(r.orientable).toBe(false);      // ...but the winding contradicts
    expect(r.genus).toBeNull();            // ⇒ genus undefined, no false verdict
  });
});

// ---------------------------------------------------------------------------
// P0-05 / FINDING-013: four-state mesh-level verdicts via homeomorphicMeshes.
// Unclassifiable meshes must NOT be reported as homeomorphic:false — that
// would be a false proof; the boolean is null with an explicit status/reason.
// ---------------------------------------------------------------------------

const meshOf = (id: string, res = 10) => {
  const m = buildTopoMesh(SURFACE_BY_ID[id], null, 0, [], res);
  return { gridPos: m.gridPos, indices: m.indices };
};

describe("topology: homeomorphicMeshes distinguishes all four verdicts", () => {
  it("two sphere meshes ⇒ homeomorphic (boolean true)", () => {
    const r = homeomorphicMeshes(meshOf("sphere"), meshOf("sphere", 12));
    expect(r.status).toBe("homeomorphic");
    expect(r.homeomorphic).toBe(true);
  });
  it("sphere vs torus meshes ⇒ not_homeomorphic (boolean false)", () => {
    const r = homeomorphicMeshes(meshOf("sphere"), meshOf("torus"));
    expect(r.status).toBe("not_homeomorphic");
    expect(r.homeomorphic).toBe(false);
  });
  it("torn torus vs sphere ⇒ cannot_classify with homeomorphic null", () => {
    const torn = meshOf("torus");
    const cut = torn.indices.slice(0, torn.indices.length - 3); // open a boundary
    const r = homeomorphicMeshes({ gridPos: torn.gridPos, indices: cut }, meshOf("sphere"));
    expect(r.status).toBe("cannot_classify");
    expect(r.homeomorphic).toBeNull();
    expect(r.reason).toMatch(/A/);
    expect(r.reason).toMatch(/boundary|closed/i);
  });
  it("wedge of two tetrahedra (pinched vertex) vs sphere ⇒ cannot_classify, not a manifold", () => {
    // Every edge lies in exactly 2 faces, but the link of the shared vertex is
    // two disjoint cycles ⇒ non-manifold; the old edge-count-only check passed it.
    const w = {
      gridPos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 2, 0, 0, 2, 1, 0, 2, 0, 1]),
      indices: new Uint32Array([
        0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2,
        0, 4, 5, 0, 6, 4, 0, 5, 6, 4, 6, 5,
      ]),
    };
    const r = homeomorphicMeshes(w, meshOf("sphere"));
    expect(r.status).toBe("cannot_classify");
    expect(r.homeomorphic).toBeNull();
    expect(r.reason).toMatch(/A/);
    expect(r.reason).toMatch(/manifold/i);
  });
  it("torus with one flipped triangle vs sphere ⇒ cannot_classify (orientation contradicts)", () => {
    const t = meshOf("torus");
    const flipped = t.indices.slice();
    const k = flipped.length - 3;
    const tmp = flipped[k + 1];
    flipped[k + 1] = flipped[k + 2];
    flipped[k + 2] = tmp;
    const r = homeomorphicMeshes({ gridPos: t.gridPos, indices: flipped }, meshOf("sphere"));
    expect(r.status).toBe("cannot_classify");
    expect(r.homeomorphic).toBeNull();
    expect(r.reason).toMatch(/orient/i);
  });
  it("out-of-range indices ⇒ invalid_input (never a classification)", () => {
    const s = meshOf("sphere");
    const bad = s.indices.slice();
    bad[0] = 4294967295; // far out of range
    const r = homeomorphicMeshes({ gridPos: s.gridPos, indices: bad }, meshOf("sphere"));
    expect(r.status).toBe("invalid_input");
    expect(r.homeomorphic).toBeNull();
    expect(r.reason).toMatch(/out of range/i);
  });
});

describe("topology: isolated vertices are not a classification", () => {
  const tet = {
    gridPos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2]),
  };
  const tetPlusPoint = {
    gridPos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 5, 0, 0]),
    indices: tet.indices,
  };
  const tetPlusTwo = {
    gridPos: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 5, 0, 0, 6, 0, 0]),
    indices: tet.indices,
  };

  it("S² ⊔ {pt} vs S² is cannot_classify, not a χ comparison", () => {
    const r = homeomorphicMeshes(tetPlusPoint, tet);
    expect(r.status).toBe("cannot_classify");
    expect(r.homeomorphic).toBeNull();
    expect(r.reason).toMatch(/isolated/i);
    expect(r.reason).toMatch(/component/i);
    expect(r.reason).not.toMatch(/not homeomorphic/i);
  });

  it("two copies of S² ⊔ {pt} are not declared homeomorphic via χ = 3", () => {
    const r = homeomorphicMeshes(tetPlusPoint, tetPlusPoint);
    expect(r.status).toBe("cannot_classify");
    expect(r.homeomorphic).toBeNull();
    expect(r.reason).not.toMatch(/⇒ homeomorphic/);
  });

  it("S² ⊔ {pt, pt} is not declared homeomorphic via χ = 4 (genus would be −1)", () => {
    const r = homeomorphicMeshes(tetPlusTwo, tetPlusTwo);
    expect(r.status).toBe("cannot_classify");
    expect(r.homeomorphic).toBeNull();
    expect(r.a.genus).toBeNull();
    expect(r.a.components).toBe(3);
    expect(r.reason).not.toMatch(/⇒ homeomorphic/);
  });
});
