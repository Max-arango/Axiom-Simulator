// Shared plot engine for /calc v2.
import { CALC_LIMITS, type CalcResult, type Localized } from "./types";
import { parseSym, evalSym, containsCall, type Sym } from "./sym";
import { type CalcPlotData, type CalcPlotCurve } from "./types";
import { expandDefinedCalls, hasUnknownWords, unknownWordsError } from "./functions";

type PlotRange = [number, number] | undefined;

function parseRangeOpts(q: string): { range: PlotRange; rest: string } {
  const m = q.match(/from\s+x\s*=\s*(-?\d+\.?\d*)\s+to\s+(-?\d+\.?\d*)/i);
  if (m) {
    const a = parseFloat(m[1]);
    const b = parseFloat(m[2]);
    return { range: [a, b], rest: q.slice(m[0].length).trim() };
  }
  return { range: undefined, rest: q };
}

function buildFunctionPlot(exprs: { label: string; expr: Sym }[], range?: PlotRange): CalcPlotData {
  const maxSamples = CALC_LIMITS.maxPlotSamples;
  const x0 = range?.[0] ?? -10;
  const x1 = range?.[1] ?? 10;
  const n = Math.max(2, Math.min(maxSamples, 400));

  const curves: CalcPlotCurve[] = [];

  for (const { label, expr } of exprs) {
    const segments: { x: number; y: number }[][] = [];
    let currentSeg: { x: number; y: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const x = x0 + (i / n) * (x1 - x0);
      const y = evalSym(expr, { x });
      if (!Number.isFinite(y)) {
        if (currentSeg.length > 1) segments.push(currentSeg);
        currentSeg = [];
        continue;
      }
      const prev = currentSeg[currentSeg.length - 1];
      if (prev && prev.y * y < 0 && Math.abs(prev.y) > 10 && Math.abs(y) > 10) {
        if (currentSeg.length > 1) segments.push(currentSeg);
        currentSeg = [];
      }
      currentSeg.push({ x, y });
    }
    if (currentSeg.length > 1) segments.push(currentSeg);

    const dash = containsCall(expr, "sec") || containsCall(expr, "csc");
    curves.push({ label, segments, dashed: dash });
  }

  // Auto range: robust percentile trimming keeps asymptotes from crushing the curve.
  const finiteYs: number[] = [];
  for (const curve of curves) {
    for (const seg of curve.segments) {
      for (const p of seg) {
        if (Number.isFinite(p.y)) finiteYs.push(p.y);
      }
    }
  }
  finiteYs.sort((a, b) => a - b);
  const at = (q: number): number => {
    if (finiteYs.length === 0) return 0;
    const index = Math.min(finiteYs.length - 1, Math.max(0, Math.floor((finiteYs.length - 1) * q)));
    return finiteYs[index] ?? 0;
  };
  const rawMin = at(0);
  const rawMax = at(1);
  const robustMin = at(0.1);
  const robustMax = at(0.9);
  const rawSpan = rawMax - rawMin;
  const robustSpan = robustMax - robustMin;
  const useRobust = robustSpan > 0 && rawSpan > robustSpan * 4;
  const minY = useRobust ? robustMin : rawMin;
  const maxY = useRobust ? robustMax : rawMax;
  // Add padding
  const yRangePad = (maxY - minY) * 0.1 || 1;
  const yMin = finiteYs.length === 0 ? 0 : minY - yRangePad;
  const yMax = finiteYs.length === 0 ? 1 : maxY + yRangePad;

  const finalCurves: CalcPlotCurve[] = useRobust
    ? curves.map((curve) => ({
        ...curve,
        segments: curve.segments
          .map((seg) => seg.filter((p) => p.y >= yMin && p.y <= yMax))
          .filter((seg) => seg.length > 1),
      }))
    : curves;

  // x range with padding
  let xMin = Infinity, xMax = -Infinity;
  for (const curve of finalCurves) {
    for (const seg of curve.segments) {
      for (const p of seg) {
        if (Number.isFinite(p.x)) {
          if (p.x < xMin) xMin = p.x;
          if (p.x > xMax) xMax = p.x;
        }
      }
    }
  }
  const xRangePad = (xMax - xMin) * 0.1 || 1;
  const xMinFinal = xMin === Infinity ? -10 : xMin - xRangePad;
  const xMaxFinal = xMax === Infinity ? 10 : xMax + xRangePad;

  return {
    xRange: [xMinFinal, xMaxFinal],
    yRange: [yMin, yMax],
    curves: finalCurves,
    ariaLabel: { en: "Plot", es: "Gráfica" },
  };
}

type ConicCoeffs = { readonly A: number; readonly B: number; readonly C: number; readonly D: number; readonly E: number; readonly F: number };
type PlotPoint = { x: number; y: number };

function conicValue(c: ConicCoeffs, x: number, y: number): number {
  return c.A * x * x + c.B * x * y + c.C * y * y + c.D * x + c.E * y + c.F;
}

function conicWindow(c: ConicCoeffs): { x0: number; x1: number; y0: number; y1: number } {
  const { A, B, C, D, E } = c;
  const K = 4 * A * C - B * B;
  let cx = 0;
  let cy = 0;
  let scale = 0;
  if (Number.isFinite(K) && Math.abs(K) > 1e-9) {
    const h = (B * E - 2 * C * D) / K;
    const k = (B * D - 2 * A * E) / K;
    if (Number.isFinite(h) && Number.isFinite(k) && Math.abs(h) < 1e4 && Math.abs(k) < 1e4) {
      cx = h;
      cy = k;
      const rhs = -conicValue(c, cx, cy);
      const disc = Math.hypot(A - C, B);
      for (const lam of [(A + C + disc) / 2, (A + C - disc) / 2]) {
        const ratio = rhs / lam;
        if (Math.abs(lam) > 1e-9 && Number.isFinite(ratio) && ratio > 0) {
          const axis = Math.sqrt(ratio);
          if (Number.isFinite(axis)) scale = Math.max(scale, axis);
        }
      }
    }
  }
  if (Number.isFinite(scale) && scale > 0 && scale <= 1e4) {
    const half = Math.min(40, Math.max(2, scale * 2.2));
    return { x0: cx - half, x1: cx + half, y0: cy - half, y1: cy + half };
  }
  let bestX = 0;
  let bestY = 0;
  let bestDist = Infinity;
  for (let i = -10; i <= 10; i++) {
    for (let j = -10; j <= 10; j++) {
      const f = conicValue(c, i, j);
      const gx = 2 * A * i + B * j + D;
      const gy = B * i + 2 * C * j + E;
      const g = Math.hypot(gx, gy);
      const dist = g > 1e-9 ? Math.abs(f) / g : Math.abs(f);
      if (Number.isFinite(dist) && dist < bestDist) {
        bestDist = dist;
        bestX = i;
        bestY = j;
      }
    }
  }
  return { x0: bestX - 8, x1: bestX + 8, y0: bestY - 8, y1: bestY + 8 };
}

function buildImplicitConicPlot(coeffs: ConicCoeffs, label?: string): CalcPlotData {
  const s = label || "Conic";
  const valid = Object.values(coeffs).every((v) => Number.isFinite(v));
  const win = valid ? conicWindow(coeffs) : { x0: -10, x1: 10, y0: -10, y1: 10 };
  const paths: PlotPoint[][] = [];

  if (valid) {
    const nx = 48;
    const ny = 48;
    const dx = (win.x1 - win.x0) / nx;
    const dy = (win.y1 - win.y0) / ny;
    const stride = nx + 1;
    const vals = new Float64Array(stride * (ny + 1));
    for (let j = 0; j <= ny; j++) {
      const y = win.y0 + j * dy;
      for (let i = 0; i <= nx; i++) {
        vals[j * stride + i] = conicValue(coeffs, win.x0 + i * dx, y);
      }
    }
    const edgePoints: (PlotPoint | undefined)[] = new Array(2 * stride * (ny + 1));
    const edgePoint = (id: number): PlotPoint | undefined => {
      if (edgePoints[id] !== undefined) return edgePoints[id];
      const idx = Math.floor(id / 2);
      const j = Math.floor(idx / stride);
      const i = idx - j * stride;
      const horizontal = id % 2 === 0;
      const a = vals[j * stride + i];
      const b = horizontal ? vals[j * stride + i + 1] : vals[(j + 1) * stride + i];
      const denom = a - b;
      const t = Math.abs(denom) < 1e-15 ? 0.5 : Math.min(1, Math.max(0, a / denom));
      const p: PlotPoint = horizontal
        ? { x: win.x0 + (i + t) * dx, y: win.y0 + j * dy }
        : { x: win.x0 + i * dx, y: win.y0 + (j + t) * dy };
      edgePoints[id] = p;
      return p;
    };

    type Link = { a: number; b: number };
    const links: Link[] = [];
    const addLink = (a: number, b: number): void => {
      if (edgePoint(a) && edgePoint(b)) links.push({ a, b });
    };
    const hId = (i: number, j: number) => 2 * (j * stride + i);
    const vId = (i: number, j: number) => 2 * (j * stride + i) + 1;

    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const v00 = vals[j * stride + i] >= 0;
        const v10 = vals[j * stride + i + 1] >= 0;
        const v11 = vals[(j + 1) * stride + i + 1] >= 0;
        const v01 = vals[(j + 1) * stride + i] >= 0;
        const mask = (v00 ? 1 : 0) | (v10 ? 2 : 0) | (v11 ? 4 : 0) | (v01 ? 8 : 0);
        const bottom = hId(i, j);
        const right = vId(i + 1, j);
        const top = hId(i, j + 1);
        const left = vId(i, j);
        switch (mask) {
          case 1: case 14: addLink(bottom, left); break;
          case 2: case 13: addLink(bottom, right); break;
          case 3: case 12: addLink(left, right); break;
          case 4: case 11: addLink(top, right); break;
          case 6: case 9: addLink(bottom, top); break;
          case 7: case 8: addLink(top, left); break;
          case 5: case 10: {
            const center = conicValue(coeffs, win.x0 + (i + 0.5) * dx, win.y0 + (j + 0.5) * dy) >= 0;
            if (center) {
              addLink(bottom, right);
              addLink(top, left);
            } else {
              addLink(bottom, left);
              addLink(top, right);
            }
            break;
          }
        }
      }
    }

    const attached = new Map<number, { link: number; other: number }[]>();
    for (let li = 0; li < links.length; li++) {
      const link = links[li];
      const aList = attached.get(link.a) ?? [];
      aList.push({ link: li, other: link.b });
      attached.set(link.a, aList);
      const bList = attached.get(link.b) ?? [];
      bList.push({ link: li, other: link.a });
      attached.set(link.b, bList);
    }
    const visited = new Uint8Array(links.length);
    const takeNext = (edge: number): number | undefined => {
      for (const item of attached.get(edge) ?? []) {
        if (visited[item.link]) continue;
        visited[item.link] = 1;
        return item.other;
      }
      return undefined;
    };
    for (let li = 0; li < links.length; li++) {
      if (visited[li]) continue;
      visited[li] = 1;
      const first = links[li];
      const pa = edgePoint(first.a);
      const pb = edgePoint(first.b);
      if (!pa || !pb) continue;
      const path: PlotPoint[] = [pa, pb];
      let edge = first.b;
      while (true) {
        const other = takeNext(edge);
        if (other === undefined) break;
        const far = edgePoint(other);
        if (!far) break;
        path.push(far);
        edge = other;
      }
      edge = first.a;
      while (true) {
        const other = takeNext(edge);
        if (other === undefined) break;
        const far = edgePoint(other);
        if (!far) break;
        path.unshift(far);
        edge = other;
      }
      if (path.length > 1) paths.push(path);
    }
  }

  return {
    xRange: [win.x0, win.x1],
    yRange: [win.y0, win.y1],
    curves: [{
      label: s,
      segments: paths,
      dashed: false,
    }],
    implicit: undefined,
    ariaLabel: { en: "Conic plot", es: "Gráfica de conica" },
  };
}

function buildTaylorPlot(expr: Sym, taylorPoly: Sym, center: number, range?: PlotRange): CalcPlotData {
  const maxSamples = CALC_LIMITS.maxPlotSamples;
  const x0 = range?.[0] ?? center - 5;
  const x1 = range?.[1] ?? center + 5;

  const n = Math.max(2, Math.min(maxSamples, 400));
  const step = (x1 - x0) / n;

  const funcPoints: { x: number; y: number }[] = [];
  const taylorPoints: { x: number; y: number }[] = [];

  for (let i = 0; i <= n; i++) {
    const x = x0 + i * step;
    const y = evalSym(expr, { x });
    if (Number.isFinite(y)) funcPoints.push({ x, y });
    const ty = evalSym(taylorPoly, { x });
    if (Number.isFinite(ty)) taylorPoints.push({ x, y: ty });
  }

  // Auto range from the function's finite values, robust like buildFunctionPlot:
  // percentile trimming keeps asymptotes from crushing the curve.
  const ys = funcPoints.map((p) => p.y).sort((a, b) => a - b);
  const at = (q: number): number => {
    if (ys.length === 0) return 0;
    const index = Math.min(ys.length - 1, Math.max(0, Math.floor((ys.length - 1) * q)));
    return ys[index] ?? 0;
  };
  const rawMin = at(0);
  const rawMax = at(1);
  const robustMin = at(0.1);
  const robustMax = at(0.9);
  const rawSpan = rawMax - rawMin;
  const robustSpan = robustMax - robustMin;
  const useRobust = ys.length > 0 && robustSpan > 0 && rawSpan > robustSpan * 4;
  const minY = useRobust ? robustMin : rawMin;
  const maxY = useRobust ? robustMax : rawMax;
  const pad = ys.length === 0 ? 0 : (maxY - minY) * 0.25 || 1;
  const yMin = ys.length === 0 ? -10 : minY - pad;
  const yMax = ys.length === 0 ? 10 : maxY + pad;

  // Keep drawn points inside the y-range: the polynomial is only shown where it
  // stays within a reasonable multiple of the function's range.
  const clip = (points: readonly { x: number; y: number }[]): { x: number; y: number }[][] => {
    const segments: { x: number; y: number }[][] = [];
    let current: { x: number; y: number }[] = [];
    for (const p of points) {
      if (p.y >= yMin && p.y <= yMax) {
        current.push(p);
      } else {
        if (current.length > 1) segments.push(current);
        current = [];
      }
    }
    if (current.length > 1) segments.push(current);
    return segments;
  };

  return {
    xRange: [x0, x1],
    yRange: [yMin, yMax],
    curves: [
      {
        label: "f(x)",
        segments: clip(funcPoints),
        dashed: false,
      },
      {
        label: {
          en: `T_n(x) around x=${center}`,
          es: `T_n(x) alrededor de x=${center}`,
        },
        segments: clip(taylorPoints),
        dashed: true,
      },
    ],
    ariaLabel: { en: "Taylor plot", es: "Gráfica de Taylor" },
  };
}

export function solvePlot(q: string, opts?: { definitions?: readonly { name: string; params: readonly string[]; body: string }[] }): CalcResult | null {
  const normalized = q.trim().toLowerCase();
  let rest = normalized;

  // Check for plot commands
  if (!/^plot\s/.test(normalized) && !/^grafica\s/.test(normalized) && !/^graph\s/.test(normalized)) {
    return null;
  }

  // Remove the command prefix
  rest = normalized.replace(/^(plot|grafica|graph)\s+/i, "").trim();

  const { range, rest: restAfterRange } = parseRangeOpts(rest);
  rest = restAfterRange;

  // Parse the expressions
  // Split by comma at top level
  const exprStrings: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      exprStrings.push(rest.slice(start, i).trim());
      start = i + 1;
    }
  }
  exprStrings.push(rest.slice(start).trim());

  const exprs: { label: string; expr: Sym }[] = [];
  const defs = opts?.definitions ?? [];
  for (const es of exprStrings) {
    if (es.length === 0) continue;
    // Try to parse the expression
    const parseResult = parseSym(es);
    if (parseResult.ok) {
      if (hasUnknownWords(parseResult.expr, defs)) return unknownWordsError(q);
      const expanded = expandDefinedCalls(parseResult.expr, defs);
      if (expanded === null) return unknownWordsError(q);
      // Extract a label: first ident or "name->expr"
      const firstIdent = es.match(/^([a-zA-Z]\w*)/);
      const label = firstIdent ? firstIdent[1] : "f";
      exprs.push({ label, expr: expanded });
    } else {
      // Can't parse - skip
      continue;
    }
  }

  if (exprs.length === 0) return null;

  // Build the plot
  if (exprs.length === 1) {
    return {
      ok: true,
      domain: "plot",
      query: q,
      interpretation: { en: `Plot of ${exprs[0].label}`, es: `Gráfica de ${exprs[0].label}` },
      result: { en: "Plot generated", es: "Gráfica generada" },
      copyText: "Plot generated",
      steps: [],
      pods: [{
        id: "plot",
        title: { en: "Plot", es: "Gráfica" },
        plot: buildFunctionPlot(exprs, range),
      }],
    };
  } else {
    return {
      ok: true,
      domain: "plot",
      query: q,
      interpretation: { en: `Plot of ${exprs.map((e) => e.label).join(", ")}`, es: `Gráfica de ${exprs.map((e) => e.label).join(", ")}` },
      result: { en: "Plot generated", es: "Gráfica generada" },
      copyText: "Plot generated",
      steps: [],
      pods: [{
        id: "plot",
        title: { en: "Plot", es: "Gráfica" },
        plot: buildFunctionPlot(exprs, range),
      }],
    };
  }
}

export { buildFunctionPlot, buildImplicitConicPlot, buildTaylorPlot };
