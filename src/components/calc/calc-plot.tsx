"use client";

import { useEffect, useRef, useState } from "react";

type Point = { x: number; y: number };
type Segment = Point[];
type Segments = Segment[];

interface CalcPlotCurve {
  readonly label: string;
  readonly segments: readonly Segment[];
  readonly dashed?: boolean;
}

interface CalcPlotData {
  readonly xRange: readonly [number, number];
  readonly yRange: readonly [number, number];
  readonly curves: readonly CalcPlotCurve[];
  readonly implicit?: readonly { label: string; paths: readonly Segment[] }[];
  readonly points?: readonly { x: number; y: number; label?: string }[];
  readonly vAsymptotes?: readonly number[];
  readonly hAsymptotes?: readonly number[];
  readonly ariaLabel: { en: string; es: string };
}

const COLORS_LIGHT = [
  "#c2451d",
  "#2e7d6e",
  "#b8811f",
  "#e0673d",
  "#6f42c1",
  "#d946ef",
  "#059669",
  "#dc2626",
];

const COLORS_DARK = [
  "#e0673d",
  "#6f42c1",
  "#d946ef",
  "#059669",
  "#dc2626",
  "#7c3aed",
  "#14b8a6",
  "#ea580c",
];

function getColor(index: number, dark: boolean): string {
  const palette = dark ? COLORS_DARK : COLORS_LIGHT;
  return palette[index % palette.length];
}

function generateTicks(min: number, max: number, step: number): { values: number[]; labels: string[] } {
  const range = max - min;
  let niceStep: number;
  if (range < 1) {
    niceStep = 0.1;
  } else if (range < 10) {
    niceStep = 0.2;
  } else if (range < 50) {
    niceStep = 1;
  } else if (range < 100) {
    niceStep = 2;
  } else if (range < 500) {
    niceStep = 5;
  } else if (range < 1000) {
    niceStep = 10;
  } else if (range < 5000) {
    niceStep = 20;
  } else if (range < 10000) {
    niceStep = 50;
  } else {
    niceStep = 100;
  }

  const order = Math.floor(Math.log10(niceStep));
  const base = 10 ** order;
  const fractional = niceStep / base;
  let niceFrac: number;
  if (fractional <= 2) niceFrac = 1;
  else if (fractional <= 5) niceFrac = 2;
  else niceFrac = 5;
  niceStep = niceFrac * base;

  const nTicks = Math.max(2, Math.ceil(range / niceStep));
  const tickStart = Math.floor(min / niceStep) * niceStep;
  const values: number[] = [];
  const labels: string[] = [];
  for (let i = 0; i <= nTicks; i++) {
    const v = tickStart + i * niceStep;
    if (v >= min && v <= max) {
      values.push(v);
      if (v === Math.floor(v)) {
        labels.push(String(Math.trunc(v)));
      } else {
        const s = v.toString();
        if (s.includes(".") && s.split(".")[1].length > 3) {
          labels.push(v.toFixed(1));
        } else {
          labels.push(s);
        }
      }
    }
  }
  return { values, labels };
}

export function CalcPlotRenderer({ data, lang = "en" }: { data: CalcPlotData; lang?: "en" | "es" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(400);

  const isDark = document.documentElement.classList.contains("dark");
  const palette = isDark ? COLORS_DARK : COLORS_LIGHT;
  const { xRange, yRange, curves, implicit, points, vAsymptotes, hAsymptotes, ariaLabel } = data;
  const xMin = xRange[0],
    xMax = xRange[1],
    yMin = yRange[0],
    yMax = yRange[1];
  const xRangeVal = xMax - xMin;
  const yRangeVal = yMax - yMin;
  const safeXRange = xRangeVal > 0 ? xRangeVal : 1;
  const safeYRange = yRangeVal > 0 ? yRangeVal : 1;

  function xToSvg(x: number): number {
    return ((x - xMin) / safeXRange) * width;
  }
  function yToSvg(y: number): number {
    return height - ((y - yMin) / safeYRange) * height;
  }

  const height = Math.max(300, (width * safeYRange) / safeXRange);

  // Compute asymptote lines
  const asymptotePaths: string[] = [];
  if (vAsymptotes) {
    for (const v of vAsymptotes) {
      const x = xToSvg(v);
      asymptotePaths.push(
        `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="var(--color-line)" stroke-width="1" stroke-dasharray="4 2"/>`,
      );
    }
  }
  if (hAsymptotes) {
    for (const h of hAsymptotes) {
      const y = yToSvg(h);
      asymptotePaths.push(
        `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="var(--color-line)" stroke-width="1" stroke-dasharray="4 2"/>`,
      );
    }
  }

  // Generate x and y axis ticks
  const xticks = generateTicks(xMin, xMax, Math.max(1, (xMax - xMin) / 5));
  const yticks = generateTicks(yMin, yMax, Math.max(1, (yMax - yMin) / 5));

  // Build curve paths
  const curveElements = curves.map((curve, ci) => {
    const color = getColor(ci, isDark);
    const strokeDasharray = curve.dashed ? "4 2" : "";
    const label = curve.label;

    let pathData = "";
    for (const seg of curve.segments) {
      if (seg.length < 2) continue;
      const pts = seg.map((p, i) => {
        const sx = xToSvg(p.x);
        const sy = yToSvg(p.y);
        return i === 0 ? `M${sx},${sy}` : `L${sx},${sy}`;
      });
      pathData += `${pts.join(" ")} `;
    }

    return (
      <g key={curve.label} aria-label={`${label} curve`}>
        <path
          d={pathData}
          stroke={color}
          strokeWidth={2}
          fill="none"
          strokeDasharray={strokeDasharray}
        />
        <text
          x={xToSvg(curve.segments[0]?.[0]?.x ?? xMin) + 5}
          y={yToSvg(curve.segments[0]?.[0]?.y ?? yMin) - 5}
          className="text-xs"
          fill={isDark ? "var(--foreground)" : "var(--color-vermilion-400)"}
        >
          {label}
        </text>
      </g>
    );
  });

  // Build implicit paths
  const implicitElements = (implicit || []).map((imp, ii) => {
    const color = getColor(ii, isDark);
    let pathData = "";
    for (const seg of imp.paths) {
      if (seg.length < 2) continue;
      const pts = seg.map((p) => {
        const sx = xToSvg(p.x);
        const sy = yToSvg(p.y);
        return `${sx},${sy}`;
      });
      pathData += `${pts.join(" ")} `;
    }
    return (
      <g key={imp.label} aria-label={`Implicit: ${imp.label}`}>
        <path
          d={pathData}
          stroke={color}
          strokeWidth={2}
          fill="none"
          strokeDasharray="6 4"
        />
        <text
          x={xToSvg(imp.paths[0]?.[0]?.x ?? xMin) + 5}
          y={yToSvg(imp.paths[0]?.[0]?.y ?? yMin) - 5}
          className="text-xs"
          fill={isDark ? "var(--foreground)" : "var(--color-vermilion-400)"}
        >
          {imp.label}
        </text>
      </g>
    );
  });

  // Axis X
  const axisXElements = xticks.values.map((v, i) => {
    const x = xToSvg(v);
    return [
      <line
        key={i}
        x1={x}
        y1={height}
        x2={x}
        y2={height + 4}
        stroke={isDark ? "var(--color-line)" : "var(--color-line)"}
        strokeWidth={1}
      />,
      <text
        key={`tick-${i}`}
        x={x}
        y={height + 14}
        fill={isDark ? "var(--foreground)" : "var(--color-graphite)"}
      >
        {xticks.labels[i]}
      </text>,
    ];
  });

  // Axis Y
  const axisYElements = yticks.values.map((v, i) => {
    const y = yToSvg(v);
    return [
      <line
        key={i}
        x1={0}
        y1={y}
        x2={-4}
        y2={y}
        stroke={isDark ? "var(--color-line)" : "var(--color-line)"}
        strokeWidth={1}
      />,
      <text
        key={`ytick-${i}`}
        x={-8}
        y={y}
        textAnchor="end"
        fill={isDark ? "var(--foreground)" : "var(--color-graphite)"}
      >
        {yticks.labels[i]}
      </text>,
    ];
  });

  // Grid
  const gridElements: string[] = [];
  xticks.values.forEach((v, i) => {
    const x = xToSvg(v);
    gridElements.push(
      `<line key={i} x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${
        isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"
      }" strokeWidth={1} />`,
    );
  });
  yticks.values.forEach((v, i) => {
    const y = yToSvg(v);
    gridElements.push(
      `<line key={g-${i}} x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${
        isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"
      }" strokeWidth={1} />`,
    );
  });

  // Asymptote lines
  const asymptoteElements = asymptotePaths;

  // Points with labels
  const pointElements = points?.map((pt, pi) => (
    <g key={pi} aria-label={pt.label ?? `Point ${pi}`}>
      <circle
        cx={xToSvg(pt.x)}
        cy={yToSvg(pt.y)}
        r={3}
        fill={isDark ? "var(--foreground)" : "var(--color-vermilion-400)"}
      />
      <text
        x={xToSvg(pt.x) + 5}
        y={yToSvg(pt.y) - 5}
        className="text-xs"
        fill={isDark ? "var(--foreground)" : "var(--color-vermilion-400)"}
      >
        {pt.label ?? ""}
      </text>
    </g>
  )) || [];

  // Legend
  const legendElements = curves.map((curve, ci) => (
    <g key={ci} className="text-xs">
  <line
    x1={0}
    y1={ci * 14}
    x2={8}
    y2={ci * 14 + 1}
    stroke={getColor(ci, isDark)}
        strokeWidth={2}
        strokeDasharray={curve.dashed ? "4 2" : "none"}
      />
      <text
        x={12}
        y={ci * 14 + 9}
        fill={isDark ? "var(--foreground)" : "var(--color-vermilion-400)"}
      >
        {curve.label}
      </text>
    </g>
  ));

  return (
    <div
      ref={ref}
      className="max-w-full overflow-x-hidden min-h-[300px] bg-paper"
      style={{ width: `${width}px`, height: `${height > 300 ? height : 300}px` }}
      role="img"
      aria-label={ariaLabel[lang]}
    >
      <svg
        width={width}
        height={height > 300 ? height : 300}
        viewBox={`0 0 ${width} ${height > 300 ? height : 300}`}
        className="block"
      >
        {/* Grid */}
        {gridElements.length > 0 && <g>{gridElements}</g>}

        {/* Axes */}
        <g className="opacity-70">
          {axisXElements}
          {axisYElements}
          <line
            x1={0}
            y1={height}
            x2={width}
            y2={height}
            stroke={isDark ? "var(--color-line)" : "var(--color-line)"}
            strokeWidth={1}
          />
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={height}
            stroke={isDark ? "var(--color-line)" : "var(--color-line)"}
            strokeWidth={1}
          />
        </g>

        {/* Asymptote lines */}
        {asymptoteElements.length > 0 && <g>{asymptoteElements}</g>}

        {/* Curves */}
        {curveElements}

        {/* Implicit paths */}
        {implicitElements.length > 0 && <g>{implicitElements}</g>}

        {/* Points with labels */}
        {pointElements}

        {/* Legend */}
        {legendElements.length > 0 && (
          <g
            className="mt-3 text-xs"
            style={{ position: "absolute", right: 8, top: 8 }}
          >
            {legendElements}
          </g>
        )}
      </svg>
    </div>
  );
}

CalcPlotRenderer.displayName = "CalcPlotRenderer";
