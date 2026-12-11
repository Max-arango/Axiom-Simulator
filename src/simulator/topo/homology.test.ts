import { describe, expect, it } from "vitest";
import {
  annulus,
  disk,
  genus2Mesh,
  icosahedralSphere,
  kleinBottle,
  mobiusBand,
  orientableOfGenus,
  realProjectivePlane,
  tetrahedron,
  type RawMesh,
} from "./constructions.ts";
import {
  HOMOLOGY_FACE_CAP,
  formatBetti,
  simplicialBetti,
  simplicialHomology,
  surfaceHomology,
  type BettiNumbers,
} from "./homology.ts";

function expectPair(mesh: RawMesh, z2: [number, number, number], q: [number, number, number]): { z2: BettiNumbers; q: BettiNumbers } {
  const r = simplicialHomology(mesh.gridPos, mesh.indices);
  if (!r.ok) throw new Error(r.reason);
  expect(formatBetti(r.z2)).toBe(z2.join(", "));
  expect(formatBetti(r.q)).toBe(q.join(", "));
  expect(r.z2.eulerFromBetti).toBe(r.z2.euler);
  expect(r.q.eulerFromBetti).toBe(r.q.euler);
  expect(r.z2.euler).toBe(z2[0] - z2[1] + z2[2]);
  expect(r.q.euler).toBe(q[0] - q[1] + q[2]);
  const only = simplicialBetti(mesh.gridPos, mesh.indices, "Q");
  if (!only.ok) throw new Error(only.reason);
  expect(only.beta1).toBe(q[1]);
  return r;
}

describe("simplicial Betti numbers", () => {
  it("sphere, torus, and the genus-2 pretzel", () => {
    expectPair(tetrahedron(), [1, 0, 1], [1, 0, 1]);
    expectPair(icosahedralSphere(), [1, 0, 1], [1, 0, 1]);
    expectPair(orientableOfGenus(1, 4), [1, 2, 1], [1, 2, 1]);
    const pretzel = genus2Mesh(4, { major: 1.05, minor: 0.32, gap: 0.05 });
    expectPair(pretzel, [1, 4, 1], [1, 4, 1]);
    expectPair(orientableOfGenus(2, 3), [1, 4, 1], [1, 4, 1]);
  });

  it("Klein bottle splits over ℤ₂ and ℚ; RP² does too", () => {
    const klein = expectPair(kleinBottle(4), [1, 2, 1], [1, 1, 0]);
    expect(klein.z2.euler).toBe(0);
    expect(klein.q.beta2).toBe(0);
    const rp = expectPair(realProjectivePlane(), [1, 1, 1], [1, 0, 0]);
    expect(rp.z2.euler).toBe(1);
    expect(rp.q.eulerFromBetti).toBe(1);
  });

  it("disk and annulus have no 2-cycle over either field", () => {
    expectPair(disk(3), [1, 0, 0], [1, 0, 0]);
    expectPair(annulus(6), [1, 1, 0], [1, 1, 0]);
    expectPair(mobiusBand(6), [1, 1, 0], [1, 1, 0]);
  });

  it("catalog surfaces at the display resolution match the classification", () => {
    const sphere = surfaceHomology("sphere");
    const torus = surfaceHomology("torus");
    const pretzel = surfaceHomology("double-torus");
    expect(sphere && formatBetti(sphere.z2)).toBe("1, 0, 1");
    expect(torus && formatBetti(torus.q)).toBe("1, 2, 1");
    expect(pretzel && formatBetti(pretzel.z2)).toBe("1, 4, 1");
    expect(pretzel && formatBetti(pretzel.q)).toBe("1, 4, 1");
    expect(surfaceHomology("no-such-surface")).toBeNull();
  });

  it("refuses a complex above the face cap and an invalid mesh", () => {
    const n = Math.ceil(Math.sqrt((HOMOLOGY_FACE_CAP + 1) / 2));
    const big = disk(n);
    expect(big.indices.length / 3).toBeGreaterThan(HOMOLOGY_FACE_CAP);
    const refused = simplicialHomology(big.gridPos, big.indices);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.reason).toMatch(/refused/);
    const bad = simplicialBetti(new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0]), new Uint32Array([0, 1, 2]), "Z2");
    expect(bad.ok).toBe(false);
  });
});
