import { describe, expect, it } from "vitest";
import {
  COLORMAP_IDS,
  COLORMAP_LUT_SIZE,
  colorbarGradient,
  colormapCss,
  colormapLut,
  colormapRgb,
  formatTemperature,
  isColormapId,
  relativeLuminance,
  temperatureUnit,
} from "@/thermal/colormaps.ts";

describe("temperature colormaps", () => {
  it("offers the five scientific scales, with inferno first", () => {
    expect(COLORMAP_IDS).toEqual(["inferno", "viridis", "magma", "plasma", "coolwarm"]);
    expect(isColormapId("inferno")).toBe(true);
    expect(isColormapId("jet")).toBe(false);
  });

  it("clamps the unit interval and parks a flat range at mid-scale", () => {
    expect(temperatureUnit(0, 0, 100)).toBe(0);
    expect(temperatureUnit(100, 0, 100)).toBe(1);
    expect(temperatureUnit(50, 0, 100)).toBe(0.5);
    expect(temperatureUnit(-10, 0, 100)).toBe(0);
    expect(temperatureUnit(110, 0, 100)).toBe(1);
    expect(temperatureUnit(5, 5, 5)).toBe(0.5);
    expect(temperatureUnit(Number.NaN, 0, 1)).toBe(0.5);
  });

  it("keeps inferno dark at the cold end and bright at the hot end", () => {
    const cold = colormapRgb("inferno", 0);
    const hot = colormapRgb("inferno", 1);
    expect(cold).toEqual({ r: 0, g: 0, b: 4 });
    expect(hot).toEqual({ r: 252, g: 255, b: 164 });
    expect(relativeLuminance(hot)).toBeGreaterThan(relativeLuminance(cold));
    const samples = [0, 0.25, 0.5, 0.75, 1].map((t) => relativeLuminance(colormapRgb("inferno", t)));
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i]).toBeGreaterThan(samples[i - 1]);
    }
  });

  it("anchors viridis, magma, and plasma at their published endpoints", () => {
    expect(colormapRgb("viridis", 0)).toEqual({ r: 68, g: 1, b: 84 });
    expect(colormapRgb("viridis", 1)).toEqual({ r: 253, g: 231, b: 37 });
    expect(colormapRgb("magma", 0)).toEqual({ r: 0, g: 0, b: 4 });
    expect(colormapRgb("magma", 1)).toEqual({ r: 252, g: 253, b: 191 });
    expect(colormapRgb("plasma", 0)).toEqual({ r: 13, g: 8, b: 135 });
    expect(colormapRgb("plasma", 1)).toEqual({ r: 240, g: 249, b: 33 });
  });

  it("makes coolwarm blue, neutral, then red", () => {
    const cold = colormapRgb("coolwarm", 0);
    const mid = colormapRgb("coolwarm", 0.5);
    const hot = colormapRgb("coolwarm", 1);
    expect(cold.b).toBeGreaterThan(cold.r);
    expect(hot.r).toBeGreaterThan(hot.b);
    expect(Math.abs(mid.r - mid.g)).toBeLessThan(30);
    expect(Math.abs(mid.g - mid.b)).toBeLessThan(30);
    expect(relativeLuminance(mid)).toBeGreaterThan(relativeLuminance(cold));
    expect(relativeLuminance(mid)).toBeGreaterThan(relativeLuminance(hot));
  });

  it("clamps out-of-range samples and formats a CSS color plus a top-hot gradient", () => {
    expect(colormapRgb("viridis", -1)).toEqual(colormapRgb("viridis", 0));
    expect(colormapRgb("viridis", 2)).toEqual(colormapRgb("viridis", 1));
    expect(colormapCss("inferno", 0)).toBe("rgb(0,0,4)");
    expect(colorbarGradient("inferno").startsWith("linear-gradient(to bottom,")).toBe(true);
    expect(colorbarGradient("inferno")).toContain("rgb(252,255,164)");
  });

  it("formats temperatures with a fixed scale or an exponent", () => {
    expect(formatTemperature(20)).toBe("20.00");
    expect(formatTemperature(0.5)).toBe("0.50");
    expect(formatTemperature(0.00012)).toBe("1.20e-4");
    expect(formatTemperature(Number.NaN)).toBe("—");
  });

  it("caches a 256-entry LUT per colormap that matches colormapRgb", () => {
    for (const id of COLORMAP_IDS) {
      const lut = colormapLut(id);
      expect(lut).toBe(colormapLut(id));
      expect(lut.length).toBe(COLORMAP_LUT_SIZE * 3);
      for (const k of [0, 1, 64, 127, 128, 200, 254, 255]) {
        const { r, g, b } = colormapRgb(id, k / (COLORMAP_LUT_SIZE - 1));
        expect([lut[k * 3], lut[k * 3 + 1], lut[k * 3 + 2]]).toEqual([r, g, b]);
      }
    }
    expect(colormapLut("inferno")).not.toBe(colormapLut("viridis"));
  });
});
