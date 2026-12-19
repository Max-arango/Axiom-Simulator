import { describe, it, expect } from "vitest";
import { fidelityPure, traceOverlap, fidelityDensity, extractPureStateVector } from "./fidelity.ts";
import { fromStatevector } from "./density.ts";
import { basisState } from "./state.ts";
import { c, identity } from "./complex.ts";

describe("fidelity.ts", () => {
  it("computes pure fidelity", () => {
    const psi = basisState(0, 1);
    const rho = fromStatevector(psi);
    expect(fidelityPure(psi, rho)).toBeCloseTo(1);
    
    const phi = basisState(1, 1);
    expect(fidelityPure(phi, rho)).toBeCloseTo(0);
  });

  it("computes trace overlap", () => {
    const rho = fromStatevector(basisState(0, 1));
    const sigma = fromStatevector(basisState(0, 1));
    expect(traceOverlap(rho, sigma)).toBeCloseTo(1);

    const mixed = identity(3).map(row => row.map(v => c(v.re / 3, v.im / 3)));
    expect(traceOverlap(rho, mixed)).toBeCloseTo(1 / 3);
  });

  it("extracts pure state vector", () => {
    const psi = basisState(1, 1);
    const rho = fromStatevector(psi);
    const extracted = extractPureStateVector(rho);
    expect(extracted[1].re).toBeCloseTo(1);
  });

  it("computes density fidelity when one is pure", () => {
    const psi = basisState(0, 1);
    const rho = fromStatevector(psi);
    const mixed = identity(3).map(row => row.map(v => c(v.re / 3, v.im / 3)));
    
    expect(fidelityDensity(rho, mixed)).toBeCloseTo(1 / 3);
    expect(fidelityDensity(mixed, rho)).toBeCloseTo(1 / 3);
  });
});
