import { describe, it, expect } from "vitest";
import {
  krausDepolarizing,
  krausDephasing,
  krausAmplitudeDamping,
  applyChannel,
  krausFor,
  type NoiseChannel,
} from "./noise.ts";
import { dagger, matMul, trace, identity, C_ONE, cAbs, cSub, type Matrix } from "./complex.ts";
import { fromStatevector, isValidDensityMatrix, partialTraceDensityB } from "./density.ts";
import { basisState } from "./state.ts";

function verifyKrausCompleteness(kraus: readonly Matrix[]) {
  const dim = kraus[0].length;
  let sum = identity(dim).map(row => row.map(() => ({ re: 0, im: 0 })));
  for (const k of kraus) {
    const kdk = matMul(dagger(k), k);
    for (let i = 0; i < dim; i++) {
      for (let j = 0; j < dim; j++) {
        sum[i][j].re += kdk[i][j].re;
        sum[i][j].im += kdk[i][j].im;
      }
    }
  }
  for (let i = 0; i < dim; i++) {
    for (let j = 0; j < dim; j++) {
      const expected = i === j ? 1 : 0;
      expect(sum[i][j].re).toBeCloseTo(expected, 10);
      expect(sum[i][j].im).toBeCloseTo(0, 10);
    }
  }
}

describe("noise.ts", () => {
  const probabilities = [0, 0.3, 1];

  it("satisfies completeness for depolarizing", () => {
    probabilities.forEach(p => {
      const kraus = krausDepolarizing(p);
      verifyKrausCompleteness(kraus);
    });
  });

  it("satisfies completeness for dephasing", () => {
    probabilities.forEach(p => {
      const kraus = krausDephasing(p);
      verifyKrausCompleteness(kraus);
    });
  });

  it("satisfies completeness for amplitude damping", () => {
    probabilities.forEach(p => {
      const kraus = krausAmplitudeDamping(p);
      verifyKrausCompleteness(kraus);
    });
  });

  it("p=0 is identity for all channels", () => {
    const rho = fromStatevector(basisState(1, 1));
    ["depolarizing", "dephasing", "amplitude-damping"].forEach(ch => {
      const kraus = krausFor(ch as NoiseChannel, 0);
      const next = applyChannel(rho, kraus);
      expect(cAbs(cSub(trace(matMul(rho, next)), C_ONE))).toBeCloseTo(0);
    });
  });

  it("depolarizing p=1 gives maximally mixed I/3", () => {
    const rho = fromStatevector(basisState(2, 1));
    const kraus = krausDepolarizing(1);
    const next = applyChannel(rho, kraus);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        expect(next[i][j].re).toBeCloseTo(i === j ? 1 / 3 : 0);
        expect(next[i][j].im).toBeCloseTo(0);
      }
    }
  });

  it("dephasing p=1 removes off-diagonals", () => {
    // Superposition (|0> + |1> + |2>) / sqrt(3)
    const psi = [1/Math.sqrt(3), 1/Math.sqrt(3), 1/Math.sqrt(3)].map(v => ({ re: v, im: 0 }));
    const rho = fromStatevector(psi);
    const kraus = krausDephasing(1);
    const next = applyChannel(rho, kraus);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (i !== j) {
          expect(next[i][j].re).toBeCloseTo(0);
          expect(next[i][j].im).toBeCloseTo(0);
        } else {
          expect(next[i][i].re).toBeCloseTo(1/3);
        }
      }
    }
  });

  it("amplitude damping p=1 decay logic", () => {
    // |1> -> |0>
    const rho1 = fromStatevector(basisState(1, 1));
    const next1 = applyChannel(rho1, krausAmplitudeDamping(1));
    expect(next1[0][0].re).toBeCloseTo(1);

    // |2> -> |1>
    const rho2 = fromStatevector(basisState(2, 1));
    const next2 = applyChannel(rho2, krausAmplitudeDamping(1));
    expect(next2[1][1].re).toBeCloseTo(1);
  });

  it("applies noise to one qutrit in 2-qutrit system", () => {
    const psi = basisState(0, 2); // |0,0>
    const rho = fromStatevector(psi);
    const kraus = krausAmplitudeDamping(1);
    
    // Apply noise to qutrit 1 (B), but it's already in |0>, so no change
    const nextNoChange = applyChannel(rho, kraus, 1, 2);
    expect(nextNoChange[0][0].re).toBeCloseTo(1);

    // Prepare |0,1>
    const psi01 = basisState(1, 2);
    const rho01 = fromStatevector(psi01);
    // Apply noise to qutrit 1 (B): |0,1> -> |0,0>
    const nextChange = applyChannel(rho01, kraus, 1, 2);
    expect(nextChange[0][0].re).toBeCloseTo(1);
    expect(isValidDensityMatrix(nextChange)).toBe(true);

    // Trace out A, check B is |0>
    const rhoB = partialTraceDensityB(nextChange);
    expect(rhoB[0][0].re).toBeCloseTo(1);
  });
});
