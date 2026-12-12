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
  matVec,
  type Complex,
  type Matrix,
  type Vector,
} from "./complex.ts";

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

function assertTarget(target: number, name: string): void {
  if (target !== 0 && target !== 1) {
    throw new Error(`${name}: target/control must be 0 or 1, got ${target}`);
  }
}

export function applySingleQutritGate(
  state: Vector,
  gate: Matrix,
  targetQutrit: 0 | 1,
  numQutrits: 1 | 2,
): Vector {
  assertGateDim(gate, 3, "applySingleQutritGate");
  if (numQutrits !== 1 && numQutrits !== 2) {
    throw new Error(`applySingleQutritGate: numQutrits must be 1 or 2, got ${numQutrits}`);
  }
  const dim = numQutrits === 1 ? 3 : 9;
  if (state.length !== dim) {
    throw new Error(`applySingleQutritGate: expected state length ${dim}, got ${state.length}`);
  }
  assertTarget(targetQutrit, "applySingleQutritGate");
  if (numQutrits === 1) {
    if (targetQutrit !== 0) {
      throw new Error("applySingleQutritGate: single-qutrit state only has target 0");
    }
    return matVec(gate, state);
  }

  const out: Complex[] = new Array(dim).fill(C_ZERO);
  for (let a = 0; a < 3; a++) {
    for (let b = 0; b < 3; b++) {
      let sum = C_ZERO;
      for (let level = 0; level < 3; level++) {
        if (targetQutrit === 0) {
          sum = cAdd(sum, cMul(gate[a][level], state[3 * level + b]));
        } else {
          sum = cAdd(sum, cMul(gate[b][level], state[3 * a + level]));
        }
      }
      out[3 * a + b] = sum;
    }
  }
  return out;
}

export function applyTwoQutritGate(
  state: Vector,
  gate: Matrix,
  control: 0 | 1,
  target: 0 | 1,
): Vector {
  assertGateDim(gate, 9, "applyTwoQutritGate");
  if (state.length !== 9) {
    throw new Error(`applyTwoQutritGate: expected a 2-qutrit state of length 9, got ${state.length}`);
  }
  assertTarget(control, "applyTwoQutritGate");
  assertTarget(target, "applyTwoQutritGate");
  if (control === target) {
    throw new Error("applyTwoQutritGate: control and target must be distinct");
  }
  if (control === 0 && target === 1) return matVec(gate, state);

  const swapped = matVec(SWAP3, state);
  return matVec(SWAP3, matVec(gate, swapped));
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
