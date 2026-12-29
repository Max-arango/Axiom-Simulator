"use client";

import { useState, type DragEvent } from "react";
import type {
  SingleGateName,
  TwoQutritGateName,
  NoiseChannel,
  QutritIndex,
  QutritInitialState,
} from "@/lib/qutrit";
import { basisLabel, formatAngle } from "./format";
import {
  QUTRIT_INITIAL_LABELS,
  SINGLE_GATES,
  TWO_QUTRIT_GATES,
  defaultInitialQutrits,
  matchBasisInitial,
  type QutritMode,
} from "./qutrit-model";
import {
  GATE_CATEGORIES,
  computeTooltipPosition,
  getGateVisual,
  hoverTooltipsEnabled,
  type GateVisualMetadata,
} from "./gate-styles";
import { getQutritGateDoc, type QutritGateId } from "./gate-docs";
import { QUTRIT_GATE_MIME, type QutritDragPayload } from "./gate-dnd";
import { useQutritText, type QutritTextKey } from "./qutrit-prefs";

const CATEGORY_KEYS: Record<string, QutritTextKey> = {
  "Shift & Clock": "catShiftClock",
  "Fourier (QFT₃)": "catFourier",
  "Subspace Swap": "catSubspaceSwap",
  "SU(3) Rotation": "catRotation",
  Phase: "catPhase",
};

function startGateDrag(event: DragEvent<HTMLButtonElement>, payload: QutritDragPayload): void {
  event.dataTransfer.setData(QUTRIT_GATE_MIME, JSON.stringify(payload));
  event.dataTransfer.setData("text/plain", JSON.stringify(payload));
  event.dataTransfer.effectAllowed = "copy";
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
      {children}
    </h2>
  );
}

function QutritSelect({
  label,
  value,
  mode,
  onChange,
  testId,
}: {
  label: string;
  value: QutritIndex;
  mode: QutritMode;
  onChange: (value: QutritIndex) => void;
  testId: string;
}) {
  const wires: readonly QutritIndex[] = mode === 1 ? [0] : mode === 2 ? [0, 1] : [0, 1, 2];
  return (
    <label className="flex items-center justify-between gap-2 font-mono text-[11px] text-graphite">
      <span>{label}</span>
      <select
        data-testid={testId}
        value={value}
        onChange={(event) => {
          const parsed = Number(event.target.value);
          if (parsed === 0 || parsed === 1 || parsed === 2) onChange(parsed);
        }}
        className="focusable min-h-10 rounded border border-line bg-void px-1.5 py-1 text-[11px] text-ink sm:min-h-0"
      >
        {wires.map((wire) => (
          <option key={wire} value={wire}>q{wire}</option>
        ))}
      </select>
    </label>
  );
}

export function QutritCircuitBuilder({
  mode,
  initial,
  initialQutrits,
  noise,
  onInitialChange,
  onNoiseChannelChange,
  onNoisePChange,
  onAddSingle,
  onAddTwo,
  onOpenGateDocs,
}: {
  mode: QutritMode;
  initial: 0 | 1 | 2;
  initialQutrits?: readonly QutritInitialState[];
  noise: { readonly channel: NoiseChannel; readonly p: number };
  onInitialChange: (initial: 0 | 1 | 2) => void;
  onNoiseChannelChange: (channel: NoiseChannel) => void;
  onNoisePChange: (p: number) => void;
  onAddSingle: (gate: SingleGateName, target: QutritIndex, angle: number) => void;
  onAddTwo: (gate: TwoQutritGateName, control: QutritIndex, target: QutritIndex) => void;
  onOpenGateDocs?: (id: QutritGateId) => void;
}) {
  const [angle, setAngle] = useState(Math.PI / 2);
  const [rawTarget, setTarget] = useState<QutritIndex>(0);
  const [rawControl, setControl] = useState<QutritIndex>(0);
  const [rawTwoTarget, setTwoTarget] = useState<QutritIndex>(1);
  const target: QutritIndex = rawTarget < mode ? rawTarget : 0;
  const control: QutritIndex = rawControl < mode ? rawControl : 0;
  const fallbackTwoTarget: QutritIndex = mode >= 2 ? 1 : 0;
  const twoTarget: QutritIndex = rawTwoTarget < mode ? rawTwoTarget : fallbackTwoTarget;
  const twoValid = control !== twoTarget;
  const [hoveredGate, setHoveredGate] = useState<GateVisualMetadata | null>(null);
  const [tooltip, setTooltip] = useState<{
    readonly id: QutritGateId;
    readonly left: number;
    readonly top: number;
    readonly placement: "above" | "below";
  } | null>(null);
  const [lastGateId, setLastGateId] = useState<QutritGateId | null>(null);
  const { t, lang } = useQutritText();
  const activeBasis = matchBasisInitial(initial, initialQutrits, mode);
  const wireInitials = initialQutrits?.length === mode ? initialQutrits : defaultInitialQutrits(initial, mode);

  const showGateTip = (id: QutritGateId, visual: GateVisualMetadata, element: HTMLElement) => {
    setHoveredGate(visual);
    setLastGateId(id);
    if (!hoverTooltipsEnabled()) return;
    const rect = element.getBoundingClientRect();
    const viewport = {
      width: typeof window !== "undefined" ? window.innerWidth : 1024,
      height: typeof window !== "undefined" ? window.innerHeight : 768,
    };
    const pos = computeTooltipPosition(rect, viewport);
    setTooltip({ id, ...pos });
  };
  const hideGateTip = () => {
    setHoveredGate(null);
    setTooltip(null);
  };

  return (
    <aside
      aria-label={t("builderAria")}
      className="overflow-hidden rounded-xl border border-line bg-gradient-to-b from-void-soft/90 to-void/95 shadow-sm ring-1 ring-white/[0.04]"
    >
      <section className="border-b border-line px-3.5 py-3.5">
        <SectionTitle>{t("initialState")}</SectionTitle>
        <div className="flex gap-1.5">
          {([0, 1, 2] as const).map((val) => (
            <button
              key={val}
              type="button"
              data-testid={`qutrit-initial-${val}`}
              onClick={() => onInitialChange(val)}
              className={`focusable min-h-10 flex-1 rounded-lg border px-3 py-2 font-mono sm:min-h-0 text-[11px] font-medium transition shadow-xs ${
                activeBasis === val
                  ? "border-vermilion-400/50 bg-vermilion-500/20 text-vermilion-100 shadow-sm ring-1 ring-vermilion-400/40"
                  : "border-line bg-void text-graphite hover:text-ink hover:border-line/80"
              }`}
            >
              {basisLabel(val, mode)}
            </button>
          ))}
        </div>
        {mode >= 2 ? (
          <div className="mt-2 flex flex-col gap-1 font-mono text-[10px] leading-snug text-graphite/80">
            <p data-testid="qutrit-initial-summary" className="break-words">
              <span className="text-graphite">{t("initialCurrent")}:</span>{" "}
              {wireInitials.map((value, wire) => (
                <span key={wire} className="mr-1.5 inline-block whitespace-nowrap text-ink">
                  q{wire === 0 ? "₀" : wire === 1 ? "₁" : "₂"} {QUTRIT_INITIAL_LABELS[value]}
                </span>
              ))}
            </p>
            <p data-testid="qutrit-initial-hint" className="text-graphite/70">
              {t("initialHint")}
            </p>
          </div>
        ) : null}
      </section>

      <section className="border-b border-line px-3.5 py-3.5">
        <div className="mb-2 flex items-center justify-between">
          <SectionTitle>{t("gatePalette")}</SectionTitle>
          {mode >= 2 ? (
            <div className="w-32">
              <QutritSelect
                label={t("target")}
                value={target}
                mode={mode}
                onChange={setTarget}
                testId="qutrit-single-target"
              />
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3">
          {GATE_CATEGORIES.map((category) => {
            const firstVisual = getGateVisual(category.gates[0]);
            return (
              <div key={category.title}>
                <div className="mb-1.5 flex items-center gap-1.5">
                  <span className={`inline-block h-2 w-2 rounded-full ${firstVisual.dotClass}`} />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-graphite">
                   {CATEGORY_KEYS[category.title] ? t(CATEGORY_KEYS[category.title]) : category.title}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {category.gates.map((gateName) => {
                    const visual = getGateVisual(gateName);
                    const spec = SINGLE_GATES.find((g) => g.name === gateName);
                    const label = spec ? spec.label : visual.shortSymbol;
                    return (
                      <button
                        key={gateName}
                        type="button"
                        data-testid={`qutrit-gate-${gateName}`}
                        title={visual.description}
                        aria-label={`${label}: ${visual.description}`}
                        aria-describedby={
                          tooltip?.id === gateName
                            ? `qutrit-palette-tip-${gateName}`
                            : undefined
                        }
                        onClick={(event) => {
                          onAddSingle(gateName, mode === 1 ? 0 : target, angle);
                          // Pointer clicks release focus so Space drives the playhead, not the button.
                          if (event.detail > 0) event.currentTarget.blur();
                        }}
                        draggable
                        onDragStart={(event) =>
                          startGateDrag(event, { kind: "single", gate: gateName, angle })
                        }
                        onMouseEnter={(event) => showGateTip(gateName, visual, event.currentTarget)}
                        onMouseLeave={hideGateTip}
                        onFocus={(event) => showGateTip(gateName, visual, event.currentTarget)}
                        onBlur={hideGateTip}
                        className={`focusable min-h-10 cursor-grab rounded-lg border px-2.5 py-2 font-mono text-[11px] font-medium transition shadow-xs active:cursor-grabbing sm:min-h-0 ${visual.tileClass}`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{label}</span>
                          <span className="text-[10px] opacity-70">{visual.shortSymbol}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-3 font-mono text-[10px] leading-snug text-graphite/70" data-testid="qutrit-drag-hint">
          {t("dragHint")}
        </p>

        <div className="mt-3.5 rounded-lg border border-line bg-void-soft/50 p-2.5">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-graphite">
            <span>Angle θ / φ</span>
            <span data-testid="qutrit-angle-value" className="text-ink tabular-nums">
              {formatAngle(angle)}
            </span>
          </div>
          <input
            type="range"
            data-testid="qutrit-angle"
            aria-label={t("angleAria")}
            aria-valuetext={`${formatAngle(angle)} (${Math.round((angle * 180) / Math.PI)}°)`}
            min={0}
            max={2 * Math.PI}
            step={Math.PI / 12}
            value={angle}
            onChange={(event) => setAngle(Number(event.target.value))}
            className="w-full accent-vermilion-400"
          />
          <div className="mt-2 flex items-center justify-between gap-1">
            {[
              { label: "π/6", value: Math.PI / 6 },
              { label: "π/4", value: Math.PI / 4 },
              { label: "π/3", value: Math.PI / 3 },
              { label: "π/2", value: Math.PI / 2 },
              { label: "π", value: Math.PI },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setAngle(chip.value)}
                className="focusable min-h-10 rounded border border-line bg-void px-1.5 py-0.5 font-mono text-[10px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0"
              >
                {chip.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] leading-snug text-graphite/70">
            {t("angleHint")}
          </p>
        </div>

        <div className="mt-3 rounded-lg border border-line bg-void-soft/80 px-2.5 py-2 font-mono text-[10px] text-graphite">
          <span className="font-semibold text-ink">
            {hoveredGate ? hoveredGate.name : t("su3Action")}
          </span>
          : {hoveredGate ? hoveredGate.description : t("hoverGate")}
          {onOpenGateDocs && lastGateId ? (
            <button
              type="button"
              data-testid="qutrit-open-gate-docs"
              aria-label={`${t("openGateDocs")}: ${getQutritGateDoc(lastGateId).name[lang]}`}
              onClick={() => onOpenGateDocs(lastGateId)}
              className="focusable mt-1.5 flex min-h-10 w-full items-center justify-center gap-1 rounded border border-line bg-void px-2 py-1 text-[10px] text-graphite transition hover:border-vermilion-400/50 hover:text-vermilion-200 sm:min-h-0"
            >
              <span aria-hidden="true">?</span>
              {t("gateDocsFor")}: {getQutritGateDoc(lastGateId).name[lang]}
            </button>
          ) : null}
        </div>
      </section>

      {mode >= 2 ? (
        <section className="border-b border-line px-3.5 py-3.5">
          <div className="mb-2 flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-rose-400" />
            <SectionTitle>{t("twoQutritGates")}</SectionTitle>
          </div>
          <div className="mb-2.5 flex flex-col gap-1.5">
            <QutritSelect
              label={t("control")}
              value={control}
              mode={mode}
              onChange={setControl}
              testId="qutrit-two-control"
            />
            <QutritSelect
              label={t("target")}
              value={twoTarget}
              mode={mode}
              onChange={setTwoTarget}
              testId="qutrit-two-target"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {TWO_QUTRIT_GATES.map((gate) => {
              const visual = getGateVisual(gate.name);
              return (
                <button
                  key={gate.name}
                  type="button"
                  data-testid={`qutrit-gate-${gate.name}`}
                  disabled={!twoValid}
                  title={visual.description}
                  aria-label={`${gate.label}: ${visual.description}`}
                  aria-describedby={
                    tooltip?.id === gate.name
                      ? `qutrit-palette-tip-${gate.name}`
                      : undefined
                  }
                  onClick={(event) => {
                    onAddTwo(gate.name, control, twoTarget);
                    if (event.detail > 0) event.currentTarget.blur();
                  }}
                  draggable={twoValid}
                  onDragStart={(event) =>
                    startGateDrag(event, {
                      kind: "two",
                      gate: gate.name,
                      control,
                      target: twoTarget,
                    })
                  }
                  onMouseEnter={(event) => showGateTip(gate.name, visual, event.currentTarget)}
                  onMouseLeave={hideGateTip}
                  onFocus={(event) => showGateTip(gate.name, visual, event.currentTarget)}
                  onBlur={hideGateTip}
                  className={`focusable min-h-10 cursor-grab rounded-lg border px-2.5 py-2 font-mono text-[11px] font-medium transition shadow-xs active:cursor-grabbing sm:min-h-0 ${visual.tileClass} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <div className="flex items-center justify-between">
                    <span>{gate.label}</span>
                    <span className="text-[10px] opacity-70">{visual.shortSymbol}</span>
                  </div>
                </button>
              );
            })}
          </div>
          {!twoValid ? (
            <p className="mt-1.5 text-[10px] text-vermilion-300">
              {t("controlTargetDiffer")}
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="px-3.5 py-3.5">
        <div className="mb-2 flex items-center justify-between">
          <SectionTitle>{t("noiseModel")}</SectionTitle>
          {noise.channel !== "none" && noise.p > 0 ? (
            <span className="rounded-full bg-vermilion-500/20 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-vermilion-200 ring-1 ring-vermilion-400/30">
              {t("active")}
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <label className="flex items-center justify-between gap-2 font-mono text-[11px] text-graphite">
            <span>{t("channel")}</span>
            <select
              data-testid="qutrit-noise-channel"
              value={noise.channel}
              onChange={(e) => onNoiseChannelChange(e.target.value as NoiseChannel)}
              className="focusable min-h-10 rounded border border-line bg-void px-1.5 py-1 text-[11px] text-ink sm:min-h-0"
            >
              <option value="none">{t("noiseNone")}</option>
              <option value="depolarizing">{t("noiseDepolarizing")}</option>
              <option value="dephasing">{t("noiseDephasing")}</option>
              <option value="amplitude-damping">{t("noiseAmplitude")}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 font-mono text-[11px] text-graphite">
            <span className="flex items-center justify-between">
              <span>{t("strength")}</span>
              <span className="text-ink tabular-nums">{noise.p.toFixed(2)}</span>
            </span>
            <input
              type="number"
              data-testid="qutrit-noise-p"
              min={0}
              max={1}
              step={0.01}
              value={noise.p}
              onChange={(e) => onNoisePChange(Number(e.target.value))}
              className="focusable min-h-10 rounded border border-line bg-void px-2 py-1 font-mono text-[11px] text-ink tabular-nums sm:min-h-0"
            />
          </label>
        </div>
      </section>
      {tooltip ? (
        <div
          id={`qutrit-palette-tip-${tooltip.id}`}
          role="tooltip"
          data-testid="qutrit-gate-tooltip"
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
    </aside>
  );
}
