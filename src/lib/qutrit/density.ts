// Density-matrix operations for 1, 2, or 3 qutrits (3x3, 9x9, 27x27).

import {
  C_ONE,
  C_ZERO,
  cAbs,
  cAdd,
  cConj,
  cMul,
  cSub,
  dagger,
  identity,
  kron,
  matMul,
  trace,
  type Complex,
  type Matrix,
  type Vector,
} from "./complex.ts";
import {
  densityMatrix,
  dimForNumQutrits,
  purity,
  type NumQutrits,
  type QutritIndex,
} from "./state.ts";
export { purity } from "./state.ts";

/** Build density matrix rho = |psi><psi| from statevector psi. */
export function fromStatevector(psi: Vector): Matrix {
  return densityMatrix(psi);
}

/** Evolve density matrix under unitary transformation: rho -> U rho U†. */
export function evolveUnitary(rho: Matrix, U: Matrix): Matrix {
  if (rho.length !== U.length) {
    throw new Error(
      `evolveUnitary: dimension mismatch rho (${rho.length}x${rho.length}) vs U (${U.length}x${U.length})`,
    );
  }
  return matMul(U, matMul(rho, dagger(U)));
}

/**
 * Evolve rho by a 9x9 two-qutrit unitary acting on the selected (control, target)
 * qutrit pair in 2- or 3-qutrit space, using base-3 stride indexing.
 */
export function applyTwoQutritUnitaryToDensity(
  rho: Matrix,
  gate: Matrix,
  control: QutritIndex,
  target: QutritIndex,
  numQutrits: 2 | 3,
): Matrix {
  const dim = dimForNumQutrits(numQutrits);
  if (rho.length !== dim) {
    throw new Error(
      `applyTwoQutritUnitaryToDensity: expected ${dim}x${dim} density matrix, got ${rho.length}x${rho.length}`,
    );
  }
  if (gate.length !== 9 || gate.some((row) => row.length !== 9)) {
    throw new Error(
      `applyTwoQutritUnitaryToDensity: expected 9x9 gate, got ${gate.length}x${gate.length}`,
    );
  }
  if (
    !Number.isInteger(control) ||
    !Number.isInteger(target) ||
    control < 0 ||
    control >= numQutrits ||
    target < 0 ||
    target >= numQutrits ||
    control === target
  ) {
    throw new Error(
      `applyTwoQutritUnitaryToDensity: invalid control=${control}, target=${target} for ${numQutrits} qutrit(s)`,
    );
  }
  const controlStride = 3 ** (numQutrits - 1 - control);
  const targetStride = 3 ** (numQutrits - 1 - target);
  const offsets: number[] = [];
  for (let pair = 0; pair < 9; pair++) {
    offsets.push(Math.floor(pair / 3) * controlStride + (pair % 3) * targetStride);
  }
  const controlDigit = (index: number): number => Math.floor(index / controlStride) % 3;
  const targetDigit = (index: number): number => Math.floor(index / targetStride) % 3;
  const pairBase = (index: number): number =>
    index - controlDigit(index) * controlStride - targetDigit(index) * targetStride;

  const left: Complex[][] = Array.from({ length: dim }, () =>
    Array.from({ length: dim }, () => C_ZERO),
  );
  for (let i = 0; i < dim; i++) {
    const outPair = controlDigit(i) * 3 + targetDigit(i);
    const base = pairBase(i);
    for (let j = 0; j < dim; j++) {
      let sum = C_ZERO;
      for (let inPair = 0; inPair < 9; inPair++) {
        sum = cAdd(
          sum,
          cMul(gate[outPair][inPair], rho[offsets[inPair] + base][j]),
        );
      }
      left[i][j] = sum;
    }
  }

  const out: Complex[][] = Array.from({ length: dim }, () =>
    Array.from({ length: dim }, () => C_ZERO),
  );
  for (let i = 0; i < dim; i++) {
    for (let j = 0; j < dim; j++) {
      const outPair = controlDigit(j) * 3 + targetDigit(j);
      const base = pairBase(j);
      let sum = C_ZERO;
      for (let inPair = 0; inPair < 9; inPair++) {
        sum = cAdd(
          sum,
          cMul(left[i][offsets[inPair] + base], cConj(gate[outPair][inPair])),
        );
      }
      out[i][j] = sum;
    }
  }
  return out;
}

/**
 * Validate density matrix: square dimension (3, 9, or 27), Hermitian, Tr(rho) ≈ 1,
 * and diagonal elements >= -tol.
 */
export function isValidDensityMatrix(rho: Matrix, tol = 1e-6): boolean {
  const dim = rho.length;
  if (dim !== 3 && dim !== 9 && dim !== 27) return false;
  for (let i = 0; i < dim; i++) {
    if (rho[i].length !== dim) return false;
  }

  // Trace check
  const tr = trace(rho);
  if (cAbs(cSub(tr, C_ONE)) > tol) return false;

  // Hermiticity & diagonal check
  for (let i = 0; i < dim; i++) {
    const diag = rho[i][i];
    if (Math.abs(diag.im) > tol || diag.re < -tol) return false;
    for (let j = 0; j < dim; j++) {
      const diff = cSub(rho[i][j], cConj(rho[j][i]));
      if (cAbs(diff) > tol) return false;
    }
  }

  return true;
}

/**
 * Embed a 3x3 operator on target qutrit into n-qutrit space via Kronecker product,
 * matching index convention |a,b,c> = 9*a + 3*b + c (q0 most significant).
 * An operator already sized 3^n is returned unchanged.
 */
export function embedOperator(
  op: Matrix,
  target: QutritIndex = 0,
  numQutrits: NumQutrits = 1,
): Matrix {
  if (numQutrits === 1) {
    if (target !== 0) {
      throw new Error(`embedOperator: single-qutrit target must be 0, got ${target}`);
    }
    return op;
  }
  const dim = dimForNumQutrits(numQutrits);
  if (!Number.isInteger(target) || target < 0 || target >= numQutrits) {
    throw new Error(
      `embedOperator: target must be in 0..${numQutrits - 1} for ${numQutrits} qutrit(s), got ${target}`,
    );
  }
  if (op.length === dim) return op;
  if (op.length !== 3) {
    throw new Error(`embedOperator: expected 3x3 or ${dim}x${dim} operator, got ${op.length}x${op.length}`);
  }
  const left = kron(identity(3 ** target), op);
  return kron(left, identity(3 ** (numQutrits - 1 - target)));
}

/** Partial trace over qutrit A (0), returning 3x3 reduced density matrix for qutrit B (1). */
export function partialTraceDensityA(rho: Matrix): Matrix {
  if (rho.length !== 9) {
    throw new Error(`partialTraceDensityA: expected 9x9 density matrix, got ${rho.length}x${rho.length}`);
  }
  const out: Complex[][] = [];
  for (let i = 0; i < 3; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < 3; j++) {
      let re = 0;
      let im = 0;
      for (let a = 0; a < 3; a++) {
        const elem = rho[3 * a + i][3 * a + j];
        re += elem.re;
        im += elem.im;
      }
      row.push({ re, im });
    }
    out.push(row);
  }
  return out;
}

/** Partial trace over qutrit B (1), returning 3x3 reduced density matrix for qutrit A (0). */
export function partialTraceDensityB(rho: Matrix): Matrix {
  if (rho.length !== 9) {
    throw new Error(`partialTraceDensityB: expected 9x9 density matrix, got ${rho.length}x${rho.length}`);
  }
  const out: Complex[][] = [];
  for (let i = 0; i < 3; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < 3; j++) {
      let re = 0;
      let im = 0;
      for (let b = 0; b < 3; b++) {
        const elem = rho[3 * i + b][3 * j + b];
        re += elem.re;
        im += elem.im;
      }
      row.push({ re, im });
    }
    out.push(row);
  }
  return out;
}
