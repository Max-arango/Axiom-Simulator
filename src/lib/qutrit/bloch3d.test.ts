import { describe, expect, it } from "vitest";
import { c, matMul, trace, type Matrix, type Vector } from "./complex.ts";
import { densityMatrix, gellMannBlochVector } from "./state.ts";
import {
  GOYAL_BLOCH_SCALE,
  anglesToDirection,
  blochVectorFromDensity,
  computeHusimiQ,
  computeKurzynskiModel,
  computeMajoranaStars,
  densityFromBlochVector,
  determinant3,
  directionToAngles,
  hermitianEigen3,
  majoranaStarsFromVector,
  omega3BoundaryRadius,
  omega3PointDensity,
  omega3Projection,
  omega3SliceOffset,
  purityFromBlochNorm,
  sampleHusimiSurface,
  spinCoherentState,
  spinExpectation,
  toCartesianBasis,
  type Vec3,
} from "./bloch3d.ts";

// Deterministic PRNG (mulberry32) for reproducible random states.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const s2 = Math.SQRT1_2;
const s3 = 1 / Math.sqrt(3);
const ket = (k: number): Vector => [0, 1, 2].map((i) => c(i === k ? 1 : 0));
const normalize = (v: Vector): Vector => {
  const n = Math.sqrt(v.reduce((acc, x) => acc + x.re * x.re + x.im * x.im, 0));
  return v.map((x) => c(x.re / n, x.im / n));
};
const randomPure = (rng: () => number): Vector =>
  normalize([0, 1, 2].map(() => {
    const r = Math.sqrt(-Math.log(1 - rng()));
    const ph = 2 * Math.PI * rng();
    return c(r * Math.cos(ph), r * Math.sin(ph));
  }));
const mix = (a: Matrix, b: Matrix, w: number): Matrix =>
  a.map((row, i) => row.map((x, j) => c(w * x.re + (1 - w) * b[i][j].re, w * x.im + (1 - w) * b[i][j].im)));
const randomMixed = (rng: () => number): Matrix => {
  let rho = densityMatrix(randomPure(rng));
  const count = 1 + Math.floor(rng() * 3);
  for (let k = 0; k < count; k++) rho = mix(rho, densityMatrix(randomPure(rng)), 0.3 + 0.6 * rng());
  return rho;
};
const I3: Matrix = [0, 1, 2].map((i) => [0, 1, 2].map((j) => c(i === j ? 1 / 3 : 0)));

function maxDiff(a: Matrix, b: Matrix): number {
  let m = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m = Math.max(m, Math.hypot(a[i][j].re - b[i][j].re, a[i][j].im - b[i][j].im));
  return m;
}
const overlapAbs = (a: Vector, b: Vector): number => {
  let re = 0;
  let im = 0;
  for (let i = 0; i < 3; i++) {
    re += a[i].re * b[i].re + a[i].im * b[i].im;
    im += a[i].re * b[i].im - a[i].im * b[i].re;
  }
  return Math.hypot(re, im);
};
const close3 = (a: Vec3, b: Vec3, tol = 1e-9) => {
  for (let i = 0; i < 3; i++) expect(Math.abs(a[i] - b[i])).toBeLessThan(tol);
};
const sameStars = (stars: readonly [Vec3, Vec3], expected: readonly Vec3[]) => {
  const d = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const direct = d(stars[0], expected[0]) + d(stars[1], expected[1]);
  const swapped = d(stars[0], expected[1]) + d(stars[1], expected[0]);
  expect(Math.min(direct, swapped)).toBeLessThan(1e-7);
};

describe("Gell-Mann Bloch vector (Goyal normalization)", () => {
  const states: Vector[] = [
    ket(0),
    ket(1),
    ket(2),
    [c(s3), c(s3), c(s3)],
    [c(s2), c(0, s2), c(0)],
    normalize([c(s3), c(s3), c(s3)]),
  ];
  it("has unit norm for pure states and zero for I/3", () => {
    for (const psi of states) expect(blochVectorFromDensity(densityMatrix(psi)).norm).toBeCloseTo(1, 12);
    expect(blochVectorFromDensity(I3).norm).toBeLessThan(1e-14);
  });
  it("is sqrt(3)/2 times the existing Tr(rho lambda_k) convention", () => {
    const rho = densityMatrix([c(s3), c(s3), c(s3)]);
    const old = gellMannBlochVector(rho);
    expect(old.norm).toBeCloseTo(2 / Math.sqrt(3), 12);
    expect(blochVectorFromDensity(rho).norm).toBeCloseTo(old.norm * GOYAL_BLOCH_SCALE, 12);
  });
  it("reconstructs rho and matches purity", () => {
    const rng = mulberry32(7);
    for (let k = 0; k < 100; k++) {
      const rho = k % 2 === 0 ? densityMatrix(randomPure(rng)) : randomMixed(rng);
      const n = blochVectorFromDensity(rho);
      expect(maxDiff(densityFromBlochVector(n.components), rho)).toBeLessThan(1e-12);
      const tr2 = trace(matMul(rho, rho)).re;
      expect(Math.abs(purityFromBlochNorm(n.norm) - tr2)).toBeLessThan(1e-12);
    }
  });
});

describe("hermitianEigen3", () => {
  it("recovers eigenvalues and orthonormal eigenvectors", () => {
    const rng = mulberry32(11);
    for (let k = 0; k < 50; k++) {
      const rho = randomMixed(rng);
      const eig = hermitianEigen3(rho);
      expect(eig.values[0]).toBeGreaterThanOrEqual(eig.values[1] - 1e-15);
      for (let m = 0; m < 3; m++) {
        const v = eig.vectors[m];
        const rv = matMul(rho, v.map((x) => [x])).map((row) => row[0]);
        for (let i = 0; i < 3; i++) expect(Math.hypot(rv[i].re - eig.values[m] * v[i].re, rv[i].im - eig.values[m] * v[i].im)).toBeLessThan(1e-8);
      }
    }
  });
});

describe("Majorana stars", () => {
  const N: Vec3 = [0, 0, 1];
  const S: Vec3 = [0, 0, -1];
  it("|0> -> both stars at north pole", () => sameStars(majoranaStarsFromVector(ket(0)), [N, N]));
  it("|2> -> both stars at south pole", () => sameStars(majoranaStarsFromVector(ket(2)), [S, S]));
  it("|1> -> one north and one south", () => sameStars(majoranaStarsFromVector(ket(1)), [N, S]));
  it("coherent states -> both stars coincide at n", () => {
    for (const [th, ph] of [[0.3, 0.7], [1.2, -2.1], [2.5, 1.1], [Math.PI / 2, 0]]) {
      const n = anglesToDirection(th, ph);
      sameStars(majoranaStarsFromVector(spinCoherentState(th, ph)), [n, n]);
    }
  });
  it("coherent states are normalized", () => {
    const v = spinCoherentState(1.1, 0.4);
    expect(v.reduce((acc, x) => acc + x.re * x.re + x.im * x.im, 0)).toBeCloseTo(1, 12);
  });
  it("stars are antipodal to the zeros of <n|psi>", () => {
    const rng = mulberry32(3);
    const extra: Vector[] = [normalize([c(0), c(1), c(0, 1)]), normalize([c(1), c(0), c(1)]), normalize([c(0), c(1), c(1)])];
    for (let k = 0; k < 200; k++) {
      const psi = k < extra.length ? extra[k] : randomPure(rng);
      for (const star of majoranaStarsFromVector(psi)) {
        const anti: Vec3 = [-star[0], -star[1], -star[2]];
        const { theta, phi } = directionToAngles(anti);
        expect(overlapAbs(spinCoherentState(theta, phi), psi)).toBeLessThan(1e-10);
      }
    }
  });
  it("density matrices: pure -> stars, mixed -> none", () => {
    const pure = computeMajoranaStars(densityMatrix(normalize([c(1), c(1), c(0, 1)])));
    expect(pure.isPure).toBe(true);
    expect(pure.stars).not.toBeNull();
    const mixed = computeMajoranaStars(I3);
    expect(mixed.isPure).toBe(false);
    expect(mixed.stars).toBeNull();
    const almost = computeMajoranaStars(mix(densityMatrix(ket(0)), I3, 0.99));
    expect(almost.isPure).toBe(false);
  });
});

describe("Husimi Q", () => {
  it("vanishes at antipodes of the Majorana stars for pure states", () => {
    const rng = mulberry32(5);
    for (let k = 0; k < 60; k++) {
      const psi = randomPure(rng);
      const rho = densityMatrix(psi);
      for (const star of majoranaStarsFromVector(psi)) {
        const { theta, phi } = directionToAngles([-star[0], -star[1], -star[2]]);
        expect(computeHusimiQ(rho, theta, phi)).toBeLessThan(1e-10);
      }
    }
  });
  it("equals 1/3 everywhere for I/3", () => {
    const surf = sampleHusimiSurface(I3, 12, 16);
    expect(surf.max - surf.min).toBeLessThan(1e-12);
    expect(surf.max).toBeCloseTo(1 / 3, 12);
  });
  it("samples a grid within [0, 1]", () => {
    const surf = sampleHusimiSurface(densityMatrix(ket(0)));
    expect(surf.values.length).toBe(25);
    expect(surf.values[0].length).toBe(48);
    expect(surf.max).toBeCloseTo(1, 12);
    expect(surf.min).toBeLessThan(1e-12);
  });
});

describe("Omega_3 sections", () => {
  const minEig = (m: Matrix) => hermitianEigen3(m).values[2];
  const dirs: Vec3[] = [];
  for (let i = 0; i < 40; i++) {
    const th = (Math.PI * (i + 0.5)) / 40;
    for (let j = 0; j < 7; j++) dirs.push(anglesToDirection(th, (2 * Math.PI * j) / 7 + 0.13 * i));
  }
  it("boundary points are PSD and points beyond are not", () => {
    for (const id of ["381", "128", "146", "123"] as const) {
      for (const slice of ["origin", "half"] as const) {
        for (const u of dirs) {
          const r = omega3BoundaryRadius(id, u, slice);
          expect(r).toBeGreaterThan(0);
          expect(r).toBeLessThanOrEqual(1 + 1e-9);
          const at = (s: number): Matrix => omega3PointDensity(id, [u[0] * s, u[1] * s, u[2] * s], slice);
          expect(minEig(at(r * (1 - 1e-7)))).toBeGreaterThan(-1e-9);
          expect(minEig(at(r * (1 + 1e-5) + 1e-7))).toBeLessThan(1e-9);
        }
      }
    }
  });
  it("128 section is the cone (n8+1)^2 = 3(n1^2+n2^2) capped at n8 = 1/2", () => {
    // vertex |2> at n8 = -1
    expect(blochVectorFromDensity(densityMatrix(ket(2))).components[7]).toBeCloseTo(-1, 12);
    for (const u of dirs) {
      const r = omega3BoundaryRadius("128", u);
      const p: Vec3 = [u[0] * r, u[1] * r, u[2] * r];
      const cone = (p[2] + 1) ** 2 - 3 * (p[0] ** 2 + p[1] ** 2);
      const cap = 0.5 - p[2];
      expect(Math.min(Math.abs(cone), Math.abs(cap))).toBeLessThan(1e-6);
      expect(p[2]).toBeLessThanOrEqual(0.5 + 1e-9);
    }
    // straight down to the vertex
    expect(omega3BoundaryRadius("128", [0, 0, -1])).toBeCloseTo(1, 9);
    // straight up to the cap
    expect(omega3BoundaryRadius("128", [0, 0, 1])).toBeCloseTo(0.5, 9);
    // equator: n8 = 0 -> 1 = 3 r^2
    expect(omega3BoundaryRadius("128", [1, 0, 0])).toBeCloseTo(1 / Math.sqrt(3), 9);
  });
  it("123 origin slice is a ball of radius 1/sqrt(3); n8=1/2 slice is the qubit ball of radius sqrt(3)/2", () => {
    expect(omega3SliceOffset("123", "origin")).toBe(0);
    expect(omega3SliceOffset("123", "half")).toBe(0.5);
    expect(omega3SliceOffset("128", "half")).toBe(0);
    for (const u of dirs) {
      expect(omega3BoundaryRadius("123", u, "origin")).toBeCloseTo(1 / Math.sqrt(3), 8);
      expect(omega3BoundaryRadius("123", u, "half")).toBeCloseTo(Math.sqrt(3) / 2, 8);
    }
  });
  it("381 section at lambda1 = 0 contains the population triangle vertices", () => {
    for (const k of [0, 1, 2]) {
      const proj = omega3Projection(densityMatrix(ket(k)), "381");
      expect(proj.residualNorm).toBeLessThan(1e-12);
      const [x, y] = proj.projected;
      const r = Math.hypot(x, y);
      expect(omega3BoundaryRadius("381", [x, y, 0])).toBeCloseTo(r, 8);
    }
  });
  it("projection residual reports components outside the slice", () => {
    const rho = densityMatrix(normalize([c(1), c(0, 1), c(1)]));
    const n = blochVectorFromDensity(rho).components;
    const proj = omega3Projection(rho, "128");
    expect(proj.projected).toEqual([n[0], n[1], n[7]]);
    let rest = 0;
    for (const k of [2, 3, 4, 5, 6]) rest += n[k - 1] ** 2;
    expect(proj.residualNorm).toBeCloseTo(Math.sqrt(rest), 12);
    const eq = omega3Projection(densityMatrix([c(s3), c(s3), c(s3)]), "381");
    expect(eq.projected[1]).toBeCloseTo(0, 12);
  });
});

describe("Kurzynski polarization model", () => {
  it("basis states", () => {
    const k0 = computeKurzynskiModel(densityMatrix(ket(0)));
    close3(k0.a, [0, 0, 1]);
    close3([k0.rMatrix[0][0], k0.rMatrix[1][1], k0.rMatrix[2][2]], [0.5, 0.5, 0]);
    close3(k0.semiAxes.slice().sort((a, b) => a - b) as unknown as Vec3, [0, 0, 1]);
    expect(k0.degenerate).toBe(true);
    expect(k0.ratio).toBeNull();
    const k2 = computeKurzynskiModel(densityMatrix(ket(2)));
    close3(k2.a, [0, 0, -1]);
    const k1 = computeKurzynskiModel(densityMatrix(ket(1)));
    close3(k1.a, [0, 0, 0]);
    close3([k1.rMatrix[0][0], k1.rMatrix[1][1], k1.rMatrix[2][2]], [0, 0, 1]);
    for (const s of k1.semiAxes) expect(s).toBeCloseTo(0, 12);
    for (const model of [k0, k1, k2]) {
      for (const s of model.semiAxes) expect(Number.isFinite(s)).toBe(true);
      for (const x of model.a) expect(Number.isFinite(x)).toBe(true);
    }
  });
  it("a equals <S>", () => {
    const rng = mulberry32(21);
    for (let k = 0; k < 50; k++) {
      const rho = randomMixed(rng);
      close3(computeKurzynskiModel(rho).a, spinExpectation(rho), 1e-12);
    }
  });
  it("maximally mixed state: sphere of radius 2/3", () => {
    const m = computeKurzynskiModel(I3);
    for (const s of m.semiAxes) expect(s).toBeCloseTo(2 / 3, 12);
  });
  it("det(rho_cart) = det(R) - a.R a / 4 over 300 random states", () => {
    const rng = mulberry32(33);
    for (let k = 0; k < 300; k++) {
      const rho = k % 3 === 0 ? densityMatrix(randomPure(rng)) : randomMixed(rng);
      const m = computeKurzynskiModel(rho);
      const det = determinant3(toCartesianBasis(rho)).re;
      expect(Math.abs(det - (m.detR - 0.25 * m.quadratic))).toBeLessThan(1e-12);
      expect(m.quadratic).toBeLessThanOrEqual(m.bound + 1e-10);
      if (k % 3 === 0 && m.detR > 1e-6) expect(m.quadratic).toBeCloseTo(m.bound, 9);
      // semi axes satisfy s_m^2 * r_m = 4 det(R)
      for (let j = 0; j < 3; j++) {
        if (m.rEigenvalues[j] > 1e-9) expect(m.semiAxes[j] ** 2 * m.rEigenvalues[j]).toBeCloseTo(m.bound, 9);
      }
    }
  });
});
