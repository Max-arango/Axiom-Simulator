"use client";

import { useEffect, useState, type DragEvent } from "react";
import type { QutritGateStep, QutritIndex, QutritInitialState } from "@/lib/qutrit";
import {
  QUTRIT_INITIAL_LABELS,
  QUTRIT_INITIAL_STATES,
  type QutritMode,
} from "./qutrit-model";
import { formatAngle, gateStepLabel } from "./format";
import { computeTooltipPosition, getGateVisual, hoverTooltipsEnabled } from "./gate-styles";
import {
  QUTRIT_GATE_MIME,
  QUTRIT_STEP_MIME,
  parseDragPayload,
  parseStepDragPayload,
  payloadToStep,
} from "./gate-dnd";
import { getQutritGateDoc, type QutritGateId } from "./gate-docs";
import { useQutritText } from "./qutrit-prefs";

export interface QutritCircuitWireCanvasProps {
  readonly mode: QutritMode;
  readonly initial: 0 | 1 | 2;
  readonly initialQutrits?: readonly QutritInitialState[];
  readonly steps: readonly QutritGateStep[];
  readonly stepIndex: number;
  readonly maxStep: number;
  readonly selectedIndex?: number | null;
  readonly playing?: boolean;
  readonly onTogglePlay?: () => void;
  readonly onStepChange: (index: number) => void;
  readonly onSelectStep?: (index: number) => void;
  readonly onMoveStep: (index: number, direction: "up" | "down") => void;
  readonly onInsertStep: (index: number, step: QutritGateStep) => void;
  /** Called when a palette gate is dropped on a wire lane at insertion slot `index`. */
  readonly onDropGate?: (index: number, step: QutritGateStep) => void;
  /** Called when a placed step is dropped at insertion slot `slot` on `wire`. */
  readonly onDropStep?: (from: number, slot: number, wire: QutritIndex) => void;
  readonly onInitialQutritChange?: (wire: QutritIndex, value: QutritInitialState) => void;
  readonly onRemove: (index: number) => void;
  readonly onOpenGateDocs?: (id: QutritGateId) => void;
  readonly onClear: () => void;
}

type WireIndex = 0 | 1 | 2;

interface DropHover {
  readonly slot: number;
  readonly wire: WireIndex;
}

function MeterBadge() {
  return (
    <div
      className="flex h-9 items-center justify-center gap-1 rounded-lg border border-line bg-void px-1.5 font-mono text-xs font-bold text-graphite shadow-sm"
      title="Projective measurement (M)"
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden="true">
        <path d="M4 16a8 8 0 0 1 16 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M12 16l3.5-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="12" cy="16" r="1.1" fill="currentColor" />
      </svg>
      <span>M</span>
    </div>
  );
}

function isGateDrag(event: DragEvent<HTMLElement>): boolean {
  const types = Array.from(event.dataTransfer.types);
  return (
    types.includes(QUTRIT_GATE_MIME) ||
    types.includes(QUTRIT_STEP_MIME) ||
    types.includes("text/plain")
  );
}

function initialValueForWire(
  wire: WireIndex,
  initial: 0 | 1 | 2,
  initialQutrits?: readonly QutritInitialState[],
): QutritInitialState {
  const explicit = initialQutrits?.[wire];
  if (explicit !== undefined) return explicit;
  if (wire !== 0) return "0";
  return initial === 1 ? "1" : initial === 2 ? "2" : "0";
}

export function QutritCircuitWireCanvas({
  mode,
  initial,
  initialQutrits,
  steps,
  stepIndex,
  maxStep,
  selectedIndex,
  playing = false,
  onTogglePlay,
  onStepChange,
  onSelectStep,
  onMoveStep,
  onInsertStep,
  onDropGate,
  onDropStep,
  onInitialQutritChange,
  onRemove,
  onOpenGateDocs,
  onClear,
}: QutritCircuitWireCanvasProps) {
  const numWires = mode;
  const { t, lang } = useQutritText();
  const [hover, setHover] = useState<DropHover | null>(null);
  const [draggingStep, setDraggingStep] = useState<number | null>(null);
  const [tooltip, setTooltip] = useState<{
    readonly id: QutritGateId;
    readonly tipId: string;
    readonly left: number;
    readonly top: number;
  } | null>(null);

  useEffect(() => {
    if (draggingStep === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDraggingStep(null);
      setHover(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [draggingStep]);

  const showStepTip = (index: number, id: QutritGateId, element: HTMLElement) => {
    if (!hoverTooltipsEnabled()) return;
    const rect = element.getBoundingClientRect();
    const viewport = {
      width: typeof window !== "undefined" ? window.innerWidth : 1024,
      height: typeof window !== "undefined" ? window.innerHeight : 768,
    };
    setTooltip({
      id,
      tipId: `qutrit-step-tip-${index}`,
      ...computeTooltipPosition(rect, viewport),
    });
  };
  const hideStepTip = () => setTooltip(null);

  const wireFromEvent = (event: DragEvent<HTMLElement>): WireIndex => {
    if (numWires === 1) return 0;
    const rect = event.currentTarget.getBoundingClientRect();
    const raw = Math.floor(((event.clientY - rect.top) / rect.height) * numWires);
    const row = Math.max(0, Math.min(numWires - 1, raw));
    return row === 2 ? 2 : row === 1 ? 1 : 0;
  };

  const handleDragOver = (slot: number) => (event: DragEvent<HTMLElement>) => {
    if (!isGateDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = draggingStep !== null ? "move" : "copy";
    const wire = wireFromEvent(event);
    if (!hover || hover.slot !== slot || hover.wire !== wire) setHover({ slot, wire });
  };

  const handleDragLeave = (slot: number) => (event: DragEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setHover((current) => (current && current.slot === slot ? null : current));
  };

  const handleDrop = (slot: number) => (event: DragEvent<HTMLElement>) => {
    if (!isGateDrag(event)) return;
    event.preventDefault();
    const wire = wireFromEvent(event);
    setHover(null);
    const stepRaw = event.dataTransfer.getData(QUTRIT_STEP_MIME);
    if (stepRaw) {
      const stepPayload = parseStepDragPayload(stepRaw);
      setDraggingStep(null);
      if (stepPayload && onDropStep) onDropStep(stepPayload.index, slot, wire);
      return;
    }
    const raw =
      event.dataTransfer.getData(QUTRIT_GATE_MIME) || event.dataTransfer.getData("text/plain");
    const payload = parseDragPayload(raw);
    if (!payload) return;
    const step = payloadToStep(payload, wire, mode);
    if (!step) return;
    if (onDropGate) onDropGate(slot, step);
    else onInsertStep(slot, step);
  };

  const dropProps = (slot: number) => ({
    onDragOver: handleDragOver(slot),
    onDragEnter: handleDragOver(slot),
    onDragLeave: handleDragLeave(slot),
    onDrop: handleDrop(slot),
  });

  const laneHighlight = (slot: number, wire: WireIndex): string =>
    hover && hover.slot === slot && hover.wire === wire
      ? "bg-vermilion-500/25 ring-2 ring-inset ring-vermilion-400/80"
      : "";

  const wires: readonly WireIndex[] =
    numWires === 1 ? [0] : numWires === 2 ? [0, 1] : [0, 1, 2];
  const wireName = (wire: WireIndex) => (wire === 0 ? "q₀" : wire === 1 ? "q₁" : "q₂");

  const renderDropLanes = (slot: number, position: "before" | "end" | "empty") => (
    <div
      aria-hidden="true"
      className={`absolute inset-x-0 z-20 flex flex-col ${
        position === "end" ? "top-0" : position === "empty" ? "top-0" : "top-[22px]"
      }`}
      style={{ height: `${numWires * 56}px` }}
    >
      {wires.map((wire) => (
        <div
          key={wire}
          data-testid={`qutrit-drop-lane-${slot}-${wire}`}
          className={`flex h-14 items-center justify-center rounded transition ${laneHighlight(slot, wire)}`}
        >
          {hover && hover.slot === slot && hover.wire === wire ? (
            <span className="rounded border border-vermilion-400/70 bg-void px-1.5 py-0.5 font-mono text-[10px] text-vermilion-200">
              {t("dropHere")} {wireName(wire)}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-gradient-to-b from-void-soft/90 to-void/95 shadow-sm ring-1 ring-white/[0.04]">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-sm font-semibold tracking-wide text-ink">
            {t("quantumCircuit")}
          </h2>
          <span className="rounded-full border border-line bg-void px-2 py-0.5 font-mono text-[11px] text-graphite">
            {steps.length} {steps.length === 1 ? t("gatesOne") : t("gatesMany")}
          </span>
          <span className="font-mono text-[11px] text-graphite">
            t = {stepIndex} / {maxStep}
          </span>
        </div>
        <button
          type="button"
          data-testid="qutrit-clear"
          disabled={steps.length === 0}
          onClick={onClear}
          className="focusable min-h-10 rounded border border-line bg-void px-2.5 py-1 font-mono text-[11px] text-graphite transition hover:border-destructive hover:text-destructive disabled:opacity-40 disabled:hover:border-line disabled:hover:text-graphite sm:min-h-0"
        >
          {t("clearCircuit")}
        </button>
      </div>

      {/* Wire canvas scroll container */}
      <div className="overflow-x-auto scroll-thin p-4">
        <div className="flex min-w-max items-start gap-4">
          {/* Left rail column (Labels + Initial Kets) */}
          <div className="flex flex-col py-2 pr-2">
            <div className="mb-1 h-[19px]" aria-hidden="true" />
            <div className="flex flex-col justify-around" style={{ height: `${numWires * 56}px` }}>
              {wires.map((wire) => (
                <div key={wire} className="flex h-14 items-center gap-2 font-mono text-xs text-graphite">
                  <span className="font-semibold text-ink">{wireName(wire)}</span>
                  <select
                    data-testid={`qutrit-wire-initial-${wire}`}
                    aria-label={`${t("initialState")} ${wireName(wire)}`}
                    value={initialValueForWire(wire, initial, initialQutrits)}
                    onChange={(event) =>
                      onInitialQutritChange?.(
                        wire,
                        event.target.value as QutritInitialState,
                      )
                    }
                    className="focusable min-h-10 max-w-[6.5rem] rounded border border-line bg-void px-1 py-0.5 font-mono text-[10px] text-ink sm:min-h-0"
                  >
                    {QUTRIT_INITIAL_STATES.map((value) => (
                      <option key={value} value={value}>
                        {QUTRIT_INITIAL_LABELS[value]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Step columns container */}
          <div data-testid="qutrit-circuit-steps" className="flex items-start gap-3">
            {steps.length === 0 ? (
              <div
                data-testid="qutrit-drop-slot-0"
                data-drop-active={hover ? "true" : "false"}
                {...dropProps(0)}
                className={`relative flex w-60 items-center justify-center rounded-lg border border-dashed px-4 py-4 text-center font-mono text-xs leading-relaxed text-graphite transition sm:w-[28rem] ${
                  hover ? "border-vermilion-400/80 bg-vermilion-500/10" : "border-line bg-void/50"
                }`}
                style={{ height: `${Math.max(112, numWires * 56)}px` }}
              >
                {renderDropLanes(0, "empty")}
                <span className="relative z-10">{t("emptyCircuit")}</span>
              </div>
            ) : (
              steps.map((step, i) => {
                const isExecuted = i < stepIndex;
                const isPlayhead = i + 1 === stepIndex;
                const visual = getGateVisual(step.gate);
                const slotActive = hover !== null && hover.slot === i;
                const isDragging = draggingStep === i;
                const isSelected =
                  selectedIndex === undefined ? isPlayhead : selectedIndex === i;
                const tipId = `qutrit-step-tip-${i}`;
                const tipActive = tooltip?.tipId === tipId;

                const renderRowContent = (wire: WireIndex) => {
                  if (step.kind === "single") {
                    if (step.target !== wire) return null;
                    return (
                      <div
                        className={`flex flex-col items-center justify-center rounded border px-2 py-1 shadow-sm transition ${visual.tileClass}`}
                        title={visual.description}
                      >
                        <span className="font-mono text-xs font-semibold">{visual.shortSymbol}</span>
                        {step.theta !== undefined && (
                          <span className="font-mono text-[9px] opacity-80">{formatAngle(step.theta)}</span>
                        )}
                        {step.phi !== undefined && (
                          <span className="font-mono text-[9px] opacity-80">{formatAngle(step.phi)}</span>
                        )}
                      </div>
                    );
                  }
                  if (step.gate === "SWAP3") {
                    if (step.control !== wire && step.target !== wire) return null;
                    return (
                      <div className="flex h-6 w-6 items-center justify-center rounded border border-rose-400/80 bg-rose-500/10 font-mono text-sm font-semibold text-rose-300 shadow-sm">
                        ×
                      </div>
                    );
                  }
                  if (step.control === wire) {
                    return (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-void font-bold text-xs shadow">
                        ●
                      </div>
                    );
                  }
                  if (step.target === wire) {
                    return (
                      <div
                        className={`flex flex-col items-center justify-center rounded border px-2 py-1 shadow-sm transition ${visual.tileClass}`}
                        title={visual.description}
                      >
                        <span className="font-mono text-xs font-semibold">{visual.shortSymbol}</span>
                      </div>
                    );
                  }
                  return null;
                };

                return (
                  <div
                    key={i}
                    data-testid="qutrit-step"
                    data-drop-slot={i}
                    data-drop-active={slotActive ? "true" : "false"}
                    data-selected={isSelected ? "true" : "false"}
                    tabIndex={0}
                    draggable
                    onClick={() => {
                      onSelectStep?.(i);
                      onStepChange(i + 1);
                    }}
                    onDragStart={(event) => {
                      event.dataTransfer.setData(
                        QUTRIT_STEP_MIME,
                        JSON.stringify({ kind: "step", index: i }),
                      );
                      event.dataTransfer.effectAllowed = "move";
                      setDraggingStep(i);
                      setHover(null);
                      setTooltip(null);
                    }}
                    onDragEnd={() => {
                      setDraggingStep(null);
                      setHover(null);
                    }}
                    onMouseEnter={(event) => showStepTip(i, step.gate, event.currentTarget)}
                    onMouseLeave={hideStepTip}
                    onFocus={(event) => showStepTip(i, step.gate, event.currentTarget)}
                    onBlur={hideStepTip}
                    aria-describedby={tipActive ? tipId : undefined}
                    {...dropProps(i)}
                    className={`group relative flex min-w-[120px] flex-col items-center rounded-lg border p-2 transition cursor-pointer ${
                      isDragging ? "qutrit-step-dragging" : ""
                    } ${
                      slotActive
                        ? "qutrit-drop-slot-active border-vermilion-400/80 bg-vermilion-500/10"
                        : isSelected
                          ? "border-vermilion-400/80 bg-vermilion-500/10 shadow-sm ring-1 ring-vermilion-400/30"
                          : isExecuted
                            ? "border-line bg-void-soft/80"
                            : "border-line/60 bg-void/40 hover:border-line hover:bg-void/70"
                    }`}
                  >
                    {/* Step header: index, gate label (truncates) and actions never overlap */}
                    <div className="mb-1 flex h-[18px] w-full min-w-0 items-start gap-1.5 px-0.5 font-mono text-[10px] leading-[18px] text-graphite">
                      <span className="shrink-0">t{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-center" title={gateStepLabel(step)}>
                        {gateStepLabel(step)}
                      </span>
                      {onOpenGateDocs ? (
                        <button
                          type="button"
                          data-testid={`qutrit-step-docs-${i}`}
                          data-visible={isSelected ? "true" : "false"}
                          aria-label={`${t("infoAria")}: ${getQutritGateDoc(step.gate).name[lang]}`}
                          title={t("openGateDocs")}
                          onClick={(event) => {
                            event.stopPropagation();
                            onOpenGateDocs(step.gate);
                          }}
                          className="qutrit-delete-btn focusable hidden size-6 shrink-0 items-center justify-center rounded border border-line bg-void/95 font-mono text-[11px] sm:-mt-0.5 sm:inline-flex text-graphite shadow-sm transition hover:border-vermilion-400/60 hover:text-vermilion-200"
                        >
                          ?
                        </button>
                      ) : null}
                      <button
                        type="button"
                        data-testid={`qutrit-remove-${i}`}
                        data-visible={isSelected ? "true" : "false"}
                        aria-label={t("remove")}
                        title={t("remove")}
                        onClick={(event) => {
                          event.stopPropagation();
                          onRemove(i);
                        }}
                        className="qutrit-delete-btn focusable -mt-2 inline-flex size-10 shrink-0 items-center justify-center rounded border border-line bg-void/95 font-mono text-xs sm:-mt-0.5 sm:size-6 text-graphite shadow-sm transition hover:border-destructive hover:text-destructive"
                      >
                        ×
                      </button>
                    </div>

                    {/* Wire rows wrapper (height = mode * 56px) */}
                    <div className="relative flex w-full flex-col justify-around" style={{ height: `${numWires * 56}px` }}>
                      {wires.map((wire) => (
                        <div
                          key={wire}
                          className={`absolute left-0 right-0 h-px -translate-y-1/2 transition-colors ${
                            isExecuted ? "bg-vermilion-400/60" : "bg-line"
                          }`}
                          style={{ top: `${wire * 56 + 28}px` }}
                        />
                      ))}

                      {wires.map((wire) => (
                        <div key={wire} className="relative z-10 flex h-14 items-center justify-center">
                          {renderRowContent(wire)}
                        </div>
                      ))}

                      {/* Vertical connector line for two-qutrit gates */}
                      {step.kind === "two" && numWires >= 2 && (
                        <div
                          data-testid={`qutrit-connector-${Math.min(step.control, step.target)}-${Math.max(step.control, step.target)}`}
                          className="absolute left-1/2 w-0.5 -translate-x-1/2 bg-rose-400/80 pointer-events-none z-0"
                          style={{
                            top: `${Math.min(step.control, step.target) * 56 + 28}px`,
                            bottom: `${(numWires - 1 - Math.max(step.control, step.target)) * 56 + 28}px`,
                          }}
                        />
                      )}

                      {/* Drop-lane highlight overlay */}
                      {renderDropLanes(i, "before")}
                    </div>

                    {/* Compact inline action strip */}
                    <div
                      className="mt-2 flex items-center justify-center gap-1 border-t border-line/60 pt-1.5 w-full"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        data-testid={`qutrit-move-up-${i}`}
                        aria-label={t("moveEarlier")}
                        disabled={i === 0}
                        onClick={() => onMoveStep(i, "up")}
                        className="focusable inline-flex min-h-10 min-w-10 items-center justify-center rounded p-1 font-mono text-[10px] text-graphite transition hover:bg-void hover:text-ink disabled:opacity-30 sm:min-h-0 sm:min-w-0"
                        title={t("moveEarlier")}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        data-testid={`qutrit-move-down-${i}`}
                        aria-label={t("moveLater")}
                        disabled={i === steps.length - 1}
                        onClick={() => onMoveStep(i, "down")}
                        className="focusable inline-flex min-h-10 min-w-10 items-center justify-center rounded p-1 font-mono text-[10px] text-graphite transition hover:bg-void hover:text-ink disabled:opacity-30 sm:min-h-0 sm:min-w-0"
                        title={t("moveLater")}
                      >
                        →
                      </button>
                      <button
                        type="button"
                        data-testid={`qutrit-insert-${i}`}
                        aria-label={t("duplicate")}
                        onClick={() => onInsertStep(i, step)}
                        className="focusable inline-flex min-h-10 min-w-10 items-center justify-center rounded p-1 font-mono text-[10px] text-graphite transition hover:bg-void hover:text-ink sm:min-h-0 sm:min-w-0"
                        title={t("duplicate")}
                      >
                        +
                      </button>
                    </div>

                    {/* Playhead highlight bar indicator */}
                    {isPlayhead && (
                      <div className="absolute -right-1.5 top-0 bottom-0 w-1 rounded-full bg-vermilion" />
                    )}
                  </div>
                );
              })
            )}

            {/* Append slot: drop here to add the gate at the end of the circuit */}
            {steps.length > 0 && (
              <div
                data-testid={`qutrit-drop-slot-${steps.length}`}
                data-drop-active={hover && hover.slot === steps.length ? "true" : "false"}
                {...dropProps(steps.length)}
                className={`relative flex min-w-[64px] flex-col items-center rounded-lg border border-dashed p-2 transition ${
                  hover && hover.slot === steps.length
                    ? "border-vermilion-400/80 bg-vermilion-500/10"
                    : "border-line/70 bg-void/30"
                }`}
              >
                <div className="mb-1 h-[15px] font-mono text-[10px] text-graphite/70">+</div>
                <div className="relative flex w-full flex-col justify-around" style={{ height: `${numWires * 56}px` }}>
                  {wires.map((wire) => (
                    <div
                      key={wire}
                      className="absolute left-0 right-0 h-px -translate-y-1/2 bg-line"
                      style={{ top: `${wire * 56 + 28}px` }}
                    />
                  ))}
                  {renderDropLanes(steps.length, "end")}
                </div>
              </div>
            )}

            {/* Right end of wires: Measurement Meter badge */}
            <div className="flex flex-col py-2 pl-2">
              <div className="mb-1 h-[19px]" aria-hidden="true" />
              <div className="flex flex-col justify-around" style={{ height: `${numWires * 56}px` }}>
                {wires.map((wire) => (
                  <div key={wire} className="flex h-14 items-center">
                    <MeterBadge />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom footer bar: Playhead Scrubber */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 bg-void/50">
        <div className="flex items-center gap-2">
          {onTogglePlay && (
            <button
              type="button"
              data-testid="qutrit-play"
              aria-pressed={playing}
              disabled={maxStep === 0}
              onClick={onTogglePlay}
              className="focusable inline-flex min-h-10 items-center rounded border border-vermilion-400/50 bg-vermilion-500/15 px-2.5 py-1 font-mono text-xs text-vermilion-200 transition hover:bg-vermilion-500/25 disabled:opacity-40 sm:min-h-0"
            >
              {playing ? `❚❚ ${t("pause")}` : `▶ ${t("play")}`}
            </button>
          )}
          <button
            type="button"
            data-testid="qutrit-step-prev"
            disabled={stepIndex <= 0}
            onClick={() => onStepChange(stepIndex - 1)}
            className="focusable inline-flex min-h-10 items-center rounded border border-line bg-void px-2 py-1 font-mono text-xs text-graphite transition hover:text-ink disabled:opacity-40 sm:min-h-0"
          >
            {t("previous")}
          </button>
          <button
            type="button"
            data-testid="qutrit-step-next"
            disabled={stepIndex >= maxStep}
            onClick={() => onStepChange(stepIndex + 1)}
            className="focusable inline-flex min-h-10 items-center rounded border border-line bg-void px-2 py-1 font-mono text-xs text-graphite transition hover:text-ink disabled:opacity-40 sm:min-h-0"
          >
            {t("next")}
          </button>
        </div>

        <div className="flex items-center gap-3 flex-1 max-w-md mx-4">
          <input
            type="range"
            data-testid="qutrit-scrubber"
            aria-label={t("scrubberAria")}
            aria-valuetext={
              lang === "es"
                ? `Paso ${stepIndex} de ${maxStep}`
                : `Step ${stepIndex} of ${maxStep}`
            }
            min={0}
            max={maxStep}
            value={stepIndex}
            onChange={(e) => onStepChange(Number(e.target.value))}
            className="w-full accent-primary cursor-pointer"
          />
          <span className="font-mono text-xs text-graphite whitespace-nowrap">
            {stepIndex} / {maxStep}
          </span>
        </div>
      </div>

      {tooltip ? (
        <div
          id={tooltip.tipId}
          role="tooltip"
          data-testid="qutrit-placed-tooltip"
          style={{
            position: "fixed",
            left: tooltip.left,
            top: tooltip.top,
            maxWidth: "min(16rem, calc(100vw - 1rem))",
          }}
          className="pointer-events-none z-50 rounded-md border border-line bg-card px-2.5 py-1.5 font-mono text-[10px] leading-snug text-ink shadow-lg"
        >
          {getQutritGateDoc(tooltip.id).name[lang]}:{" "}
          {getQutritGateDoc(tooltip.id).shortTooltip[lang]}
        </div>
      ) : null}
    </div>
  );
}
