import { describe, it, expect } from 'vitest';
import {
  intToTrits9,
  trits9ToInt,
  wrapWord9,
  addWord9,
  subWord9,
  negWord9,
  mulWord9,
  minWord9,
  maxWord9,
  shlWord9,
  shrWord9,
  signOf,
  formatTrits9,
  parseTrits9,
} from './trit-word';

describe('TritWord9 operations', () => {
  it('converts integers to trits and back correctly', () => {
    const testValues = [0, 1, -1, 3, -3, 9, -9, 9841, -9841];
    for (const val of testValues) {
      const trits = intToTrits9(val);
      const back = trits9ToInt(trits);
      expect(back).toBe(val);
    }
  });

  it('wraps words within range [-9841, 9841]', () => {
    expect(wrapWord9(0)).toBe(0);
    expect(wrapWord9(9841)).toBe(9841);
    expect(wrapWord9(-9841)).toBe(-9841);
    expect(wrapWord9(9842)).toBe(-9841);
    expect(wrapWord9(-9842)).toBe(9841);
  });

  it('performs arithmetic correctly', () => {
    expect(addWord9(5, 10)).toBe(15);
    expect(subWord9(10, 5)).toBe(5);
    expect(negWord9(7)).toBe(-7);
    expect(mulWord9(3, 4)).toBe(12);
  });

  it('performs tritwise min and max correctly', () => {
    expect(minWord9(1, -1)).toBe(-1);
    expect(maxWord9(1, -1)).toBe(1);
  });

  it('performs shifts correctly', () => {
    const shlRes = shlWord9(1);
    expect(shlRes.value).toBe(3);
    expect(shlRes.overflow).toBe(false);

    const shrRes = shrWord9(3);
    expect(shrRes.value).toBe(1);
    expect(shrRes.overflow).toBe(false);
  });

  it('computes sign correctly', () => {
    expect(signOf(5)).toBe(1);
    expect(signOf(-5)).toBe(-1);
    expect(signOf(0)).toBe(0);
  });

  it('formats and parses trits correctly', () => {
    const formatted = formatTrits9(1);
    expect(typeof formatted).toBe('string');
    const parsed = parseTrits9(formatted);
    expect(parsed).toBe(1);
  });

  it('supports T/0/1 formatting and parsing as well as -/0/+', () => {
    expect(formatTrits9(8, 'T01')).toBe('00000010T');
    expect(parseTrits9('10T')).toBe(8);
    expect(parseTrits9('T01')).toBe(-8);
    expect(() => parseTrits9('XYZ')).toThrow();
  });
});
