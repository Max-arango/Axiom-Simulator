import { describe, it, expect } from "vitest";
import { computeGridIndex, temperatureColor, indexToCanvasPoint, parseFiniteInput, nodeSpan, normalizedCanvasCoord } from "@/simulator/components/thermal/ThermalWorkspace";

/** Pure mapping canvas coord (0..1) → clamped grid index (gridSize=50 → 0..49). */
describe("computeGridIndex", () => {
  it("maps 0 to the first index", () => {
    expect(computeGridIndex(0, 50)).toBe(0);
  });

  it("maps 1 to the last index with gridSize 50", () => {
    expect(computeGridIndex(1, 50)).toBe(49);
  });

  it("maps the midpoint 0.5 to the higher of the two equidistant nodes", () => {
    // 0.5 * 49 = 24.5, halfway between nodes 24 and 25.
    expect(computeGridIndex(0.5, 50)).toBe(25);
  });

  it("clamps negative coordinates to the first index", () => {
    expect(computeGridIndex(-0.2, 50)).toBe(0);
  });

  it("clamps coordinates above 1 to the last index", () => {
    expect(computeGridIndex(1.5, 50)).toBe(49);
  });

  it("with gridSize 1 every coordinate maps to index 0", () => {
    expect(computeGridIndex(0, 1)).toBe(0);
    expect(computeGridIndex(1, 1)).toBe(0);
  });

  it("with gridSize 2 maps the range onto indices 0 and 1", () => {
    expect(computeGridIndex(0, 2)).toBe(0);
    expect(computeGridIndex(1, 2)).toBe(1);
  });

  it("returns -1 for an invalid gridSize (0)", () => {
    expect(computeGridIndex(0.5, 0)).toBe(-1);
  });

  it("returns -1 for a non-finite coordinate (NaN)", () => {
    expect(computeGridIndex(Number.NaN, 50)).toBe(-1);
  });
});

/**
 * Nodes sit at u = k/(n-1), the same placement as the axis and indexToCanvasPoint.
 * The probe must return the nearest node. floor(u*(n-1)) only hits the last node
 * at u = 1 and is one node low on the upper half of every cell.
 */
describe("computeGridIndex nearest-node contract", () => {
  it("selects the last node across its Voronoi cell, not only at u = 1", () => {
    // Node 49 owns u in [48.5/49, 1] ≈ [0.9898, 1].
    expect(computeGridIndex(0.996, 50)).toBe(49);
  });

  it("selects the next node on the upper side of a midpoint", () => {
    // Midpoint between nodes 0 and 1 is 0.5/49 ≈ 0.0102.
    expect(computeGridIndex(0.015, 50)).toBe(1);
  });

  it("is the inverse of indexToCanvasPoint at every node", () => {
    for (let k = 0; k < 50; k++) {
      expect(computeGridIndex(indexToCanvasPoint(k, 50), 50)).toBe(k);
    }
  });

});

/** Painted cell and probe share nodeSpan / computeGridIndex. */
describe("nodeSpan", () => {
  it("tiles the canvas and each cell center probes that node", () => {
    const n = 50;
    const size = 1000;
    let cursor = 0;
    for (let i = 0; i < n; i++) {
      const { start, end } = nodeSpan(i, n, size);
      expect(start).toBeCloseTo(cursor, 8);
      expect(end).toBeGreaterThan(start);
      expect(computeGridIndex((start + end) / 2 / size, n)).toBe(i);
      cursor = end;
    }
    expect(cursor).toBeCloseTo(size, 8);
  });

  it("matches the probe at every pixel center", () => {
    const n = 50;
    for (const size of [50, 777, 1280]) {
      for (let px = 0; px < size; px++) {
        const u = (px + 0.5) / size;
        const idx = computeGridIndex(u, n);
        const { start, end } = nodeSpan(idx, n, size);
        const x = px + 0.5;
        expect(x, `size ${size} px ${px}`).toBeGreaterThanOrEqual(start - 1e-6);
        if (idx === n - 1) expect(x).toBeLessThanOrEqual(end + 1e-6);
        else expect(x).toBeLessThan(end + 1e-6);
      }
    }
  });

  it("gives the single node the whole canvas when count is 1", () => {
    expect(nodeSpan(0, 1, 200)).toEqual({ start: 0, end: 200 });
  });
});

describe("normalizedCanvasCoord", () => {
  it("returns the content-box fraction", () => {
    expect(normalizedCanvasCoord(0, 100)).toBe(0);
    expect(normalizedCanvasCoord(100, 100)).toBe(1);
    expect(normalizedCanvasCoord(25, 100)).toBe(0.25);
  });

  it("returns null for a zero-area canvas or a non-finite pointer", () => {
    expect(normalizedCanvasCoord(10, 0)).toBeNull();
    expect(normalizedCanvasCoord(10, -5)).toBeNull();
    expect(normalizedCanvasCoord(Number.NaN, 100)).toBeNull();
    expect(normalizedCanvasCoord(10, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

/** Color mapping: value → rgb(min→max gradient). */
describe("temperatureColor", () => {
  it("maps minimum value to blue", () => {
    expect(temperatureColor(0, 0, 100)).toBe("rgb(0,0,255)");
  });

  it("maps maximum value to red", () => {
    expect(temperatureColor(100, 0, 100)).toBe("rgb(255,0,0)");
  });

  it("maps middle value to purple", () => {
    expect(temperatureColor(50, 0, 100)).not.toBe("rgb(0,0,255)");
    expect(temperatureColor(50, 0, 100)).not.toBe("rgb(255,0,0)");
  });

  it("handles zero range (min === max)", () => {
    expect(temperatureColor(5, 5, 5)).toBe("rgb(128,0,128)");
  });

  it("clamps out-of-range values", () => {
    expect(temperatureColor(-10, 0, 100)).toBe(temperatureColor(0, 0, 100)); // clamped to min
    expect(temperatureColor(110, 0, 100)).toBe(temperatureColor(100, 0, 100)); // clamped to max
  });
});

/** Canonical index → normalized canvas position (0..1) using vertex formula index/(gridSize-1). */
describe("indexToCanvasPoint", () => {
  it("maps index 0 to 0 (first vertex)", () => {
    expect(indexToCanvasPoint(0, 50)).toBe(0);
  });

  it("maps last index to 1 (last vertex)", () => {
    expect(indexToCanvasPoint(49, 50)).toBe(1);
  });

  it("with gridSize 1 returns 0", () => {
    expect(indexToCanvasPoint(0, 1)).toBe(0);
  });

  it("maps index 0 to 0 and index 1 to 1 with gridSize 2", () => {
    expect(indexToCanvasPoint(0, 2)).toBe(0);
    expect(indexToCanvasPoint(1, 2)).toBe(1);
  });

  it("returns NaN for invalid gridSize", () => {
    expect(indexToCanvasPoint(0, 0)).toBe(NaN);
  });

  it("returns NaN for out-of-range index", () => {
    expect(indexToCanvasPoint(-1, 50)).toBe(NaN);
    expect(indexToCanvasPoint(50, 50)).toBe(NaN);
  });
});

/** Parse numeric text input: valid→number, empty/NaN/Infinity→null. */
describe("parseFiniteInput", () => {
  it("parses valid number string", () => {
    expect(parseFiniteInput("42")).toBe(42);
    expect(parseFiniteInput("3.14")).toBe(3.14);
  });

  it("returns null for empty string", () => {
    expect(parseFiniteInput("")).toBeNull();
  });

  it("returns null for whitespace-only string", () => {
    expect(parseFiniteInput("   ")).toBeNull();
  });

  it("returns null for NaN", () => {
    expect(parseFiniteInput("NaN")).toBeNull();
  });

  it("returns null for Infinity", () => {
    expect(parseFiniteInput("Infinity")).toBeNull();
  });

  it("returns null for -Infinity", () => {
    expect(parseFiniteInput("-Infinity")).toBeNull();
  });

  it("returns null for non-numeric text", () => {
    expect(parseFiniteInput("hello")).toBeNull();
  });

  it("returns null for undefined input", () => {
    expect(parseFiniteInput(undefined)).toBeNull();
  });

  it("returns null for null input", () => {
    expect(parseFiniteInput(null)).toBeNull();
  });
});
