"use client";

import type { System, Trit } from "@/lib/ternary";
import type { SchematicLayout, WireRouting } from "./circuit-layout";

const NEUTRAL = "var(--color-graphite, #8a877c)";
const LINE = "var(--color-line, #3a3832)";
const VERMILION = "var(--color-vermilion-400, #e0673d)";
const TEAL = "var(--color-teal, #2e7d6e)";
const AMBER = "var(--color-amber, #b8811f)";

export function wireColor(value: Trit | undefined, system: System): string {
  if (value === undefined) return LINE;
  if (value < 0) return VERMILION;
  if (system === "unbalanced" && value === 1) return AMBER;
  if (value === 0) return NEUTRAL;
  return TEAL;
}

export function CircuitWires({
  layout,
  routing,
  values,
  system,
}: {
  layout: SchematicLayout;
  routing: WireRouting;
  values: Record<string, Trit> | null;
  system: System;
}) {
  return (
    <svg
      data-testid="ternary-circuit-wires"
      aria-hidden="true"
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      className="pointer-events-none absolute inset-0 z-0 overflow-visible"
    >
      {routing.stubs.map((stub) => (
        <path
          key={stub.key}
          d={stub.path}
          fill="none"
          stroke={NEUTRAL}
          strokeWidth={1.5}
          strokeDasharray="3 3"
          strokeLinecap="round"
          opacity={0.55}
        />
      ))}
      {routing.wires.map((wire) => {
        const value = values ? values[wire.from] : undefined;
        const stroke = wire.warning
          ? AMBER
          : wireColor(value, system);
        return (
          <path
            key={wire.key}
            data-testid={`ternary-wire-${wire.key}`}
            data-warning={wire.warning ? "true" : "false"}
            d={wire.path}
            fill="none"
            stroke={stroke}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={wire.warning ? "5 4" : undefined}
            opacity={value === undefined && !wire.warning ? 0.65 : 0.95}
          />
        );
      })}
      {routing.junctions.map((junction) => {
        const value = values ? values[junction.source] : undefined;
        return (
          <circle
            key={junction.id}
            cx={junction.x}
            cy={junction.y}
            r={3}
            fill={wireColor(value, system)}
          />
        );
      })}
    </svg>
  );
}
