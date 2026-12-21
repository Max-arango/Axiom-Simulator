"use client";

import type { QutritGateStep } from "@/lib/qutrit";
import type { QutritMode } from "./qutrit-model";
import { basisLabel, formatAngle, gateStepLabel } from "./format";
import { getGateVisual } from "./gate-styles";

export interface QutritCircuitWireCanvasProps {
  readonly mode: QutritMode;
  readonly initial: 0 | 1 | 2;
  readonly steps: readonly QutritGateStep[];
  readonly stepIndex: number;
  readonly maxStep: number;
  readonly onStepChange: (index: number) => void;
  readonly onMoveStep: (index: number, direction: "up" | "down") => void;
  readonly onInsertStep: (index: number, step: QutritGateStep) => void;
  readonly onRemove: (index: number) => void;
  readonly onClear: () => void;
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

export function QutritCircuitWireCanvas({
  mode,
  initial,
  steps,
  stepIndex,
  maxStep,
  onStepChange,
  onMoveStep,
  onInsertStep,
  onRemove,
  onClear,
}: QutritCircuitWireCanvasProps) {
  const numWires = mode;

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-gradient-to-b from-void-soft/90 to-void/95 shadow-sm ring-1 ring-white/[0.04]">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-sm font-semibold tracking-wide text-ink">
            Quantum Circuit
          </h2>
          <span className="rounded-full border border-line bg-void px-2 py-0.5 font-mono text-[11px] text-graphite">
            {steps.length} {steps.length === 1 ? "gate" : "gates"}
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
          className="focusable rounded border border-line bg-void px-2.5 py-1 font-mono text-[11px] text-graphite transition hover:border-destructive hover:text-destructive disabled:opacity-40 disabled:hover:border-line disabled:hover:text-graphite"
        >
          Clear Circuit
        </button>
      </div>

      {/* Wire canvas scroll container */}
      <div className="overflow-x-auto scroll-thin p-4">
        <div className="flex min-w-max items-start gap-4">
          {/* Left rail column (Labels + Initial Kets) */}
          <div className="flex flex-col justify-around py-2 pr-2" style={{ height: `${numWires * 56}px` }}>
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

          {/* Step columns container */}
          <div data-testid="qutrit-circuit-steps" className="flex items-start gap-3">
            {steps.length === 0 ? (
              <div className="flex h-28 w-60 items-center justify-center rounded-lg border border-dashed border-line bg-void/50 px-4 py-4 text-center font-mono text-xs leading-relaxed text-graphite sm:w-[28rem]">
                Empty circuit — click a gate in the palette or load a preset above to place operations on the wire
              </div>
            ) : (
              steps.map((step, i) => {
                const isExecuted = i < stepIndex;
                const isPlayhead = i + 1 === stepIndex;
                const visual = getGateVisual(step.kind === "single" ? step.gate : step.gate);

                return (
                  <div
                    key={i}
                    data-testid="qutrit-step"
                    onClick={() => onStepChange(i + 1)}
                    className={`relative flex min-w-[96px] flex-col items-center rounded-lg border p-2 transition cursor-pointer ${
                      isPlayhead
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
                    </div>

                    {/* Compact inline action strip */}
                    <div
                      className="mt-2 flex items-center justify-center gap-1 border-t border-line/60 pt-1.5 w-full"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        data-testid={`qutrit-move-up-${i}`}
                        aria-label="Move step earlier"
                        disabled={i === 0}
                        onClick={() => onMoveStep(i, "up")}
                        className="rounded p-1 font-mono text-[10px] text-graphite transition hover:bg-void hover:text-ink disabled:opacity-30"
                        title="Move earlier"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        data-testid={`qutrit-move-down-${i}`}
                        aria-label="Move step later"
                        disabled={i === steps.length - 1}
                        onClick={() => onMoveStep(i, "down")}
                        className="rounded p-1 font-mono text-[10px] text-graphite transition hover:bg-void hover:text-ink disabled:opacity-30"
                        title="Move later"
                      >
                        →
                      </button>
                      <button
                        type="button"
                        data-testid={`qutrit-insert-${i}`}
                        aria-label="Duplicate step"
                        onClick={() => onInsertStep(i, step)}
                        className="rounded p-1 font-mono text-[10px] text-graphite transition hover:bg-void hover:text-ink"
                        title="Duplicate"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        data-testid={`qutrit-remove-${i}`}
                        aria-label="Remove step"
                        onClick={() => onRemove(i)}
                        className="rounded p-1 font-mono text-[10px] text-graphite transition hover:bg-void hover:text-destructive"
                        title="Remove"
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

            {/* Right end of wires: Measurement Meter badge */}
            <div className="flex flex-col justify-around py-2 pl-2" style={{ height: `${numWires * 56}px` }}>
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

      {/* Bottom footer bar: Playhead Scrubber */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 bg-void/50">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={stepIndex <= 0}
            onClick={() => onStepChange(stepIndex - 1)}
            className="focusable rounded border border-line bg-void px-2 py-1 font-mono text-xs text-graphite transition hover:text-ink disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={stepIndex >= maxStep}
            onClick={() => onStepChange(stepIndex + 1)}
            className="focusable rounded border border-line bg-void px-2 py-1 font-mono text-xs text-graphite transition hover:text-ink disabled:opacity-40"
          >
            Next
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
