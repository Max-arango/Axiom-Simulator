// Perceptually uniform temperature scales for the Thermal Lab plate.
//
// Stops are the published matplotlib / Moreland anchors. Between stops the
// sample is linear in Oklab, so a sparse table still paints a smooth ramp
// instead of banding in sRGB. Endpoints return the anchor exactly.

export const COLORMAP_IDS = ["inferno", "viridis", "magma", "plasma", "coolwarm"] as const;

export type ColormapId = (typeof COLORMAP_IDS)[number];

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Stop {
  t: number;
  hex: string;
}

const INFERNO: readonly Stop[] = [
  { t: 0, hex: "#000004" },
  { t: 0.13, hex: "#1b0c41" },
  { t: 0.25, hex: "#4a0c6b" },
  { t: 0.38, hex: "#781c6d" },
  { t: 0.5, hex: "#a52c60" },
  { t: 0.63, hex: "#cf4446" },
  { t: 0.75, hex: "#ed6925" },
  { t: 0.88, hex: "#fb9b06" },
  { t: 1, hex: "#fcffa4" },
];

const VIRIDIS: readonly Stop[] = [
  { t: 0, hex: "#440154" },
  { t: 0.13, hex: "#482475" },
  { t: 0.25, hex: "#414487" },
  { t: 0.38, hex: "#355f8d" },
  { t: 0.5, hex: "#2a788e" },
  { t: 0.63, hex: "#21918c" },
  { t: 0.75, hex: "#22a884" },
  { t: 0.88, hex: "#44bf70" },
  { t: 1, hex: "#fde725" },
];

const MAGMA: readonly Stop[] = [
  { t: 0, hex: "#000004" },
  { t: 0.1, hex: "#140e36" },
  { t: 0.2, hex: "#3b0f70" },
  { t: 0.3, hex: "#641a80" },
  { t: 0.4, hex: "#8c2981" },
  { t: 0.5, hex: "#b73779" },
  { t: 0.6, hex: "#de4968" },
  { t: 0.7, hex: "#f7705c" },
  { t: 0.8, hex: "#fe9f6d" },
  { t: 0.9, hex: "#fecf92" },
  { t: 1, hex: "#fcfdbf" },
];

const PLASMA: readonly Stop[] = [
  { t: 0, hex: "#0d0887" },
  { t: 0.13, hex: "#46039f" },
  { t: 0.25, hex: "#7201a8" },
  { t: 0.38, hex: "#9c179e" },
  { t: 0.5, hex: "#bd3786" },
  { t: 0.63, hex: "#d8576b" },
  { t: 0.75, hex: "#ed7953" },
  { t: 0.88, hex: "#fb9f3a" },
  { t: 1, hex: "#f0f921" },
];

const COOLWARM: readonly Stop[] = [
  { t: 0, hex: "#3b4cc0" },
  { t: 0.15, hex: "#6788ee" },
  { t: 0.35, hex: "#9bbff9" },
  { t: 0.5, hex: "#dddcd8" },
  { t: 0.65, hex: "#f4b39a" },
  { t: 0.85, hex: "#e36a53" },
  { t: 1, hex: "#b40426" },
];

const TABLES: Record<ColormapId, readonly Stop[]> = {
  inferno: INFERNO,
  viridis: VIRIDIS,
  magma: MAGMA,
  plasma: PLASMA,
  coolwarm: COOLWARM,
};

export function isColormapId(value: string): value is ColormapId {
  return (COLORMAP_IDS as readonly string[]).includes(value);
}

export function colormapStops(id: ColormapId): readonly Stop[] {
  return TABLES[id];
}

function hexRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function srgbToLinear(channel: number): number {
  const u = channel / 255;
  return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, v)) * 255);
}

interface Lab {
  L: number;
  a: number;
  b: number;
}

function rgbToOklab(rgb: Rgb): Lab {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function oklabToRgb(lab: Lab): Rgb {
  const l = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
  const m = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
  const s = lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b;
  const l3 = l * l * l;
  const m3 = m * m * m;
  const s3 = s * s * s;
  return {
    r: linearToSrgb(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3),
    g: linearToSrgb(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3),
    b: linearToSrgb(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3),
  };
}

/** Clamp a temperature into the unit interval. A flat range sits at mid-scale. */
export function temperatureUnit(value: number, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max)) return 0.5;
  const span = max - min;
  if (!(span > 1e-12)) return 0.5;
  const t = (value - min) / span;
  if (!Number.isFinite(t)) return 0.5;
  return Math.max(0, Math.min(1, t));
}

/** Sample a colormap. t is clamped to [0, 1]. Anchors are exact. */
export function colormapRgb(id: ColormapId, t: number): Rgb {
  const stops = TABLES[id];
  const u = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0.5;
  if (u <= stops[0].t) return hexRgb(stops[0].hex);
  const last = stops[stops.length - 1];
  if (u >= last.t) return hexRgb(last.hex);
  let hi = 1;
  while (hi < stops.length && stops[hi].t < u) hi += 1;
  const right = stops[hi];
  const left = stops[hi - 1];
  if (u === right.t) return hexRgb(right.hex);
  const span = right.t - left.t;
  const f = span > 0 ? (u - left.t) / span : 0;
  const a = rgbToOklab(hexRgb(left.hex));
  const b = rgbToOklab(hexRgb(right.hex));
  return oklabToRgb({
    L: a.L + f * (b.L - a.L),
    a: a.a + f * (b.a - a.a),
    b: a.b + f * (b.b - a.b),
  });
}

export const COLORMAP_LUT_SIZE = 256;

const LUT_CACHE = new Map<ColormapId, Uint8ClampedArray>();

/**
 * 256 RGB triples (r, g, b, r, g, b, …) sampling the map at k / 255.
 * Built once per colormap and shared, so callers must not mutate it.
 */
export function colormapLut(id: ColormapId): Uint8ClampedArray {
  const cached = LUT_CACHE.get(id);
  if (cached) return cached;
  const lut = new Uint8ClampedArray(COLORMAP_LUT_SIZE * 3);
  for (let k = 0; k < COLORMAP_LUT_SIZE; k++) {
    const { r, g, b } = colormapRgb(id, k / (COLORMAP_LUT_SIZE - 1));
    lut[k * 3] = r;
    lut[k * 3 + 1] = g;
    lut[k * 3 + 2] = b;
  }
  LUT_CACHE.set(id, lut);
  return lut;
}

export function colormapCss(id: ColormapId, t: number): string {
  const { r, g, b } = colormapRgb(id, t);
  return `rgb(${r},${g},${b})`;
}

/** CSS linear-gradient from hot (top) to cold (bottom). */
export function colorbarGradient(id: ColormapId): string {
  const stops = [1, 0.75, 0.5, 0.25, 0];
  const parts = stops.map((t, i) => `${colormapCss(id, t)} ${(i / (stops.length - 1)) * 100}%`);
  return `linear-gradient(to bottom, ${parts.join(", ")})`;
}

/** Relative luminance in [0, 1], for contrast checks. */
export function relativeLuminance(rgb: Rgb): number {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function formatTemperature(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (abs !== 0 && (abs < 0.01 || abs >= 1000)) return value.toExponential(2);
  return value.toFixed(2);
}
