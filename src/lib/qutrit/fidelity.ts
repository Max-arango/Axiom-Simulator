// Fidelity metrics between quantum states (pure state vectors and density matrices).

import { cConj, cMul, matMul, matVec, trace, type Matrix, type Vector } from "./complex.ts";
import { normalizeState, purity } from "./state.ts";

/**
 * Compute fidelity between pure statevector psi and density matrix rho:
 * F(psi, rho) = Re<psi|rho|psi>, clamped to [0, 1].
 */
export function fidelityPure(psi: Vector, rho: Matrix): number {
  if (psi.length !== rho.length) {
    throw new Error(
      `fidelityPure: dimension mismatch statevector (${psi.length}) vs density matrix (${rho.length}x${rho.length})`,
    );
  }
  const rhoPsi = matVec(rho, psi);
  let sumRe = 0;
  for (let i = 0; i < psi.length; i++) {
    const term = cMul(cConj(psi[i]), rhoPsi[i]);
    sumRe += term.re;
  }
  return Math.min(1, Math.max(0, sumRe));
}

/**
 * Compute trace overlap Tr(rho sigma) between two density matrices, clamped to [0, 1].
 */
export function traceOverlap(rho: Matrix, sigma: Matrix): number {
  if (rho.length !== sigma.length) {
    throw new Error(
      `traceOverlap: dimension mismatch rho (${rho.length}x${rho.length}) vs sigma (${sigma.length}x${sigma.length})`,
    );
  }
  const product = matMul(rho, sigma);
  const val = trace(product).re;
  return Math.min(1, Math.max(0, val));
}

/** Extract normalized statevector psi from pure density matrix rho = |psi><psi|. */
export function extractPureStateVector(rho: Matrix): Vector {
  const dim = rho.length;
  let bestIdx = 0;
  let maxDiag = rho[0][0].re;
  for (let i = 1; i < dim; i++) {
    if (rho[i][i].re > maxDiag) {
      maxDiag = rho[i][i].re;
      bestIdx = i;
    }
  }

  const denom = Math.sqrt(Math.max(1e-15, maxDiag));
  const psi = rho.map((row) => ({
    re: row[bestIdx].re / denom,
    im: row[bestIdx].im / denom,
  }));
  return normalizeState(psi);
}

/**
 * Compute quantum fidelity F(rho, sigma).
 * Exact Uhlmann fidelity for general mixed states requires matrix square root Tr(sqrt(sqrt(rho) sigma sqrt(rho))).
 * When one state is pure (purity ≈ 1), this function computes the exact Uhlmann fidelity using the pure formula.
 * Otherwise, it returns traceOverlap(rho, sigma) = Tr(rho sigma).
 */
export function fidelityDensity(rho: Matrix, sigma: Matrix, tol = 1e-4): number {
  if (rho.length !== sigma.length) {
    throw new Error(
      `fidelityDensity: dimension mismatch rho (${rho.length}x${rho.length}) vs sigma (${sigma.length}x${sigma.length})`,
    );
  }

  const pureRho = purity(rho) >= 1 - tol;
  const pureSigma = purity(sigma) >= 1 - tol;

  if (pureRho) {
    const psi = extractPureStateVector(rho);
    return fidelityPure(psi, sigma);
  }

  if (pureSigma) {
    const phi = extractPureStateVector(sigma);
    return fidelityPure(phi, rho);
  }

  return traceOverlap(rho, sigma);
}
