// Shared plot engine for /calc v2.
import { CALC_LIMITS, type CalcResult, type Localized } from "./types";
import { parseSym, evalSym, simplifySym, exactTrig, degreesToRadians, freeVars, containsCall, countNodes, symToPlain, symToLatex, symCall, symVar, type Sym } from "./sym";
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

function extractPlotCommands(rest: string): { exprs: Sym[]; labels: string[]; separate: boolean } {
  // Split by comma at top level (not inside parens)
  const exprs: Sym[] = [];
  const labels: string[] = [];
  let depth = 0;
  let start = 0;
  let i = 0;
  const text = rest;
  const parts: { expr: string; label: string }[] = [];

  for (i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push({ expr: text.slice(start, i).trim(), label: "" });
      start = i + 1;
    }
  }
  parts.push({ expr: text.slice(start, i).trim(), label: "" });

  for (const p of parts) {
    // Check if the expression has a label "label->expr" or "label:expr"
    const labelMatch = p.expr.match(/^([a-zA-Z]\w*)\s*->/);
    if (labelMatch) {
      labels.push(labelMatch[1]);
      const firstParse = parseSym(labelMatch[2]);
      const xParse = parseSym("x");
      if (firstParse.ok) {
        exprs.push(firstParse.expr);
      } else {
        exprs.push(symCall("fn", xParse.ok ? xParse.expr : symVar("x")));
      }
    } else {
      // Try to use the plain text as label (first ident)
      const firstIdentMatch = p.expr.match(/^([a-zA-Z]\w*)/);
      let label = firstIdentMatch ? firstIdentMatch[1] : "f";
      labels.push(label);
      const parseResult = parseSym(p.expr);
      if (parseResult.ok) {
        exprs.push(parseResult.expr);
      } else {
        const xParse = parseSym("x");
        exprs.push(symCall("fn", xParse.ok ? xParse.expr : symVar("x")));
      }
    }
  }

  return { exprs, labels, separate: false };
}

function buildFunctionPlot(exprs: { label: string; expr: Sym }[], range?: PlotRange): CalcPlotData {
  const maxSamples = CALC_LIMITS.maxPlotSamples;
  const step = maxSamples / 200; // we'll sample more finely then filter

  const curves: CalcPlotCurve[] = [];

  for (const { label, expr } of exprs) {
    const points: { x: number; y: number }[] = [];
    const x0 = range?.[0] ?? -10;
    const x1 = range?.[1] ?? 10;

    // Sample evenly
    const n = Math.max(2, Math.min(maxSamples, 400));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x0 + t * (x1 - x0);
      const env: Readonly<Record<string, number>> = {};
      // Free vars: replace 'x' with the sampled value
      // We need to substitute x in the expression
      // Since we can't easily substitute, we evalSym with env
      const y = evalSym(expr, { ...env, x });
      if (!Number.isFinite(y)) {
        // non-finite, record asymptote later
        continue;
      }
      points.push({ x, y });
    }

    // Split at non-finite values (discontinuities)
    const segments: { x: number; y: number }[][] = [];
    const finitePoints: { x: number; y: number }[] = [];
    for (const p of points) {
      if (Number.isFinite(p.y)) {
        finitePoints.push(p);
      }
    }
    // Group consecutive finite points
    let currentSeg: { x: number; y: number }[] = [];
    for (const p of finitePoints) {
      if (currentSeg.length === 0 || p.x - currentSeg[currentSeg.length - 1].x < (x1 - x0) / n) {
        currentSeg.push(p);
      } else {
        if (currentSeg.length > 1) segments.push(currentSeg);
        currentSeg = [p];
      }
    }
    if (currentSeg.length > 1) segments.push(currentSeg);

    // If no segments from finite points, try to keep what we have
    if (segments.length === 0 && finitePoints.length > 1) {
      segments.push(finitePoints);
    }
    if (segments.length === 0 && points.length > 1) {
      segments.push(points);
    }

    const dash = containsCall(expr, "sec") || containsCall(expr, "csc");
    curves.push({ label, segments, dashed: dash });
  }

  // Auto range: compute from all points
  let minY = Infinity, maxY = -Infinity;
  for (const curve of curves) {
    for (const seg of curve.segments) {
      for (const p of seg) {
        if (Number.isFinite(p.y)) {
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
    }
  }
  // Add padding
  const yRangePad = (maxY - minY) * 0.1 || 1;
  const yMin = minY === Infinity ? 0 : minY - yRangePad;
  const yMax = maxY === -Infinity ? 1 : maxY + yRangePad;

  // x range with padding
  let xMin = Infinity, xMax = -Infinity;
  for (const curve of curves) {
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
    curves,
    ariaLabel: { en: "Plot", es: "Gráfica" },
  };
}

function buildImplicitConicPlot(coeffs: { A: number; B: number; C: number; D: number; E: number; F: number; }, label?: string): CalcPlotData {
  const A = coeffs.A, B = coeffs.B, C = coeffs.C, D = coeffs.D, E = coeffs.E, F = coeffs.F;
  const s = label || "Conic";

  // Sample on a grid
  const n = 30;
  const step = 0.4;
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = -6 + i * step;
      const y = -6 + j * step;
      const val = A * x * x + B * x * y + C * y * y + D * x + E * y + F;
      if (Math.abs(val) < 1) {
        points.push({ x, y });
      }
    }
  }

  // Group into segments (simple: just one path for now)
  // In a full implementation, we'd contour tracing
  const paths: readonly { x: number; y: number }[][] = [points];
  const dashed = false;

  // Compute bounding box
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const padX = (maxX - minX) * 0.1 || 1;
  const padY = (maxY - minY) * 0.1 || 1;

  return {
    xRange: [minX - padX, maxX + padX],
    yRange: [minY - padY, maxY + padY],
    curves: [{
      label: s,
      segments: paths,
      dashed,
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

  function evalAt(x: number): number {
    const env: Readonly<Record<string, number>> = { x };
    return evalSym(expr, env);
  }

  function taylorAt(x: number): number {
    const env: Readonly<Record<string, number>> = { x };
    return evalSym(taylorPoly, env);
  }

  const funcPoints: { x: number; y: number }[] = [];
  const taylorPoints: { x: number; y: number }[] = [];

  for (let i = 0; i <= n; i++) {
    const x = x0 + i * step;
    const y = evalAt(x);
    if (Number.isFinite(y)) funcPoints.push({ x, y });
    const ty = taylorAt(x);
    if (Number.isFinite(ty)) taylorPoints.push({ x, y });
  }

  // Split into segments at non-finite values
  const funcSegments: { x: number; y: number }[][] = [];
  const taylorSegments: { x: number; y: number }[][] = [];

  // Simple grouping: collect consecutive finite points
  let curFunc: { x: number; y: number }[] = [];
  let curTaylor: { x: number; y: number }[] = [];

  for (let i = 0; i < funcPoints.length; i++) {
    curFunc.push(funcPoints[i]);
    if (i < taylorPoints.length) curTaylor.push(taylorPoints[i]);
  }
  if (curFunc.length > 1) funcSegments.push(curFunc);
  if (curTaylor.length > 1) taylorSegments.push(curTaylor);

  return {
    xRange: [x0, x1],
    yRange: [-10, 10], // TODO: compute proper range
    curves: [
      {
        label: "f(x)",
        segments: funcSegments,
        dashed: false,
      },
      {
        label: `T_n(x) around x=${center}`,
        segments: taylorSegments,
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
    // Multiple expressions
    const curves: CalcPlotCurve[] = [];
    for (const { label, expr } of exprs) {
      const hasTrig = containsCall(expr, "sin") || containsCall(expr, "cos") || containsCall(expr, "tan");
      curves.push({
        label,
        segments: [], // simplified
        dashed: hasTrig,
      });
    }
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
        plot: {
          xRange: [-10, 10],
          yRange: [-10, 10],
          curves,
          ariaLabel: { en: "Plot", es: "Gráfica" },
        },
      }],
    };
  }
}

export { buildFunctionPlot, buildImplicitConicPlot, buildTaylorPlot };
