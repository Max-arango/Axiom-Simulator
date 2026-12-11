import { describe, it, expect } from "vitest";
import { classifySurface, homeomorphicSurfaces } from "./topology.ts";
import { SURFACES } from "./surfaces.ts";

describe("classifySurface", () => {
  it("sphere genus 0, torus genus 1", () => {
    expect(classifySurface("sphere").genus).toBe(0);
    expect(classifySurface("torus").genus).toBe(1);
  });
});

describe("homeomorphicSurfaces (classification theorem, computed χ)", () => {
  it("sphere ↔ cube: homeomorphic (both χ=2)", () => {
    expect(homeomorphicSurfaces("sphere", "cube").homeomorphic).toBe(true);
  });
  it("torus ↔ mug: homeomorphic (both χ=0)", () => {
    expect(homeomorphicSurfaces("torus", "mug").homeomorphic).toBe(true);
  });
  it("sphere ↔ torus: not homeomorphic (χ 2 vs 0)", () => {
    expect(homeomorphicSurfaces("sphere", "torus").homeomorphic).toBe(false);
  });
});

describe("FINDING-001/003 regression: computed genus backs the declared label", () => {
  for (const s of SURFACES) {
    it(`${s.id}: computed genus === declared ${s.genus}`, () => {
      expect(classifySurface(s.id).genus).toBe(s.genus);
    });
  }
});

describe("UI resolutions used by the topology workspace", () => {
  it("torus at the default slider (60) and at 16 keeps χ=0, genus 1, V=n²", () => {
    const coarse = classifySurface("torus", 16);
    expect(coarse.V).toBe(256);
    expect(coarse.euler).toBe(0);
    expect(coarse.genus).toBe(1);
    const fine = classifySurface("torus", 60);
    expect(fine.V).toBe(3600);
    expect(fine.euler).toBe(0);
    expect(fine.genus).toBe(1);
  });

  it("at res 60 a genus mismatch is not homeomorphic and a same-genus pair is", () => {
    for (const s of SURFACES) expect(classifySurface(s.id, 60).genus, s.id).toBe(s.genus);
    const mismatch = homeomorphicSurfaces("cup", "torus", 60);
    expect(mismatch.status).toBe("not_homeomorphic");
    expect(mismatch.homeomorphic).toBe(false);
    expect(mismatch.a.genus).toBe(0);
    expect(mismatch.b.genus).toBe(1);
    expect(mismatch.a.euler).toBe(2);
    expect(mismatch.b.euler).toBe(0);
    const same = homeomorphicSurfaces("cup", "sphere", 60);
    expect(same.status).toBe("homeomorphic");
    expect(same.a.genus).toBe(0);
    expect(same.b.genus).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// P0-05 / FINDING-013 (id API): four-state verdicts. Unknown ids and invalid
// resolutions must yield invalid_input with homeomorphic:null, never a
// crash or a two-state boolean. Mesh-level verdicts (homeomorphic /
// not_homeomorphic / cannot_classify via homeomorphicMeshes) are exercised in
// adversarial.test.ts, which already imports buildTopoMesh.
// ---------------------------------------------------------------------------

describe("FINDING-013: homeomorphicSurfaces statuses on the id API", () => {
  it("unknown ids and bad resolutions are invalid_input, homeomorphic null", () => {
    expect(homeomorphicSurfaces("nope", "sphere").status).toBe("invalid_input");
    expect(homeomorphicSurfaces("nope", "sphere").homeomorphic).toBeNull();
    expect(homeomorphicSurfaces("sphere", "torus", 1).status).toBe("invalid_input");
    expect(homeomorphicSurfaces("sphere", "torus", 1).homeomorphic).toBeNull();
  });
});
