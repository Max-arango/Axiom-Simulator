// Qutrit state vectors, density matrices, partial traces, entropy and the
// Gell-Mann (SU(3)) Bloch representation.
//
// Basis: one qutrit is C^3 with |0>,|1>,|2>. Two qutrits are C^9 ordered as
// |a,b> -> index 3a + b, so qutrit A is the most significant factor.

import {
  C_ONE,
  C_ZERO,
  OMEGA,
  OMEGA_CONJ,
  c,
  cAbs,
  cAbs2,
  cAdd,
  cArg,
  cConj,
  cExpI,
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

export type NumQutrits = 1 | 2 | 3;
export type QutritIndex = 0 | 1 | 2;
export type QutritInitialState = "0" | "1" | "2" | "+" | "w" | "w2" | "0+1";

const QUTRIT_DIMS: readonly number[] = [0, 3, 9, 27];

export function dimForNumQutrits(numQutrits: NumQutrits): number {
  if (numQutrits !== 1 && numQutrits !== 2 && numQutrits !== 3) {
    throw new Error(`dimForNumQutrits: numQutrits must be 1, 2, or 3, got ${numQutrits}`);
  }
  return QUTRIT_DIMS[numQutrits];
}

export function numQutritsForDim(dim: number): NumQutrits {
  if (dim === 3) return 1;
  if (dim === 9) return 2;
  if (dim === 27) return 3;
  throw new Error(`numQutritsForDim: dimension must be 3, 9, or 27, got ${dim}`);
}

export function basisState(k: number, numQutrits: NumQutrits): Vector {
  const dim = dimForNumQutrits(numQutrits);
  if (!Number.isInteger(k) || k < 0 || k >= dim) {
    throw new Error(`basisState: index ${k} out of range for ${numQutrits} qutrit(s)`);
  }
  const state: Complex[] = [];
  for (let i = 0; i < dim; i++) state.push(i === k ? C_ONE : C_ZERO);
  return state;
}

const INV_SQRT2 = 1 / Math.sqrt(2);
const INV_SQRT3 = 1 / Math.sqrt(3);

export function singleQutritInitialVector(s: QutritInitialState): Vector {
  switch (s) {
    case "0":
      return [C_ONE, C_ZERO, C_ZERO];
    case "1":
      return [C_ZERO, C_ONE, C_ZERO];
    case "2":
      return [C_ZERO, C_ZERO, C_ONE];
    case "+":
      return [c(INV_SQRT3), c(INV_SQRT3), c(INV_SQRT3)];
    case "w":
      return [c(INV_SQRT3), cScale(OMEGA, INV_SQRT3), cScale(OMEGA_CONJ, INV_SQRT3)];
    case "w2":
      return [c(INV_SQRT3), cScale(OMEGA_CONJ, INV_SQRT3), cScale(OMEGA, INV_SQRT3)];
    case "0+1":
      return [c(INV_SQRT2), c(INV_SQRT2), C_ZERO];
    default:
      throw new Error(`singleQutritInitialVector: unknown initial state "${String(s)}"`);
  }
}

export function productState(initials: readonly QutritInitialState[]): Vector {
  if (initials.length < 1 || initials.length > 3) {
    throw new Error(`productState: expected 1 to 3 initial states, got ${initials.length}`);
  }
  let state: Vector = [C_ONE];
  for (const initial of initials) {
    const factor = singleQutritInitialVector(initial);
    const next: Complex[] = [];
    for (const a of state) {
      for (const b of factor) next.push(cMul(a, b));
    }
    state = next;
  }
  return state;
}

export function qutritDigits(k: number, numQutrits: NumQutrits): number[] {
  const dim = dimForNumQutrits(numQutrits);
  if (!Number.isInteger(k) || k < 0 || k >= dim) {
    throw new Error(`qutritDigits: index ${k} out of range for ${numQutrits} qutrit(s)`);
  }
  const digits: number[] = [];
  for (let pos = 0; pos < numQutrits; pos++) {
    const stride = 3 ** (numQutrits - 1 - pos);
    digits.push(Math.floor(k / stride) % 3);
  }
  return digits;
}

export function formatKet(k: number, numQutrits: NumQutrits): string {
  return `|${qutritDigits(k, numQutrits).join("")}⟩`;
}

export function stateNorm2(state: Vector): number {
  let sum = 0;
  for (const amplitude of state) sum += cAbs2(amplitude);
  return sum;
}

export function normalizeState(state: Vector): Vector {
  const norm2 = stateNorm2(state);
  if (norm2 === 0) throw new Error("normalizeState: cannot normalize the zero vector");
  const factor = 1 / Math.sqrt(norm2);
  return state.map((amplitude) => cScale(amplitude, factor));
}

export function isNormalized(state: Vector, tol = 1e-12): boolean {
  return Math.abs(stateNorm2(state) - 1) <= tol;
}

export function probabilities(state: Vector): number[] {
  return state.map((amplitude) => cAbs2(amplitude));
}

export function densityMatrix(state: Vector): Matrix {
  const dim = state.length;
  const rho: Complex[][] = [];
  for (let i = 0; i < dim; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < dim; j++) row.push(cMul(state[i], cConj(state[j])));
    rho.push(row);
  }
  return rho;
}

function assertTwoQutrit(state: Vector, name: string): void {
  if (state.length !== 9) {
    throw new Error(`${name}: expected a 2-qutrit state of length 9, got ${state.length}`);
  }
}

export function partialTraceB(state2: Vector): Matrix {
  assertTwoQutrit(state2, "partialTraceB");
  const rho: Complex[][] = [];
  for (let i = 0; i < 3; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < 3; j++) {
      let sum = C_ZERO;
      for (let b = 0; b < 3; b++) {
        sum = cAdd(sum, cMul(state2[3 * i + b], cConj(state2[3 * j + b])));
      }
      row.push(sum);
    }
    rho.push(row);
  }
  return rho;
}

export function partialTraceA(state2: Vector): Matrix {
  assertTwoQutrit(state2, "partialTraceA");
  const rho: Complex[][] = [];
  for (let i = 0; i < 3; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < 3; j++) {
      let sum = C_ZERO;
      for (let a = 0; a < 3; a++) {
        sum = cAdd(sum, cMul(state2[3 * a + i], cConj(state2[3 * a + j])));
      }
      row.push(sum);
    }
    rho.push(row);
  }
  return rho;
}

export function partialTraceSingle(
  state: Vector,
  numQutrits: NumQutrits,
  keep: QutritIndex,
): Matrix {
  const dim = dimForNumQutrits(numQutrits);
  if (state.length !== dim) {
    throw new Error(
      `partialTraceSingle: expected a ${numQutrits}-qutrit state of length ${dim}, got ${state.length}`,
    );
  }
  if (!Number.isInteger(keep) || keep < 0 || keep >= numQutrits) {
    throw new Error(
      `partialTraceSingle: keep must be in 0..${numQutrits - 1}, got ${keep}`,
    );
  }
  const stride = 3 ** (numQutrits - 1 - keep);
  const blockSize = stride * 3;
  const rho: Complex[][] = [];
  for (let i = 0; i < 3; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < 3; j++) {
      let sum = C_ZERO;
      for (let block = 0; block < dim; block += blockSize) {
        for (let offset = 0; offset < stride; offset++) {
          const base = block + offset;
          const ampI = state[base + i * stride];
          const ampJ = state[base + j * stride];
          sum = cAdd(sum, cMul(ampI, cConj(ampJ)));
        }
      }
      row.push(sum);
    }
    rho.push(row);
  }
  return rho;
}

export function purity(rho: Matrix): number {
  const dim = rho.length;
  const squared = matMul(rho, rho);
  const value = trace(squared).re;
  const lower = 1 / dim;
  return Math.min(1, Math.max(lower, value));
}

function assertSquare(matrix: Matrix, name: string): number {
  const n = matrix.length;
  for (let i = 0; i < n; i++) {
    if (matrix[i].length !== n) throw new Error(`${name}: matrix must be square`);
  }
  return n;
}

function maxOffDiagonal(matrix: Matrix): number {
  let max = 0;
  for (let p = 0; p < matrix.length; p++) {
    for (let q = p + 1; q < matrix.length; q++) {
      const value = cAbs(matrix[p][q]);
      if (value > max) max = value;
    }
  }
  return max;
}

export function hermitianEigenvalues(matrix: Matrix): number[] {
  const n = assertSquare(matrix, "hermitianEigenvalues");
  let work: Matrix = matrix.map((row) => row.map((value) => c(value.re, value.im)));

  for (let sweep = 0; sweep < 100; sweep++) {
    if (maxOffDiagonal(work) < 1e-15) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const offDiagonal = work[p][q];
        const magnitude = cAbs(offDiagonal);
        if (magnitude < 1e-300) continue;

        const app = work[p][p].re;
        const aqq = work[q][q].re;
        const tau = (aqq - app) / (2 * magnitude);
        const t = tau >= 0 ? tau - Math.sqrt(tau * tau + 1) : tau + Math.sqrt(tau * tau + 1);
        const cos = 1 / Math.sqrt(1 + t * t);
        const sin = t * cos;
        const phi = cArg(offDiagonal);

        const rotation: Complex[][] = identity(n).map((row) => row.map((value) => value));
        rotation[p][p] = c(cos);
        rotation[q][q] = c(cos);
        rotation[p][q] = cScale(cExpI(phi), -sin);
        rotation[q][p] = cScale(cExpI(-phi), sin);

        work = matMul(dagger(rotation), matMul(work, rotation));
      }
    }
  }

  const eigenvalues: number[] = [];
  for (let i = 0; i < n; i++) eigenvalues.push(work[i][i].re);
  eigenvalues.sort((a, b) => b - a);
  return eigenvalues;
}

export function hermitianEigenvalues3(matrix: Matrix): number[] {
  if (matrix.length !== 3) {
    throw new Error(`hermitianEigenvalues3: expected a 3x3 matrix, got ${matrix.length}x${matrix.length}`);
  }
  return hermitianEigenvalues(matrix);
}

export interface VonNeumannEntropy {
  readonly trits: number;
  readonly bits: number;
  readonly eigenvalues: readonly number[];
}

const LOG2 = Math.log(2);
const LOG3 = Math.log(3);

export function vonNeumannEntropy(rho: Matrix): VonNeumannEntropy {
  const eigenvalues = hermitianEigenvalues(rho);
  let trits = 0;
  let bits = 0;
  for (const raw of eigenvalues) {
    const value = Math.min(1, Math.max(0, raw));
    if (value <= 1e-15) continue;
    trits -= (value * Math.log(value)) / LOG3;
    bits -= (value * Math.log(value)) / LOG2;
  }
  return { trits, bits, eigenvalues };
}

const Z = C_ZERO;
const O = C_ONE;
const IMAG = c(0, 1);
const NEG_IMAG = c(0, -1);
const NEG_ONE = c(-1);
const ONE_OVER_SQRT3 = 1 / Math.sqrt(3);
const TWO_OVER_SQRT3 = 2 / Math.sqrt(3);

export const GELL_MANN: readonly Matrix[] = [
  [
    [Z, O, Z],
    [O, Z, Z],
    [Z, Z, Z],
  ],
  [
    [Z, NEG_IMAG, Z],
    [IMAG, Z, Z],
    [Z, Z, Z],
  ],
  [
    [O, Z, Z],
    [Z, NEG_ONE, Z],
    [Z, Z, Z],
  ],
  [
    [Z, Z, O],
    [Z, Z, Z],
    [O, Z, Z],
  ],
  [
    [Z, Z, NEG_IMAG],
    [Z, Z, Z],
    [IMAG, Z, Z],
  ],
  [
    [Z, Z, Z],
    [Z, Z, O],
    [Z, O, Z],
  ],
  [
    [Z, Z, Z],
    [Z, Z, NEG_IMAG],
    [Z, IMAG, Z],
  ],
  [
    [c(ONE_OVER_SQRT3), Z, Z],
    [Z, c(ONE_OVER_SQRT3), Z],
    [Z, Z, c(-TWO_OVER_SQRT3)],
  ],
];

export interface GellMannBlochVector {
  readonly components: readonly number[];
  readonly norm: number;
}

export function gellMannBlochVector(rho: Matrix): GellMannBlochVector {
  if (rho.length !== 3) {
    throw new Error(`gellMannBlochVector: expected a 3x3 density matrix, got ${rho.length}x${rho.length}`);
  }
  const components = GELL_MANN.map((lambda) => trace(matMul(rho, lambda)).re);
  let sumSquares = 0;
  for (const component of components) sumSquares += component * component;
  return { components, norm: Math.sqrt(sumSquares) };
}
