// Density-matrix operations for 1 qutrit (3x3) and 2 qutrits (9x9).

import {
  C_ONE,
  cAbs,
  cConj,
  cSub,
  dagger,
  kron,
  matMul,
  trace,
  type Complex,
  type Matrix,
  type Vector,
} from "./complex.ts";
import { I3 } from "./gates.ts";
import { densityMatrix, purity } from "./state.ts";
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
 * Validate density matrix: square dimension (3 or 9), Hermitian, Tr(rho) ≈ 1,
 * and diagonal elements >= -tol.
 */
export function isValidDensityMatrix(rho: Matrix, tol = 1e-6): boolean {
  const dim = rho.length;
  if (dim !== 3 && dim !== 9) return false;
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
 * Embed single-qutrit operator on target qutrit into 2-qutrit space (9x9) via Kronecker product,
 * matching index convention |a,b> = 3*a + b (q0 = A, q1 = B).
 */
export function embedOperator(
  op: Matrix,
  target: 0 | 1 = 0,
  numQutrits: 1 | 2 = 1,
): Matrix {
  if (numQutrits === 1) {
    if (target !== 0) {
      throw new Error(`embedOperator: single-qutrit target must be 0, got ${target}`);
    }
    return op;
  }
  if (target !== 0 && target !== 1) {
    throw new Error(`embedOperator: target must be 0 or 1, got ${target}`);
  }
  if (op.length === 9) return op;
  if (op.length !== 3) {
    throw new Error(`embedOperator: expected 3x3 or 9x9 operator, got ${op.length}x${op.length}`);
  }
  return target === 0 ? kron(op, I3) : kron(I3, op);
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
