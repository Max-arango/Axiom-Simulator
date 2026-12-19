import { describe, it, expect } from "vitest";
import {
  fromStatevector,
  isValidDensityMatrix,
  evolveUnitary,
  embedOperator,
  partialTraceDensityA,
  partialTraceDensityB,
} from "./density.ts";
import { purity } from "./state.ts";
import { c, C_ONE, C_ZERO, identity, type Matrix } from "./complex.ts";
import { basisState } from "./state.ts";
import { H3, X3 } from "./gates.ts";

describe("density.ts", () => {
  it("creates density matrix from statevector", () => {
    const psi = basisState(0, 1);
    const rho = fromStatevector(psi);
    expect(rho).toHaveLength(3);
    expect(rho[0][0]).toEqual(C_ONE);
    expect(rho[1][1]).toEqual(C_ZERO);
    expect(rho[2][2]).toEqual(C_ZERO);
    expect(isValidDensityMatrix(rho)).toBe(true);
  });

  it("validates density matrices", () => {
    const rho = fromStatevector(basisState(1, 1));
    expect(isValidDensityMatrix(rho)).toBe(true);

    const invalidDim = [[C_ONE, C_ZERO], [C_ZERO, C_ONE]];
    expect(isValidDensityMatrix(invalidDim as unknown as Matrix)).toBe(false);

    const nonHermitian = [
      [C_ONE, C_ONE, C_ZERO],
      [C_ZERO, C_ZERO, C_ZERO],
      [C_ZERO, C_ZERO, C_ZERO],
    ];
    expect(isValidDensityMatrix(nonHermitian)).toBe(false);

    const wrongTrace = [
      [C_ONE, C_ZERO, C_ZERO],
      [C_ZERO, C_ONE, C_ZERO],
      [C_ZERO, C_ZERO, C_ZERO],
    ];
    expect(isValidDensityMatrix(wrongTrace)).toBe(false);

    const negativeDiag = [
      [c(1.1), C_ZERO, C_ZERO],
      [C_ZERO, c(-0.1), C_ZERO],
      [C_ZERO, C_ZERO, C_ZERO],
    ];
    expect(isValidDensityMatrix(negativeDiag)).toBe(false);
  });

  it("evolves under unitary", () => {
    const psi = basisState(0, 1);
    const rho = fromStatevector(psi);
    const rhoNext = evolveUnitary(rho, X3);
    const expected = fromStatevector(basisState(1, 1));
    expect(isValidDensityMatrix(rhoNext)).toBe(true);
    expect(rhoNext[1][1].re).toBeCloseTo(1);
  });

  it("computes purity", () => {
    const psi = basisState(0, 1);
    const rho = fromStatevector(psi);
    expect(purity(rho)).toBeCloseTo(1);

    const mixed = identity(3).map(row => row.map(v => c(v.re / 3, v.im / 3)));
    expect(purity(mixed)).toBeCloseTo(1 / 3);
  });

  it("embeds operators", () => {
    const op = X3;
    const embedded0 = embedOperator(op, 0, 2);
    expect(embedded0).toHaveLength(9);
    // |0,0> -> |1,0>
    // index 0 -> index 3
    expect(embedded0[3][0].re).toBeCloseTo(1);

    const embedded1 = embedOperator(op, 1, 2);
    // |0,0> -> |0,1>
    // index 0 -> index 1
    expect(embedded1[1][0].re).toBeCloseTo(1);
  });

  it("computes partial traces", () => {
    // |0,1>
    const psi = basisState(1, 2);
    const rho = fromStatevector(psi);
    
    const rhoA = partialTraceDensityB(rho);
    expect(rhoA[0][0].re).toBeCloseTo(1);
    
    const rhoB = partialTraceDensityA(rho);
    expect(rhoB[1][1].re).toBeCloseTo(1);
  });
});
