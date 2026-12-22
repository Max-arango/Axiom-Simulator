import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { heat2dCrankNicolson } from "@/simulator/mathlab/pde/crankNicolson.ts";
import { heat2d } from "@/simulator/mathlab/pde/heat2d.ts";
import type { Heat2DParams, Heat2DResult } from "@/simulator/mathlab/pde/heat2d.ts";
import { buildGrid } from "@/simulator/mathlab/pde/grid.ts";
import type { Grid1D } from "@/simulator/mathlab/pde/types.ts";
import { computeDerivedFields } from "@/simulator/mathlab/pde/derivedFields";
import { InvalidInputError, NumericalInstabilityError, ResourceLimitError } from "@/simulator/mathlab/core/errors.ts";
import {
  colorbarGradient,
  formatTemperature,
  type ColormapId,
  COLORMAP_IDS,
} from "@/thermal/colormaps.ts";
import { compileThermalField, sampleThermalField } from "@/thermal/field.ts";
import { thermalFrameCsv, thermalFrameJson } from "@/thermal/frameExport.ts";
import { fluxStride, sampleHeatFlux } from "@/thermal/fluxOverlay.ts";
import { defaultIsothermLevels, extractIsotherms, type Isotherm } from "@/thermal/isotherms.ts";
import { MATERIAL_PRESETS, materialById } from "@/thermal/materials.ts";
import { PLAYBACK_FRAME_MS, createPlayback, nextPlaybackIndex, type PlaybackClock } from "@/thermal/playback.ts";
import { isDocumentVisible, subscribeVisibility } from "../../lib/raf-guard.ts";
import {
  HOT_CENTER_INITIAL,
  HOT_EDGE_INITIAL,
  THERMAL_EXAMPLES,
  UNIFORM_INITIAL,
  presetById,
  presetDt,
  presetInitial,
  thermalSourceRate,
  type ThermalSolverId,
  type ThermalSourceId,
} from "@/thermal/presets.ts";
import { adiabaticBox, solveThermal, type ThermalBoundary, type ThermalInvariants } from "@/thermal/solver.ts";
import { chartExtent, energyDrift, seriesPolyline, thermalSeries, type SeriesPoint } from "@/thermal/telemetry.ts";
import {
  THERMAL_FIGURE_LEGEND,
  THERMAL_FIGURE_SIDE,
  paintThermalFigure,
  paintThermalPlate,
  type PlateScene,
} from "@/simulator/components/thermal/paintPlate.ts";

type VisualizationMode = "temperature" | "gradient" | "heatFlux";
type BuiltinPreset = "hot-center" | "hot-edge" | "uniform";
type InitialPreset = BuiltinPreset | "expression";
type BoundaryMode = "dirichlet" | "adiabatic";
type LabLang = "en" | "es";

type WorkspaceResult = Heat2DResult & { invariants?: ThermalInvariants };

interface HoverReadout {
  x: number;
  y: number;
  temperature: number;
  fluxMag: number;
  left: number;
  top: number;
}

interface DiffusionReadout {
  rx: number;
  ry: number;
  maxStableDt: number;
}

const browserClock: PlaybackClock = {
  request: (callback) => window.requestAnimationFrame(callback),
  cancel: (id) => window.cancelAnimationFrame(id),
};

const COPY = {
  en: {
    examples: "Examples / Presets",
    material: "Material & Grid",
    sources: "Sources & Sinks",
    boundary: "Boundary & Field AST",
    visuals: "Visuals & Probes",
    fluxHint: "Arrows follow q = −k∇T with k = 1, the same Fourier field the probe reads. Length is normalized so the flow stays visible.",
    energyDrift: "adiabatic drift",
    energyOpen: "open boundary",
    chart: "Temperature telemetry",
    cnLimit: "Crank–Nicolson here solves a Dirichlet plate with no volumetric source. Use FTCS Explicit for adiabatic faces or heat sources.",
  },
  es: {
    examples: "Ejemplos / Ajustes",
    material: "Material y malla",
    sources: "Fuentes y sumideros",
    boundary: "Contorno y campo AST",
    visuals: "Gráficos y sondas",
    fluxHint: "Las flechas siguen q = −k∇T con k = 1, el mismo campo de Fourier que lee la sonda. La longitud está normalizada para que el flujo se vea.",
    energyDrift: "deriva adiabática",
    energyOpen: "frontera abierta",
    chart: "Telemetría de temperatura",
    cnLimit: "Crank–Nicolson resuelve aquí una placa de Dirichlet sin fuente volumétrica. Use FTCS explícito para caras adiabáticas o fuentes.",
  },
} as const;

const COLORMAP_LABEL: Record<ColormapId, string> = {
  inferno: "Inferno",
  viridis: "Viridis",
  magma: "Magma",
  plasma: "Plasma",
  coolwarm: "Coolwarm",
};

const SPEEDS = [
  { factor: 0.5, label: "0.5×", name: "Half speed" },
  { factor: 1, label: "1×", name: "Normal speed" },
  { factor: 2, label: "2×", name: "Double speed" },
] as const;

function thermalBoundary(params: Heat2DParams, mode: BoundaryMode): ThermalBoundary {
  if (mode === "adiabatic") return adiabaticBox();
  return {
    left: { kind: "dirichlet", value: params.boundary.left },
    right: { kind: "dirichlet", value: params.boundary.right },
    bottom: { kind: "dirichlet", value: params.boundary.bottom },
    top: { kind: "dirichlet", value: params.boundary.top },
  };
}

export function computeGridIndex(coord: number, gridSize: number): number {
  if (!Number.isFinite(gridSize) || gridSize < 1) return -1;
  if (!Number.isFinite(coord)) return -1;
  if (gridSize === 1) return 0;
  const rel = Math.max(0, Math.min(1, coord));
  const idx = Math.round(rel * (gridSize - 1));
  return Math.max(0, Math.min(gridSize - 1, idx));
}

export function nodeSpan(index: number, count: number, size: number): { start: number; end: number } {
  if (!Number.isFinite(count) || count < 1 || !Number.isFinite(index) || !Number.isFinite(size)) {
    return { start: NaN, end: NaN };
  }
  if (count === 1) return { start: 0, end: size };
  const edge = (k: number) => {
    if (k <= 0) return 0;
    if (k >= count) return size;
    return ((k - 0.5) / (count - 1)) * size;
  };
  return { start: edge(index), end: edge(index + 1) };
}

export function normalizedCanvasCoord(offsetPx: number, clientSize: number): number | null {
  if (!Number.isFinite(offsetPx) || !Number.isFinite(clientSize) || !(clientSize > 0)) return null;
  return offsetPx / clientSize;
}

export function indexToCanvasPoint(index: number, gridSize: number): number {
  if (!Number.isFinite(gridSize) || gridSize < 1) return NaN;
  if (!Number.isFinite(index) || index < 0 || index > gridSize - 1) return NaN;
  if (gridSize === 1) return 0;
  return index / (gridSize - 1);
}

export function temperatureColor(value: number, min: number, max: number): string {
  const range = max - min;
  let t = Number.isFinite(range) && range > 1e-12 ? (value - min) / range : 0.5;
  if (!Number.isFinite(t)) t = 0.5;
  t = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(255 * t)},0,${Math.round(255 * (1 - t))})`;
}

export function parseFiniteInput(raw: string | null | undefined): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function makeGrid1D(xMin: number, xMax: number, nx: number): Grid1D {
  return { xMin, xMax, nx };
}

function computeMaxStableDt(gridX: Grid1D, gridY: Grid1D, alpha: number): number {
  const x = buildGrid(gridX);
  const y = buildGrid(gridY);
  const dx = x[1] - x[0];
  const dy = y[1] - y[0];
  return 0.5 / (alpha * (1 / (dx * dx) + 1 / (dy * dy)));
}

function diffusionReadout(params: Heat2DParams): DiffusionReadout | null {
  try {
    const x = buildGrid(params.gridX);
    const y = buildGrid(params.gridY);
    const dx = x[1] - x[0];
    const dy = y[1] - y[0];
    return {
      rx: (params.alpha * params.dt) / (dx * dx),
      ry: (params.alpha * params.dt) / (dy * dy),
      maxStableDt: computeMaxStableDt(params.gridX, params.gridY, params.alpha),
    };
  } catch {
    return null;
  }
}

function axisIndex(coord: number, axis: readonly number[]): number {
  const count = axis.length;
  if (count <= 1) return 0;
  const span = axis[count - 1] - axis[0];
  if (!(span > 0) || !Number.isFinite(coord)) return 0;
  const rel = (coord - axis[0]) / span;
  const idx = Math.round(Math.max(0, Math.min(1, rel)) * (count - 1));
  return Math.max(0, Math.min(count - 1, idx));
}

const initialPresetFns: Record<BuiltinPreset, (x: number, y: number) => number> = {
  "hot-center": HOT_CENTER_INITIAL,
  "hot-edge": HOT_EDGE_INITIAL,
  uniform: UNIFORM_INITIAL,
};

const DEFAULT_GRID_X: Grid1D = makeGrid1D(-5, 5, 50);
const DEFAULT_GRID_Y: Grid1D = makeGrid1D(-5, 5, 50);
const DEFAULT_ALPHA = 0.5;
const DEFAULT_DT = computeMaxStableDt(DEFAULT_GRID_X, DEFAULT_GRID_Y, DEFAULT_ALPHA) * 0.8;
const DEFAULT_STEPS = 50;

const defaultSimParams: Heat2DParams = {
  gridX: DEFAULT_GRID_X,
  gridY: DEFAULT_GRID_Y,
  alpha: DEFAULT_ALPHA,
  dt: DEFAULT_DT,
  steps: DEFAULT_STEPS,
  initial: initialPresetFns["hot-center"],
  boundary: { bottom: 0, top: 0, left: 0, right: 0 },
};

const dockButton =
  "focusable inline-flex h-8 items-center justify-center rounded-md border border-line bg-void/70 px-2.5 text-xs text-ink transition hover:border-vermilion-400/50 hover:text-vermilion-200 disabled:cursor-not-allowed disabled:opacity-40";
const dockOn =
  "focusable inline-flex h-8 items-center justify-center rounded-md border border-vermilion-400/50 bg-vermilion-500/15 px-2.5 text-xs text-vermilion-100";
const fieldClass =
  "h-8 rounded-md border border-line bg-void/70 px-2 text-xs text-ink outline-none focus:border-vermilion-400";
const labelClass = "text-[10px] uppercase tracking-[0.14em] text-graphite";

function saveDownload(filename: string, href: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function saveText(filename: string, contents: string, mime: string) {
  const blob = new Blob([contents], { type: mime });
  const url = URL.createObjectURL(blob);
  saveDownload(filename, url);
  URL.revokeObjectURL(url);
}

function isInitialPreset(value: string): value is InitialPreset {
  return value === "hot-center" || value === "hot-edge" || value === "uniform" || value === "expression";
}

function isSourceId(value: string): value is ThermalSourceId {
  return value === "none" || value === "center" || value === "sink" || value === "dipole" || value === "plate";
}

/**
 * Thermal lab: a 2D plate, transport controls, and the inspector.
 * Tested control names (Play, dt, Grid size, Dirichlet, …) stay in English.
 */
export function ThermalWorkspace() {
  const [uiHidden, setUiHidden] = useState(false);
  const [lang, setLang] = useState<LabLang>("en");
  const [simParams, setSimParams] = useState<Heat2DParams>(defaultSimParams);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [currentTimeIndex, setCurrentTimeIndex] = useState(0);
  const [visualizationMode, setVisualizationMode] = useState<VisualizationMode>("temperature");
  const [initialPreset, setInitialPreset] = useState<InitialPreset>("hot-center");
  const [probePosition, setProbePosition] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<HoverReadout | null>(null);
  const [materialId, setMaterialId] = useState("lab");
  const [sourcePreset, setSourcePreset] = useState<ThermalSourceId>("none");
  const [boundaryMode, setBoundaryMode] = useState<BoundaryMode>("dirichlet");
  const [solver, setSolver] = useState<ThermalSolverId>("ftcs");
  const [showIsotherms, setShowIsotherms] = useState(false);
  const [showFlux, setShowFlux] = useState(false);
  const [contourCount, setContourCount] = useState(4);
  const [colormap, setColormap] = useState<ColormapId>("inferno");
  const [temperatureUnitLabel, setTemperatureUnitLabel] = useState("arb.");
  const [expressionText, setExpressionText] = useState("exp(-(x^2+y^2)/2)");
  const [expressionError, setExpressionError] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const copy = COPY[lang];

  const simulationData = useMemo(() => {
    try {
      if (solver === "crank-nicolson") {
        if (boundaryMode !== "dirichlet" || sourcePreset !== "none") {
          throw new InvalidInputError(COPY.en.cnLimit);
        }
        const res: WorkspaceResult = heat2dCrankNicolson(simParams);
        return { result: res, ...rangeOf(res.u), error: null as Error | null };
      }
      const extended = boundaryMode !== "dirichlet" || sourcePreset !== "none";
      const res: WorkspaceResult = extended
        ? solveThermal({
            gridX: simParams.gridX,
            gridY: simParams.gridY,
            alpha: simParams.alpha,
            dt: simParams.dt,
            steps: simParams.steps,
            initial: simParams.initial,
            boundary: thermalBoundary(simParams, boundaryMode),
            source: thermalSourceRate(sourcePreset),
          })
        : heat2d(simParams);
      return { result: res, ...rangeOf(res.u), error: null as Error | null };
    } catch (e) {
      const err = e instanceof Error ? e : new Error("Thermal solve failed");
      return { result: null as WorkspaceResult | null, globalMin: 0, globalMax: 1, error: err };
    }
  }, [simParams, boundaryMode, sourcePreset, solver]);

  const { result, globalMin, globalMax, error: simulationError } = simulationData;
  const diffusion = useMemo(() => diffusionReadout(simParams), [simParams]);
  const clampedTimeIndex = result ? Math.min(currentTimeIndex, result.t.length - 1) : 0;

  const derivedFields = useMemo(() => {
    if (!result) return null;
    const temperatureSlice = result.u[clampedTimeIndex];
    if (!temperatureSlice) return null;
    try {
      return computeDerivedFields(temperatureSlice, result.x, result.y);
    } catch {
      return null;
    }
  }, [result, clampedTimeIndex]);

  const probeNode = useMemo(() => {
    if (!probePosition || !result) return null;
    return { i: axisIndex(probePosition.x, result.x), j: axisIndex(probePosition.y, result.y) };
  }, [probePosition, result]);

  const probeData = useMemo(() => {
    if (!probePosition || !result || !derivedFields || !probeNode) return null;
    const temperatureSlice = result.u[clampedTimeIndex];
    if (!temperatureSlice) return null;
    const { i, j } = probeNode;
    const heatFluxX = derivedFields.heatFluxX[i][j];
    const heatFluxY = derivedFields.heatFluxY[i][j];
    return {
      temperature: temperatureSlice[i][j],
      gradX: derivedFields.gradX[i][j],
      gradY: derivedFields.gradY[i][j],
      gradMag: derivedFields.gradMag[i][j],
      heatFluxX,
      heatFluxY,
      heatFluxMag: Math.hypot(heatFluxX, heatFluxY),
    };
  }, [probePosition, result, clampedTimeIndex, derivedFields, probeNode]);

  const isotherms = useMemo(() => {
    if (!showIsotherms || !result) return [] as Isotherm[];
    const slice = result.u[clampedTimeIndex];
    if (!slice) return [] as Isotherm[];
    let min = Infinity;
    let max = -Infinity;
    for (const row of slice) {
      for (const value of row) {
        if (!Number.isFinite(value)) return [] as Isotherm[];
        if (value < min) min = value;
        if (value > max) max = value;
      }
    }
    const count = Number.isInteger(contourCount) && contourCount >= 1 ? contourCount : 4;
    try {
      return extractIsotherms(slice, result.x, result.y, defaultIsothermLevels(min, max, count));
    } catch {
      return [] as Isotherm[];
    }
  }, [showIsotherms, result, clampedTimeIndex, contourCount]);

  const fluxSamples = useMemo(() => {
    if (!result) return null;
    const slice = result.u[clampedTimeIndex];
    if (!slice) return null;
    if (!(showFlux || visualizationMode === "heatFlux")) return null;
    try {
      return sampleHeatFlux(slice, result.x, result.y, {
        conductivity: 1,
        stride: fluxStride(result.x.length),
        kind: "flux",
      });
    } catch {
      return null;
    }
  }, [result, clampedTimeIndex, showFlux, visualizationMode]);

  const gradientSamples = useMemo(() => {
    if (!result || visualizationMode !== "gradient") return null;
    const slice = result.u[clampedTimeIndex];
    if (!slice) return null;
    try {
      return sampleHeatFlux(slice, result.x, result.y, {
        conductivity: 1,
        stride: fluxStride(result.x.length),
        kind: "gradient",
      });
    } catch {
      return null;
    }
  }, [result, clampedTimeIndex, visualizationMode]);

  const series = useMemo(() => {
    if (!result) return [] as SeriesPoint[];
    const dx = result.x.length > 1 ? result.x[1] - result.x[0] : 0;
    const dy = result.y.length > 1 ? result.y[1] - result.y[0] : 0;
    if (!(dx > 0) || !(dy > 0)) return [] as SeriesPoint[];
    try {
      return thermalSeries(result.t, result.u, dx, dy, probeNode);
    } catch {
      return [] as SeriesPoint[];
    }
  }, [result, probeNode]);

  const scene = useMemo<PlateScene | null>(() => {
    if (!result) return null;
    const temperature = result.u[clampedTimeIndex];
    if (!temperature) return null;
    return {
      temperature,
      x: result.x,
      y: result.y,
      min: globalMin,
      max: globalMax,
      colormap,
      isotherms,
      flux: fluxSamples,
      gradient: gradientSamples,
      probe: probeNode,
    };
  }, [result, clampedTimeIndex, globalMin, globalMax, colormap, isotherms, fluxSamples, gradientSamples, probeNode]);

  const playingRef = useRef(false);
  const resultRef = useRef<WorkspaceResult | null>(null);
  const timeRef = useRef(0);
  const cancelPlaybackRef = useRef<(() => void) | null>(null);

  const haltPlayback = useCallback(() => {
    playingRef.current = false;
    cancelPlaybackRef.current?.();
    cancelPlaybackRef.current = null;
    setPlaying(false);
  }, []);

  const commitParams = useCallback(
    (update: Heat2DParams | ((prev: Heat2DParams) => Heat2DParams)) => {
      haltPlayback();
      timeRef.current = 0;
      setSimParams(update);
      setCurrentTimeIndex(0);
    },
    [haltPlayback],
  );

  const restartClock = useCallback(() => {
    haltPlayback();
    timeRef.current = 0;
    setCurrentTimeIndex(0);
  }, [haltPlayback]);

  useEffect(() => {
    resultRef.current = result;
  }, [result]);

  useEffect(() => {
    if (!playing || !result) return;
    playingRef.current = true;
    resultRef.current = result;
    let playback: ReturnType<typeof createPlayback> | null = null;
    const startPlayback = () => {
      if (playback || !playingRef.current || !isDocumentVisible()) return;
      playback = createPlayback({
        clock: browserClock,
        frameMs: PLAYBACK_FRAME_MS / speed,
        frameCount: () => resultRef.current?.t.length ?? 0,
        getIndex: () => timeRef.current,
        setIndex: (index) => {
          timeRef.current = index;
          setCurrentTimeIndex(index);
        },
        onFinish: () => {
          playingRef.current = false;
          setPlaying(false);
        },
      });
    };
    const stopPlayback = () => {
      if (playback) {
        playback.cancel();
        playback = null;
      }
    };
    startPlayback();
    const unsubVis = subscribeVisibility((visible) => {
      if (visible) startPlayback();
      else stopPlayback();
    });
    cancelPlaybackRef.current = stopPlayback;
    return () => {
      unsubVis();
      stopPlayback();
      if (cancelPlaybackRef.current) cancelPlaybackRef.current = null;
    };
  }, [playing, result, speed]);

  useEffect(() => {
    if (!exportOpen) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && exportRootRef.current?.contains(target)) return;
      setExportOpen(false);
    };
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [exportOpen]);

  const togglePlay = useCallback(() => {
    if (!resultRef.current) return;
    if (playingRef.current) {
      haltPlayback();
      return;
    }
    playingRef.current = true;
    setPlaying(true);
  }, [haltPlayback]);

  const stepFrames = useCallback(
    (delta: 1 | -1) => {
      const frames = resultRef.current;
      if (!frames) return;
      haltPlayback();
      const count = frames.t.length;
      if (delta < 0) {
        const current = timeRef.current;
        const clamped = Number.isInteger(current) && current >= 0 && current < count ? current : 0;
        const next = Math.max(0, clamped - 1);
        timeRef.current = next;
        setCurrentTimeIndex(next);
        return;
      }
      try {
        const step = nextPlaybackIndex(timeRef.current, count);
        timeRef.current = step.index;
        setCurrentTimeIndex(step.index);
      } catch {
        timeRef.current = 0;
        setCurrentTimeIndex(0);
      }
    },
    [haltPlayback],
  );

  const resetTime = useCallback(() => {
    haltPlayback();
    timeRef.current = 0;
    setCurrentTimeIndex(0);
  }, [haltPlayback]);

  const scrubTime = useCallback(
    (index: number) => {
      if (!resultRef.current) return;
      haltPlayback();
      const maxIndex = resultRef.current.t.length - 1;
      const next = Math.max(0, Math.min(maxIndex, index));
      timeRef.current = next;
      setCurrentTimeIndex(next);
    },
    [haltPlayback],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName)) return;
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") {
        stepFrames(1);
      } else if (e.key === "ArrowLeft") {
        stepFrames(-1);
      } else if (e.key === "Escape") {
        setUiHidden(false);
        setExportOpen(false);
      } else if (e.key === "h" || e.key === "H") {
        setUiHidden((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, stepFrames]);

  const inspectPointer = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>, commit: boolean) => {
      if (!result || !derivedFields) return;
      const canvas = event.currentTarget;
      const gridX = normalizedCanvasCoord(event.nativeEvent.offsetX, canvas.clientWidth);
      const gridY = normalizedCanvasCoord(event.nativeEvent.offsetY, canvas.clientHeight);
      if (gridX === null || gridY === null) return;
      const xIndex = computeGridIndex(gridX, result.x.length);
      const yIndex = computeGridIndex(gridY, result.y.length);
      if (xIndex < 0 || yIndex < 0) return;
      const temperatureSlice = result.u[clampedTimeIndex];
      if (!temperatureSlice) return;
      const position = { x: result.x[xIndex], y: result.y[yIndex] };
      const qx = derivedFields.heatFluxX[xIndex][yIndex];
      const qy = derivedFields.heatFluxY[xIndex][yIndex];
      setHover({
        x: position.x,
        y: position.y,
        temperature: temperatureSlice[xIndex][yIndex],
        fluxMag: Math.hypot(qx, qy),
        left: Math.min(74, Math.max(2, gridX * 100)),
        top: Math.min(68, Math.max(2, gridY * 100)),
      });
      if (commit) setProbePosition(position);
    },
    [result, derivedFields, clampedTimeIndex],
  );

  const applyExpression = useCallback(
    (source: string) => {
      setActivePresetId(null);
      try {
        const field = compileThermalField(source, ["x", "y"]);
        const xs = buildGrid(simParams.gridX);
        const ys = buildGrid(simParams.gridY);
        sampleThermalField(field, xs, ys, 0);
        setExpressionError(null);
        commitParams((prev) => ({
          ...prev,
          initial: (x: number, y: number) => field.evaluate(x, y),
        }));
      } catch (err) {
        setExpressionError(err instanceof Error ? err.message : "Invalid temperature field");
      }
    },
    [commitParams, simParams.gridX, simParams.gridY],
  );

  const handleInitialPresetChange = useCallback(
    (preset: InitialPreset) => {
      setActivePresetId(null);
      setInitialPreset(preset);
      if (preset === "expression") {
        applyExpression(expressionText);
        return;
      }
      setExpressionError(null);
      commitParams((prev) => ({ ...prev, initial: initialPresetFns[preset] }));
    },
    [applyExpression, expressionText, commitParams],
  );

  const handleMaterialChange = useCallback(
    (id: string) => {
      const material = materialById(id);
      if (!material) return;
      setActivePresetId(null);
      setMaterialId(id);
      setTemperatureUnitLabel(id === "copper" || id === "aluminum" ? "°C" : "arb.");
      commitParams((prev) => ({ ...prev, alpha: material.diffusivity }));
    },
    [commitParams],
  );

  const handleAlphaChange = useCallback(
    (alpha: number) => {
      setActivePresetId(null);
      setMaterialId("custom");
      commitParams((prev) => ({ ...prev, alpha }));
    },
    [commitParams],
  );

  const handleSourceChange = useCallback(
    (preset: ThermalSourceId) => {
      setActivePresetId(null);
      setSourcePreset(preset);
      restartClock();
    },
    [restartClock],
  );

  const handleBoundaryModeChange = useCallback(
    (mode: BoundaryMode) => {
      setActivePresetId(null);
      setBoundaryMode(mode);
      restartClock();
    },
    [restartClock],
  );

  const handleSolverChange = useCallback(
    (next: ThermalSolverId) => {
      setActivePresetId(null);
      setSolver(next);
      restartClock();
    },
    [restartClock],
  );

  const applyPreset = useCallback(
    (id: string) => {
      const preset = presetById(id);
      const material = preset ? materialById(preset.materialId) : undefined;
      if (!preset || !material) return;
      let initial: (x: number, y: number) => number;
      try {
        initial = presetInitial(preset);
        if (preset.initialPreset === "expression") {
          const xs = buildGrid(preset.gridX);
          const ys = buildGrid(preset.gridY);
          for (const x of xs) {
            for (const y of ys) {
              const value = initial(x, y);
              if (!Number.isFinite(value)) throw new InvalidInputError("initial temperature is not finite");
            }
          }
        }
      } catch (err) {
        setExpressionError(err instanceof Error ? err.message : "Invalid temperature field");
        return;
      }
      haltPlayback();
      timeRef.current = 0;
      setCurrentTimeIndex(0);
      setProbePosition(null);
      setHover(null);
      setMaterialId(preset.materialId);
      setSolver(preset.solver);
      setBoundaryMode(preset.boundaryMode);
      setSourcePreset(preset.source);
      setInitialPreset(preset.initialPreset);
      setExpressionText(preset.expression);
      setExpressionError(null);
      setShowIsotherms(preset.showIsotherms);
      setShowFlux(preset.showFlux);
      setColormap(preset.colormap);
      setContourCount(preset.contourCount);
      setTemperatureUnitLabel(preset.unit);
      setVisualizationMode("temperature");
      setSimParams({
        gridX: { ...preset.gridX },
        gridY: { ...preset.gridY },
        alpha: material.diffusivity,
        dt: presetDt(preset, material.diffusivity),
        steps: preset.steps,
        initial,
        boundary: { ...preset.boundary },
      });
      setActivePresetId(id);
    },
    [haltPlayback],
  );

  const handleResetAll = useCallback(() => {
    haltPlayback();
    timeRef.current = 0;
    setSimParams(defaultSimParams);
    setInitialPreset("hot-center");
    setCurrentTimeIndex(0);
    setVisualizationMode("temperature");
    setMaterialId("lab");
    setSourcePreset("none");
    setBoundaryMode("dirichlet");
    setSolver("ftcs");
    setShowIsotherms(false);
    setShowFlux(false);
    setContourCount(4);
    setColormap("inferno");
    setTemperatureUnitLabel("arb.");
    setSpeed(1);
    setExpressionText("exp(-(x^2+y^2)/2)");
    setExpressionError(null);
    setActivePresetId(null);
    setProbePosition(null);
    setHover(null);
    setExportOpen(false);
  }, [haltPlayback]);

  const exportFrame = useCallback(
    (kind: "json" | "csv" | "png") => {
      const current = result;
      const plate = scene;
      if (!current || !plate) return;
      const index = Math.min(timeRef.current, current.t.length - 1);
      if (kind === "json") {
        saveText("thermal-field.json", thermalFrameJson(current, index), "application/json");
      } else if (kind === "csv") {
        saveText("thermal-field.csv", thermalFrameCsv(current, index), "text/csv");
      } else {
        const canvas = document.createElement("canvas");
        canvas.width = THERMAL_FIGURE_SIDE + THERMAL_FIGURE_LEGEND;
        canvas.height = THERMAL_FIGURE_SIDE;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        paintThermalFigure(ctx, plate, temperatureUnitLabel);
        saveDownload("thermal-field.png", canvas.toDataURL("image/png"));
      }
      setExportOpen(false);
    },
    [result, scene, temperatureUnitLabel],
  );

  const stabilityRatio = diffusion ? simParams.dt / diffusion.maxStableDt : 0;
  const verdict =
    solver === "crank-nicolson" ? "(unconditionally stable)" : stabilityRatio > 0.95 ? "(near limit)" : "(stable)";

  const setBoundaryValue = (side: "left" | "right" | "bottom" | "top", value: number) => {
    setActivePresetId(null);
    commitParams((prev) => ({ ...prev, boundary: { ...prev.boundary, [side]: value } }));
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto bg-background text-ink lg:overflow-hidden">
      {!uiHidden ? (
        <header className="z-30 flex flex-wrap items-end gap-x-3 gap-y-2 border-b border-line bg-void-soft/85 px-3 py-2 backdrop-blur-md">
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={togglePlay} disabled={!result || simulationError !== null} aria-label={playing ? "Pause" : "Play"} className={dockButton}>
              {playing ? "Pause" : "Play"}
            </button>
            <button type="button" onClick={() => stepFrames(1)} disabled={!result || simulationError !== null} aria-label="Step" title="Step one frame" className={dockButton}>
              Step
            </button>
            <button type="button" onClick={resetTime} disabled={!result} aria-label="Reset time" className={dockButton}>
              Reset
            </button>
            <button type="button" onClick={handleResetAll} title="Reset All" aria-label="Reset all parameters" className={dockButton}>
              Reset all
            </button>
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Playback speed">
            {SPEEDS.map((option) => (
              <button
                key={option.name}
                type="button"
                aria-label={option.name}
                aria-pressed={speed === option.factor}
                onClick={() => setSpeed(option.factor)}
                className={speed === option.factor ? dockOn : dockButton}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2" role="radiogroup" aria-label="Solver">
            <label className="inline-flex items-center gap-1.5 text-xs text-ink">
              <input
                type="radio"
                name="thermal-solver"
                value="ftcs"
                aria-label="FTCS Explicit"
                checked={solver === "ftcs"}
                onChange={() => handleSolverChange("ftcs")}
              />
              FTCS Explicit
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-ink">
              <input
                type="radio"
                name="thermal-solver"
                value="crank-nicolson"
                aria-label="Crank-Nicolson Implicit"
                checked={solver === "crank-nicolson"}
                onChange={() => handleSolverChange("crank-nicolson")}
              />
              Crank-Nicolson Implicit
            </label>
          </div>

          {result && diffusion ? (
            <div
              data-testid="thermal-cfl-badge"
              className={`rounded-full border px-2.5 py-1 text-[11px] ${
                solver === "crank-nicolson" ? "border-amber/50 text-amber" : "border-teal/40 text-teal"
              }`}
            >
              {solver === "ftcs"
                ? `rₓ + rᵧ = ${(diffusion.rx + diffusion.ry).toFixed(4)} ≤ 0.5`
                : `rₓ + rᵧ = ${(diffusion.rx + diffusion.ry).toFixed(4)} · unconditionally stable`}
            </div>
          ) : null}

          {result ? (
            <div className="text-xs text-graphite">
              <div>Time: {result.t[clampedTimeIndex].toFixed(3)} s</div>
              <div data-testid="thermal-step">Step: {clampedTimeIndex + 1}/{result.t.length}</div>
              <div data-testid="thermal-method">{result.method}</div>
            </div>
          ) : null}

          {result && diffusion ? (
            <div className={`text-xs ${verdict === "(near limit)" ? "text-amber" : "text-teal"}`} data-testid="thermal-stability">
              <div>rx: {diffusion.rx.toFixed(4)}</div>
              <div>ry: {diffusion.ry.toFixed(4)}</div>
              <div>
                rx+ry: {(diffusion.rx + diffusion.ry).toFixed(4)} {verdict}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <label className={labelClass}>α (diffusivity)</label>
            <input
              type="number"
              min={0.0000001}
              max={5}
              step={0.01}
              value={simParams.alpha}
              onChange={(event) => {
                const value = parseFiniteInput(event.target.value);
                if (value === null) return;
                handleAlphaChange(value);
              }}
              className={`w-24 ${fieldClass}`}
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className={labelClass}>dt</label>
            <input
              type="number"
              min={0.0001}
              max={1}
              step={0.0001}
              value={simParams.dt}
              onChange={(event) => {
                const value = parseFiniteInput(event.target.value);
                if (value === null) return;
                setActivePresetId(null);
                commitParams((prev) => ({ ...prev, dt: value }));
              }}
              className={`w-24 ${fieldClass}`}
            />
            {diffusion ? <div className="text-[10px] text-graphite">FTCS limit {diffusion.maxStableDt.toExponential(2)}</div> : null}
          </div>
          <div className="flex flex-col gap-1">
            <label className={labelClass}>Steps</label>
            <input
              type="number"
              min={1}
              max={200}
              step={1}
              value={simParams.steps}
              onChange={(event) => {
                const value = parseFiniteInput(event.target.value);
                if (value === null) return;
                setActivePresetId(null);
                commitParams((prev) => ({ ...prev, steps: value }));
              }}
              className={`w-20 ${fieldClass}`}
            />
          </div>

          <div className="ml-auto flex items-center gap-1.5">
            <div className="flex items-center gap-1" role="group" aria-label="Language">
              <button type="button" aria-label="English" aria-pressed={lang === "en"} onClick={() => setLang("en")} className={lang === "en" ? dockOn : dockButton}>
                EN
              </button>
              <button type="button" aria-label="Spanish" aria-pressed={lang === "es"} onClick={() => setLang("es")} className={lang === "es" ? dockOn : dockButton}>
                ES
              </button>
            </div>
            <div className="relative" ref={exportRootRef}>
              <button
                type="button"
                aria-label="Export"
                aria-haspopup="menu"
                aria-expanded={exportOpen}
                disabled={!result}
                onClick={() => setExportOpen((open) => !open)}
                className={dockButton}
              >
                Export
              </button>
              {exportOpen && result ? (
                <div role="menu" className="absolute right-0 z-40 mt-1 w-40 rounded-md border border-line bg-void-soft p-1 shadow-lg">
                  <button type="button" role="menuitem" aria-label="JSON snapshot" className={`${dockButton} w-full justify-start`} onClick={() => exportFrame("json")}>
                    JSON
                  </button>
                  <button type="button" role="menuitem" aria-label="CSV snapshot" className={`${dockButton} mt-1 w-full justify-start`} onClick={() => exportFrame("csv")}>
                    CSV
                  </button>
                  <button type="button" role="menuitem" aria-label="PNG image" className={`${dockButton} mt-1 w-full justify-start`} onClick={() => exportFrame("png")}>
                    PNG
                  </button>
                </div>
              ) : null}
            </div>
            <button type="button" onClick={() => setUiHidden(true)} title="Hide UI (H)" aria-label="Hide UI" className={dockButton}>
              Hide
            </button>
          </div>
          {result && result.warnings.length > 0 ? (
            <p data-testid="thermal-cn-note" className="w-full text-[11px] text-amber">
              {result.warnings[0]}
            </p>
          ) : null}
        </header>
      ) : (
        <button
          type="button"
          onClick={() => setUiHidden(false)}
          title="Show UI (H)"
          aria-label="Show UI"
          className="focusable absolute right-3 top-3 z-20 flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/70 text-ink"
        >
          Show
        </button>
      )}

      {!uiHidden ? (
        <div className="flex w-full flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:overflow-hidden">
          <aside className="order-2 w-full shrink-0 border-t border-line bg-card/40 lg:order-1 lg:h-auto lg:w-[340px] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-t-0">
            <h3 className="px-3 pt-3 font-display text-sm text-ink">Simulation Parameters</h3>
            <details open className="border-b border-line">
              <summary className="cursor-pointer px-3 py-2 text-[11px] uppercase tracking-[0.16em] text-vermilion-200">{copy.examples}</summary>
              <div className="space-y-2 px-3 pb-3">
                {THERMAL_EXAMPLES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`thermal-preset-${preset.id}`}
                    aria-label={`Load ${preset.id}`}
                    aria-pressed={activePresetId === preset.id}
                    onClick={() => applyPreset(preset.id)}
                    className={`w-full rounded-lg border p-2.5 text-left transition ${
                      activePresetId === preset.id ? "border-vermilion-400/60 bg-vermilion-500/10" : "border-line bg-void/40 hover:border-vermilion-400/40"
                    }`}
                  >
                    <div className="font-display text-sm text-ink">{lang === "en" ? preset.title.en : preset.title.es}</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-graphite">{lang === "en" ? preset.summary.en : preset.summary.es}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {preset.badges.map((badge) => (
                        <span key={badge} className="rounded-full border border-line px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-graphite">
                          {badge}
                        </span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </details>

            <details open className="border-b border-line">
              <summary className="cursor-pointer px-3 py-2 text-[11px] uppercase tracking-[0.16em] text-vermilion-200">{copy.material}</summary>
              <div className="space-y-3 px-3 pb-3 text-xs text-graphite">
                <div className="flex flex-wrap gap-x-3 gap-y-1" role="radiogroup" aria-label="Material">
                  {MATERIAL_PRESETS.map((material) => (
                    <label key={material.id}>
                      <input
                        type="radio"
                        name="thermal-material"
                        value={material.id}
                        checked={materialId === material.id}
                        onChange={() => handleMaterialChange(material.id)}
                      />{" "}
                      {material.name}
                    </label>
                  ))}
                </div>
                {materialById(materialId) ? (
                  <div data-testid="thermal-material-properties" className="text-[10px] text-graphite">
                    k={materialById(materialId)?.conductivity} W/(m·K) · c={materialById(materialId)?.specificHeat} J/(kg·K) · α=
                    {materialById(materialId)?.diffusivity.toExponential(4)} m²/s
                  </div>
                ) : (
                  <div className="text-[10px] text-graphite">custom diffusivity</div>
                )}
                <div>
                  <label className={labelClass}>Grid size:</label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      type="number"
                      min={10}
                      max={200}
                      step={1}
                      value={simParams.gridX.nx}
                      onChange={(event) => {
                        const value = parseFiniteInput(event.target.value);
                        if (value === null) return;
                        setActivePresetId(null);
                        commitParams((prev) => ({ ...prev, gridX: { ...prev.gridX, nx: value } }));
                      }}
                      className={`w-16 ${fieldClass}`}
                    />
                    <span>×</span>
                    <input
                      type="number"
                      min={10}
                      max={200}
                      step={1}
                      value={simParams.gridY.nx}
                      onChange={(event) => {
                        const value = parseFiniteInput(event.target.value);
                        if (value === null) return;
                        setActivePresetId(null);
                        commitParams((prev) => ({ ...prev, gridY: { ...prev.gridY, nx: value } }));
                      }}
                      className={`w-16 ${fieldClass}`}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <DomainField label="x min" value={simParams.gridX.xMin} onValue={(value) => { setActivePresetId(null); commitParams((prev) => ({ ...prev, gridX: { ...prev.gridX, xMin: value } })); }} />
                  <DomainField label="x max" value={simParams.gridX.xMax} onValue={(value) => { setActivePresetId(null); commitParams((prev) => ({ ...prev, gridX: { ...prev.gridX, xMax: value } })); }} />
                  <DomainField label="y min" value={simParams.gridY.xMin} onValue={(value) => { setActivePresetId(null); commitParams((prev) => ({ ...prev, gridY: { ...prev.gridY, xMin: value } })); }} />
                  <DomainField label="y max" value={simParams.gridY.xMax} onValue={(value) => { setActivePresetId(null); commitParams((prev) => ({ ...prev, gridY: { ...prev.gridY, xMax: value } })); }} />
                </div>
              </div>
            </details>

            <details open className="border-b border-line">
              <summary className="cursor-pointer px-3 py-2 text-[11px] uppercase tracking-[0.16em] text-vermilion-200">{copy.sources}</summary>
              <div className="flex flex-wrap gap-x-3 gap-y-1 px-3 pb-3 text-xs text-ink" role="radiogroup" aria-label="Heat source">
                <SourceRadio label="None" value="none" current={sourcePreset} onChange={handleSourceChange} />
                <SourceRadio label="Center source" value="center" current={sourcePreset} onChange={handleSourceChange} />
                <SourceRadio label="Uniform sink" value="sink" current={sourcePreset} onChange={handleSourceChange} />
                <SourceRadio label="Dipole" value="dipole" current={sourcePreset} onChange={handleSourceChange} />
                <SourceRadio label="Plate sources" value="plate" current={sourcePreset} onChange={handleSourceChange} />
              </div>
            </details>

            <details open className="border-b border-line">
              <summary className="cursor-pointer px-3 py-2 text-[11px] uppercase tracking-[0.16em] text-vermilion-200">{copy.boundary}</summary>
              <div className="space-y-3 px-3 pb-3 text-xs text-graphite">
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-ink" role="radiogroup" aria-label="Boundary mode">
                  <label>
                    <input type="radio" name="thermal-boundary" value="dirichlet" checked={boundaryMode === "dirichlet"} onChange={() => handleBoundaryModeChange("dirichlet")} /> Dirichlet
                  </label>
                  <label>
                    <input type="radio" name="thermal-boundary" value="adiabatic" checked={boundaryMode === "adiabatic"} onChange={() => handleBoundaryModeChange("adiabatic")} /> Adiabatic
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <DomainField label="Left" value={numericBoundary(simParams.boundary.left)} onValue={(value) => setBoundaryValue("left", value)} />
                  <DomainField label="Right" value={numericBoundary(simParams.boundary.right)} onValue={(value) => setBoundaryValue("right", value)} />
                  <DomainField label="Bottom" value={numericBoundary(simParams.boundary.bottom)} onValue={(value) => setBoundaryValue("bottom", value)} />
                  <DomainField label="Top" value={numericBoundary(simParams.boundary.top)} onValue={(value) => setBoundaryValue("top", value)} />
                </div>
                <div>
                  <label className={labelClass} htmlFor="thermal-initial">Initial condition</label>
                  <select
                    id="thermal-initial"
                    aria-label="Initial condition"
                    value={initialPreset}
                    onChange={(event) => {
                      if (isInitialPreset(event.target.value)) handleInitialPresetChange(event.target.value);
                    }}
                    className={`mt-1 w-full ${fieldClass}`}
                  >
                    <option value="hot-center">Hot Center</option>
                    <option value="hot-edge">Hot Edge</option>
                    <option value="uniform">Uniform</option>
                    <option value="expression">Expression</option>
                  </select>
                </div>
                {initialPreset === "expression" ? (
                  <div>
                    <label className="mb-1 block" htmlFor="thermal-expression">Initial temperature expression</label>
                    <input
                      id="thermal-expression"
                      data-testid="thermal-expression"
                      aria-label="Initial temperature expression"
                      value={expressionText}
                      onChange={(event) => {
                        setExpressionText(event.target.value);
                        if (initialPreset === "expression") applyExpression(event.target.value);
                      }}
                      className={`w-full ${fieldClass}`}
                    />
                    {expressionError ? <div className="mt-1 text-red-300">{expressionError}</div> : null}
                  </div>
                ) : null}
                {result?.invariants ? (
                  <div data-testid="thermal-invariants" className="text-[10px] text-graphite">
                    CFL {result.invariants.cfl.sum.toFixed(4)} ≤ 0.5
                    {result.invariants.maximumPrinciple.held ? " · maximum principle held" : ""}
                    {result.invariants.energy.applicable && result.invariants.energy.held ? " · energy conserved" : ""}
                  </div>
                ) : null}
              </div>
            </details>

            <details open>
              <summary className="cursor-pointer px-3 py-2 text-[11px] uppercase tracking-[0.16em] text-vermilion-200">{copy.visuals}</summary>
              <div className="space-y-3 px-3 pb-4 text-xs text-graphite">
                <div className="flex flex-wrap gap-1" role="group" aria-label="Colormap">
                  {COLORMAP_IDS.map((id) => (
                    <button key={id} type="button" aria-label={COLORMAP_LABEL[id]} aria-pressed={colormap === id} onClick={() => setColormap(id)} className={colormap === id ? dockOn : dockButton}>
                      {COLORMAP_LABEL[id]}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  <button type="button" title="Temperature mode" aria-pressed={visualizationMode === "temperature"} onClick={() => setVisualizationMode("temperature")} className={visualizationMode === "temperature" ? dockOn : dockButton}>
                    Temperature
                  </button>
                  <button type="button" title="Gradient mode" aria-pressed={visualizationMode === "gradient"} onClick={() => setVisualizationMode("gradient")} className={visualizationMode === "gradient" ? dockOn : dockButton}>
                    Gradient
                  </button>
                  <button type="button" title="Heat flux mode" aria-pressed={visualizationMode === "heatFlux"} onClick={() => setVisualizationMode("heatFlux")} className={visualizationMode === "heatFlux" ? dockOn : dockButton}>
                    Heat flux
                  </button>
                  <button type="button" title="Isotherms" aria-pressed={showIsotherms} onClick={() => setShowIsotherms((value) => !value)} className={showIsotherms ? dockOn : dockButton}>
                    Isotherms
                  </button>
                  <button type="button" title="Heat flux overlay" aria-label="Heat flux overlay" aria-pressed={showFlux} onClick={() => setShowFlux((value) => !value)} className={showFlux ? dockOn : dockButton}>
                    Flux
                  </button>
                </div>
                <div className="flex flex-col gap-1">
                  <label className={labelClass} htmlFor="thermal-contours">Contour count</label>
                  <input
                    id="thermal-contours"
                    aria-label="Contour count"
                    type="number"
                    min={1}
                    max={12}
                    step={1}
                    value={contourCount}
                    onChange={(event) => {
                      const value = parseFiniteInput(event.target.value);
                      if (value === null) return;
                      const count = Math.round(value);
                      if (count < 1 || count > 12) return;
                      setContourCount(count);
                    }}
                    className={`w-20 ${fieldClass}`}
                  />
                </div>
                <p className="text-[11px] leading-relaxed">{copy.fluxHint}</p>
              </div>
            </details>
          </aside>

          <section className="order-1 flex w-full shrink-0 flex-col lg:order-2 lg:min-h-0 lg:flex-1 lg:shrink">
            <div className="relative flex h-[46vh] min-h-[260px] overflow-hidden lg:h-auto lg:min-h-0 lg:flex-1">
              {simulationError ? (
                <SimulationErrorDisplay error={simulationError} />
              ) : scene ? (
                <>
                  <div className="relative min-w-0 flex-1 bg-[#100e0c]">
                    <ThermalCanvas
                      canvasRef={canvasRef}
                      scene={scene}
                      onClick={(event) => inspectPointer(event, true)}
                      onMouseMove={(event) => inspectPointer(event, false)}
                      onMouseLeave={() => setHover(null)}
                    />
                    {hover ? (
                      <div
                        data-testid="thermal-hover"
                        className="pointer-events-none absolute z-10 rounded-md border border-line bg-void-soft/90 px-2 py-1.5 text-[11px] text-ink shadow-lg"
                        style={{ left: `${hover.left}%`, top: `${hover.top}%` }}
                      >
                        <div>({hover.x.toFixed(2)}, {hover.y.toFixed(2)})</div>
                        <div>T = {hover.temperature.toFixed(4)}</div>
                        <div>|q| = {hover.fluxMag.toFixed(4)}</div>
                      </div>
                    ) : null}
                    {probePosition && probeData ? (
                      <div data-testid="thermal-probe" className="pointer-events-none absolute left-3 top-3 z-10 rounded-lg border border-line bg-void-soft/90 p-2 text-xs text-ink shadow-lg">
                        <div>Position: ({probePosition.x.toFixed(2)}, {probePosition.y.toFixed(2)})</div>
                        <div>Temperature: {probeData.temperature.toFixed(4)}</div>
                        <div>Gradient: ({probeData.gradX.toFixed(4)}, {probeData.gradY.toFixed(4)})</div>
                        <div>|∇T|: {probeData.gradMag.toFixed(4)}</div>
                        <div>Heat flux: ({probeData.heatFluxX.toFixed(4)}, {probeData.heatFluxY.toFixed(4)})</div>
                        <div>|q|: {probeData.heatFluxMag.toFixed(4)}</div>
                      </div>
                    ) : null}
                  </div>
                  <div data-testid="thermal-colorbar" aria-label="Temperature scale" className="flex w-16 shrink-0 flex-col bg-[#100e0c] py-3 pr-2">
                    <div className="flex min-h-0 flex-1 gap-1">
                      <div className="w-3 rounded-sm border border-white/30" style={{ background: colorbarGradient(colormap) }} />
                      <div className="flex flex-col justify-between text-[10px] text-ink">
                        <span>{formatTemperature(globalMax)}</span>
                        <span>{formatTemperature((globalMin + globalMax) / 2)}</span>
                        <span>{formatTemperature(globalMin)}</span>
                      </div>
                    </div>
                    <div className="pt-1 text-center text-[10px] uppercase tracking-wide text-graphite">{temperatureUnitLabel}</div>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center text-sm text-graphite">Simulation error. Check console for details.</div>
              )}
            </div>
            {result && series.length > 1 ? (
              <TelemetryStrip
                series={series}
                cursor={clampedTimeIndex}
                title={copy.chart}
                driftLabel={boundaryMode === "adiabatic" ? copy.energyDrift : copy.energyOpen}
                adiabatic={boundaryMode === "adiabatic"}
                onScrub={scrubTime}
              />
            ) : null}
          </section>
        </div>
      ) : simulationError ? (
        <SimulationErrorDisplay error={simulationError} />
      ) : scene ? (
        <div className="relative min-h-0 flex-1">
          <ThermalCanvas canvasRef={canvasRef} scene={scene} onClick={(event) => inspectPointer(event, true)} onMouseMove={(event) => inspectPointer(event, false)} onMouseLeave={() => setHover(null)} />
        </div>
      ) : null}
    </div>
  );
}

function rangeOf(u: number[][][]): { globalMin: number; globalMax: number } {
  let globalMin = Infinity;
  let globalMax = -Infinity;
  for (let t = 0; t < u.length; t++) {
    const nx = u[t].length;
    const ny = u[t][0].length;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const val = u[t][i][j];
        if (val < globalMin) globalMin = val;
        if (val > globalMax) globalMax = val;
      }
    }
  }
  if (!Number.isFinite(globalMin) || !Number.isFinite(globalMax)) return { globalMin: 0, globalMax: 1 };
  return { globalMin, globalMax };
}

function numericBoundary(value: number | ((coord: number) => number)): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function DomainField({ label, value, onValue }: { label: string; value: number; onValue: (value: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <label className={labelClass}>{label}</label>
      <input
        type="number"
        value={value}
        step="any"
        onChange={(event) => {
          const parsed = parseFiniteInput(event.target.value);
          if (parsed === null) return;
          onValue(parsed);
        }}
        className={fieldClass}
      />
    </div>
  );
}

function SourceRadio({
  label,
  value,
  current,
  onChange,
}: {
  label: string;
  value: ThermalSourceId;
  current: ThermalSourceId;
  onChange: (value: ThermalSourceId) => void;
}) {
  return (
    <label>
      <input
        type="radio"
        name="thermal-source"
        value={value}
        checked={current === value}
        onChange={() => {
          if (isSourceId(value)) onChange(value);
        }}
      />{" "}
      {label}
    </label>
  );
}

function SimulationErrorDisplay({ error }: { error: Error }) {
  let message = error.message;
  let detail = "";
  if (error instanceof NumericalInstabilityError) {
    message = "Numerical instability";
    detail = "FTCS requires: rx + ry ≤ 0.5\n\n" + error.message;
  } else if (error instanceof InvalidInputError) {
    message = "Invalid input";
    detail = error.message;
  } else if (error instanceof ResourceLimitError) {
    message = "Resource limit exceeded";
    detail = error.message;
  }
  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="max-w-md text-center">
        <div className="mb-2 text-lg font-semibold text-red-400">{message}</div>
        <pre className="overflow-auto rounded bg-void/70 p-3 text-left text-xs text-graphite">{detail}</pre>
      </div>
    </div>
  );
}

function ThermalCanvas({
  canvasRef,
  scene,
  onClick,
  onMouseMove,
  onMouseLeave,
}: {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  scene: PlateScene;
  onClick: (event: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseMove: (event: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseLeave: () => void;
}) {
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const cssW = Math.max(1, Math.floor(rect.width));
      const cssH = Math.max(1, Math.floor(rect.height));
      let scale = Math.min(window.devicePixelRatio || 1, 2);
      if (cssW * scale > 720) scale = 720 / cssW;
      if (cssH * scale > 720) scale = Math.min(scale, 720 / cssH);
      const width = Math.max(1, Math.floor(cssW * scale));
      const height = Math.max(1, Math.floor(cssH * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        setCanvasSize({ width, height });
      }
    };
    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);
    return () => observer.disconnect();
  }, [canvasRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx || canvas.width < 1 || canvas.height < 1) return;
    try {
      paintThermalPlate(ctx, canvas.width, canvas.height, scene);
    } catch {
      ctx.fillStyle = "#100e0c";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [canvasRef, scene, canvasSize]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="thermal-canvas"
      className="h-full w-full"
      style={{ width: "100%", height: "100%" }}
      onClick={onClick}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    />
  );
}

function TelemetryStrip({
  series,
  cursor,
  title,
  driftLabel,
  adiabatic,
  onScrub,
}: {
  series: SeriesPoint[];
  cursor: number;
  title: string;
  driftLabel: string;
  adiabatic: boolean;
  onScrub: (index: number) => void;
}) {
  const width = 640;
  const height = 86;
  const cursorIndex = Math.max(0, Math.min(series.length - 1, cursor));
  const now = series[cursorIndex];
  const values = series.flatMap((point) => {
    const row = [point.min, point.max, point.mean];
    if (point.probe !== null) row.push(point.probe);
    return row;
  });
  const extent = chartExtent(values);
  const maxPath = seriesPolyline(series, "max", width, height, extent);
  const meanPath = seriesPolyline(series, "mean", width, height, extent);
  const minPath = seriesPolyline(series, "min", width, height, extent);
  const probePath = series.some((point) => point.probe !== null) ? seriesPolyline(series, "probe", width, height, extent) : "";
  const t0 = series[0].time;
  const t1 = series[series.length - 1].time;
  const cursorX = t1 > t0 ? ((now.time - t0) / (t1 - t0)) * width : width / 2;
  const drift = energyDrift(series[0].energy, now.energy);

  return (
    <div data-testid="thermal-chart" className="shrink-0 border-t border-line bg-void-soft/50 px-3 py-2">
      <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-[0.14em] text-graphite">
        <span>{title}</span>
        <span className="text-[#e0673d]">Tmax {formatTemperature(now.max)}</span>
        <span className="text-[#7dd6c4]">Tmean {formatTemperature(now.mean)}</span>
        <span className="text-[#8eb6ff]">Tmin {formatTemperature(now.min)}</span>
        <span className="text-[#f2d48a]">Tprobe {now.probe === null ? "—" : formatTemperature(now.probe)}</span>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-16 w-full" role="img" aria-label={title}>
        <path data-testid="thermal-series-max" d={maxPath} fill="none" stroke="#e0673d" strokeWidth="1.7" />
        <path data-testid="thermal-series-mean" d={meanPath} fill="none" stroke="#7dd6c4" strokeWidth="1.5" />
        <path data-testid="thermal-series-min" d={minPath} fill="none" stroke="#8eb6ff" strokeWidth="1.5" />
        {probePath ? <path data-testid="thermal-series-probe" d={probePath} fill="none" stroke="#f2d48a" strokeWidth="1.6" /> : null}
        <line data-testid="thermal-cursor" x1={cursorX} x2={cursorX} y1={0} y2={height} stroke="rgba(240,238,229,0.45)" strokeWidth="1" />
      </svg>
      <div className="mt-1 flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={series.length - 1}
          step={1}
          value={cursorIndex}
          aria-label="Time index"
          onChange={(event) => {
            const value = parseFiniteInput(event.target.value);
            if (value === null) return;
            onScrub(value);
          }}
          className="min-w-0 flex-1"
        />
        <div data-testid="thermal-energy" className="shrink-0 text-[11px] text-graphite">
          thermal energy {now.energy.toExponential(3)} · {adiabatic ? `${driftLabel} ${drift.toExponential(2)}` : driftLabel}
        </div>
      </div>
    </div>
  );
}
