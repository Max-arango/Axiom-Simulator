"use client";

import { useCpuLang } from "./cpu-prefs";
import { cpuText } from "./cpu-i18n";

import { StepForward, FastForward, Play, Pause, RotateCcw, Gauge } from "lucide-react";

interface CpuControlsPanelProps {
  status: "READY" | "RUNNING" | "HALTED" | "TRAP";
  /** True when the editor differs from the loaded program or assembly failed. */
  executionBlocked?: boolean;
  onStep: () => void;
  onRun: () => void;
  onReset: () => void;
  maxCycles: number;
  onMaxCyclesChange: (cycles: number) => void;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  speedHz?: number;
  onSpeedChange?: (hz: number) => void;
}

export function CpuControlsPanel({
  status,
  executionBlocked = false,
  onStep,
  onRun,
  onReset,
  maxCycles,
  onMaxCyclesChange,
  isPlaying,
  onTogglePlay,
  speedHz,
  onSpeedChange,
}: CpuControlsPanelProps) {

  const lang = useCpuLang();
  const t = cpuText(lang);
  const isHalted = status === "HALTED" || status === "TRAP" || executionBlocked;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card p-3.5 font-mono text-xs shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="cpu-step-btn"
          aria-keyshortcuts="S"
          disabled={isHalted}
          onClick={onStep}
          className="flex items-center gap-1.5 rounded-lg border border-line bg-muted/50 min-h-[40px] px-3 py-1.5 font-medium sm:min-h-0 text-ink transition hover:border-vermilion/30 disabled:opacity-40"
        >
          <StepForward size={14} />
          {t.step}
        </button>

        <button
          type="button"
          data-testid="cpu-run-btn"
          disabled={isHalted}
          onClick={onRun}
          className="flex items-center gap-1.5 rounded-lg border border-teal/30 bg-teal-soft/20 min-h-[40px] px-3 py-1.5 font-medium sm:min-h-0 text-teal transition hover:bg-teal-soft/30 disabled:opacity-40"
        >
          <FastForward size={14} />
          {t.run}
        </button>

        {onTogglePlay && (
          <button
            type="button"
            onClick={onTogglePlay}
            data-testid="cpu-play-btn"
            aria-keyshortcuts="Space"
            disabled={(executionBlocked && !isPlaying) || ((status === "HALTED" || status === "TRAP") && !isPlaying)}
            className="flex items-center gap-1.5 rounded-lg border border-line bg-muted/50 min-h-[40px] px-3 py-1.5 font-medium sm:min-h-0 text-ink transition hover:border-teal/30"
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            {isPlaying ? t.pause : t.play}
          </button>
        )}

        <button
          type="button"
          data-testid="cpu-reset-btn"
          aria-keyshortcuts="R"
          onClick={onReset}
          className="flex items-center gap-1.5 rounded-lg border border-line bg-muted/50 min-h-[40px] px-3 py-1.5 font-medium sm:min-h-0 text-graphite transition hover:border-vermilion/30 hover:text-ink"
        >
          <RotateCcw size={14} />
          {t.reset}
        </button>
      </div>

      <div className="flex items-center gap-3">
        {onSpeedChange && speedHz && (
          <div className="flex items-center gap-2">
            <Gauge size={14} className="text-graphite" />
            <select
              value={speedHz}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              aria-label={t.speed}
              className="focusable min-h-[40px] rounded-lg border border-line bg-card px-2 py-1 text-ink sm:min-h-0"
            >
              <option value={1}>1 Hz</option>
              <option value={4}>4 Hz</option>
              <option value={12}>12 Hz</option>
              <option value={30}>30 Hz</option>
            </select>
          </div>
        )}
        <div className="flex items-center gap-2">
          <label htmlFor="cpu-max-cycles" className="text-graphite">
            {t.maxCycles}
          </label>
          <input
            id="cpu-max-cycles"
            type="number"
            min={1}
            max={10000}
            data-testid="cpu-max-cycles-input"
            value={maxCycles}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              if (!isNaN(val)) {
                onMaxCyclesChange(Math.max(1, Math.min(10000, val)));
              }
            }}
            className="focusable min-h-[40px] w-20 rounded-lg border border-line bg-card px-2 py-1 text-center text-ink sm:min-h-0"
          />
        </div>
      </div>
    </div>
  );
}
