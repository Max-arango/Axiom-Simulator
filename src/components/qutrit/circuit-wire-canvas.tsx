"use client";

import { useState, type DragEvent } from "react";
import type { QutritGateStep } from "@/lib/qutrit";
import type { QutritMode } from "./qutrit-model";
import { basisLabel, formatAngle, gateStepLabel } from "./format";
import { getGateVisual } from "./gate-styles";
import { QUTRIT_GATE_MIME, parseDragPayload, payloadToStep } from "./gate-dnd";
import { useQutritText } from "./qutrit-prefs";

export interface QutritCircuitWireCanvasProps {
  readonly mode: QutritMode;
  readonly initial: 0 | 1 | 2;
  readonly steps: readonly QutritGateStep[];
  readonly stepIndex: number;
  readonly maxStep: number;
  readonly playing?: boolean;
  readonly onTogglePlay?: () => void;
  readonly onStepChange: (index: number) => void;
  readonly onMoveStep: (index: number, direction: "up" | "down") => void;
  readonly onInsertStep: (index: number, step: QutritGateStep) => void;
  /** Called when a palette gate is dropped on a wire lane at insertion slot `index`. */
  readonly onDropGate?: (index: number, step: QutritGateStep) => void;
  readonly onRemove: (index: number) => void;
  readonly onClear: () => void;
}

interface DropHover {
  readonly slot: number;
  readonly wire: 0 | 1;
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
  return types.includes(QUTRIT_GATE_MIME) || types.includes("text/plain");
}

export function QutritCircuitWireCanvas({
  mode,
  initial,
  steps,
  stepIndex,
  maxStep,
  playing = false,
  onTogglePlay,
  onStepChange,
  onMoveStep,
  onInsertStep,
  onDropGate,
  onRemove,
  onClear,
}: QutritCircuitWireCanvasProps) {
  const numWires = mode;
  const { t } = useQutritText();
  const [hover, setHover] = useState<DropHover | null>(null);

  const wireFromEvent = (event: DragEvent<HTMLElement>): 0 | 1 => {
    if (numWires === 1) return 0;
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientY - rect.top < rect.height / 2 ? 0 : 1;
  };

  const handleDragOver = (slot: number) => (event: DragEvent<HTMLElement>) => {
    if (!isGateDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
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

  const laneHighlight = (slot: number, wire: 0 | 1): string =>
    hover && hover.slot === slot && hover.wire === wire
      ? "bg-vermilion-500/25 ring-2 ring-inset ring-vermilion-400/80"
      : "";

  const wires: readonly (0 | 1)[] = numWires === 2 ? [0, 1] : [0];
  const wireName = (wire: 0 | 1) => (wire === 0 ? "q₀" : "q₁");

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
              <div className="flex h-14 items-center gap-2 font-mono text-xs text-graphite">
                <span className="font-semibold text-ink">q₀</span>
                <span className="rounded border border-line bg-void px-1.5 py-0.5 text-[11px] text-ink">
                  {basisLabel(initial, 1)}
                </span>
              </div>
              {numWires === 2 && (
                <div className="flex h-14 items-center gap-2 font-mono text-xs text-graphite">
                  <span className="font-semibold text-ink">q₁</span>
                  <span className="rounded border border-line bg-void px-1.5 py-0.5 text-[11px] text-ink">
                    |0⟩
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Step columns container */}
          <div data-testid="qutrit-circuit-steps" className="flex items-start gap-3">
            {steps.length === 0 ? (
              <div
                data-testid="qutrit-drop-slot-0"
                data-drop-active={hover ? "true" : "false"}
                {...dropProps(0)}
                className={`relative flex h-28 w-60 items-center justify-center rounded-lg border border-dashed px-4 py-4 text-center font-mono text-xs leading-relaxed text-graphite transition sm:w-[28rem] ${
                  hover ? "border-vermilion-400/80 bg-vermilion-500/10" : "border-line bg-void/50"
                }`}
              >
                {renderDropLanes(0, "empty")}
                <span className="relative z-10">{t("emptyCircuit")}</span>
              </div>
            ) : (
              steps.map((step, i) => {
                const isExecuted = i < stepIndex;
                const isPlayhead = i + 1 === stepIndex;
                const visual = getGateVisual(step.kind === "single" ? step.gate : step.gate);
                const slotActive = hover !== null && hover.slot === i;

                return (
                  <div
                    key={i}
                    data-testid="qutrit-step"
                    data-drop-slot={i}
                    data-drop-active={slotActive ? "true" : "false"}
                    onClick={() => onStepChange(i + 1)}
                    {...dropProps(i)}
                    className={`relative flex min-w-[96px] flex-col items-center rounded-lg border p-2 transition cursor-pointer ${
                      slotActive
                        ? "border-vermilion-400/80 bg-vermilion-500/10"
                        : isPlayhead
                          ? "border-vermilion-400/80 bg-vermilion-500/10 shadow-sm ring-1 ring-vermilion-400/30"
                          : isExecuted
                            ? "border-line bg-void-soft/80"
                            : "border-line/60 bg-void/40 hover:border-line hover:bg-void/70"
                    }`}
                  >
                    {/* Step index header */}
                    <div className="mb-1 flex w-full items-center justify-between gap-2 px-1 font-mono text-[10px] text-graphite">
                      <span className="shrink-0">t{i + 1}</span>
                      <span className="truncate" title={gateStepLabel(step)}>
                        {gateStepLabel(step)}
                      </span>
                    </div>

                    {/* Wire rows wrapper (height = mode * 56px) */}
                    <div className="relative flex w-full flex-col justify-around" style={{ height: `${numWires * 56}px` }}>
                      {/* Continuous horizontal wire behind q0 */}
                      <div
                        className={`absolute left-0 right-0 top-[28px] h-px -translate-y-1/2 transition-colors ${
                          isExecuted ? "bg-vermilion-400/60" : "bg-line"
                        }`}
                      />
                      {/* Continuous horizontal wire behind q1 if mode === 2 */}
                      {numWires === 2 && (
                        <div
                          className={`absolute left-0 right-0 top-[84px] h-px -translate-y-1/2 transition-colors ${
                            isExecuted ? "bg-vermilion-400/60" : "bg-line"
                          }`}
                        />
                      )}

                      {/* Row 0 (q0) */}
                      <div className="relative z-10 flex h-14 items-center justify-center">
                        {step.kind === "single" ? (
                          step.target === 0 ? (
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
                          ) : null
                        ) : step.gate === "SWAP3" ? (
                          <div className="flex h-6 w-6 items-center justify-center rounded border border-rose-400/80 bg-rose-500/10 font-mono text-sm font-semibold text-rose-300 shadow-sm">
                            ×
                          </div>
                        ) : step.control === 0 ? (
                          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-void font-bold text-xs shadow">
                            ●
                          </div>
                        ) : step.target === 0 ? (
                          <div
                            className={`flex flex-col items-center justify-center rounded border px-2 py-1 shadow-sm transition ${visual.tileClass}`}
                            title={visual.description}
                          >
                            <span className="font-mono text-xs font-semibold">{visual.shortSymbol}</span>
                          </div>
                        ) : null}
                      </div>

                      {/* Row 1 (q1) if mode === 2 */}
                      {numWires === 2 && (
                        <div className="relative z-10 flex h-14 items-center justify-center">
                          {step.kind === "single" ? (
                            step.target === 1 ? (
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
                            ) : null
                          ) : step.gate === "SWAP3" ? (
                            <div className="flex h-6 w-6 items-center justify-center rounded border border-rose-400/80 bg-rose-500/10 font-mono text-sm font-semibold text-rose-300 shadow-sm">
                              ×
                            </div>
                          ) : step.control === 1 ? (
                            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-void font-bold text-xs shadow">
                              ●
                            </div>
                          ) : step.target === 1 ? (
                            <div
                              className={`flex flex-col items-center justify-center rounded border px-2 py-1 shadow-sm transition ${visual.tileClass}`}
                              title={visual.description}
                            >
                              <span className="font-mono text-xs font-semibold">{visual.shortSymbol}</span>
                            </div>
                          ) : null}
                        </div>
                      )}

                      {/* Vertical connector line for two-qutrit gates */}
                      {step.kind === "two" && numWires === 2 && (
                        <div
                          className="absolute left-1/2 top-[28px] bottom-[28px] w-0.5 -translate-x-1/2 bg-rose-400/80 pointer-events-none z-0"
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
                      <button
                        type="button"
                        data-testid={`qutrit-remove-${i}`}
                        aria-label={t("remove")}
                        onClick={() => onRemove(i)}
                        className="focusable inline-flex min-h-10 min-w-10 items-center justify-center rounded p-1 font-mono text-[10px] text-graphite transition hover:bg-void hover:text-destructive sm:min-h-0 sm:min-w-0"
                        title={t("remove")}
                      >
                        ×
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
                  <div className="absolute left-0 right-0 top-[28px] h-px -translate-y-1/2 bg-line" />
                  {numWires === 2 && (
                    <div className="absolute left-0 right-0 top-[84px] h-px -translate-y-1/2 bg-line" />
                  )}
                  {renderDropLanes(steps.length, "end")}
                </div>
              </div>
            )}

            {/* Right end of wires: Measurement Meter badge */}
            <div className="flex flex-col py-2 pl-2">
              <div className="mb-1 h-[19px]" aria-hidden="true" />
              <div className="flex flex-col justify-around" style={{ height: `${numWires * 56}px` }}>
                <div className="flex h-14 items-center">
                  <MeterBadge />
                </div>
                {numWires === 2 && (
                  <div className="flex h-14 items-center">
                    <MeterBadge />
                  </div>
                )}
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
    </div>
  );
}
