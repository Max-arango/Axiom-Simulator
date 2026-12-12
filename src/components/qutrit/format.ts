import type { Complex, QutritGateStep } from "@/lib/qutrit";

const ZERO_EPSILON = 5e-4;

/** Format a complex amplitude as "a + bi" with three decimals. */
export function formatComplex(value: Complex): string {
  const re = value.re.toFixed(3);
  const im = Math.abs(value.im).toFixed(3);
  const sign = value.im < -ZERO_EPSILON ? "-" : "+";
  return `${re} ${sign} ${im}i`;
}

export function formatNumber(value: number, digits = 3): string {
  return value.toFixed(digits);
}

export function formatProbability(value: number): string {
  return value.toFixed(3);
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

/** Phase angle in degrees on [0, 360). */
export function formatPhaseDegrees(value: Complex): string {
  if (Math.abs(value.re) < 1e-12 && Math.abs(value.im) < 1e-12) return "0.0°";
  const radians = Math.atan2(value.im, value.re);
  const degrees = ((radians * 180) / Math.PI + 360) % 360;
  return `${degrees.toFixed(1)}°`;
}

export function formatEntropyTrits(value: number): string {
  return `${value.toFixed(3)} trits`;
}

export function formatEntropyBits(value: number): string {
  return `${value.toFixed(3)} bits`;
}

export function formatNorm(value: number): string {
  return value.toFixed(4);
}

export function formatAngle(radians: number): string {
  return `${radians.toFixed(2)} rad`;
}

export function basisLabel(index: number, numQutrits: 1 | 2): string {
  if (numQutrits === 1) return `|${index}⟩`;
  return `|${Math.floor(index / 3)}${index % 3}⟩`;
}

export function gateStepLabel(step: QutritGateStep): string {
  if (step.kind === "single") return step.gate;
  return `${step.gate} q${step.control}→q${step.target}`;
}
