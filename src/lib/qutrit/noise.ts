// Kraus noise channels for qutrits: depolarizing, dephasing, and amplitude damping.

import {
  C_ONE,
  C_ZERO,
  c,
  cMul,
  cScale,
  matMul,
  type Complex,
  type Matrix,
} from "./complex.ts";
import { I3, X3, Z3 } from "./gates.ts";
import { dimForNumQutrits, type NumQutrits, type QutritIndex } from "./state.ts";

export type NoiseChannel =
  | "none"
  | "depolarizing"
  | "dephasing"
  | "amplitude-damping";

function validateP(p: number): number {
  if (typeof p !== "number" || Number.isNaN(p) || p < 0 || p > 1) {
    throw new RangeError(`Noise parameter p must be in range [0, 1], got ${p}`);
  }
  return p;
}

/**
 * 3x3 Depolarizing channel (d=3): rho -> (1-p) rho + p I/3.
 * Implemented via 9 Weyl-Heisenberg operators X^a Z^b:
 * K_00 = sqrt(1 - 8p/9) I, K_ab = sqrt(p/9) X^a Z^b for (a,b) ≠ (0,0).
 * At p = 1, this maps any state to the maximally mixed state I/3.
 */
export function krausDepolarizing(p: number): readonly Matrix[] {
  const validP = validateP(p);
  const kraus: Matrix[] = [];

  const x0 = I3;
  const x1 = X3;
  const x2 = matMul(X3, X3);

  const z0 = I3;
  const z1 = Z3;
  const z2 = matMul(Z3, Z3);

  const xPow = [x0, x1, x2];
  const zPow = [z0, z1, z2];

  const w00Scale = Math.sqrt(Math.max(0, 1 - (8 * validP) / 9));
  const wabScale = Math.sqrt(validP / 9);

  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 3; b++) {
      const op = matMul(xPow[a], zPow[b]);
      const scale = a === 0 && b === 0 ? w00Scale : wabScale;
      kraus.push(op.map((row) => row.map((val) => cScale(val, scale))));
    }
  }

  return kraus;
}

/**
 * Generalized phase damping (dephasing) channel:
 * Off-diagonal elements rho_ij -> rho_ij * (1-p) for i ≠ j, diagonal unchanged.
 * Kraus operators: K0 = sqrt(1-p) I, K_k = sqrt(p) |k><k| for k = 0, 1, 2.
 */
export function krausDephasing(p: number): readonly Matrix[] {
  const validP = validateP(p);
  const k0Scale = Math.sqrt(1 - validP);
  const kScale = Math.sqrt(validP);

  const k0 = I3.map((row) => row.map((val) => cScale(val, k0Scale)));

  const k1: Complex[][] = [
    [c(kScale), C_ZERO, C_ZERO],
    [C_ZERO, C_ZERO, C_ZERO],
    [C_ZERO, C_ZERO, C_ZERO],
  ];
  const k2: Complex[][] = [
    [C_ZERO, C_ZERO, C_ZERO],
    [C_ZERO, c(kScale), C_ZERO],
    [C_ZERO, C_ZERO, C_ZERO],
  ];
  const k3: Complex[][] = [
    [C_ZERO, C_ZERO, C_ZERO],
    [C_ZERO, C_ZERO, C_ZERO],
    [C_ZERO, C_ZERO, c(kScale)],
  ];

  return [k0, k1, k2, k3];
}

/**
 * Amplitude damping channel (ladder decay |2> -> |1> -> |0> with rate p for each adjacent transition):
 * Kraus operators:
 * K1 = sqrt(p) |0><1|, K2 = sqrt(p) |1><2|, K0 = diag(1, sqrt(1-p), sqrt(1-p)).
 * Satisfies Σ K† K = I.
 */
export function krausAmplitudeDamping(p: number): readonly Matrix[] {
  const validP = validateP(p);
  const sqrtP = Math.sqrt(validP);
  const sqrt1P = Math.sqrt(1 - validP);

  const k0: Complex[][] = [
    [C_ONE, C_ZERO, C_ZERO],
    [C_ZERO, c(sqrt1P), C_ZERO],
    [C_ZERO, C_ZERO, c(sqrt1P)],
  ];

  const k1: Complex[][] = [
    [C_ZERO, c(sqrtP), C_ZERO],
    [C_ZERO, C_ZERO, C_ZERO],
    [C_ZERO, C_ZERO, C_ZERO],
  ];

  const k2: Complex[][] = [
    [C_ZERO, C_ZERO, C_ZERO],
    [C_ZERO, C_ZERO, c(sqrtP)],
    [C_ZERO, C_ZERO, C_ZERO],
  ];

  return [k0, k1, k2];
}

/** Get Kraus operators for specified channel and noise probability p. */
export function krausFor(channel: NoiseChannel, p: number): readonly Matrix[] {
  validateP(p);
  switch (channel) {
    case "none":
      return [I3];
    case "depolarizing":
      return krausDepolarizing(p);
    case "dephasing":
      return krausDephasing(p);
    case "amplitude-damping":
      return krausAmplitudeDamping(p);
  }
}

/**
 * Apply single-qutrit Kraus channel to density matrix rho: Σ K rho K†,
 * acting on target qutrit in 1, 2, or 3 qutrit mode via base-3 stride indices.
 */
export function applyChannel(
  rho: Matrix,
  kraus: readonly Matrix[],
  target: QutritIndex = 0,
  numQutrits: NumQutrits = 1,
): Matrix {
  const dim = dimForNumQutrits(numQutrits);
  if (rho.length !== dim) {
    throw new Error(
      `applyChannel: expected ${dim}x${dim} density matrix for ${numQutrits} qutrit(s), got ${rho.length}x${rho.length}`,
    );
  }
  for (let i = 0; i < dim; i++) {
    if (rho[i].length !== dim) {
      throw new Error(`applyChannel: density matrix must be ${dim}x${dim}`);
    }
  }
  if (!Number.isInteger(target) || target < 0 || target >= numQutrits) {
    throw new Error(
      `applyChannel: target must be in 0..${numQutrits - 1} for ${numQutrits} qutrit(s), got ${target}`,
    );
  }
  for (const k of kraus) {
    if (k.length !== 3 || k.some((row) => row.length !== 3)) {
      throw new Error(`applyChannel: expected a 3x3 Kraus operator, got ${k.length}x${k.length}`);
    }
  }

  const stride = 3 ** (numQutrits - 1 - target);
  const outRe: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
  const outIm: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));

  for (const k of kraus) {
    const conjRe: number[][] = [];
    const conjIm: number[][] = [];
    for (let i = 0; i < 3; i++) {
      conjRe.push([0, 0, 0]);
      conjIm.push([0, 0, 0]);
      for (let j = 0; j < 3; j++) {
        conjRe[i][j] = k[i][j].re;
        conjIm[i][j] = -k[i][j].im;
      }
    }
    const midRe: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
    const midIm: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));

    for (let i = 0; i < dim; i++) {
      const digitI = Math.floor(i / stride) % 3;
      const baseI = i - digitI * stride;
      for (let j = 0; j < dim; j++) {
        let re = 0;
        let im = 0;
        for (let a = 0; a < 3; a++) {
          const kk = k[digitI][a];
          const val = rho[baseI + a * stride][j];
          re += kk.re * val.re - kk.im * val.im;
          im += kk.re * val.im + kk.im * val.re;
        }
        midRe[i][j] = re;
        midIm[i][j] = im;
      }
    }

    for (let i = 0; i < dim; i++) {
      for (let j = 0; j < dim; j++) {
        const digitJ = Math.floor(j / stride) % 3;
        const baseJ = j - digitJ * stride;
        let re = 0;
        let im = 0;
        for (let b = 0; b < 3; b++) {
          const kkRe = conjRe[digitJ][b];
          const kkIm = conjIm[digitJ][b];
          const idx = baseJ + b * stride;
          const valRe = midRe[i][idx];
          const valIm = midIm[i][idx];
          re += valRe * kkRe - valIm * kkIm;
          im += valRe * kkIm + valIm * kkRe;
        }
        outRe[i][j] += re;
        outIm[i][j] += im;
      }
    }
  }

  const out: Complex[][] = [];
  for (let i = 0; i < dim; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < dim; j++) row.push(c(outRe[i][j], outIm[i][j]));
    out.push(row);
  }
  return out;
}
