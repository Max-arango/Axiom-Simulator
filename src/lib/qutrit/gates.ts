// Unitary gates for one and two qutrits, plus application helpers.

import {
  C_ONE,
  C_ZERO,
  c,
  cAdd,
  cExpI,
  cMul,
  cScale,
  dagger,
  frobeniusNorm,
  identity,
  matMul,
  matSub,
  type Complex,
  type Matrix,
  type Vector,
} from "./complex.ts";
import {
  dimForNumQutrits,
  numQutritsForDim,
  type NumQutrits,
  type QutritIndex,
} from "./state.ts";

const INV_SQRT3 = 1 / Math.sqrt(3);

function diagonal(values: readonly Complex[]): Matrix {
  const n = values.length;
  const out: Complex[][] = [];
  for (let i = 0; i < n; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < n; j++) row.push(i === j ? values[i] : C_ZERO);
    out.push(row);
  }
  return out;
}

function permutationMatrix(targets: readonly number[]): Matrix {
  const n = targets.length;
  const seen: boolean[] = new Array(n).fill(false);
  for (const target of targets) {
    if (!Number.isInteger(target) || target < 0 || target >= n || seen[target]) {
      throw new Error("permutationMatrix: targets must be a permutation");
    }
    seen[target] = true;
  }
  const out: Complex[][] = [];
  for (let row = 0; row < n; row++) {
    const values: Complex[] = [];
    for (let col = 0; col < n; col++) values.push(C_ZERO);
    out.push(values);
  }
  for (let col = 0; col < n; col++) out[targets[col]][col] = C_ONE;
  return out;
}

export const I3: Matrix = identity(3);

export const X3: Matrix = permutationMatrix([1, 2, 0]);
export const X3_DAG: Matrix = dagger(X3);

export const Z3: Matrix = diagonal([C_ONE, c(-0.5, Math.sqrt(3) / 2), c(-0.5, -Math.sqrt(3) / 2)]);
export const Z3_DAG: Matrix = dagger(Z3);

export const H3: Matrix = Array.from({ length: 3 }, (_, j) =>
  Array.from({ length: 3 }, (_, k) => cScale(cExpI((2 * Math.PI * j * k) / 3), INV_SQRT3)),
);
export const H3_DAG: Matrix = dagger(H3);

export const SWAP01: Matrix = permutationMatrix([1, 0, 2]);
export const SWAP12: Matrix = permutationMatrix([0, 2, 1]);
export const SWAP02: Matrix = permutationMatrix([2, 1, 0]);

function givens(i: number, j: number, theta: number): Matrix {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const out: Complex[][] = identity(3).map((row) => row.map((value) => value));
  out[i][i] = c(cos);
  out[i][j] = c(-sin);
  out[j][i] = c(sin);
  out[j][j] = c(cos);
  return out;
}

export const R01 = (theta: number): Matrix => givens(0, 1, theta);
export const R12 = (theta: number): Matrix => givens(1, 2, theta);
export const R02 = (theta: number): Matrix => givens(0, 2, theta);

export const P1 = (phi: number): Matrix => diagonal([C_ONE, cExpI(phi), C_ONE]);
export const P2 = (phi: number): Matrix => diagonal([C_ONE, C_ONE, cExpI(phi)]);

const CSUM_TARGETS: readonly number[] = Array.from({ length: 9 }, (_, index) => {
  const a = Math.floor(index / 3);
  const b = index % 3;
  return 3 * a + ((b + a) % 3);
});

export const CSUM: Matrix = permutationMatrix(CSUM_TARGETS);
export const CSUM_DAG: Matrix = dagger(CSUM);

export const CZ3: Matrix = diagonal(
  Array.from({ length: 9 }, (_, index) => {
    const a = Math.floor(index / 3);
    const b = index % 3;
    return cExpI((2 * Math.PI * a * b) / 3);
  }),
);

export const SWAP3: Matrix = permutationMatrix(
  Array.from({ length: 9 }, (_, index) => {
    const a = Math.floor(index / 3);
    const b = index % 3;
    return 3 * b + a;
  }),
);

function assertGateDim(gate: Matrix, dim: number, name: string): void {
  if (gate.length !== dim || gate.some((row) => row.length !== dim)) {
    throw new Error(`${name}: gate must be ${dim}x${dim}`);
  }
}

function assertTargetIndex(
  target: number,
  numQutrits: NumQutrits,
  name: string,
  label = "target",
): void {
  if (!Number.isInteger(target) || target < 0 || target >= numQutrits) {
    throw new Error(
      `${name}: ${label} must be in 0..${numQutrits - 1} for ${numQutrits} qutrit(s), got ${target}`,
    );
  }
}

function digitAt(index: number, stride: number): number {
  return Math.floor(index / stride) % 3;
}

export function applySingleQutritGate(
  state: Vector,
  gate: Matrix,
  targetQutrit: QutritIndex,
  numQutrits: NumQutrits,
): Vector {
  assertGateDim(gate, 3, "applySingleQutritGate");
  const dim = dimForNumQutrits(numQutrits);
  if (state.length !== dim) {
    throw new Error(`applySingleQutritGate: expected state length ${dim}, got ${state.length}`);
  }
  assertTargetIndex(targetQutrit, numQutrits, "applySingleQutritGate");
  if (numQutrits === 1) {
    const out: Complex[] = new Array(dim).fill(C_ZERO);
    for (let i = 0; i < 3; i++) {
      let sum = C_ZERO;
      for (let level = 0; level < 3; level++) {
        sum = cAdd(sum, cMul(gate[i][level], state[level]));
      }
      out[i] = sum;
    }
    return out;
  }

  const stride = 3 ** (numQutrits - 1 - targetQutrit);
  const blockSize = stride * 3;
  const out: Complex[] = new Array(dim).fill(C_ZERO);
  for (let block = 0; block < dim; block += blockSize) {
    for (let offset = 0; offset < stride; offset++) {
      const base = block + offset;
      for (let outLevel = 0; outLevel < 3; outLevel++) {
        let sum = C_ZERO;
        for (let inLevel = 0; inLevel < 3; inLevel++) {
          sum = cAdd(
            sum,
            cMul(gate[outLevel][inLevel], state[base + inLevel * stride]),
          );
        }
        out[base + outLevel * stride] = sum;
      }
    }
  }
  return out;
}

function pairOffset(pairIndex: number, controlStride: number, targetStride: number): number {
  const c = Math.floor(pairIndex / 3);
  const t = pairIndex % 3;
  return c * controlStride + t * targetStride;
}

export function applyTwoQutritGate(
  state: Vector,
  gate: Matrix,
  control: QutritIndex,
  target: QutritIndex,
  numQutrits?: 2 | 3,
): Vector {
  assertGateDim(gate, 9, "applyTwoQutritGate");
  const n: NumQutrits = numQutrits ?? numQutritsForDim(state.length);
  if (n !== 2 && n !== 3) {
    throw new Error(`applyTwoQutritGate: numQutrits must be 2 or 3, got ${n}`);
  }
  const dim = dimForNumQutrits(n);
  if (state.length !== dim) {
    throw new Error(
      `applyTwoQutritGate: expected state length ${dim}, got ${state.length}`,
    );
  }
  assertTargetIndex(control, n, "applyTwoQutritGate", "control");
  assertTargetIndex(target, n, "applyTwoQutritGate", "target");
  if (control === target) {
    throw new Error("applyTwoQutritGate: control and target must be distinct");
  }

  const controlStride = 3 ** (n - 1 - control);
  const targetStride = 3 ** (n - 1 - target);
  const offsets: number[] = [];
  for (let pair = 0; pair < 9; pair++) {
    offsets.push(pairOffset(pair, controlStride, targetStride));
  }
  const out: Complex[] = new Array(dim).fill(C_ZERO);
  for (let index = 0; index < dim; index++) {
    if (
      digitAt(index, controlStride) !== 0 ||
      digitAt(index, targetStride) !== 0
    ) {
      continue;
    }
    const base = index;
    for (let outPair = 0; outPair < 9; outPair++) {
      let sum = C_ZERO;
      for (let inPair = 0; inPair < 9; inPair++) {
        sum = cAdd(sum, cMul(gate[outPair][inPair], state[base + offsets[inPair]]));
      }
      out[base + offsets[outPair]] = sum;
    }
  }
  return out;
}

export interface UnitarityCheck {
  readonly unitary: boolean;
  readonly error: number;
}

export function verifyUnitarity(gate: Matrix, tol = 1e-11): UnitarityCheck {
  if (gate.length === 0) throw new Error("verifyUnitarity: empty matrix");
  assertGateDim(gate, gate.length, "verifyUnitarity");
  const product = matMul(dagger(gate), gate);
  const error = frobeniusNorm(matSub(product, identity(gate.length)));
  return { unitary: error <= tol, error };
}
