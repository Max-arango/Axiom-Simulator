// 3D Bloch-analog geometry for a single qutrit (SU(3) / spin-1), pure math.
//
// Three peer-reviewed representations are implemented:
//   A. Majorana stellar representation (Majorana 1932) + spin-1 Husimi Q function.
//   B. Exact 3D sections of the qutrit state space Omega_3 (Goyal et al., J. Phys. A 49, 165203 (2016)).
//   C. Spin-1 polarization vector and metric ellipsoid (Kurzynski et al., Phys. Rev. A 93, 062126 (2016)).
//
// Computational basis mapping used throughout: |0> = |+1>, |1> = |0>_spin, |2> = |-1>
// in the spin-1 magnetic basis {|+1>, |0>, |-1>}.
//
// This is mathematical state-space geometry; no physical hardware is implied.

import {
  C_ZERO,
  c,
  cAbs,
  cAdd,
  cConj,
  cMul,
  cScale,
  dagger,
  identity,
  matMul,
  trace,
  type Complex,
  type Matrix,
  type Vector,
} from "./complex.ts";
import {
  GELL_MANN,
  densityMatrix,
  gellMannBlochVector,
  purity,
} from "./state.ts";

export type Vec3 = readonly [number, number, number];

const SQRT2 = Math.SQRT2;
const SQRT3 = Math.sqrt(3);

function assert3(rho: Matrix, name: string): void {
  if (rho.length !== 3 || rho.some((row) => row.length !== 3)) {
    throw new Error(`${name}: expected a 3x3 density matrix, got ${rho.length} rows`);
  }
}

// ---------------------------------------------------------------------------
// Gell-Mann Bloch vector (Goyal et al. 2016 normalization)
// ---------------------------------------------------------------------------

/**
 * Conversion from the lab's existing gellMannBlochVector (which returns
 * Tr(rho lambda_k), pure-state norm 2/sqrt(3)) to the Goyal et al. convention
 * rho = (I + sqrt(3) n . lambda) / 3, where every pure state has ||n|| = 1.
 */
export const GOYAL_BLOCH_SCALE = SQRT3 / 2;

export interface QutritBlochVector {
  /** Goyal-normalized components n_1..n_8 (index 0 = n_1). */
  readonly components: readonly number[];
  readonly norm: number;
}

/** n_k = (sqrt(3)/2) Tr(rho lambda_k), k = 1..8. */
export function blochVectorFromDensity(rho: Matrix): QutritBlochVector {
  assert3(rho, "blochVectorFromDensity");
  const raw = gellMannBlochVector(rho).components;
  const components = raw.map((value) => value * GOYAL_BLOCH_SCALE);
  let sum = 0;
  for (const value of components) sum += value * value;
  return { components, norm: Math.sqrt(sum) };
}

/** Rebuild rho = (I + sqrt(3) sum_k n_k lambda_k) / 3 from Goyal components. */
export function densityFromBlochVector(n: readonly number[]): Matrix {
  if (n.length !== 8) throw new Error(`densityFromBlochVector: expected 8 components, got ${n.length}`);
  const out: Complex[][] = identity(3).map((row) => row.map((value) => cScale(value, 1 / 3)));
  for (let k = 0; k < 8; k++) {
    const factor = (SQRT3 * n[k]) / 3;
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        out[i][j] = cAdd(out[i][j], cScale(GELL_MANN[k][i][j], factor));
      }
    }
  }
  return out;
}

/** Purity from the Bloch radius: (1 + 2 ||n||^2) / 3. */
export function purityFromBlochNorm(norm: number): number {
  return (1 + 2 * norm * norm) / 3;
}

// ---------------------------------------------------------------------------
// Hermitian 3x3 eigendecomposition (cyclic Jacobi with eigenvectors)
// ---------------------------------------------------------------------------

export interface HermitianEigen3 {
  /** Eigenvalues sorted descending, paired with vectors. */
  readonly values: readonly [number, number, number];
  /** Eigenvectors as columns-by-index: vectors[m] corresponds to values[m]. */
  readonly vectors: readonly [Vector, Vector, Vector];
}

export function hermitianEigen3(matrix: Matrix): HermitianEigen3 {
  assert3(matrix, "hermitianEigen3");
  let a: Matrix = matrix.map((row) => row.map((value) => c(value.re, value.im)));
  let v: Matrix = identity(3).map((row) => row.map((value) => c(value.re, value.im)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 3; q++) off = Math.max(off, cAbs(a[p][q]));
    if (off < 1e-16) break;
    for (let p = 0; p < 3; p++) {
      for (let q = p + 1; q < 3; q++) {
        const apq = a[p][q];
        const mag = cAbs(apq);
        if (mag < 1e-300) continue;
        const app = a[p][p].re;
        const aqq = a[q][q].re;
        const tau = (aqq - app) / (2 * mag);
        const t = tau >= 0 ? tau - Math.sqrt(tau * tau + 1) : tau + Math.sqrt(tau * tau + 1);
        const cos = 1 / Math.sqrt(1 + t * t);
        const sin = t * cos;
        const phi = Math.atan2(apq.im, apq.re);
        const rot: Complex[][] = identity(3).map((row) => row.map((value) => c(value.re, value.im)));
        rot[p][p] = c(cos);
        rot[q][q] = c(cos);
        rot[p][q] = cScale(c(Math.cos(phi), Math.sin(phi)), -sin);
        rot[q][p] = cScale(c(Math.cos(phi), -Math.sin(phi)), sin);
        a = matMul(dagger(rot), matMul(a, rot));
        v = matMul(v, rot);
      }
    }
  }
  const order = [0, 1, 2].sort((i, j) => a[j][j].re - a[i][i].re);
  const values: [number, number, number] = [a[order[0]][order[0]].re, a[order[1]][order[1]].re, a[order[2]][order[2]].re];
  const column = (k: number): Vector => [v[0][k], v[1][k], v[2][k]];
  const vectors: [Vector, Vector, Vector] = [column(order[0]), column(order[1]), column(order[2])];
  return { values, vectors };
}

/** Real symmetric 3x3 eigendecomposition (eigenvalues descending). */
export function symmetricEigen3(matrix: readonly (readonly number[])[]): {
  readonly values: readonly [number, number, number];
  readonly vectors: readonly [Vec3, Vec3, Vec3];
} {
  const complex: Matrix = matrix.map((row) => row.map((value) => c(value)));
  const eig = hermitianEigen3(complex);
  const toVec = (vec: Vector): Vec3 => {
    // Fix an arbitrary global phase so components are real.
    let pivot = 0;
    for (let i = 1; i < 3; i++) if (cAbs(vec[i]) > cAbs(vec[pivot])) pivot = i;
    const phase = cAbs(vec[pivot]) > 0 ? cScale(cConj(vec[pivot]), 1 / cAbs(vec[pivot])) : c(1);
    const real = vec.map((value) => cMul(value, phase).re);
    return [real[0], real[1], real[2]];
  };
  return {
    values: eig.values,
    vectors: [toVec(eig.vectors[0]), toVec(eig.vectors[1]), toVec(eig.vectors[2])],
  };
}

// ---------------------------------------------------------------------------
// Model A: Majorana stars + Husimi Q
// ---------------------------------------------------------------------------

/** Spin-1 coherent state |n(theta, phi)> in {|+1>, |0>, |-1>}. */
export function spinCoherentState(theta: number, phi: number): Vector {
  const cosHalf = Math.cos(theta / 2);
  const sinHalf = Math.sin(theta / 2);
  return [
    c(cosHalf * cosHalf),
    cScale(c(Math.cos(phi), Math.sin(phi)), SQRT2 * sinHalf * cosHalf),
    cScale(c(Math.cos(2 * phi), Math.sin(2 * phi)), sinHalf * sinHalf),
  ];
}

export function directionToAngles(n: Vec3): { theta: number; phi: number } {
  const theta = Math.acos(Math.min(1, Math.max(-1, n[2])));
  const phi = Math.atan2(n[1], n[0]);
  return { theta, phi };
}

export function anglesToDirection(theta: number, phi: number): Vec3 {
  return [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];
}

function rootToDirection(z: Complex): Vec3 {
  const mod = cAbs(z);
  if (!Number.isFinite(mod)) return [0, 0, -1];
  const theta = 2 * Math.atan(mod);
  const phi = Math.atan2(z.im, z.re);
  return anglesToDirection(theta, phi);
}

const SOUTH: Vec3 = [0, 0, -1];

/**
 * Majorana stars of a pure qutrit |psi> = c0|+1> + c1|0> + c2|-1>.
 * Polynomial P(z) = (c0/sqrt2) z^2 - c1 z + c2/sqrt2, roots z_k = tan(theta_k/2) e^{i phi_k}.
 * The stars sit at the ANTIPODES of the zeros of the coherent-state overlap:
 * <n|psi> = 0 at n = -n_k.
 */
export function majoranaStarsFromVector(psi: Vector): [Vec3, Vec3] {
  if (psi.length !== 3) throw new Error(`majoranaStarsFromVector: expected length 3, got ${psi.length}`);
  let norm = 0;
  for (const amp of psi) norm += amp.re * amp.re + amp.im * amp.im;
  norm = Math.sqrt(norm);
  if (!(norm > 0)) throw new Error("majoranaStarsFromVector: zero vector");
  const c0 = cScale(psi[0], 1 / norm);
  const c1 = cScale(psi[1], 1 / norm);
  const c2 = cScale(psi[2], 1 / norm);
  const A = cScale(c0, 1 / SQRT2);
  const B = cScale(c1, -1);
  const C = cScale(c2, 1 / SQRT2);
  if (cAbs(A) < 1e-12) {
    if (cAbs(B) < 1e-12) return [SOUTH, SOUTH];
    // Linear: B z + C = 0.
    const z = cScale(cMul(C, cConj(B)), -1 / (B.re * B.re + B.im * B.im));
    return [rootToDirection(z), SOUTH];
  }
  // Quadratic formula, numerically stable variant.
  const disc = (() => {
    const b2 = cMul(B, B);
    const fourAC = cScale(cMul(A, C), 4);
    return { re: b2.re - fourAC.re, im: b2.im - fourAC.im };
  })();
  const sqrtDisc = complexSqrt(disc);
  // Choose sign so that q = -(B + sqrtDisc)/... has the larger magnitude.
  const plus = { re: -B.re + sqrtDisc.re, im: -B.im + sqrtDisc.im };
  const minus = { re: -B.re - sqrtDisc.re, im: -B.im - sqrtDisc.im };
  const q = cAbs(plus) >= cAbs(minus) ? plus : minus;
  const qHalf = cScale(q, 0.5);
  const z1 = divide(qHalf, A);
  const z2 = cAbs(qHalf) < 1e-300 ? c(0) : divide(C, qHalf);
  return [rootToDirection(z1), rootToDirection(z2)];
}

function divide(a: Complex, b: Complex): Complex {
  const d = b.re * b.re + b.im * b.im;
  return c((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
}

function complexSqrt(z: Complex): Complex {
  const r = Math.hypot(z.re, z.im);
  const re = Math.sqrt(Math.max(0, (r + z.re) / 2));
  const imMag = Math.sqrt(Math.max(0, (r - z.re) / 2));
  return c(re, z.im < 0 ? -imMag : imMag);
}

export const MAJORANA_PURITY_THRESHOLD = 0.999;

export interface MajoranaResult {
  readonly isPure: boolean;
  readonly stars: readonly [Vec3, Vec3] | null;
  readonly maxEigenvalue: number;
  readonly purity: number;
}

/** Majorana stars of the dominant eigenstate, only when rho is (numerically) pure. */
export function computeMajoranaStars(rho: Matrix): MajoranaResult {
  assert3(rho, "computeMajoranaStars");
  const eig = hermitianEigen3(rho);
  const maxEigenvalue = eig.values[0];
  const p = purity(rho);
  if (maxEigenvalue >= MAJORANA_PURITY_THRESHOLD) {
    return { isPure: true, stars: majoranaStarsFromVector(eig.vectors[0]), maxEigenvalue, purity: p };
  }
  return { isPure: false, stars: null, maxEigenvalue, purity: p };
}

function expectation(rho: Matrix, psi: Vector): number {
  let re = 0;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const t = cMul(cMul(cConj(psi[i]), rho[i][j]), psi[j]);
      re += t.re;
    }
  }
  return re;
}

/** Husimi Q(theta, phi) = <n| rho |n>, in [0, 1]. */
export function computeHusimiQ(rho: Matrix, theta: number, phi: number): number {
  assert3(rho, "computeHusimiQ");
  const value = expectation(rho, spinCoherentState(theta, phi));
  return Math.min(1, Math.max(0, value));
}

export interface HusimiSurface {
  readonly nTheta: number;
  readonly nPhi: number;
  /** values[i][j] at theta = pi i / (nTheta - 1), phi = 2 pi j / nPhi. */
  readonly values: readonly (readonly number[])[];
  readonly min: number;
  readonly max: number;
}

export function sampleHusimiSurface(rho: Matrix, nTheta = 25, nPhi = 48): HusimiSurface {
  assert3(rho, "sampleHusimiSurface");
  if (nTheta < 2 || nPhi < 3) throw new Error("sampleHusimiSurface: grid too small");
  const values: number[][] = [];
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < nTheta; i++) {
    const theta = (Math.PI * i) / (nTheta - 1);
    const row: number[] = [];
    for (let j = 0; j < nPhi; j++) {
      const phi = (2 * Math.PI * j) / nPhi;
      const q = computeHusimiQ(rho, theta, phi);
      row.push(q);
      if (q < min) min = q;
      if (q > max) max = q;
    }
    values.push(row);
  }
  return { nTheta, nPhi, values, min, max };
}

// ---------------------------------------------------------------------------
// Model B: exact 3D sections of Omega_3 (Goyal et al. 2016)
// ---------------------------------------------------------------------------

export type Omega3SectionId = "381" | "128" | "146" | "123";
export type Omega3Slice123 = "origin" | "half";

export interface Omega3Section {
  readonly id: Omega3SectionId;
  /** 1-based Gell-Mann indices for the x, y, z plot axes. */
  readonly axes: readonly [number, number, number];
}

export const OMEGA3_SECTIONS: readonly Omega3Section[] = [
  { id: "381", axes: [3, 8, 1] },
  { id: "128", axes: [1, 2, 8] },
  { id: "146", axes: [1, 4, 6] },
  { id: "123", axes: [1, 2, 3] },
];

export function omega3Section(id: Omega3SectionId): Omega3Section {
  const found = OMEGA3_SECTIONS.find((section) => section.id === id);
  if (!found) throw new Error(`omega3Section: unknown section ${String(id)}`);
  return found;
}

/** Offset of the slice along n_8 (only the 123 section supports the n_8 = 1/2 slice). */
export function omega3SliceOffset(id: Omega3SectionId, slice: Omega3Slice123 = "origin"): number {
  return id === "123" && slice === "half" ? 0.5 : 0;
}

/** Density matrix of the point (x, y, z) in a section, optionally shifted along n_8. */
export function omega3PointDensity(
  id: Omega3SectionId,
  point: Vec3,
  slice: Omega3Slice123 = "origin",
): Matrix {
  const section = omega3Section(id);
  const n = new Array<number>(8).fill(0);
  for (let axis = 0; axis < 3; axis++) n[section.axes[axis] - 1] += point[axis];
  n[7] += omega3SliceOffset(id, slice);
  return densityFromBlochVector(n);
}

/**
 * Smallest eigenvalue of a 3x3 Hermitian matrix via the closed-form trigonometric
 * solution of the characteristic cubic (fast enough for dense boundary meshes).
 */
export function minHermitianEigenvalue3(m: Matrix): number {
  const q = (m[0][0].re + m[1][1].re + m[2][2].re) / 3;
  const p1 =
    m[0][1].re ** 2 + m[0][1].im ** 2 +
    m[0][2].re ** 2 + m[0][2].im ** 2 +
    m[1][2].re ** 2 + m[1][2].im ** 2;
  const p2 = (m[0][0].re - q) ** 2 + (m[1][1].re - q) ** 2 + (m[2][2].re - q) ** 2 + 2 * p1;
  const p = Math.sqrt(p2 / 6);
  if (p < 1e-300) return q;
  const b: Complex[][] = m.map((row, i) =>
    row.map((value, j) => c((value.re - (i === j ? q : 0)) / p, value.im / p)),
  );
  const detB = determinant3(b).re;
  const rr = Math.min(1, Math.max(-1, detB / 2));
  const phi = Math.acos(rr) / 3;
  // Smallest eigenvalue is q + 2p cos(phi + 4 pi / 3).
  return q + 2 * p * Math.cos(phi + (2 * Math.PI) / 3);
}

/**
 * Positive-semidefiniteness margin of a 3x3 Hermitian matrix via Sylvester's criterion:
 * min(diagonal entries, leading 2x2 principal minors, det). It is >= 0 iff the matrix is
 * PSD, and unlike the trigonometric eigenvalue formula it stays accurate (~1e-16) for the
 * degenerate boundary states of Omega_3. Exact and fast enough for dense meshes.
 */
export function psdMargin3(m: Matrix): number {
  const d0 = m[0][0].re;
  const d1 = m[1][1].re;
  const d2 = m[2][2].re;
  const m01 = d0 * d1 - (m[0][1].re ** 2 + m[0][1].im ** 2);
  const m02 = d0 * d2 - (m[0][2].re ** 2 + m[0][2].im ** 2);
  const m12 = d1 * d2 - (m[1][2].re ** 2 + m[1][2].im ** 2);
  const det = determinant3(m).re;
  return Math.min(d0, d1, d2, m01, m02, m12, det);
}

function minEigenvalue(rho: Matrix): number {
  return psdMargin3(rho);
}

const PSD_TOL = 1e-13;

export function isValidOmega3Point(
  id: Omega3SectionId,
  point: Vec3,
  slice: Omega3Slice123 = "origin",
): boolean {
  return minEigenvalue(omega3PointDensity(id, point, slice)) >= -1e-9;
}

/**
 * Exact boundary radius along a unit direction u: largest r >= 0 with rho(r u) PSD,
 * found by bisection on the minimum eigenvalue (accurate to ~1e-12).
 */
export function omega3BoundaryRadius(
  id: Omega3SectionId,
  direction: Vec3,
  slice: Omega3Slice123 = "origin",
): number {
  const len = Math.hypot(direction[0], direction[1], direction[2]);
  if (!(len > 0)) return 0;
  const u: Vec3 = [direction[0] / len, direction[1] / len, direction[2] / len];
  const valid = (r: number): boolean =>
    minEigenvalue(omega3PointDensity(id, [u[0] * r, u[1] * r, u[2] * r], slice)) >= -PSD_TOL;
  if (!valid(0)) return 0;
  let lo = 0;
  let hi = 1.5;
  if (valid(hi)) return hi;
  for (let iter = 0; iter < 60; iter++) {
    const mid = (lo + hi) / 2;
    if (valid(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

export interface Omega3Projection {
  readonly projected: Vec3;
  /** Norm of the Bloch components orthogonal to the slice (incl. the slice offset along n_8). */
  readonly residualNorm: number;
  /** True when the full 8D vector lies in the slice (residual ~ 0). */
  readonly inSlice: boolean;
}

export function omega3Projection(
  rho: Matrix,
  id: Omega3SectionId,
  slice: Omega3Slice123 = "origin",
): Omega3Projection {
  const n = blochVectorFromDensity(rho).components;
  const section = omega3Section(id);
  const projected: Vec3 = [
    n[section.axes[0] - 1],
    n[section.axes[1] - 1],
    n[section.axes[2] - 1],
  ];
  const offset = omega3SliceOffset(id, slice);
  let residual = 0;
  for (let k = 0; k < 8; k++) {
    if (section.axes.includes(k + 1)) continue;
    const value = k === 7 ? n[k] - offset : n[k];
    residual += value * value;
  }
  const residualNorm = Math.sqrt(residual);
  return { projected, residualNorm, inSlice: residualNorm < 1e-9 };
}

// ---------------------------------------------------------------------------
// Model C: Kurzynski et al. (2016) polarization vector and metric ellipsoid
// ---------------------------------------------------------------------------

const S2 = Math.SQRT1_2;

/**
 * Columns are the Cartesian spin-1 basis vectors |x>, |y>, |z> expressed in
 * {|+1>, |0>, |-1>}: |x> = (|-1> - |+1>)/sqrt2, |y> = i(|+1> + |-1>)/sqrt2, |z> = |0>.
 */
export const SPIN1_CARTESIAN_BASIS: Matrix = [
  [c(-S2), c(0, S2), C_ZERO],
  [C_ZERO, C_ZERO, c(1)],
  [c(S2), c(0, S2), C_ZERO],
];

/** rho_cart = U^dagger rho U. */
export function toCartesianBasis(rho: Matrix): Matrix {
  assert3(rho, "toCartesianBasis");
  return matMul(dagger(SPIN1_CARTESIAN_BASIS), matMul(rho, SPIN1_CARTESIAN_BASIS));
}

function det3c(m: Matrix): Complex {
  const term = (a: Complex, b: Complex, cc: Complex, d: Complex): Complex =>
    cMul(a, { re: b.re * cc.re - b.im * cc.im - (d.re * 0), im: b.re * cc.im + b.im * cc.re });
  void term;
  const minor = (r1: number, r2: number, c1: number, c2: number): Complex => {
    const p = cMul(m[r1][c1], m[r2][c2]);
    const q = cMul(m[r1][c2], m[r2][c1]);
    return { re: p.re - q.re, im: p.im - q.im };
  };
  const t0 = cMul(m[0][0], minor(1, 2, 1, 2));
  const t1 = cMul(m[0][1], minor(1, 2, 0, 2));
  const t2 = cMul(m[0][2], minor(1, 2, 0, 1));
  return { re: t0.re - t1.re + t2.re, im: t0.im - t1.im + t2.im };
}

export function determinant3(m: Matrix): Complex {
  return det3c(m);
}

function detReal3(m: readonly (readonly number[])[]): number {
  return (
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  );
}

export interface KurzynskiModel {
  /** Cartesian-basis density matrix. */
  readonly cartesian: Matrix;
  /** R = Re(rho_cart), real symmetric, positive semidefinite, trace 1. */
  readonly rMatrix: readonly (readonly number[])[];
  /** Polarization vector a = <S>, ||a|| <= 1. */
  readonly a: Vec3;
  /** Eigenvalues of R, descending. */
  readonly rEigenvalues: readonly [number, number, number];
  /** Eigenvectors of R (columns), paired with rEigenvalues. */
  readonly rEigenvectors: readonly [Vec3, Vec3, Vec3];
  /** Semi-principal axes s_m = 2 sqrt(r_j r_k) along rEigenvectors[m]. */
  readonly semiAxes: readonly [number, number, number];
  readonly detR: number;
  readonly detCartesian: number;
  /** a^T R a. */
  readonly quadratic: number;
  /** 4 det(R). */
  readonly bound: number;
  /** quadratic / bound when det(R) > 1e-10, else null (degenerate). */
  readonly ratio: number | null;
  /** Number of eigenvalues of R above 1e-9. */
  readonly rank: number;
  readonly degenerate: boolean;
}

export function computeKurzynskiModel(rho: Matrix): KurzynskiModel {
  assert3(rho, "computeKurzynskiModel");
  const cartesian = toCartesianBasis(rho);
  const rMatrix: number[][] = cartesian.map((row) => row.map((value) => value.re));
  // rho_cart = R + (i/2) sum eps_ijk a_k  =>  Im(rho_xy) = a_z / 2, etc.
  // The chosen Cartesian basis yields a = -<S>; flip the sign so a = <S>.
  const a: Vec3 = [
    -2 * cartesian[1][2].im,
    -2 * cartesian[2][0].im,
    -2 * cartesian[0][1].im,
  ];
  const eig = symmetricEigen3(rMatrix);
  const [r1, r2, r3] = eig.values;
  const safe = (value: number): number => Math.max(0, value);
  const semiAxes: [number, number, number] = [
    2 * Math.sqrt(safe(r2) * safe(r3)),
    2 * Math.sqrt(safe(r1) * safe(r3)),
    2 * Math.sqrt(safe(r1) * safe(r2)),
  ];
  const detR = detReal3(rMatrix);
  const Ra: Vec3 = [
    rMatrix[0][0] * a[0] + rMatrix[0][1] * a[1] + rMatrix[0][2] * a[2],
    rMatrix[1][0] * a[0] + rMatrix[1][1] * a[1] + rMatrix[1][2] * a[2],
    rMatrix[2][0] * a[0] + rMatrix[2][1] * a[1] + rMatrix[2][2] * a[2],
  ];
  const quadratic = a[0] * Ra[0] + a[1] * Ra[1] + a[2] * Ra[2];
  const bound = 4 * detR;
  const rank = eig.values.filter((value) => value > 1e-9).length;
  return {
    cartesian,
    rMatrix,
    a,
    rEigenvalues: eig.values,
    rEigenvectors: eig.vectors,
    semiAxes,
    detR,
    detCartesian: det3c(cartesian).re,
    quadratic,
    bound,
    ratio: detR > 1e-10 ? quadratic / bound : null,
    rank,
    degenerate: detR <= 1e-10,
  };
}

/** Spin-1 operators in {|+1>, |0>, |-1>} (hbar = 1). */
export const SPIN1_OPERATORS: { readonly x: Matrix; readonly y: Matrix; readonly z: Matrix } = {
  x: [
    [C_ZERO, c(S2), C_ZERO],
    [c(S2), C_ZERO, c(S2)],
    [C_ZERO, c(S2), C_ZERO],
  ],
  y: [
    [C_ZERO, c(0, -S2), C_ZERO],
    [c(0, S2), C_ZERO, c(0, -S2)],
    [C_ZERO, c(0, S2), C_ZERO],
  ],
  z: [
    [c(1), C_ZERO, C_ZERO],
    [C_ZERO, C_ZERO, C_ZERO],
    [C_ZERO, C_ZERO, c(-1)],
  ],
};

export function spinExpectation(rho: Matrix): Vec3 {
  assert3(rho, "spinExpectation");
  return [
    trace(matMul(rho, SPIN1_OPERATORS.x)).re,
    trace(matMul(rho, SPIN1_OPERATORS.y)).re,
    trace(matMul(rho, SPIN1_OPERATORS.z)).re,
  ];
}

/** Convenience: density matrix of a state vector. */
export function densityOf(psi: Vector): Matrix {
  return densityMatrix(psi);
}
