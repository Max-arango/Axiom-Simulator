// Pure phase analysis for 1, 2, or 3 qutrit statevectors and reduced density matrices.

import {
  C_ZERO,
  OMEGA,
  OMEGA_CONJ,
  c,
  cScale,
  type Complex,
  type Matrix,
  type Vector,
} from "./complex.ts";
import {
  densityMatrix,
  dimForNumQutrits,
  formatKet,
  partialTraceSingle,
  purity,
  type NumQutrits,
  type QutritIndex,
} from "./state.ts";

const TWO_PI = 2 * Math.PI;
const TOL = 1e-9;
const DEG = 180 / Math.PI;

export interface SubSphereProjection {
  readonly pair: "01" | "12" | "02";
  readonly levels: readonly [QutritIndex, QutritIndex];
  readonly pLow: number;
  readonly pHigh: number;
  readonly pairWeight: number;
  readonly relativeProbHigh: number;
  readonly coherence: number;
  readonly phaseRad: number;
  readonly phaseDeg: number;
  readonly defined: boolean;
}

export interface QutritLocalPhase {
  readonly qutrit: number;
  readonly populations: [number, number, number];
  readonly purity: number;
  readonly simplex: { readonly x: number; readonly y: number };
  readonly phi1Rad: number | null;
  readonly phi2Rad: number | null;
  readonly phi1Deg: number | null;
  readonly phi2Deg: number | null;
  readonly subSpheres: [SubSphereProjection, SubSphereProjection, SubSphereProjection];
}

export interface RegisterAmplitudePhase {
  readonly index: number;
  readonly ket: string;
  readonly re: number;
  readonly im: number;
  readonly mag: number;
  readonly prob: number;
  readonly phaseRad: number;
  readonly phaseDeg: number;
  readonly relativePhaseRad: number;
  readonly relativePhaseDeg: number;
  readonly symbolic: string;
}

export interface QutritPhaseAnalysis {
  readonly numQutrits: NumQutrits;
  readonly locals: QutritLocalPhase[];
  readonly register: RegisterAmplitudePhase[];
  readonly globalPhaseRad: number;
}

const SUBSPHERE_LEVELS: readonly (readonly [QutritIndex, QutritIndex])[] = [
  [0, 1],
  [1, 2],
  [0, 2],
];

const SUBSPHERE_PAIRS: readonly ("01" | "12" | "02")[] = ["01", "12", "02"];

/** Normalize an angle in radians to (-pi, pi]. */
export function normalizePhaseRad(rad: number): number {
  let value = rad % TWO_PI;
  if (value <= -Math.PI) value += TWO_PI;
  if (value > Math.PI) value -= TWO_PI;
  return value === 0 ? 0 : value;
}

export function phaseRadToDeg(rad: number): number {
  const deg = normalizePhaseRad(rad) * DEG;
  return deg === 0 ? 0 : deg;
}

/** Map an angle to a hue in degrees on [0, 360), with 0 rad -> 0 deg. */
export function phaseHueDeg(phaseRad: number): number {
  const raw = normalizePhaseRad(phaseRad) * DEG;
  return ((raw % 360) + 360) % 360;
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function subSphereFromRho(
  rho: Matrix,
  pairIndex: number,
): SubSphereProjection {
  const pair = SUBSPHERE_PAIRS[pairIndex];
  const [i, j] = SUBSPHERE_LEVELS[pairIndex];
  const pLow = rho[i][i].re;
  const pHigh = rho[j][j].re;
  const pairWeight = pLow + pHigh;
  const relativeProbHigh = pairWeight > TOL ? pHigh / pairWeight : 0;
  const off = rho[j][i];
  const coherence =
    pairWeight > TOL ? clamp01((2 * Math.hypot(off.re, off.im)) / pairWeight) : 0;
  const phaseRad = normalizePhaseRad(Math.atan2(off.im, off.re));
  return {
    pair,
    levels: [i, j],
    pLow,
    pHigh,
    pairWeight,
    relativeProbHigh,
    coherence,
    phaseRad,
    phaseDeg: phaseRadToDeg(phaseRad),
    defined: pairWeight > TOL && coherence > TOL,
  };
}

function localPhaseFromRho(qutrit: number, rho: Matrix): QutritLocalPhase {
  const populations: [number, number, number] = [
    rho[0][0].re,
    rho[1][1].re,
    rho[2][2].re,
  ];
  const [p0, p1, p2] = populations;
  const simplex = {
    x: 0.5 * p0 + 0.06 * p1 + 0.94 * p2,
    y: 0.06 * p0 + 0.94 * p1 + 0.94 * p2,
  };
  const subSpheres: [SubSphereProjection, SubSphereProjection, SubSphereProjection] = [
    subSphereFromRho(rho, 0),
    subSphereFromRho(rho, 1),
    subSphereFromRho(rho, 2),
  ];

  const phi1Defined =
    p0 > TOL && p1 > TOL && subSpheres[0].defined;
  const phi1Rad = phi1Defined ? subSpheres[0].phaseRad : null;

  const phi2Defined =
    p0 > TOL && p2 > TOL && subSpheres[2].defined;
  const phi2Rad = phi2Defined ? subSpheres[2].phaseRad : null;

  return {
    qutrit,
    populations,
    purity: purity(rho),
    simplex,
    phi1Rad,
    phi2Rad,
    phi1Deg: phi1Rad === null ? null : phaseRadToDeg(phi1Rad),
    phi2Deg: phi2Rad === null ? null : phaseRadToDeg(phi2Rad),
    subSpheres,
  };
}

const IMAG: Complex = c(0, 1);

const SYMBOLIC_BASES: readonly { readonly value: Complex; readonly label: string }[] = [
  { value: c(1, 0), label: "1" },
  { value: IMAG, label: "i" },
  { value: OMEGA, label: "w" },
  { value: OMEGA_CONJ, label: "w^2" },
];

const SYMBOLIC_SCALES: readonly { readonly factor: number; readonly suffix: string }[] = [
  { factor: 1, suffix: "" },
  { factor: 1 / Math.SQRT2, suffix: "/sqrt2" },
  { factor: 1 / Math.sqrt(3), suffix: "/sqrt3" },
  { factor: 1 / Math.sqrt(6), suffix: "/sqrt6" },
  { factor: 1 / 2, suffix: "/2" },
  { factor: 1 / 3, suffix: "/3" },
];

const SYMBOLIC_CANDIDATES: readonly { readonly value: Complex; readonly label: string }[] = (() => {
  const candidates: { value: Complex; label: string }[] = [];
  for (const scale of SYMBOLIC_SCALES) {
    for (const base of SYMBOLIC_BASES) {
      for (const sign of [1, -1] as const) {
        const value = cScale(base.value, sign * scale.factor);
        const magnitudeLabel =
          scale.suffix === ""
            ? base.label
            : base.label === "1"
              ? `1${scale.suffix}`
              : `${base.label}${scale.suffix}`;
        candidates.push({
          value,
          label: `${sign < 0 ? "-" : ""}${magnitudeLabel}`,
        });
      }
    }
  }
  return candidates;
})();

function formatFallbackComplex(z: Complex, tol: number): string {
  const re = Math.abs(z.re) <= tol ? 0 : z.re;
  const im = Math.abs(z.im) <= tol ? 0 : z.im;
  const reText = re === 0 ? "0" : re.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  const imAbs = Math.abs(im).toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  const sign = im < 0 ? "-" : "+";
  return `${reText} ${sign} ${imAbs}i`;
}

/** Recognise common exact qutrit amplitudes as ASCII labels, falling back to "a + bi". */
export function recognizeSymbolicAmplitude(z: Complex, tol = TOL): string {
  if (Math.hypot(z.re, z.im) <= tol) return "0";
  let best = SYMBOLIC_CANDIDATES[0];
  let bestErr = Number.POSITIVE_INFINITY;
  for (const candidate of SYMBOLIC_CANDIDATES) {
    const err = Math.hypot(z.re - candidate.value.re, z.im - candidate.value.im);
    if (err < bestErr) {
      bestErr = err;
      best = candidate;
    }
  }
  if (bestErr <= tol) return best.label;
  return formatFallbackComplex(z, tol);
}

export const symbolicAmplitude = recognizeSymbolicAmplitude;

function registerAmplitudes(state: Vector, numQutrits: NumQutrits): {
  register: RegisterAmplitudePhase[];
  globalPhaseRad: number;
} {
  let referenceIndex = -1;
  for (let i = 0; i < state.length; i++) {
    if (Math.hypot(state[i].re, state[i].im) > TOL) {
      referenceIndex = i;
      break;
    }
  }
  const refAmp = referenceIndex >= 0 ? state[referenceIndex] : C_ZERO;
  const globalPhaseRad =
    referenceIndex >= 0
      ? normalizePhaseRad(Math.atan2(refAmp.im, refAmp.re))
      : 0;

  const register: RegisterAmplitudePhase[] = state.map((amp, index) => {
    const mag = Math.hypot(amp.re, amp.im);
    const phaseRad =
      mag > TOL ? normalizePhaseRad(Math.atan2(amp.im, amp.re)) : 0;
    const relativePhaseRad =
      mag > TOL
        ? normalizePhaseRad(phaseRad - globalPhaseRad)
        : 0;
    return {
      index,
      ket: formatKet(index, numQutrits),
      re: amp.re,
      im: amp.im,
      mag,
      prob: mag * mag,
      phaseRad,
      phaseDeg: phaseRadToDeg(phaseRad),
      relativePhaseRad,
      relativePhaseDeg: phaseRadToDeg(relativePhaseRad),
      symbolic: recognizeSymbolicAmplitude(amp),
    };
  });
  return { register, globalPhaseRad };
}

export function analyzeQutritPhases(
  state: Vector,
  numQutrits: NumQutrits,
  reducedDMs?: readonly Matrix[],
): QutritPhaseAnalysis {
  const dim = dimForNumQutrits(numQutrits);
  if (state.length !== dim) {
    throw new Error(
      `analyzeQutritPhases: expected state length ${dim} for ${numQutrits} qutrit(s), got ${state.length}`,
    );
  }
  if (reducedDMs !== undefined && reducedDMs.length !== numQutrits) {
    throw new Error(
      `analyzeQutritPhases: expected ${numQutrits} reduced density matrices, got ${reducedDMs.length}`,
    );
  }

  const locals: QutritLocalPhase[] = [];
  for (let q = 0; q < numQutrits; q++) {
    const rho =
      reducedDMs !== undefined
        ? reducedDMs[q]
        : numQutrits === 1
          ? densityMatrix(state)
          : partialTraceSingle(state, numQutrits, q as QutritIndex);
    locals.push(localPhaseFromRho(q, rho));
  }

  const { register, globalPhaseRad } = registerAmplitudes(state, numQutrits);
  return { numQutrits, locals, register, globalPhaseRad };
}
