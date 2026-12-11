import { afterEach, describe, expect, it, vi } from "vitest";
import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";
import { paintThermalPlate, type PlateScene } from "@/simulator/components/thermal/paintPlate.ts";
import { colormapLut } from "@/thermal/colormaps.ts";

const colormapRgb = vi.hoisted(() => vi.fn());

vi.mock("@/thermal/colormaps.ts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/thermal/colormaps.ts")>();
  colormapRgb.mockImplementation(actual.colormapRgb);
  return { ...actual, colormapRgb };
});

interface Recorded {
  images: { width: number; height: number; data: Uint8ClampedArray }[];
  drawImage: unknown[][];
  strokes: number;
  fills: number;
  paths: number;
}

function fakeContext(): { ctx: CanvasRenderingContext2D; rec: Recorded } {
  const rec: Recorded = { images: [], drawImage: [], strokes: 0, fills: 0, paths: 0 };
  const target = {
    createImageData: (width: number, height: number) => {
      const image = { width, height, data: new Uint8ClampedArray(width * height * 4) };
      rec.images.push(image);
      return image;
    },
    drawImage: (...args: unknown[]) => rec.drawImage.push(args),
    beginPath: () => {
      rec.paths += 1;
    },
    stroke: () => {
      rec.strokes += 1;
    },
    fill: () => {
      rec.fills += 1;
    },
  };
  const ctx = new Proxy(target, {
    get: (t, key) => (key in t ? t[key as keyof typeof t] : () => undefined),
    set: () => true,
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rec };
}

class FakeOffscreen {
  width: number;
  height: number;
  puts: { width: number; height: number }[] = [];
  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }
  getContext() {
    return { putImageData: (image: { width: number; height: number }) => this.puts.push(image) };
  }
}

function scene(overrides: Partial<PlateScene> = {}): PlateScene {
  return {
    temperature: [
      [0, 50, 100],
      [0, 50, 100],
      [0, 50, 100],
      [0, 50, 100],
    ],
    x: [0, 1, 2, 3],
    y: [0, 1, 2],
    min: 0,
    max: 100,
    colormap: "inferno",
    isotherms: [],
    flux: null,
    gradient: null,
    probe: null,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  colormapRgb.mockClear();
});

describe("paintThermalPlate", () => {
  it("paints one pixel per node through the LUT, then scales once", () => {
    vi.stubGlobal("OffscreenCanvas", FakeOffscreen);
    const { ctx, rec } = fakeContext();
    paintThermalPlate(ctx, 720, 720, scene());

    expect(colormapRgb).not.toHaveBeenCalled();
    expect(rec.images).toHaveLength(1);
    const [image] = rec.images;
    expect([image.width, image.height]).toEqual([4, 3]);
    const lut = colormapLut("inferno");
    // Node (i, j) sits at column i, row j. Cold j = 0, hot j = 2.
    const at = (i: number, j: number) => Array.from(image.data.slice((j * 4 + i) * 4, (j * 4 + i) * 4 + 4));
    expect(at(2, 0)).toEqual([lut[0], lut[1], lut[2], 255]);
    expect(at(0, 2)).toEqual([lut[255 * 3], lut[255 * 3 + 1], lut[255 * 3 + 2], 255]);
    const mid = Math.round(0.5 * 255) * 3;
    expect(at(3, 1)).toEqual([lut[mid], lut[mid + 1], lut[mid + 2], 255]);

    expect(rec.drawImage).toHaveLength(1);
    expect(rec.drawImage[0].slice(1)).toEqual([0.5, 0.5, 3, 2, 0, 0, 720, 720]);
  });

  it("reuses one scratch canvas between frames", () => {
    vi.stubGlobal("OffscreenCanvas", FakeOffscreen);
    const sources = [fakeContext(), fakeContext()].map(({ ctx, rec }) => {
      paintThermalPlate(ctx, 100, 100, scene());
      return rec.drawImage[0][0];
    });
    expect(sources[0]).toBe(sources[1]);
  });

  it("strokes all vectors and isotherm lines with a fixed number of paths", () => {
    vi.stubGlobal("OffscreenCanvas", FakeOffscreen);
    const { ctx, rec } = fakeContext();
    const samples = Array.from({ length: 30 }, (_, k) => ({
      i: 1,
      j: 1,
      x: 1 + (k % 2) * 0.5,
      y: 1,
      qx: 1,
      qy: 0.5,
      magnitude: 1.1,
    }));
    const line = (level: number) => ({
      level,
      lines: [
        { points: [{ x: 0, y: level }, { x: 1, y: level }, { x: 2, y: level }, { x: 3, y: level }], closed: false },
        { points: [{ x: 0, y: level }, { x: 1, y: level }], closed: false },
      ],
    });
    paintThermalPlate(ctx, 200, 200, scene({ flux: samples, isotherms: [line(0.5), line(1), line(1.5)] }));
    // Isotherms: 2 strokes. Flux: 1 shaft stroke. Frame: 1 strokeRect (not counted).
    expect(rec.strokes).toBe(3);
    expect(rec.fills).toBe(1);
  });

  it("rejects non-finite or ragged temperatures", () => {
    vi.stubGlobal("OffscreenCanvas", FakeOffscreen);
    const { ctx } = fakeContext();
    const bad = scene({ temperature: [[0, 1, 2], [0, Number.NaN, 2], [0, 1, 2], [0, 1, 2]] });
    expect(() => paintThermalPlate(ctx, 100, 100, bad)).toThrow(InvalidInputError);
    const ragged = scene({ temperature: [[0, 1, 2], [0, 1], [0, 1, 2], [0, 1, 2]] });
    expect(() => paintThermalPlate(ctx, 100, 100, ragged)).toThrow(InvalidInputError);
  });

  it("paints nothing for an empty canvas or grid", () => {
    const { ctx, rec } = fakeContext();
    paintThermalPlate(ctx, 0, 100, scene());
    paintThermalPlate(ctx, 100, 100, scene({ x: [0], temperature: [[1]] }));
    expect(rec.images).toHaveLength(0);
  });
});
