export const WORD_TRITS = 9;
export const MIN_WORD = -9841;
export const MAX_WORD = 9841;
export const WORD_MOD = 19683;

export type TritWord9 = number[];

export function intToTritsN(n: number, nTrits: number): number[] {
  const trits = new Array<number>(nTrits).fill(0);
  let current = Math.trunc(n);
  for (let i = 0; i < nTrits; i++) {
    let rem = current % 3;
    current = Math.trunc(current / 3);
    if (rem > 1) {
      rem -= 3;
      current += 1;
    } else if (rem < -1) {
      rem += 3;
      current -= 1;
    }
    trits[nTrits - 1 - i] = rem;
  }
  return trits;
}

export function tritsNToInt(trits: number[]): number {
  let val = 0;
  let p = 1;
  for (let i = trits.length - 1; i >= 0; i--) {
    val += trits[i] * p;
    p *= 3;
  }
  return val;
}

export function intToTrits9(n: number): number[] {
  return intToTritsN(n, WORD_TRITS);
}

export function trits9ToInt(trits: number[]): number {
  return tritsNToInt(trits);
}

export function wrapWord9(n: number): number {
  let rem = (n + MAX_WORD) % WORD_MOD;
  if (rem < 0) {
    rem += WORD_MOD;
  }
  return rem - MAX_WORD;
}

export function addWord9(a: number, b: number): number {
  return wrapWord9(a + b);
}

export function subWord9(a: number, b: number): number {
  return wrapWord9(a - b);
}

export function negWord9(a: number): number {
  return wrapWord9(-a);
}

export function mulWord9(a: number, b: number): number {
  return wrapWord9(a * b);
}

export function minWord9(a: number, b: number): number {
  const ta = intToTrits9(a);
  const tb = intToTrits9(b);
  const res = new Array<number>(WORD_TRITS);
  for (let i = 0; i < WORD_TRITS; i++) {
    res[i] = Math.min(ta[i], tb[i]);
  }
  return trits9ToInt(res);
}

export function maxWord9(a: number, b: number): number {
  const ta = intToTrits9(a);
  const tb = intToTrits9(b);
  const res = new Array<number>(WORD_TRITS);
  for (let i = 0; i < WORD_TRITS; i++) {
    res[i] = Math.max(ta[i], tb[i]);
  }
  return trits9ToInt(res);
}

export function shlWord9(a: number): { value: number; overflow: boolean } {
  const trits = intToTrits9(a);
  const discarded = trits[0];
  const overflow = discarded !== 0;
  for (let i = 0; i < WORD_TRITS - 1; i++) {
    trits[i] = trits[i + 1];
  }
  trits[WORD_TRITS - 1] = 0;
  return { value: trits9ToInt(trits), overflow };
}

export function shrWord9(a: number): { value: number; overflow: boolean } {
  const trits = intToTrits9(a);
  for (let i = WORD_TRITS - 1; i > 0; i--) {
    trits[i] = trits[i - 1];
  }
  trits[0] = 0;
  return { value: trits9ToInt(trits), overflow: false };
}

export function signOf(n: number): number {
  const w = wrapWord9(n);
  if (w > 0) {
    return 1;
  }
  if (w < 0) {
    return -1;
  }
  return 0;
}

export function formatTrits9(
  input: number[] | number,
  style: '-0+' | 'T01' = '-0+'
): string {
  const trits = typeof input === 'number' ? intToTrits9(input) : input;
  if (style === 'T01') {
    return trits.map((t) => (t > 0 ? '1' : t < 0 ? 'T' : '0')).join('');
  }
  return trits.map((t) => (t > 0 ? '+' : t < 0 ? '-' : '0')).join('');
}

export function parseTrits9(s: string): number {
  const trits = s.split('').map((char) => {
    if (char === '+' || char === '1') {
      return 1;
    }
    if (char === '-' || char === 'T' || char === 't') {
      return -1;
    }
    if (char === '0') {
      return 0;
    }
    throw new Error(`Invalid balanced ternary character: ${char}`);
  });
  while (trits.length < WORD_TRITS) {
    trits.unshift(0);
  }
  if (trits.length > WORD_TRITS) {
    trits.splice(0, trits.length - WORD_TRITS);
  }
  return trits9ToInt(trits);
}
