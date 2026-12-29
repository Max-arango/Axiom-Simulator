"use client";

import { useState, type DragEvent, type KeyboardEvent } from "react";
import {
  GATE_ARITY,
  type Circuit,
  type CircuitNode,
  type GateName,
  type System,
  type Trit,
} from "@/lib/ternary";
import { TritBadge } from "../trit-cell";
import {
  CHIP_TONE,
  GATE_DESCRIPTIONS,
  type ChipCategory,
} from "../workbench/gate-chip";
import type { TernaryStrings } from "../workbench/preferences";
import type { TernaryModuleStrings } from "../workbench/module-strings";
import {
  portsOf,
  type PlacedNode,
  type SchematicLayout,
  type WireRouting,
} from "./circuit-layout";
import { CircuitWires } from "./circuit-wires";

export interface CircuitCanvasProps {
  circuit: Circuit;
  layout: SchematicLayout;
  routing: WireRouting;
  values: Record<string, Trit> | null;
  system: System;
  selectedId: string | null;
  shownHighlight: string | null;
  stepComplete: boolean;
  dragOver: boolean;
  draggingGate: GateName | null;
  dropNotice: string | null;
  t: TernaryStrings;
  m: TernaryModuleStrings["circuits"];
  gateDescriptions: Record<string, string>;
  empty: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onCycleInput: (id: string) => void;
  onDragOver: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnter: (event: DragEvent<HTMLDivElement>) => void;
  onDragLeave: (event: DragEvent<HTMLDivElement>) => void;
  onDrop: (event: DragEvent<HTMLDivElement>) => void;
}

interface GateTooltip {
  id: string;
  text: string;
  left: number;
  top: number;
}

function NodeDeleteButton({
  id,
  onDelete,
  t,
}: {
  id: string;
  onDelete: (id: string) => void;
  t: TernaryStrings;
}) {
  return (
    <button
      type="button"
      aria-label={`${t.deleteNode} ${id}`}
      title={t.deleteNode}
      onClick={(event) => {
        event.stopPropagation();
        onDelete(id);
      }}
      className="focusable relative z-20 -mr-1 inline-flex size-10 shrink-0 items-center justify-center rounded border border-line bg-void/95 font-mono text-xs text-graphite opacity-100 shadow-sm transition hover:border-destructive hover:text-destructive sm:size-6 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
    >
      ×
    </button>
  );
}

function InputNodeTile({
  placed,
  node,
  value,
  system,
  selected,
  onSelect,
  onDelete,
  onCycleInput,
  t,
  m,
}: {
  placed: PlacedNode;
  node: CircuitNode;
  value: Trit;
  system: System;
  selected: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onCycleInput: (id: string) => void;
  t: TernaryStrings;
  m: TernaryModuleStrings["circuits"];
}) {
  const label = node.label || node.id;
  const select = () => onSelect(node.id);
  return (
    <div
      data-slot="card"
      data-testid={`ternary-node-${node.id}`}
      className={`group absolute z-10 flex cursor-pointer [&>*:not(button)]:pointer-events-none [&_button]:pointer-events-auto items-center justify-between gap-1.5 rounded-full border px-2.5 shadow-sm transition ${
        selected
          ? "border-teal-300 bg-teal-500/15 ring-2 ring-teal-400/50"
          : "border-teal-400/40 bg-void-soft/90 hover:border-teal-300/70"
      }`}
      style={{
        left: placed.x,
        top: placed.y,
        width: placed.width,
        height: placed.height,
      }}
    >
        <button
          type="button"
          aria-pressed={selected}
          aria-label={m.selectNode(label)}
          onClick={select}
          className="focusable absolute inset-0 z-0 cursor-pointer rounded-[inherit]"
        />
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-mono text-xs font-semibold text-ink">
          {label}
        </span>
        <span className="font-mono text-[9px] text-graphite">{node.id}</span>
      </div>
      <button
        type="button"
        data-testid={`ternary-input-trit-${node.id}`}
        aria-label={`${t.tritValue} ${label}`}
        onClick={(event) => {
          event.stopPropagation();
          onCycleInput(node.id);
        }}
        className="focusable relative z-20 inline-flex items-center justify-center rounded-md p-0"
      >
        <TritBadge
          value={value}
          system={system}
          className="h-7 min-w-7 text-xs"
        />
      </button>
      <NodeDeleteButton id={node.id} onDelete={onDelete} t={t} />
    </div>
  );
}

function GateNodeTile({
  placed,
  node,
  circuit,
  values,
  system,
  selected,
  highlighted,
  onSelect,
  onDelete,
  onShowTooltip,
  onHideTooltip,
  t,
  m,
  gateDescriptions,
}: {
  placed: PlacedNode;
  node: CircuitNode;
  circuit: Circuit;
  values: Record<string, Trit> | null;
  system: System;
  selected: boolean;
  highlighted: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onShowTooltip: (node: CircuitNode, element: HTMLElement) => void;
  onHideTooltip: () => void;
  t: TernaryStrings;
  m: TernaryModuleStrings["circuits"];
  gateDescriptions: Record<string, string>;
}) {
  const gate = node.gate ?? "gate";
  const category: ChipCategory =
    gate === "COMPARE"
      ? "compare"
      : GATE_ARITY[gate] === 1
        ? "unary"
        : "binary";
  const ports = portsOf(node);
  const outVal = values ? values[node.id] : undefined;
  const select = () => onSelect(node.id);
  return (
    <div
      data-slot="card"
      data-testid={`ternary-node-${node.id}`}
      aria-label={`${gate}(${node.id})`}
      onMouseEnter={(event) => onShowTooltip(node, event.currentTarget)}
      onMouseLeave={onHideTooltip}
      onFocus={(event) => {
        if (event.target === event.currentTarget) {
          onShowTooltip(node, event.currentTarget);
        }
      }}
      onBlur={onHideTooltip}
      className={`group absolute z-10 flex cursor-pointer [&>*:not(button)]:pointer-events-none [&_button]:pointer-events-auto flex-col justify-between rounded-lg border px-2 py-1.5 shadow-sm transition ${CHIP_TONE[category]} ${
        selected ? "ring-2 ring-vermilion-400/70" : ""
      } ${highlighted ? "ring-2 ring-primary" : ""}`}
      style={{
        left: placed.x,
        top: placed.y,
        width: placed.width,
        height: placed.height,
      }}
    >
        <button
          type="button"
          aria-pressed={selected}
          aria-label={m.selectNode(`${gate}(${node.id})`)}
          onClick={select}
          className="focusable absolute inset-0 z-0 cursor-pointer rounded-[inherit]"
        />
      <div className="flex min-w-0 items-center justify-between gap-1">
        <span className="min-w-0 truncate font-mono text-xs font-semibold">
          {`${gate}(${node.id})`}
        </span>
        <NodeDeleteButton id={node.id} onDelete={onDelete} t={t} />
      </div>
      <div className="flex items-center gap-1">
        {Array.from({ length: ports }, (_, port) => {
          const wired = circuit.edges.find(
            (edge) => edge.to === node.id && edge.port === port,
          );
          const val =
            wired && values ? values[wired.from] : undefined;
          return (
            <span
              key={port}
              className="inline-flex items-center"
              title={`${t.port} ${port}`}
            >
              {val !== undefined ? (
                <TritBadge
                  value={val}
                  system={system}
                  className="h-4 min-w-4 px-1 text-[9px]"
                />
              ) : (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded border border-line/70 px-1 font-mono text-[9px] text-graphite">
                  —
                </span>
              )}
            </span>
          );
        })}
        <span className="ml-auto">
          {outVal !== undefined ? (
            <TritBadge
              value={outVal}
              system={system}
              className="h-4 min-w-4 px-1 text-[9px]"
            />
          ) : (
            <span className="inline-flex h-4 min-w-4 items-center justify-center rounded border border-line/70 px-1 font-mono text-[9px] text-graphite">
              ·
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

function OutputNodeTile({
  placed,
  node,
  value,
  system,
  selected,
  highlighted,
  onSelect,
  onDelete,
  t,
  m,
}: {
  placed: PlacedNode;
  node: CircuitNode;
  value: Trit | undefined;
  system: System;
  selected: boolean;
  highlighted: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  t: TernaryStrings;
  m: TernaryModuleStrings["circuits"];
}) {
  const label = node.label || node.id;
  const select = () => onSelect(node.id);
  return (
    <div
      data-slot="card"
      data-testid={`ternary-node-${node.id}`}
      className={`group absolute z-10 flex cursor-pointer [&>*:not(button)]:pointer-events-none [&_button]:pointer-events-auto items-center justify-between gap-1.5 rounded-full border px-2.5 shadow-sm transition ${
        selected
          ? "border-amber-300 bg-amber-500/15 ring-2 ring-amber-400/50"
          : highlighted
            ? "border-amber-300 bg-amber-500/15 ring-2 ring-amber-400/70"
            : "border-amber-400/40 bg-void-soft/90 hover:border-amber-300/70 light-output-node"
      }`}
      style={{
        left: placed.x,
        top: placed.y,
        width: placed.width,
        height: placed.height,
      }}
    >
        <button
          type="button"
          aria-pressed={selected}
          aria-label={m.selectNode(label)}
          onClick={select}
          className="focusable absolute inset-0 z-0 cursor-pointer rounded-[inherit]"
        />
      <div className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-mono text-xs font-semibold text-ink">
          {label}
        </span>
        <span className="font-mono text-[9px] text-graphite">{node.id}</span>
      </div>
      {value !== undefined ? (
        <TritBadge
          value={value}
          system={system}
          className="h-7 min-w-7 text-xs"
        />
      ) : (
        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-line bg-void px-1 font-mono text-[10px] text-graphite">
          ·
        </span>
      )}
      <NodeDeleteButton id={node.id} onDelete={onDelete} t={t} />
    </div>
  );
}

export function CircuitCanvas({
  circuit,
  layout,
  routing,
  values,
  system,
  selectedId,
  shownHighlight,
  stepComplete,
  dragOver,
  draggingGate,
  dropNotice,
  t,
  m,
  gateDescriptions,
  empty,
  onSelect,
  onDelete,
  onCycleInput,
  onDragOver,
  onDragEnter,
  onDragLeave,
  onDrop,
}: CircuitCanvasProps) {
  const [tooltip, setTooltip] = useState<GateTooltip | null>(null);
  const gateCount = circuit.nodes.filter((n) => n.kind === "gate").length;
  const nodeCount = circuit.nodes.length;

  const showTooltip = (node: CircuitNode, element: HTMLElement) => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    if (!window.matchMedia("(min-width: 640px) and (hover: hover)").matches) {
      return;
    }
    const rect = element.getBoundingClientRect();
    setTooltip({
      id: node.id,
      text:
        gateDescriptions[node.gate ?? ""] ??
        GATE_DESCRIPTIONS[node.gate ?? ""] ??
        node.gate ??
        "",
      left: rect.left + rect.width / 2,
      top: rect.top - 8,
    });
  };
  const hideTooltip = () => setTooltip(null);
  // Deleting a hovered gate unmounts it without a mouseleave, so only show a
  // tooltip whose gate still exists.
  const visibleTooltip =
    tooltip && circuit.nodes.some((node) => node.id === tooltip.id)
      ? tooltip
      : null;

  return (
    <>
      <div
        data-testid="ternary-circuit-canvas"
        data-ternary-dropzone=""
        data-drag-over={dragOver ? "true" : "false"}
        onDragOver={onDragOver}
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`overflow-hidden rounded-xl border bg-gradient-to-b from-void-soft/90 to-void/95 shadow-sm transition ${
          dragOver
            ? "border-vermilion-400 ring-2 ring-vermilion-400/70"
            : draggingGate
              ? "border-dashed border-vermilion-400/60"
              : "border-line"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-sm font-semibold tracking-wide text-ink">
              {t.circuitTitle}
            </h2>
            <span className="rounded-full border border-line bg-void px-2 py-0.5 font-mono text-[11px] text-graphite">
              {nodeCount} {nodeCount === 1 ? t.node : t.nodes} · {gateCount}{" "}
              {t.gates}
            </span>
          </div>
          <div
            data-testid="ternary-drop-hint"
            aria-live="polite"
            className={`flex min-h-8 items-center justify-center rounded-md border border-dashed px-3 py-1.5 text-center font-mono text-[11px] transition ${
              dragOver
                ? "border-vermilion-300 bg-vermilion-500/20 text-vermilion-100"
                : draggingGate
                  ? "border-vermilion-400/60 text-vermilion-200"
                  : "border-line/70 text-graphite"
            }`}
          >
            {dragOver
              ? t.dropActive
              : dropNotice && !draggingGate
                ? dropNotice
                : t.dropHint}
          </div>
        </div>

        <div className="overflow-x-auto scroll-thin">
          <div
            className="relative bg-[radial-gradient(rgba(240,238,229,0.08)_1px,transparent_1px)] [background-size:16px_16px]"
            style={{ width: layout.width, height: layout.height }}
          >
            <CircuitWires
              layout={layout}
              routing={routing}
              values={values}
              system={system}
            />

            {layout.columns.map((column) => {
              const active =
                shownHighlight !== null &&
                layout.nodes[shownHighlight]?.col === column.index;
              return (
                <div
                  key={column.key}
                  data-testid="ternary-column-header"
                  data-col={column.key}
                  className={`absolute z-10 flex items-center justify-center rounded-md border font-mono text-[10px] font-semibold tracking-[0.14em] transition ${
                    active
                      ? "border-vermilion-400/70 bg-vermilion-500/15 text-vermilion-200"
                      : "border-line/70 bg-void-soft/70 text-graphite"
                  }`}
                  style={{
                    left: column.x,
                    top: 0,
                    width: column.width,
                    height: 28,
                  }}
                >
                  {column.label}
                </div>
              );
            })}

            {circuit.nodes.map((node) => {
              const placed = layout.nodes[node.id];
              if (!placed) return null;
              const selected = selectedId === node.id;
              if (node.kind === "input") {
                return (
                  <InputNodeTile
                    key={node.id}
                    placed={placed}
                    node={node}
                    value={circuit.inputs[node.id] ?? 0}
                    system={system}
                    selected={selected}
                    onSelect={onSelect}
                    onDelete={onDelete}
                    onCycleInput={onCycleInput}
                    t={t}
                    m={m}
                  />
                );
              }
              if (node.kind === "gate") {
                return (
                  <GateNodeTile
                    key={node.id}
                    placed={placed}
                    node={node}
                    circuit={circuit}
                    values={values}
                    system={system}
                    selected={selected}
                    highlighted={shownHighlight === node.id}
                    onSelect={onSelect}
                    onDelete={onDelete}
                    onShowTooltip={showTooltip}
                    onHideTooltip={hideTooltip}
                    t={t}
                    m={m}
                    gateDescriptions={gateDescriptions}
                  />
                );
              }
              return (
                <OutputNodeTile
                  key={node.id}
                  placed={placed}
                  node={node}
                  value={values ? values[node.id] : undefined}
                  system={system}
                  selected={selected}
                  highlighted={
                    stepComplete || shownHighlight === node.id
                  }
                  onSelect={onSelect}
                  onDelete={onDelete}
                  t={t}
                  m={m}
                />
              );
            })}

            {empty ? (
              <div
                data-testid="ternary-empty-circuit"
                className="absolute inset-x-4 top-12 z-10 mx-auto flex max-w-md flex-col items-center gap-1.5 rounded-lg border border-dashed border-line bg-void-soft/90 px-4 py-3 text-center shadow-sm"
              >
                <span className="font-display text-sm text-ink">{m.emptyTitle}</span>
                <span className="text-xs leading-relaxed text-graphite">{m.emptyHint}</span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {visibleTooltip ? (
        <div
          role="tooltip"
          data-testid="ternary-gate-tooltip"
          style={{
            position: "fixed",
            left: visibleTooltip.left,
            top: visibleTooltip.top,
            transform: "translate(-50%, -100%)",
            maxWidth: "min(16rem, calc(100vw - 1rem))",
          }}
          className="pointer-events-none z-50 rounded-md border border-line bg-card px-2.5 py-1.5 font-mono text-[10px] leading-snug text-ink shadow-lg"
        >
          {visibleTooltip.text}
        </div>
      ) : null}
    </>
  );
}
