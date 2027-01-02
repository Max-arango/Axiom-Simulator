"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { CalcPlotData } from "@/lib/calc/types";

type PlotPoint = { readonly x: number; readonly y: number };
type PlotSegment = readonly PlotPoint[];

const MARGIN = { top: 14, right: 14, bottom: 26, left: 40 };
const DEFAULT_WIDTH = 320;
const MIN_WIDTH = 220;

const COLORS = [
  "var(--primary)",
  "var(--color-teal, #2e7d6e)",
  "var(--color-amber, #b8811f)",
  "var(--color-vermilion, #c2451d)",
  "var(--foreground)",
  "var(--muted-foreground)",
] as const;

function getColor(index: number): string {
  return COLORS[index % COLORS.length] ?? COLORS[0];
}

function niceStep(range: number): number {
  if (!Number.isFinite(range) || range <= 0) return 1;
  const raw = range / 6;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  let fraction = 1;
  if (normalized <= 1) fraction = 1;
  else if (normalized <= 2) fraction = 2;
  else if (normalized <= 5) fraction = 5;
  else fraction = 10;
  return fraction * magnitude;
}

function formatTick(value: number, step: number): string {
  const clean = Math.abs(value) < Math.abs(step) * 1e-9 ? 0 : value;
  const rounded = Number(clean.toPrecision(6));
  if (Object.is(rounded, -0) || Math.abs(rounded) < 1e-12) return "0";
  if (Math.abs(rounded) >= 1e6 || Math.abs(rounded) < 1e-4) {
    return rounded.toExponential(1);
  }
  const text = String(rounded);
  return text.length > 8 ? rounded.toPrecision(4) : text;
}

function generateTicks(min: number, max: number): { values: number[]; labels: string[] } {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
    return { values: [], labels: [] };
  }
  const step = niceStep(max - min);
  const start = Math.ceil((min - step * 1e-9) / step) * step;
  const values: number[] = [];
  const labels: string[] = [];
  for (let i = 0; i < 100; i++) {
    const value = start + i * step;
    if (value > max + step * 1e-9) break;
    if (value < min - step * 1e-9) continue;
    const clean = Math.abs(value) < step * 1e-9 ? 0 : value;
    values.push(clean);
    labels.push(formatTick(clean, step));
  }
  return { values, labels };
}

function pathFromSegments(
  segments: readonly PlotSegment[],
  xToSvg: (x: number) => number,
  yToSvg: (y: number) => number,
): string {
  const parts: string[] = [];
  for (const segment of segments) {
    const points = segment.filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y));
    if (points.length < 2) continue;
    parts.push(
      points
        .map((point, index) => {
          const x = Math.round(xToSvg(point.x) * 100) / 100;
          const y = Math.round(yToSvg(point.y) * 100) / 100;
          return `${index === 0 ? "M" : "L"}${x},${y}`;
        })
        .join(" "),
    );
  }
  return parts.join(" ");
}

export function CalcPlotRenderer({ data, lang = "en" }: { data: CalcPlotData; lang?: "en" | "es" }) {
  const ref = useRef<HTMLDivElement>(null);
  const clipId = useId();
  const [width, setWidth] = useState(DEFAULT_WIDTH);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const measured = Math.floor(element.clientWidth) || Math.round(element.getBoundingClientRect().width);
      if (measured > 0) setWidth(Math.max(MIN_WIDTH, measured));
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const xMin = Number.isFinite(data.xRange[0]) ? data.xRange[0] : -10;
  const xMaxRaw = Number.isFinite(data.xRange[1]) ? data.xRange[1] : 10;
  const xMax = xMaxRaw > xMin ? xMaxRaw : xMin + 1;
  const yMin = Number.isFinite(data.yRange[0]) ? data.yRange[0] : -10;
  const yMaxRaw = Number.isFinite(data.yRange[1]) ? data.yRange[1] : 10;
  const yMax = yMaxRaw > yMin ? yMaxRaw : yMin + 1;
  const xSpan = xMax - xMin;
  const ySpan = yMax - yMin;

  const plotWidth = Math.max(1, width - MARGIN.left - MARGIN.right);
  const plotHeight = Math.max(160, Math.min(420, (plotWidth * ySpan) / xSpan));
  const totalHeight = plotHeight + MARGIN.top + MARGIN.bottom;

  const xToSvg = (x: number) => MARGIN.left + ((x - xMin) / xSpan) * plotWidth;
  const yToSvg = (y: number) => MARGIN.top + (1 - (y - yMin) / ySpan) * plotHeight;

  const xticks = generateTicks(xMin, xMax);
  const yticks = generateTicks(yMin, yMax);
  const plotBottom = MARGIN.top + plotHeight;
  const plotRight = MARGIN.left + plotWidth;
  const zeroY = yMin <= 0 && yMax >= 0 ? yToSvg(0) : plotBottom;
  const zeroX = xMin <= 0 && xMax >= 0 ? xToSvg(0) : MARGIN.left;

  const curves = data.curves ?? [];
  const implicit = data.implicit ?? [];
  const points = data.points ?? [];
  const vAsymptotes = (data.vAsymptotes ?? []).filter((value) => Number.isFinite(value));
  const hAsymptotes = (data.hAsymptotes ?? []).filter((value) => Number.isFinite(value));

  const legendItems = [
    ...curves.map((curve, index) => {
      const label = typeof curve.label === "string" ? curve.label : curve.label[lang];
      return {
        key: `curve-${index}-${label}`,
        label,
        color: getColor(index),
        dashed: curve.dashed === true,
      };
    }),
    ...implicit.map((item, index) => ({
      key: `implicit-${index}-${item.label}`,
      label: item.label,
      color: getColor(curves.length + index),
      dashed: false,
    })),
  ];

  return (
    <div ref={ref} className="min-w-0 max-w-full" data-testid="calc-plot">
      {legendItems.length > 0 ? (
        <ul className="mb-2 flex max-w-full flex-wrap gap-x-3 gap-y-1 text-xs text-graphite">
          {legendItems.map((item) => (
            <li key={item.key} className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-0.5 w-4 shrink-0"
                style={{
                  backgroundColor: item.color,
                  ...(item.dashed
                    ? {
                        backgroundImage:
                          "repeating-linear-gradient(to right, currentColor 0 4px, transparent 4px 7px)",
                        backgroundColor: "transparent",
                        color: item.color,
                      }
                    : {}),
                }}
              />
              <span className="break-words [overflow-wrap:anywhere]">{item.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div
        role="img"
        aria-label={data.ariaLabel[lang]}
        className="w-full max-w-full overflow-hidden rounded-lg border border-line/60 bg-paper"
      >
        <svg
          width="100%"
          height={totalHeight}
          viewBox={`0 0 ${width} ${totalHeight}`}
          preserveAspectRatio="xMidYMid meet"
          aria-label={data.ariaLabel[lang]}
          className="block max-w-full"
        >
          <defs>
            <clipPath id={clipId}>
              <rect
                x={MARGIN.left}
                y={MARGIN.top}
                width={plotWidth}
                height={plotHeight}
              />
            </clipPath>
          </defs>

          <g stroke="var(--border)" strokeWidth={1}>
            {xticks.values.map((value) => {
              const x = xToSvg(value);
              return (
                <line
                  key={`grid-x-${value}`}
                  x1={x}
                  y1={MARGIN.top}
                  x2={x}
                  y2={plotBottom}
                  stroke="var(--border)"
                  strokeWidth={1}
                />
              );
            })}
            {yticks.values.map((value) => {
              const y = yToSvg(value);
              return (
                <line
                  key={`grid-y-${value}`}
                  x1={MARGIN.left}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth={1}
                />
              );
            })}
          </g>

          <g>
            <line
              x1={MARGIN.left}
              y1={zeroY}
              x2={plotRight}
              y2={zeroY}
              stroke="var(--muted-foreground)"
              strokeWidth={1}
            />
            <line
              x1={zeroX}
              y1={MARGIN.top}
              x2={zeroX}
              y2={plotBottom}
              stroke="var(--muted-foreground)"
              strokeWidth={1}
            />
          </g>

          <g>
            {xticks.values.map((value, index) => {
              const x = xToSvg(value);
              return (
                <g key={`tick-x-${value}`}>
                  <line
                    x1={x}
                    y1={plotBottom}
                    x2={x}
                    y2={plotBottom + 4}
                    stroke="var(--muted-foreground)"
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={plotBottom + 16}
                    textAnchor="middle"
                    fontSize={10}
                    fill="var(--muted-foreground)"
                  >
                    {xticks.labels[index]}
                  </text>
                </g>
              );
            })}
            {yticks.values.map((value, index) => {
              const y = yToSvg(value);
              return (
                <g key={`tick-y-${value}`}>
                  <line
                    x1={MARGIN.left - 4}
                    y1={y}
                    x2={MARGIN.left}
                    y2={y}
                    stroke="var(--muted-foreground)"
                    strokeWidth={1}
                  />
                  <text
                    x={MARGIN.left - 7}
                    y={y + 3}
                    textAnchor="end"
                    fontSize={10}
                    fill="var(--muted-foreground)"
                  >
                    {yticks.labels[index]}
                  </text>
                </g>
              );
            })}
          </g>

          <g clipPath={`url(#${clipId})`}>
            {vAsymptotes.map((value, index) => (
              <line
                key={`v-asymptote-${index}`}
                x1={xToSvg(value)}
                y1={MARGIN.top}
                x2={xToSvg(value)}
                y2={plotBottom}
                stroke="var(--muted-foreground)"
                strokeWidth={1}
                strokeDasharray="4 3"
              />
            ))}
            {hAsymptotes.map((value, index) => (
              <line
                key={`h-asymptote-${index}`}
                x1={MARGIN.left}
                y1={yToSvg(value)}
                x2={plotRight}
                y2={yToSvg(value)}
                stroke="var(--muted-foreground)"
                strokeWidth={1}
                strokeDasharray="4 3"
              />
            ))}

            {curves.map((curve, index) => (
              <g key={`curve-${index}`}>
                <path
                  d={pathFromSegments(curve.segments, xToSvg, yToSvg)}
                  fill="none"
                  stroke={getColor(index)}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={curve.dashed ? "5 4" : undefined}
                />
              </g>
            ))}

            {implicit.map((item, index) => (
              <g key={`implicit-${index}-${item.label}`}>
                <path
                  d={pathFromSegments(item.paths, xToSvg, yToSvg)}
                  fill="none"
                  stroke={getColor(curves.length + index)}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            {points.map((point, index) => (
              <g key={`point-${index}`}>
                <circle
                  cx={xToSvg(point.x)}
                  cy={yToSvg(point.y)}
                  r={3}
                  fill="var(--primary)"
                  stroke="var(--background)"
                  strokeWidth={1}
                />
                {point.label ? (
                  <text
                    x={xToSvg(point.x) + 5}
                    y={yToSvg(point.y) - 5}
                    fontSize={10}
                    fill="var(--foreground)"
                  >
                    {point.label}
                  </text>
                ) : null}
              </g>
            ))}
          </g>

          <rect
            x={MARGIN.left}
            y={MARGIN.top}
            width={plotWidth}
            height={plotHeight}
            fill="none"
            stroke="var(--border)"
            strokeWidth={1}
          />
        </svg>
      </div>
    </div>
  );
}

CalcPlotRenderer.displayName = "CalcPlotRenderer";
