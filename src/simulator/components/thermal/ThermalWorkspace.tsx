import { useCallback, useEffect, useRef, useState, useMemo } from "react";
import { CanvasControls } from "@/simulator/components/CanvasControls.tsx";
import { heat2d } from "@/simulator/mathlab/pde/heat2d.ts";
import type { Heat2DParams, Heat2DResult } from "@/simulator/mathlab/pde/heat2d.ts";
import { buildGrid } from "@/simulator/mathlab/pde/grid.ts";
import type { Grid1D } from "@/simulator/mathlab/pde/types.ts";
import { computeDerivedFields } from "@/simulator/mathlab/pde/derivedFields";
import { NumericalInstabilityError, InvalidInputError, ResourceLimitError } from "@/simulator/mathlab/core/errors.ts";

type VisualizationMode = 'temperature' | 'gradient' | 'heatFlux';
type InitialPreset = 'hot-center' | 'hot-edge' | 'uniform';

export function computeGridIndex(
  coord: number,
  gridSize: number
): number {
  // Invalid gridSize: return explicit invalid index
  if (!Number.isFinite(gridSize) || gridSize < 1) return -1;
  // Invalid coordinate: return explicit invalid index
  if (!Number.isFinite(coord)) return -1;
  if (gridSize === 1) return 0;
  // Node k lies at k/(gridSize-1), the same placement as indexToCanvasPoint
  // and the axis. Nearest node, with an exact midpoint given to the higher
  // index so it matches nodeSpan. round (not floor) is required: (k/(n-1))*(n-1)
  // can land a ulp under k, and floor then selects k-1.
  const rel = Math.max(0, Math.min(1, coord));
  const idx = Math.round(rel * (gridSize - 1));
  return Math.max(0, Math.min(gridSize - 1, idx));
}

/**
 * Pixel interval of the nearest-node cell for `index` on a canvas of `size` pixels.
 * Node k is at k/(count-1). Endpoint cells are half a spacing wide; interior cells
 * run from midpoint to midpoint. The shared edge belongs to the higher index.
 */
export function nodeSpan(
  index: number,
  count: number,
  size: number
): { start: number; end: number } {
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

/**
 * Fraction across the canvas content box. Null when the canvas has no area or
 * the pointer coordinate is not finite — callers must not invent a probe.
 * offsetPx is CSS pixels from the padding edge (offsetX/offsetY); clientSize is
 * clientWidth/clientHeight. The bitmap is stretched to that content box, so the
 * fraction does not depend on devicePixelRatio or the backing-store size.
 */
export function normalizedCanvasCoord(offsetPx: number, clientSize: number): number | null {
  if (!Number.isFinite(offsetPx) || !Number.isFinite(clientSize) || !(clientSize > 0)) return null;
  return offsetPx / clientSize;
}

/**
 * Normalized canvas position of grid node `index`.
 * Node k sits at k/(gridSize-1): 0 at the left/top edge, 1 at the right/bottom
 * edge. Y increases downward (screen convention; a larger physical Y is lower
 * on the canvas, and the axis labels follow that). computeGridIndex is the
 * nearest-node inverse. gridSize === 1 maps to 0.
 */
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

/** Parse a numeric text input. Returns the finite number, or null when the input is
 * empty/blank, non-numeric, or NaN/±Infinity (null/undefined included) — callers skip
 * the state update instead of writing invalid values into simParams. */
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
  // FTCS stability: rx + ry = alpha * dt * (1/dx^2 + 1/dy^2) <= 0.5
  // dt <= 0.5 / (alpha * (1/dx^2 + 1/dy^2))
  return 0.5 / (alpha * (1 / (dx * dx) + 1 / (dy * dy)));
}

const DEFAULT_GRID_X: Grid1D = makeGrid1D(-5, 5, 50);
const DEFAULT_GRID_Y: Grid1D = makeGrid1D(-5, 5, 50);
const DEFAULT_ALPHA = 0.5;
const DEFAULT_DT = computeMaxStableDt(DEFAULT_GRID_X, DEFAULT_GRID_Y, DEFAULT_ALPHA) * 0.8; // 80% of stability limit for safety margin
const DEFAULT_STEPS = 50;

/** Initial-condition presets selectable in the panel. Pure functions of (x, y);
 * 'hot-edge' is pinned to the left edge of the (fixed) default domain [-5, 5]. */
const initialPresetFns: Record<InitialPreset, (x: number, y: number) => number> = {
  'hot-center': (x, y) => Math.exp(-(x * x + y * y) / 2), // Gaussian hotspot at the domain center
  'hot-edge': (x) => Math.exp(-((x + 5) * (x + 5)) / 2), // Gaussian against the left edge
  uniform: () => 1, // flat interior; Dirichlet boundary stays 0
};

const defaultSimParams: Heat2DParams = {
  gridX: DEFAULT_GRID_X,
  gridY: DEFAULT_GRID_Y,
  alpha: DEFAULT_ALPHA,
  dt: DEFAULT_DT,
  steps: DEFAULT_STEPS,
  initial: initialPresetFns['hot-center'],
  boundary: {
    bottom: 0,
    top: 0,
    left: 0,
    right: 0,
  },
};

/**
 * Thermal workspace for simulating heat diffusion.
 * Shows a 2D grid with temperature distribution and controls to adjust parameters.
 */
export function ThermalWorkspace() {
  const [stats, setStats] = useState({ fps: 0, ms: 0, width: 0, height: 0 });
  const [uiHidden, setUiHidden] = useState(false);
  const [simParams, setSimParams] = useState<Heat2DParams>(defaultSimParams);
  const [playing, setPlaying] = useState(false);
  const [currentTimeIndex, setCurrentTimeIndex] = useState(0);
  const [visualizationMode, setVisualizationMode] = useState<VisualizationMode>('temperature');
  const [initialPreset, setInitialPreset] = useState<InitialPreset>('hot-center');
  const [probePosition, setProbePosition] = useState<{ x: number; y: number } | null>(null);

  // Memoize simulation result (no side effects)
  const simulationData = useMemo(() => {
    try {
      const res = heat2d(simParams);
      // Compute global min and max over all time steps and grid points
      let globalMin = Infinity;
      let globalMax = -Infinity;
      const { u } = res;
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
      return {
        result: res,
        globalMin,
        globalMax,
        error: null as Error | null
      };
    } catch (e) {
      const err = e as Error;
      return {
        result: null as Heat2DResult | null,
        globalMin: 0,
        globalMax: 1,
        error: err
      };
    }
  }, [simParams]);

  const { result, globalMin, globalMax, error } = simulationData;

  // Use error directly from memo - no separate state needed
  const simulationError = error;

  // Clamp currentTimeIndex when result changes (e.g., steps changed)
  // Derived during render to avoid setState in effect
  const clampedTimeIndex = result
    ? Math.min(currentTimeIndex, result.t.length - 1)
    : 0;

  // Compute derived fields (gradient, Laplacian, heat flux) for current time slice
  // via the canonical P0-02 module. The canonical function throws InvalidInputError
  // on malformed input (the removed local copy silently zeroed boundaries), so the
  // call site degrades to "no derived fields" instead of crashing the render.
  const derivedFields = useMemo(() => {
    if (!result) return null;
    const { u, x, y } = result;
    const temperatureSlice = u[clampedTimeIndex];
    if (!temperatureSlice) return null;
    try {
      return computeDerivedFields(temperatureSlice, x, y);
    } catch {
      return null;
    }
  }, [result, clampedTimeIndex]);

  // Derive probeData from probePosition/result/clampedTimeIndex/derivedFields
  // No setState in effect — eliminates react-hooks/set-state-in-effect finding
  const probeData = useMemo(() => {
    if (!probePosition || !result || !derivedFields) return null;

    const { u, x, y } = result;
    const nx = x.length;
    const ny = y.length;

    // Closest grid point to probe position
    const pxIndex = Math.min(nx - 1, Math.max(0, Math.round((probePosition.x - x[0]) / (x[nx - 1] - x[0]) * (nx - 1))));
    const pyIndex = Math.min(ny - 1, Math.max(0, Math.round((probePosition.y - y[0]) / (y[ny - 1] - y[0]) * (ny - 1))));

    // Use clamped time index for the temperature slice
    const temperatureSlice = u[clampedTimeIndex];
    if (!temperatureSlice) return null;

    const temperature = temperatureSlice[pxIndex][pyIndex];

    // Derived field values at that grid point
    let gradX = 0;
    let gradY = 0;
    let gradMag = 0;
    let heatFluxX = 0;
    let heatFluxY = 0;
    let heatFluxMag = 0;

    if (derivedFields) {
      gradX = derivedFields.gradX[pxIndex][pyIndex];
      gradY = derivedFields.gradY[pxIndex][pyIndex];
      gradMag = derivedFields.gradMag[pxIndex][pyIndex];
      heatFluxX = derivedFields.heatFluxX[pxIndex][pyIndex];
      heatFluxY = derivedFields.heatFluxY[pxIndex][pyIndex];
      heatFluxMag = Math.sqrt(heatFluxX * heatFluxX + heatFluxY * heatFluxY);
    }

    return { temperature, gradX, gradY, gradMag, heatFluxX, heatFluxY, heatFluxMag };
  }, [probePosition, result, clampedTimeIndex, derivedFields]);

  // Animation controls for time
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!playing || !result) return;
    const step = () => {
      setCurrentTimeIndex((prev) => {
        const clampedPrev = Math.min(prev, result.t.length - 1);
        const next = clampedPrev + 1;
        if (next >= result.t.length) {
          setPlaying(false);
          return result.t.length - 1; // Stay on last frame
        }
        return next;
      });
    };
    const delay = 100; // ms between frames
    const id = window.setTimeout(step, delay);
    animationFrameRef.current = id;
    return () => {
      if (animationFrameRef.current !== null) {
        window.clearTimeout(animationFrameRef.current);
      }
    };
  }, [playing, result]);

  // Keyboard controls: space to play/pause, arrow keys to step
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === "ArrowRight" && result) {
        setCurrentTimeIndex((prev) => Math.min(Math.min(prev, result.t.length - 1) + 1, result.t.length - 1));
      } else if (e.key === "ArrowLeft" && result) {
        setCurrentTimeIndex((prev) => Math.max(Math.min(prev, result.t.length - 1) - 1, 0));
      } else if (e.key === "Escape") {
        setUiHidden(false);
      } else if (e.key === "h" || e.key === "H") {
        setUiHidden((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result]);

  // Handle canvas click for probe functionality
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!result || !derivedFields) return;

    const canvas = e.currentTarget;
    // Content-box fraction of the bitmap. A zero-area canvas, or a non-finite
    // pointer, does not probe (an invalid index must not clamp onto node 0).
    const gridX = normalizedCanvasCoord(e.nativeEvent.offsetX, canvas.clientWidth);
    const gridY = normalizedCanvasCoord(e.nativeEvent.offsetY, canvas.clientHeight);
    if (gridX === null || gridY === null) return;

    const xIndex = computeGridIndex(gridX, result.x.length);
    const yIndex = computeGridIndex(gridY, result.y.length);
    if (xIndex < 0 || yIndex < 0) return;

    // Guard: the current time slice must exist before probing
    const temperatureSlice = result.u[clampedTimeIndex];
    if (!temperatureSlice) return;

    // Store the probed node. Screen Y increases downward, same as the paint
    // in nodeSpan, so the readout is the cell under the cursor.
    setProbePosition({ x: result.x[xIndex], y: result.y[yIndex] });
  };

  // Handler for parameter updates that accepts both direct values and updater functions
  const handleParamsChange = useCallback(
    (update: Heat2DParams | ((prev: Heat2DParams) => Heat2DParams)) => {
      setSimParams(update);
      // Reset time index when parameters change
      setCurrentTimeIndex(0);
      // Stop playback when parameters change
      setPlaying(false);
    },
    []
  );

  // Selecting a preset updates both the selector state and the actual initial
  // condition used by the solver; handleParamsChange restarts time/playback.
  const handleInitialPresetChange = useCallback(
    (preset: InitialPreset) => {
      setInitialPreset(preset);
      handleParamsChange((prev) => ({ ...prev, initial: initialPresetFns[preset] }));
    },
    [handleParamsChange]
  );

  // Full reset: restore default parameters (hot-center initial), preset selector,
  // time index, playback and visualization mode. Lives here because it touches
  // several state atoms the toolbar does not own.
  const handleResetAll = useCallback(() => {
    setSimParams(defaultSimParams);
    setInitialPreset('hot-center');
    setCurrentTimeIndex(0);
    setPlaying(false);
    setVisualizationMode('temperature');
  }, []);

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <div className="absolute inset-0 flex items-center justify-center bg-gray-900">
        {simulationError ? (
          <SimulationErrorDisplay error={simulationError} />
        ) : result ? (
          <ThermalCanvas
            result={result}
            timeIndex={clampedTimeIndex}
            globalMin={globalMin}
            globalMax={globalMax}
            derivedFields={derivedFields}
            visualizationMode={visualizationMode}
            onCanvasClick={handleCanvasClick}
          />
        ) : (
          <div className="text-white text-center p-4">
            Simulation error. Check console for details.
          </div>
        )}
      </div>

      {!uiHidden ? (
        <>
          <ThermalToolbar
            simParams={simParams}
            result={result}
            currentTimeIndex={clampedTimeIndex}
            playing={playing}
            onPlayPause={() => setPlaying((p) => !p)}
            onResetTime={() => setCurrentTimeIndex(0)}
            onResetAll={handleResetAll}
            onSimulationParamsChange={handleParamsChange}
            simulationError={simulationError}
            visualizationMode={visualizationMode}
            onVisualizationModeChange={setVisualizationMode}
          />

          <div className="absolute left-3 top-[68px] z-20 w-[300px]">
            <ThermalPanel
              simParams={simParams}
              initialPreset={initialPreset}
              onInitialPresetChange={handleInitialPresetChange}
              onChange={handleParamsChange}
            />
          </div>

          <CanvasControls />
          {/* Probe display */}
          {probePosition && probeData && (
            <div data-testid="thermal-probe" className="absolute left-[328px] top-4 z-20 flex flex-col gap-1 text-xs text-stone-100 bg-stone-900/50 rounded-lg p-2 pointer-events-none">
              <div>Position: ({probePosition.x.toFixed(2)}, {probePosition.y.toFixed(2)})</div>
              <div>Temperature: {probeData.temperature.toFixed(4)}</div>
              <div>Gradient: ({probeData.gradX.toFixed(4)}, {probeData.gradY.toFixed(4)})</div>
              <div>|∇T|: {probeData.gradMag.toFixed(4)}</div>
              <div>Heat flux: ({probeData.heatFluxX.toFixed(4)}, {probeData.heatFluxY.toFixed(4)})</div>
              <div>|q|: {probeData.heatFluxMag.toFixed(4)}</div>
            </div>
          )}
        </>
      ) : (
        <button
          onClick={() => setUiHidden(false)}
          title="Show UI (H)"
          aria-label="Show UI"
          className="focusable absolute right-3 top-3 z-20 flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/70 text-graphite shadow-lg backdrop-blur-md transition hover:border-vermilion-400/50 hover:text-vermilion-200"
        >
          <svg viewBox="0 0 24 24" fill="none" className="size-4" aria-hidden>
            <path d="M2 12 C 5 6, 19 6, 22 12 C 19 18, 5 18, 2 12 Z" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
      )}
    </div>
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
    <div className="text-white text-center p-4 max-w-md mx-auto">
      <div className="text-lg font-semibold text-red-400 mb-2">{message}</div>
      <pre className="text-xs text-stone-300 text-left bg-stone-900/50 p-3 rounded overflow-auto">{detail}</pre>
    </div>
  );
}

/**
 * Simple canvas to render the heat distribution as a color map.
 */
function ThermalCanvas({
  result,
  timeIndex,
  globalMin,
  globalMax,
  derivedFields,
  visualizationMode,
  onCanvasClick,
}: {
  result: Heat2DResult;
  timeIndex: number;
  globalMin: number;
  globalMax: number;
  derivedFields: {
    gradX: number[][];
    gradY: number[][];
    gradMag: number[][];
    laplacian: number[][];
    heatFluxX: number[][];
    heatFluxY: number[][];
  } | null;
  visualizationMode: VisualizationMode;
  onCanvasClick: (e: React.MouseEvent<HTMLCanvasElement>) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  // Handle responsive canvas sizing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        const rect = parent.getBoundingClientRect();
        const width = Math.floor(rect.width);
        const height = Math.floor(rect.height);
        if (width > 0 && height > 0 && (canvas.width !== width || canvas.height !== height)) {
          canvas.width = width;
          canvas.height = height;
          setCanvasSize({ width, height });
        }
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement!);
    return () => observer.disconnect();
  }, []);

  // Render the heatmap
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y, u } = result;
    const nx = x.length;
    const ny = y.length;

    // Validate timeIndex bounds
    if (timeIndex < 0 || timeIndex >= u.length) return;
    const tempSlice = u[timeIndex];

    // Use precomputed global min and max for coloring
    const range = globalMax - globalMin;
    const epsilon = 1e-12;
    // Map each temperature value to a color using the shared temperatureColor helper
    const getColor = (value: number) => temperatureColor(value, globalMin, globalMax);

    const width = canvas.width;
    const height = canvas.height;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Each node owns the pixels closer to it than to its neighbors (nodeSpan).
    // The same cells are what computeGridIndex selects on click.
    for (let i = 0; i < nx; i++) {
      const xSpan = nodeSpan(i, nx, width);
      for (let j = 0; j < ny; j++) {
        const ySpan = nodeSpan(j, ny, height);
        ctx.fillStyle = getColor(tempSlice[i][j]);
        ctx.fillRect(xSpan.start, ySpan.start, xSpan.end - xSpan.start, ySpan.end - ySpan.start);
      }
    }

    // Grid lines on the cell edges, so the lines outline the probed cells.
    ctx.strokeStyle = "rgba(255,255,255,0.1)";
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= nx; i++) {
      const xPos = i === 0 ? 0 : i === nx ? width : nodeSpan(i, nx, width).start;
      ctx.beginPath();
      ctx.moveTo(xPos, 0);
      ctx.lineTo(xPos, height);
      ctx.stroke();
    }
    for (let j = 0; j <= ny; j++) {
      const yPos = j === 0 ? 0 : j === ny ? height : nodeSpan(j, ny, height).start;
      ctx.beginPath();
      ctx.moveTo(0, yPos);
      ctx.lineTo(width, yPos);
      ctx.stroke();
    }

    // Draw coordinate axes with labels
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 1;
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "10px sans-serif";

    // X-axis
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();
    // X-axis ticks and labels
    const numXTicks = 5;
    for (let i = 0; i <= numXTicks; i++) {
      const xPos = (i / numXTicks) * width;
      const xValue = result.x[0] + (i / numXTicks) * (result.x[result.x.length - 1] - result.x[0]);
      ctx.beginPath();
      ctx.moveTo(xPos, height / 2 - 3);
      ctx.lineTo(xPos, height / 2 + 3);
      ctx.stroke();
      ctx.fillText(xValue.toFixed(2), xPos, height / 2 + 15);
    }
    // X-axis label
    ctx.fillText("x", width / 2, height - 10);

    // Y-axis
    ctx.beginPath();
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width / 2, height);
    ctx.stroke();
    // Y-axis ticks and labels
    const numYTicks = 5;
    for (let i = 0; i <= numYTicks; i++) {
      const yPos = (i / numYTicks) * height;
      const yValue = result.y[0] + (i / numYTicks) * (result.y[result.y.length - 1] - result.y[0]);
      ctx.beginPath();
      ctx.moveTo(width / 2 - 3, yPos);
      ctx.lineTo(width / 2 + 3, yPos);
      ctx.stroke();
      ctx.fillText(yValue.toFixed(2), width / 2 - 15, yPos);
    }
    // Y-axis label
    ctx.save();
    ctx.translate(10, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("y", 0, 0);
    ctx.restore();

    // Draw gradient or heat flux vectors (if derived fields available)
    if (derivedFields && visualizationMode !== 'temperature') {
      // Decimate grid for vector display (show every Nth point to avoid clutter)
      const stride = Math.max(1, Math.floor(nx / 20)); // Aim for ~20 points in each direction

      // Determine which field to show based on visualizationMode
      let fieldX: number[][], fieldY: number[][];
      let strokeColor: string, fillColor: string;

      if (visualizationMode === 'gradient') {
        fieldX = derivedFields.gradX;
        fieldY = derivedFields.gradY;
        strokeColor = "rgba(0, 255, 0, 0.7)"; // Green for gradient
        fillColor = "rgba(0, 255, 0, 0.9)";
      } else if (visualizationMode === 'heatFlux') {
        fieldX = derivedFields.heatFluxX;
        fieldY = derivedFields.heatFluxY;
        strokeColor = "rgba(255, 0, 0, 0.7)"; // Red for heat flux
        fillColor = "rgba(255, 0, 0, 0.9)";
      } else {
        // Default to gradient (should not happen since we check !== 'temperature')
        fieldX = derivedFields.gradX;
        fieldY = derivedFields.gradY;
        strokeColor = "rgba(0, 255, 0, 0.7)";
        fillColor = "rgba(0, 255, 0, 0.9)";
      }

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.5;
      ctx.fillStyle = fillColor;

      for (let i = 0; i < nx; i += stride) {
        for (let j = 0; j < ny; j += stride) {
          // Skip boundary points for cleaner visualization
          if (i === 0 || i === nx - 1 || j === 0 || j === ny - 1) continue;

          const vecX = fieldX[i][j];
          const vecY = fieldY[i][j];

          // Skip if vector is too small to visualize meaningfully
          const vecMag = Math.sqrt(vecX * vecX + vecY * vecY);
          if (vecMag < 1e-6) continue;

          // Scale vector for visualization (adjust scaling factor as needed)
          const scale = 0.1; // Adjust this to make vectors visible but not overwhelming
          const scaledVecX = vecX * scale;
          const scaledVecY = vecY * scale;

          // Convert grid indices to canvas coordinates using canonical transform
          // indexToCanvasPoint gives vertex-normalized position in [0,1];
          // multiply by canvas dimension for pixel positions.
          const canvasX1 = indexToCanvasPoint(i, nx) * width;
          const canvasY1 = indexToCanvasPoint(j, ny) * height;
          const canvasX2 = canvasX1 + scaledVecX;
          const canvasY2 = canvasY1 + scaledVecY;

          // Draw vector as line with arrow head
          ctx.beginPath();
          ctx.moveTo(canvasX1, canvasY1);
          ctx.lineTo(canvasX2, canvasY2);
          ctx.stroke();

          // Draw arrow head
          const arrowSize = 3;
          const angle = Math.atan2(scaledVecY, scaledVecX);
          ctx.beginPath();
          ctx.moveTo(
            canvasX2 - arrowSize * Math.cos(angle - Math.PI / 6),
            canvasY2 - arrowSize * Math.sin(angle - Math.PI / 6)
          );
          ctx.lineTo(canvasX2, canvasY2);
          ctx.lineTo(
            canvasX2 - arrowSize * Math.cos(angle + Math.PI / 6),
            canvasY2 - arrowSize * Math.sin(angle + Math.PI / 6)
          );
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Draw temperature scale legend (color bar)
    if (result) {
      const legendWidth = 20;
      const legendHeight = Math.max(100, height * 0.8); // Make it reasonably tall
      const legendX = width - legendWidth - 10; // 10px padding from right
      const legendY = (height - legendHeight) / 2; // Centered vertically

      // Draw legend background
      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.fillRect(legendX - 5, legendY - 5, legendWidth + 10, legendHeight + 10);

      // Draw color gradient
      const gradient = ctx.createLinearGradient(0, legendY, 0, legendY + legendHeight);
      gradient.addColorStop(0, temperatureColor(globalMax, globalMin, globalMax)); // Red for max (top)
      gradient.addColorStop(1, temperatureColor(globalMin, globalMin, globalMax)); // Blue for min (bottom)

      ctx.fillStyle = gradient;
      ctx.fillRect(legendX, legendY, legendWidth, legendHeight);

      // Draw legend border
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1;
      ctx.strokeRect(legendX, legendY, legendWidth, legendHeight);

      // Draw legend labels (min and max)
      ctx.fillStyle = "white";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.font = "10px sans-serif";
      ctx.fillText(globalMin.toFixed(2), legendX - 5, legendY + legendHeight + 15);

      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText(globalMax.toFixed(2), legendX - 5, legendY - 5);
    }
  }, [result, timeIndex, globalMin, globalMax, canvasSize, derivedFields, visualizationMode]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="thermal-canvas"
      className="w-full h-full border border-white/20"
      style={{ width: "100%", height: "100%" }}
      onClick={onCanvasClick}
    />
  );
}

/**
 * Toolbar for thermal workspace with play/pause and time controls.
 */
function ThermalToolbar({
  simParams,
  result,
  currentTimeIndex,
  playing,
  onPlayPause,
  onResetTime,
  onResetAll,
  onSimulationParamsChange,
  simulationError,
  visualizationMode,
  onVisualizationModeChange,
}: {
  simParams: Heat2DParams;
  result: Heat2DResult | null;
  currentTimeIndex: number;
  playing: boolean;
  onPlayPause: () => void;
  onResetTime: () => void;
  onResetAll: () => void;
  onSimulationParamsChange: (update: Heat2DParams | ((prev: Heat2DParams) => Heat2DParams)) => void;
  simulationError: Error | null;
  visualizationMode: VisualizationMode;
  onVisualizationModeChange: (mode: VisualizationMode) => void;
}) {
  const handleAlphaChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFiniteInput(e.target.value);
    if (value === null) return;
    onSimulationParamsChange((prev) => ({ ...prev, alpha: value }));
  };

  const handleDtChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFiniteInput(e.target.value);
    if (value === null) return;
    onSimulationParamsChange((prev) => ({ ...prev, dt: value }));
  };

  const handleStepsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const value = parseFiniteInput(raw);
    if (value === null) return;
    onSimulationParamsChange((prev) => ({ ...prev, steps: value }));
  };

  // Memoize expensive computations that depend on simParams
  const { gridX, gridY, alpha } = simParams;
  const maxStableDt = useMemo(() => computeMaxStableDt(gridX, gridY, alpha), [gridX, gridY, alpha]);
  const stabilityRatio = simParams.dt / maxStableDt;

  // Memoize grid calculations
  const xGrid = useMemo(() => buildGrid(gridX), [gridX]);
  const yGrid = useMemo(() => buildGrid(gridY), [gridY]);
  const dx = xGrid[1] - xGrid[0];
  const dy = yGrid[1] - yGrid[0];
  const rx = (simParams.alpha * simParams.dt) / (dx * dx);
  const ry = (simParams.alpha * simParams.dt) / (dy * dy);

  return (
    <div className="absolute bottom-3 left-3 right-3 z-30 flex flex-wrap gap-2 items-end">
      <div className="flex flex-col gap-1">
        <label className="text-xs text-graphite">α (diffusivity)</label>
        <input
          type="number"
          min={0.01}
          max={5}
          step={0.01}
          value={simParams.alpha}
          onChange={handleAlphaChange}
          className="w-20 rounded border border-line bg-white/20 text-xs text-white focus:border-vermilion-400 focus:ring-vermilion-400"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-graphite">dt</label>
        <input
          type="number"
          min={0.0001}
          max={1}
          step={0.0001}
          value={simParams.dt}
          onChange={handleDtChange}
          className="w-20 rounded border border-line bg-white/20 text-xs text-white focus:border-vermilion-400 focus:ring-vermilion-400"
        />
        <div className="text-[10px] text-stone-500">
          Max stable: {maxStableDt.toExponential(2)}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-xs text-graphite">Steps</label>
        <input
          type="number"
          min={1}
          max={200}
          step={1}
          value={simParams.steps}
          onChange={handleStepsChange}
          className="w-20 rounded border border-line bg-white/20 text-xs text-white focus:border-vermilion-400 focus:ring-vermilion-400"
        />
      </div>
      <div className="flex flex-col gap-1">
        <button
          onClick={onPlayPause}
          disabled={!result || simulationError !== null}
          aria-label={playing ? "Pause" : "Play"}
          className="flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/80 text-[17px] leading-none text-ink shadow-lg backdrop-blur-md transition hover:border-vermilion-400/50 hover:text-vermilion-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <button
          onClick={onResetTime}
          disabled={!result}
          aria-label="Reset time"
          className="flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/80 text-[17px] leading-none text-ink shadow-lg backdrop-blur-md transition hover:border-vermilion-400/50 hover:text-vermilion-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          ⟲
        </button>
        <button
          onClick={onResetAll}
          title="Reset All"
          className="flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/80 text-[17px] leading-none text-ink shadow-lg backdrop-blur-md transition hover:border-vermilion-400/50 hover:text-vermilion-200"
        >
          ⤢
        </button>
      </div>
      {result && (
        <div className="flex flex-col gap-1 text-xs text-graphite">
          <div>Time: {result.t[currentTimeIndex].toFixed(3)} s</div>
          <div>Step: {currentTimeIndex + 1}/{result.t.length}</div>
          <div className={stabilityRatio > 0.95 ? "text-yellow-400" : "text-green-400"}>
            <div>rx: {rx.toFixed(4)}</div>
            <div>ry: {ry.toFixed(4)}</div>
            <div>rx+ry: {(rx + ry).toFixed(4)} {stabilityRatio > 0.95 ? "(near limit)" : "(stable)"}</div>
          </div>
        </div>
      )}

      {/* Visualization controls */}
      {result && (
        <div className="flex flex-col gap-1 text-xs text-graphite">
          <div className="font-medium">Visualization</div>
          <div className="flex space-x-2">
            <button
              onClick={() => onVisualizationModeChange('temperature')}
              className={visualizationMode === 'temperature' ? "flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/80 text-[17px] leading-none text-ink shadow-lg backdrop-blur-md transition hover:border-vermilion-400/50 hover:text-vermilion-200" : "flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/50 text-[17px] leading-none text-graphite shadow-sm"}
              aria-pressed={visualizationMode === 'temperature'}
              title="Temperature mode"
            >
              ∇T
            </button>
            <button
              onClick={() => onVisualizationModeChange('gradient')}
              className={visualizationMode === 'gradient' ? "flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/80 text-[17px] leading-none text-ink shadow-lg backdrop-blur-md transition hover:border-vermilion-400/50 hover:text-vermilion-200" : "flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/50 text-[17px] leading-none text-graphite shadow-sm"}
              aria-pressed={visualizationMode === 'gradient'}
              title="Gradient mode"
            >
              ∇
            </button>
            <button
              onClick={() => onVisualizationModeChange('heatFlux')}
              className={visualizationMode === 'heatFlux' ? "flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/80 text-[17px] leading-none text-ink shadow-lg backdrop-blur-md transition hover:border-vermilion-400/50 hover:text-vermilion-200" : "flex size-9 items-center justify-center rounded-lg border border-line bg-void-soft/50 text-[17px] leading-none text-graphite shadow-sm"}
              aria-pressed={visualizationMode === 'heatFlux'}
              title="Heat flux mode"
            >
              q
            </button>
          </div>
          <div className="text-[10px] text-stone-500">
            Temperature (blue→red) vs Gradient (green) vs Heat Flux (red)
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Panel for detailed thermal simulation controls (initial condition, boundary, etc.)
 * For now, we keep it simple and just show the parameters.
 * In a full implementation, we would have more controls for initial/boundary conditions.
 */
function ThermalPanel({
  simParams,
  initialPreset,
  onInitialPresetChange,
  onChange,
}: {
  simParams: Heat2DParams;
  initialPreset: InitialPreset;
  onInitialPresetChange: (preset: InitialPreset) => void;
  onChange: (update: Heat2DParams | ((prev: Heat2DParams) => Heat2DParams)) => void;
}) {
  const handleInitialPresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const preset = e.target.value as InitialPreset;
    onInitialPresetChange(preset);
  };

  const handleGridXChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFiniteInput(e.target.value);
    if (value === null) return;
    onChange((prev) => ({
      ...prev,
      gridX: { ...prev.gridX, nx: value },
    }));
  };

  const handleGridYChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseFiniteInput(e.target.value);
    if (value === null) return;
    onChange((prev) => ({
      ...prev,
      gridY: { ...prev.gridY, nx: value },
    }));
  };

  return (
    <div className="space-y-4 p-4 rounded-lg border border-white/10 bg-void-soft/50 backdrop-blur-md">
      <h3 className="text-sm font-medium text-white mb-2">Simulation Parameters</h3>
      <div className="space-y-2 text-xs text-graphite">
        <div>
          <label className="mr-2">Grid size:</label>
          <input
            type="number"
            min={10}
            max={200}
            step={1}
            value={simParams.gridX.nx}
            onChange={handleGridXChange}
            className="w-16 rounded border border-line bg-white/20 text-xs text-white focus:border-vermilion-400 focus:ring-vermilion-400"
          /> ×{" "}
          <input
            type="number"
            min={10}
            max={200}
            step={1}
            value={simParams.gridY.nx}
            onChange={handleGridYChange}
            className="w-16 rounded border border-line bg-white/20 text-xs text-white focus:border-vermilion-400 focus:ring-vermilion-400"
          />
        </div>
        <div>
          <label className="mr-2">Domain:</label>
          <span>
            X: [{simParams.gridX.xMin}, {simParams.gridX.xMax}]
          </span>
          <br />
          <span>
            Y: [{simParams.gridY.xMin}, {simParams.gridY.xMax}]
          </span>
        </div>
        <div>
          <label className="mr-2">Boundary condition:</label>
          <span>All sides fixed at 0</span>
        </div>
        <div>
          <label className="mr-2">Initial condition:</label>
          <select
            value={initialPreset}
            onChange={handleInitialPresetChange}
            className="w-24 rounded border border-line bg-white/20 text-xs text-white focus:border-vermilion-400 focus:ring-vermilion-400"
          >
            <option value="hot-center">Hot Center</option>
            <option value="hot-edge">Hot Edge</option>
            <option value="uniform">Uniform</option>
          </select>
        </div>
      </div>
    </div>
  );
}