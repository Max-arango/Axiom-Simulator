"use client";

import { useMemo, useState } from "react";
import {
  analyzeQutritPhases,
  phaseHueDeg,
  type Matrix,
  type NumQutrits,
  type QutritPhaseAnalysis,
  type RegisterAmplitudePhase,
  type SubSphereProjection,
  type Vector,
} from "@/lib/qutrit";
import { QutritMathText } from "./qutrit-katex";
import { QutritBloch3DSection, qutritWireLabel } from "./qutrit-bloch-3d";

type Lang = "en" | "es";
type StateVector = Vector;

interface PhaseCopy {
  readonly introTitle: string;
  readonly intro: string;
  readonly simplexTitle: string;
  readonly subspheresTitle: string;
  readonly registerTitle: string;
  readonly qutrit: string;
  readonly purityLabel: string;
  readonly phiOneLabel: string;
  readonly phiTwoLabel: string;
  readonly weightLabel: string;
  readonly conditionalLabel: string;
  readonly coherenceLabel: string;
  readonly phaseLabel: string;
  readonly undefinedDisk: string;
  readonly undefinedPhase: string;
  readonly wheelAria: string;
  readonly wheelCaption: string;
  readonly clockAria: string;
  readonly argLabel: string;
  readonly relativeLabel: string;
  readonly probLabel: string;
  readonly showAll: string;
  readonly showNonzero: string;
  readonly toggleAria: string;
  readonly countLabel: (shown: number, total: number) => string;
  readonly errorTitle: string;
  readonly errorNote: string;
}

const COPY: Record<Lang, PhaseCopy> = {
  en: {
    introTitle: "Phase geometry",
    intro:
      "A qutrit lives in $\\mathbb{C}^3$; its pure-state phases span $SU(3)$, not a qubit Bloch sphere or a unit circle. A pure state has 2 probability DOF + 2 relative phases; mixed states need 8 Gell-Mann coordinates. Shown: (a) probability simplex, (b) three projected $SU(2)$ sub-sphere phase disks, (c) global register phase clocks.",
    simplexTitle: "Probability simplex",
    subspheresTitle: "Projected SU(2) phase disks",
    registerTitle: "Global register phases",
    qutrit: "Qutrit",
    purityLabel: "Purity Tr(ρ²)",
    phiOneLabel: "φ₁ = arg(ρ₁₀)",
    phiTwoLabel: "φ₂ = arg(ρ₂₀)",
    weightLabel: "weight",
    conditionalLabel: "P(high|pair)",
    coherenceLabel: "coherence",
    phaseLabel: "phase",
    undefinedDisk:
      "Undefined: no coherence or zero weight (entangled/mixed or level unused)",
    undefinedPhase: "—",
    wheelAria: "HSV phase wheel with labels 0, π/2, π, -π/2",
    wheelCaption: "Hue = arg(z): 0 right, π/2 top, π left, -π/2 bottom",
    clockAria: "Argand phase clock for",
    argLabel: "arg",
    relativeLabel: "relative phase",
    probLabel: "probability",
    showAll: "Show all",
    showNonzero: "Show nonzero only",
    toggleAria: "Toggle zero-amplitude register entries",
    countLabel: (shown, total) => `${shown} of ${total} register amplitudes shown`,
    errorTitle: "Phase analysis unavailable",
    errorNote: "The supplied state and density matrices could not be analysed.",
  },
  es: {
    introTitle: "Geometría de fase",
    intro:
      "Un qutrit vive en $\\mathbb{C}^3$; sus fases puras abarcan $SU(3)$, no una esfera de Bloch de qubit ni un círculo unitario. Un estado puro tiene 2 grados de libertad de probabilidad + 2 fases relativas; los estados mezcla necesitan 8 coordenadas de Gell-Mann. Se muestran: (a) simplex de probabilidad, (b) tres discos de fase proyectados $SU(2)$, (c) relojes de fase globales del registro.",
    simplexTitle: "Simplex de probabilidad",
    subspheresTitle: "Discos de fase SU(2) proyectados",
    registerTitle: "Fases globales del registro",
    qutrit: "Qutrit",
    purityLabel: "Pureza Tr(ρ²)",
    phiOneLabel: "φ₁ = arg(ρ₁₀)",
    phiTwoLabel: "φ₂ = arg(ρ₂₀)",
    weightLabel: "peso",
    conditionalLabel: "P(alto|par)",
    coherenceLabel: "coherencia",
    phaseLabel: "fase",
    undefinedDisk:
      "Indefinida: sin coherencia o peso nulo (entrelazado/mezcla o nivel sin uso)",
    undefinedPhase: "indefinida",
    wheelAria: "Rueda de fase HSV etiquetada 0, π/2, π, -π/2",
    wheelCaption: "Tono = arg(z): 0 derecha, π/2 arriba, π izquierda, -π/2 abajo",
    clockAria: "Reloj de fase de Argand para",
    argLabel: "arg",
    relativeLabel: "fase relativa",
    probLabel: "probabilidad",
    showAll: "Mostrar todos",
    showNonzero: "Solo no nulas",
    toggleAria: "Alternar entradas de amplitud nula del registro",
    countLabel: (shown, total) => `${shown} de ${total} amplitudes del registro`,
    errorTitle: "Análisis de fase no disponible",
    errorNote: "No se pudieron analizar el estado y las matrices de densidad dados.",
  },
};

const TOL = 1e-9;
const WHEEL_SEGMENTS = 72;

const V0 = { x: 0.5, y: 0.06 };
const V1 = { x: 0.06, y: 0.94 };
const V2 = { x: 0.94, y: 0.94 };

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function purityColor(purity: number): string {
  const t = clamp01((purity - 1 / 3) / (2 / 3));
  const hue = 185 - 171 * t;
  const sat = 45 + 35 * t;
  return `hsl(${Math.round(hue)} ${Math.round(sat)}% 55%)`;
}

export function formatPhaseDeg(deg: number | null, lang: Lang): string {
  if (deg === null) return lang === "es" ? "indefinida" : "—";
  return `${deg.toFixed(1)}°`;
}

export function phaseAngleToSvg(
  phaseRad: number,
  radius: number,
): { x: number; y: number } {
  return {
    x: radius * Math.cos(phaseRad),
    y: -radius * Math.sin(phaseRad),
  };
}

export function filterRegisterEntries(
  register: readonly RegisterAmplitudePhase[],
  showAll: boolean,
): RegisterAmplitudePhase[] {
  return showAll ? [...register] : register.filter((entry) => entry.mag > TOL);
}

function formatRadPi(rad: number | null, lang: Lang): string {
  if (rad === null) return formatPhaseDeg(null, lang);
  return `${(rad / Math.PI).toFixed(2)}π`;
}

function barycentric(p0: number, p1: number, p2: number): { x: number; y: number } {
  return {
    x: p0 * V0.x + p1 * V1.x + p2 * V2.x,
    y: p0 * V0.y + p1 * V1.y + p2 * V2.y,
  };
}

function polar(radius: number, angle: number): { x: number; y: number } {
  return {
    x: radius * Math.cos(angle),
    y: -radius * Math.sin(angle),
  };
}

function sectorPath(radius: number, sweep: number): string {
  const end = polar(radius, sweep);
  const large = sweep > Math.PI ? 1 : 0;
  return `M 0 0 L ${radius} 0 A ${radius} ${radius} 0 ${large} 0 ${end.x} ${end.y} Z`;
}

function ringSegmentPath(inner: number, outer: number, a0: number, a1: number): string {
  const o0 = polar(outer, a0);
  const o1 = polar(outer, a1);
  const i1 = polar(inner, a1);
  const i0 = polar(inner, a0);
  return `M ${o0.x} ${o0.y} A ${outer} ${outer} 0 0 0 ${o1.x} ${o1.y} L ${i1.x} ${i1.y} A ${inner} ${inner} 0 0 1 ${i0.x} ${i0.y} Z`;
}

const WHEEL_ARC = Array.from({ length: WHEEL_SEGMENTS }, (_, index) => {
  const a0 = (2 * Math.PI * index) / WHEEL_SEGMENTS;
  const a1 = (2 * Math.PI * (index + 1)) / WHEEL_SEGMENTS;
  return {
    key: index,
    d: ringSegmentPath(0.78, 1, a0, a1),
    color: `hsl(${index * 5} 80% 55%)`,
  };
});

function SimplexCard({
  qutrit,
  populations,
  purity,
  simplex,
  phi1Rad,
  phi1Deg,
  phi2Rad,
  phi2Deg,
  lang,
  copy,
}: {
  qutrit: number;
  populations: readonly [number, number, number];
  purity: number;
  simplex: { readonly x: number; readonly y: number };
  phi1Rad: number | null;
  phi1Deg: number | null;
  phi2Rad: number | null;
  phi2Deg: number | null;
  lang: Lang;
  copy: PhaseCopy;
}) {
  const dotColor = purityColor(purity);
  const gridLevels = [0.25, 0.5, 0.75];
  const label = qutritWireLabel(qutrit);

  return (
    <section className="qutrit-panel-card" data-testid={`phase-local-q${qutrit}`}>
      <h3 className="mb-2 font-display text-sm text-ink">{label}</h3>
      <svg
        viewBox="0 0 1 1"
        className="qutrit-svg"
        role="img"
        aria-label={`${label} ${copy.simplexTitle}`}
        data-testid={`phase-simplex-q${qutrit}`}
      >
        <polygon
          points={`${V0.x},${V0.y} ${V1.x},${V1.y} ${V2.x},${V2.y}`}
          className="qutrit-svg-axis"
          fill="none"
          strokeWidth={0.014}
        />
        {gridLevels.map((t) =>
          [
            [barycentric(t, 1 - t, 0), barycentric(t, 0, 1 - t)],
            [barycentric(1 - t, t, 0), barycentric(0, t, 1 - t)],
            [barycentric(1 - t, 0, t), barycentric(0, 1 - t, t)],
          ].map(([start, end], index) => (
            <line
              key={`${t}-${index}`}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              className="qutrit-svg-grid"
              strokeWidth={0.006}
            />
          )),
        )}
        <text x={V0.x} y={0.035} textAnchor="middle" className="qutrit-svg-label">
          |0⟩
        </text>
        <text x={0.02} y={0.99} textAnchor="start" className="qutrit-svg-label">
          |1⟩
        </text>
        <text x={0.98} y={0.99} textAnchor="end" className="qutrit-svg-label">
          |2⟩
        </text>
        <circle
          cx={simplex.x}
          cy={simplex.y}
          r={0.055}
          fill="none"
          stroke={dotColor}
          strokeOpacity={0.7}
          strokeWidth={0.012}
        />
        <circle
          cx={simplex.x}
          cy={simplex.y}
          r={0.03}
          fill={dotColor}
          stroke="currentColor"
          strokeOpacity={0.5}
          strokeWidth={0.008}
          data-testid={`phase-simplex-dot-q${qutrit}`}
        />
      </svg>
      <dl className="mt-2 grid grid-cols-3 gap-1 font-mono text-[10px] text-graphite">
        {populations.map((value, index) => (
          <div key={index} className="flex flex-col">
            <dt className="text-[9px] uppercase tracking-[0.08em]">P({index})</dt>
            <dd className="text-ink tabular-nums">{value.toFixed(3)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2 flex flex-col gap-0.5 font-mono text-[10px] text-graphite">
        <div className="flex justify-between gap-2">
          <span>{copy.purityLabel}</span>
          <span
            className="text-ink tabular-nums"
            data-testid={`phase-purity-q${qutrit}`}
          >
            {purity.toFixed(3)}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span>{copy.phiOneLabel}</span>
          <span
            className="text-ink tabular-nums"
            data-testid={`phase-phi1-q${qutrit}`}
          >
            {formatPhaseDeg(phi1Deg, lang)} ({formatRadPi(phi1Rad, lang)})
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span>{copy.phiTwoLabel}</span>
          <span
            className="text-ink tabular-nums"
            data-testid={`phase-phi2-q${qutrit}`}
          >
            {formatPhaseDeg(phi2Deg, lang)} ({formatRadPi(phi2Rad, lang)})
          </span>
        </div>
      </div>
    </section>
  );
}

function SubSphereDisk({
  disk,
  qutrit,
  lang,
  copy,
}: {
  disk: SubSphereProjection;
  qutrit: number;
  lang: Lang;
  copy: PhaseCopy;
}) {
  const radius = Math.sqrt(clamp01(disk.pairWeight));
  const needle = phaseAngleToSvg(disk.phaseRad, radius);
  const hue = phaseHueDeg(disk.phaseRad);
  const needleColor = `hsl(${hue} 80% 55%)`;
  const needleOpacity = 0.25 + 0.75 * disk.coherence;
  const sweep = 2 * Math.PI * clamp01(disk.relativeProbHigh);
  const diskClass = disk.defined ? "qutrit-svg" : "qutrit-svg qutrit-svg-undefined";

  return (
    <div className="flex flex-col items-center gap-1">
      <svg
        viewBox="-1.2 -1.2 2.4 2.4"
        className={diskClass}
        role="img"
        aria-label={`${qutritWireLabel(qutrit)} pair ${disk.pair} phase disk`}
        data-testid={`phase-disk-q${qutrit}-${disk.pair}`}
        data-defined={disk.defined ? "true" : "false"}
      >
        <circle
          cx={0}
          cy={0}
          r={1}
          className="qutrit-svg-axis"
          fill="none"
          strokeWidth={0.025}
        />
        <line x1={-1} y1={0} x2={1} y2={0} className="qutrit-svg-grid" strokeWidth={0.012} />
        <line x1={0} y1={-1} x2={0} y2={1} className="qutrit-svg-grid" strokeWidth={0.012} />
        {radius > 0 ? (
          <circle
            cx={0}
            cy={0}
            r={radius}
            fill="none"
            stroke="#2dd4bf"
            strokeOpacity={0.6}
            strokeWidth={0.03}
          />
        ) : null}
        {sweep > 0 ? (
          disk.relativeProbHigh >= 0.999 ? (
            <circle cx={0} cy={0} r={radius} fill="#2dd4bf" fillOpacity={0.22} />
          ) : (
            <path d={sectorPath(radius, sweep)} fill="#2dd4bf" fillOpacity={0.22} />
          )
        ) : null}
        {disk.defined ? (
          <>
            <line
              x1={0}
              y1={0}
              x2={needle.x}
              y2={needle.y}
              stroke={needleColor}
              strokeWidth={0.065}
              strokeLinecap="round"
              style={{ opacity: needleOpacity }}
              data-testid={`phase-needle-q${qutrit}-${disk.pair}`}
            />
            <circle
              cx={needle.x}
              cy={needle.y}
              r={0.055}
              fill={needleColor}
              style={{ opacity: needleOpacity }}
            />
          </>
        ) : null}
        <circle cx={0} cy={0} r={0.04} fill="currentColor" fillOpacity={0.5} />
      </svg>
      <span className="font-mono text-[9px] text-graphite">{disk.pair}</span>
      {!disk.defined ? (
        <span
          className="text-center font-mono text-[9px] leading-tight text-graphite"
          data-testid={`phase-disk-undefined-q${qutrit}-${disk.pair}`}
        >
          {copy.undefinedDisk}
        </span>
      ) : null}
      <span
        className="text-center font-mono text-[9px] leading-tight text-graphite tabular-nums"
        data-testid={`phase-disk-caption-q${qutrit}-${disk.pair}`}
      >
        {copy.weightLabel} {disk.pairWeight.toFixed(3)} · {copy.conditionalLabel}{" "}
        {disk.relativeProbHigh.toFixed(3)} · {copy.coherenceLabel}{" "}
        {disk.coherence.toFixed(3)} · {copy.phaseLabel}{" "}
        {formatPhaseDeg(disk.defined ? disk.phaseDeg : null, lang)}
      </span>
    </div>
  );
}

function PhaseWheel({ copy }: { copy: PhaseCopy }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <svg
        viewBox="-1.4 -1.4 2.8 2.8"
        className="qutrit-svg"
        role="img"
        aria-label={copy.wheelAria}
        data-testid="phase-wheel"
      >
        <circle cx={0} cy={0} r={0.8} className="qutrit-svg-grid" fill="none" strokeWidth={0.01} />
        {WHEEL_ARC.map((arc) => (
          <path key={arc.key} d={arc.d} fill={arc.color} />
        ))}
        <text
          x={1.18}
          y={0.07}
          textAnchor="start"
          className="qutrit-svg-label"
          style={{ fontSize: "0.16px" }}
        >
          0
        </text>
        <text
          x={0}
          y={-1.16}
          textAnchor="middle"
          className="qutrit-svg-label"
          style={{ fontSize: "0.16px" }}
        >
          π/2
        </text>
        <text
          x={-1.18}
          y={0.07}
          textAnchor="end"
          className="qutrit-svg-label"
          style={{ fontSize: "0.16px" }}
        >
          π
        </text>
        <text
          x={0}
          y={1.26}
          textAnchor="middle"
          className="qutrit-svg-label"
          style={{ fontSize: "0.16px" }}
        >
          -π/2
        </text>
      </svg>
      <span className="text-center font-mono text-[9px] text-graphite">
        {copy.wheelCaption}
      </span>
    </div>
  );
}

function PhaseClock({
  entry,
  lang,
  copy,
}: {
  entry: RegisterAmplitudePhase;
  lang: Lang;
  copy: PhaseCopy;
}) {
  const radius = clamp01(entry.mag);
  const endpoint = phaseAngleToSvg(entry.phaseRad, radius);
  const hue = phaseHueDeg(entry.phaseRad);
  const color = `hsl(${hue} 80% 55%)`;
  const visible = entry.mag > TOL;

  return (
    <div
      className="rounded-lg border border-line/60 bg-void/40 p-2"
      data-testid={`phase-clock-${entry.index}`}
    >
      <svg
        viewBox="-1.25 -1.25 2.5 2.5"
        className="qutrit-svg"
        role="img"
        aria-label={`${copy.clockAria} ${entry.ket}`}
      >
        <circle cx={0} cy={0} r={1} className="qutrit-svg-axis" fill="none" strokeWidth={0.025} />
        <line x1={-1} y1={0} x2={1} y2={0} className="qutrit-svg-grid" strokeWidth={0.012} />
        <line x1={0} y1={-1} x2={0} y2={1} className="qutrit-svg-grid" strokeWidth={0.012} />
        {visible ? (
          <>
            <circle
              cx={0}
              cy={0}
              r={radius}
              fill="none"
              stroke={color}
              strokeOpacity={0.5}
              strokeWidth={0.03}
            />
            <line
              x1={0}
              y1={0}
              x2={endpoint.x}
              y2={endpoint.y}
              stroke={color}
              strokeWidth={0.065}
              strokeLinecap="round"
            />
            <circle cx={endpoint.x} cy={endpoint.y} r={0.06} fill={color} />
          </>
        ) : null}
      </svg>
      <div className="mt-1 flex flex-col gap-0.5 font-mono text-[9px] leading-tight">
        <div className="flex items-baseline justify-between gap-1">
          <span className="text-ink">{entry.ket}</span>
          <span className="text-graphite">{entry.symbolic}</span>
        </div>
        <span className="text-graphite tabular-nums">
          {copy.argLabel} {formatPhaseDeg(entry.phaseDeg, lang)}
        </span>
        <span className="text-graphite tabular-nums">
          {copy.relativeLabel} {formatPhaseDeg(entry.relativePhaseDeg, lang)}
        </span>
        <span className="text-graphite tabular-nums">
          {copy.probLabel} {(entry.prob * 100).toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

type AnalysisState =
  | { readonly ok: true; readonly analysis: QutritPhaseAnalysis }
  | { readonly ok: false; readonly message: string };

export function PhasePanel({
  state,
  numQutrits,
  reducedDensityMatrices,
  lang,
  initialShowAll = false,
}: {
  state: StateVector;
  numQutrits: NumQutrits;
  reducedDensityMatrices: readonly Matrix[];
  lang: "en" | "es";
  initialShowAll?: boolean;
}) {
  const copy = COPY[lang];
  const [showAll, setShowAll] = useState<boolean>(initialShowAll);

  const result = useMemo<AnalysisState>(() => {
    try {
      return {
        ok: true,
        analysis: analyzeQutritPhases(state, numQutrits, reducedDensityMatrices),
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      };
    }
  }, [state, numQutrits, reducedDensityMatrices]);

  if (!result.ok) {
    return (
      <div data-testid="qutrit-phase-panel" className="qutrit-panel">
        <section className="qutrit-panel-card" data-testid="phase-error">
          <h2 className="qutrit-panel-title">{copy.errorTitle}</h2>
          <p className="qutrit-panel-lead mt-2">{copy.errorNote}</p>
          <p className="mt-1 font-mono text-[10px] text-graphite">{result.message}</p>
        </section>
      </div>
    );
  }

  const analysis = result.analysis;
  const filtered = filterRegisterEntries(analysis.register, showAll);

  return (
    <div data-testid="qutrit-phase-panel" className="qutrit-panel">
      <section className="qutrit-panel-card" data-testid="phase-intro">
        <h2 className="qutrit-panel-title">{copy.introTitle}</h2>
        <p className="qutrit-panel-lead mt-2">
          <QutritMathText text={copy.intro} />
        </p>
      </section>

      <QutritBloch3DSection reducedDensityMatrices={reducedDensityMatrices} lang={lang} />

      <section className="qutrit-panel-card" data-testid="phase-simplex-section">
        <h2 className="qutrit-panel-title mb-2">{copy.simplexTitle}</h2>
        <div className="qutrit-phase-grid">
          {analysis.locals.map((local) => (
            <SimplexCard
              key={local.qutrit}
              qutrit={local.qutrit}
              populations={local.populations}
              purity={local.purity}
              simplex={local.simplex}
              phi1Rad={local.phi1Rad}
              phi1Deg={local.phi1Deg}
              phi2Rad={local.phi2Rad}
              phi2Deg={local.phi2Deg}
              lang={lang}
              copy={copy}
            />
          ))}
        </div>
      </section>

      <section className="qutrit-panel-card" data-testid="phase-subspheres-section">
        <h2 className="qutrit-panel-title mb-2">{copy.subspheresTitle}</h2>
        <div className="qutrit-phase-grid">
          {analysis.locals.map((local) => (
            <section
              key={local.qutrit}
              className="qutrit-panel-card"
              data-testid={`phase-subspheres-q${local.qutrit}`}
            >
              <h3 className="mb-2 font-display text-sm text-ink">
                {qutritWireLabel(local.qutrit)}
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {local.subSpheres.map((disk) => (
                  <SubSphereDisk
                    key={disk.pair}
                    disk={disk}
                    qutrit={local.qutrit}
                    lang={lang}
                    copy={copy}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>

      <section className="qutrit-panel-card" data-testid="phase-register-section">
        <h2 className="qutrit-panel-title mb-2">{copy.registerTitle}</h2>
        <div className="flex justify-center">
          <div className="w-44 max-w-full">
            <PhaseWheel copy={copy} />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] text-graphite" data-testid="phase-count">
            {copy.countLabel(filtered.length, analysis.register.length)}
          </span>
          <button
            type="button"
            className="qutrit-pill"
            aria-pressed={showAll}
            aria-label={copy.toggleAria}
            data-testid="phase-show-all-toggle"
            onClick={() => setShowAll((current) => !current)}
          >
            {showAll ? copy.showNonzero : copy.showAll}
          </button>
        </div>
        <div className="qutrit-clock-grid mt-3">
          {filtered.map((entry) => (
            <PhaseClock key={entry.index} entry={entry} lang={lang} copy={copy} />
          ))}
        </div>
      </section>
    </div>
  );
}
