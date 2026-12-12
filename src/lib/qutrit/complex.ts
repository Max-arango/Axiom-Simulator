// Minimal complex arithmetic and dense linear algebra for the qutrit engine.
// Pure TS, no dependencies.

export interface Complex {
  readonly re: number;
  readonly im: number;
}

export type Vector = readonly Complex[];
export type Matrix = readonly (readonly Complex[])[];

export const c = (re: number, im = 0): Complex => ({ re, im });

export const C_ZERO: Complex = Object.freeze({ re: 0, im: 0 });
export const C_ONE: Complex = Object.freeze({ re: 1, im: 0 });

const SQRT3_OVER_2 = Math.sqrt(3) / 2;
export const OMEGA: Complex = Object.freeze({ re: -0.5, im: SQRT3_OVER_2 });
export const OMEGA_CONJ: Complex = Object.freeze({ re: -0.5, im: -SQRT3_OVER_2 });

export const cAdd = (a: Complex, b: Complex): Complex => c(a.re + b.re, a.im + b.im);

export const cSub = (a: Complex, b: Complex): Complex => c(a.re - b.re, a.im - b.im);

export const cMul = (a: Complex, b: Complex): Complex =>
  c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);

export function cDiv(a: Complex, b: Complex): Complex {
  const den = b.re * b.re + b.im * b.im;
  if (den === 0) throw new Error("complex division by zero");
  return c((a.re * b.re + a.im * b.im) / den, (a.im * b.re - a.re * b.im) / den);
}

const asComplex = (value: number | Complex): Complex =>
  typeof value === "number" ? c(value) : value;

export const cScale = (a: Complex, scale: number | Complex): Complex =>
  cMul(a, asComplex(scale));

export const cConj = (a: Complex): Complex => c(a.re, -a.im);

export const cAbs2 = (a: Complex): number => a.re * a.re + a.im * a.im;

export const cAbs = (a: Complex): number => Math.hypot(a.re, a.im);

export const cArg = (a: Complex): number => Math.atan2(a.im, a.re);

export const cExpI = (theta: number): Complex => c(Math.cos(theta), Math.sin(theta));

function assertSquare(matrix: Matrix, name: string): number {
  const n = matrix.length;
  for (let i = 0; i < n; i++) {
    if (matrix[i].length !== n) throw new Error(`${name} must be square`);
  }
  return n;
}

export function matVec(matrix: Matrix, vector: Vector): Vector {
  const n = matrix.length;
  const m = matrix[0]?.length ?? 0;
  if (vector.length !== m) {
    throw new Error(`matVec: matrix is ${n}x${m} but vector has length ${vector.length}`);
  }
  const out: Complex[] = [];
  for (let i = 0; i < n; i++) {
    let sum = C_ZERO;
    for (let j = 0; j < m; j++) sum = cAdd(sum, cMul(matrix[i][j], vector[j]));
    out.push(sum);
  }
  return out;
}

export function matMul(a: Matrix, b: Matrix): Matrix {
  const n = a.length;
  const k = a[0]?.length ?? 0;
  const m = b[0]?.length ?? 0;
  if (b.length !== k) {
    throw new Error(`matMul: ${n}x${k} cannot multiply ${b.length}x${m}`);
  }
  const out: Complex[][] = [];
  for (let i = 0; i < n; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < m; j++) {
      let sum = C_ZERO;
      for (let l = 0; l < k; l++) sum = cAdd(sum, cMul(a[i][l], b[l][j]));
      row.push(sum);
    }
    out.push(row);
  }
  return out;
}

export function dagger(matrix: Matrix): Matrix {
  const n = matrix.length;
  const m = matrix[0]?.length ?? 0;
  const out: Complex[][] = [];
  for (let i = 0; i < m; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < n; j++) row.push(cConj(matrix[j][i]));
    out.push(row);
  }
  return out;
}

export function trace(matrix: Matrix): Complex {
  const n = assertSquare(matrix, "trace");
  let sum = C_ZERO;
  for (let i = 0; i < n; i++) sum = cAdd(sum, matrix[i][i]);
  return sum;
}

export function frobeniusNorm(matrix: Matrix): number {
  let sum = 0;
  for (let i = 0; i < matrix.length; i++) {
    for (let j = 0; j < matrix[i].length; j++) sum += cAbs2(matrix[i][j]);
  }
  return Math.sqrt(sum);
}

export function identity(n: number): Matrix {
  if (!Number.isInteger(n) || n < 0) throw new Error(`identity: invalid size ${n}`);
  const out: Complex[][] = [];
  for (let i = 0; i < n; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < n; j++) row.push(i === j ? C_ONE : C_ZERO);
    out.push(row);
  }
  return out;
}

export function kron(a: Matrix, b: Matrix): Matrix {
  const rowsA = a.length;
  const colsA = a[0]?.length ?? 0;
  const rowsB = b.length;
  const colsB = b[0]?.length ?? 0;
  const out: Complex[][] = [];
  for (let i = 0; i < rowsA * rowsB; i++) {
    const row: Complex[] = [];
    for (let j = 0; j < colsA * colsB; j++) {
      const ai = Math.floor(i / rowsB);
      const bi = i % rowsB;
      const aj = Math.floor(j / colsB);
      const bj = j % colsB;
      row.push(cMul(a[ai][aj], b[bi][bj]));
    }
    out.push(row);
  }
  return out;
}

export function matSub(a: Matrix, b: Matrix): Matrix {
  if (a.length !== b.length) throw new Error("matSub: row count mismatch");
  const out: Complex[][] = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) throw new Error("matSub: column count mismatch");
    const row: Complex[] = [];
    for (let j = 0; j < a[i].length; j++) row.push(cSub(a[i][j], b[i][j]));
    out.push(row);
  }
  return out;
}

export function matScale(a: Matrix, scale: number | Complex): Matrix {
  const factor = asComplex(scale);
  return a.map((row) => row.map((value) => cScale(value, factor)));
}
