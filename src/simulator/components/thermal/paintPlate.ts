// Paint a thermal plate into a canvas: smooth bilinear color, isotherms with
// labels, normalized flux or gradient arrows, and a probe pin. The live view
// and the PNG export share this so a download matches the instrument.

import { colormapRgb, formatTemperature, temperatureUnit, type ColormapId } from "@/thermal/colormaps.ts";
import { fluxArrowScale, type FluxSample } from "@/thermal/fluxOverlay.ts";
import { isothermCanvasPoint, type Isotherm } from "@/thermal/isotherms.ts";
import { bilinearTemperature } from "@/thermal/sampleField.ts";

export interface PlateScene {
  temperature: readonly (readonly number[])[];
  x: readonly number[];
  y: readonly number[];
  min: number;
  max: number;
  colormap: ColormapId;
  isotherms: readonly Isotherm[];
  flux: readonly FluxSample[] | null;
  gradient: readonly FluxSample[] | null;
  probe: { i: number; j: number } | null;
}

function drawVectors(
  ctx: CanvasRenderingContext2D,
  samples: readonly FluxSample[],
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  width: number,
  height: number,
  color: string,
): void {
  const scale = fluxArrowScale(samples, Math.max(12, Math.min(width, height) * 0.065));
  if (!(scale > 0)) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1, Math.min(width, height) / 420);
  for (const sample of samples) {
    if (!(sample.magnitude > 0)) continue;
    const x0 = ((sample.x - xMin) / (xMax - xMin)) * width;
    const y0 = ((sample.y - yMin) / (yMax - yMin)) * height;
    const x1 = x0 + sample.qx * scale;
    const y1 = y0 + sample.qy * scale;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    const angle = Math.atan2(y1 - y0, x1 - x0);
    const head = Math.max(3.5, Math.hypot(x1 - x0, y1 - y0) * 0.38);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - head * Math.cos(angle - 0.42), y1 - head * Math.sin(angle - 0.42));
    ctx.lineTo(x1 - head * Math.cos(angle + 0.42), y1 - head * Math.sin(angle + 0.42));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawIsotherms(
  ctx: CanvasRenderingContext2D,
  isotherms: readonly Isotherm[],
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  width: number,
  height: number,
): void {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.font = `${Math.max(10, Math.round(Math.min(width, height) / 48))}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const iso of isotherms) {
    let labelAt: { x: number; y: number } | null = null;
    let longest = 0;
    for (const line of iso.lines) {
      if (line.points.length < 2) continue;
      ctx.beginPath();
      for (let k = 0; k < line.points.length; k++) {
        const mapped = isothermCanvasPoint(line.points[k].x, line.points[k].y, xMin, xMax, yMin, yMax, width, height);
        if (k === 0) ctx.moveTo(mapped.x, mapped.y);
        else ctx.lineTo(mapped.x, mapped.y);
      }
      if (line.closed) ctx.closePath();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "rgba(8, 7, 6, 0.72)";
      ctx.stroke();
      ctx.lineWidth = 1.15;
      ctx.strokeStyle = "rgba(255, 250, 240, 0.92)";
      ctx.stroke();
      if (line.points.length > longest) {
        longest = line.points.length;
        const mid = line.points[Math.floor(line.points.length / 2)];
        labelAt = isothermCanvasPoint(mid.x, mid.y, xMin, xMax, yMin, yMax, width, height);
      }
    }
    if (labelAt && longest >= 4) {
      const text = formatTemperature(iso.level);
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(8, 7, 6, 0.85)";
      ctx.strokeText(text, labelAt.x, labelAt.y);
      ctx.fillStyle = "rgba(255, 250, 240, 0.96)";
      ctx.fillText(text, labelAt.x, labelAt.y);
    }
  }
  ctx.restore();
}

export function paintThermalPlate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  plate: PlateScene,
): void {
  if (!(width > 0) || !(height > 0)) return;
  const { temperature, x, y } = plate;
  const nx = x.length;
  const ny = y.length;
  if (nx < 2 || ny < 2 || temperature.length !== nx) return;

  const image = ctx.createImageData(width, height);
  const buffer = image.data;
  for (let py = 0; py < height; py++) {
    const v = (py + 0.5) / height;
    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const value = bilinearTemperature(temperature, u, v);
      const rgb = colormapRgb(plate.colormap, temperatureUnit(value, plate.min, plate.max));
      const offset = (py * width + px) * 4;
      buffer[offset] = rgb.r;
      buffer[offset + 1] = rgb.g;
      buffer[offset + 2] = rgb.b;
      buffer[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  const xMin = x[0];
  const xMax = x[nx - 1];
  const yMin = y[0];
  const yMax = y[ny - 1];
  if (plate.isotherms.length > 0) {
    drawIsotherms(ctx, plate.isotherms, xMin, xMax, yMin, yMax, width, height);
  }
  if (plate.gradient && plate.gradient.length > 0) {
    drawVectors(ctx, plate.gradient, xMin, xMax, yMin, yMax, width, height, "rgba(125, 214, 196, 0.95)");
  }
  if (plate.flux && plate.flux.length > 0) {
    drawVectors(ctx, plate.flux, xMin, xMax, yMin, yMax, width, height, "rgba(255, 248, 236, 0.94)");
  }

  ctx.save();
  ctx.strokeStyle = "rgba(255, 250, 240, 0.28)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
  ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  const tag = (text: string, tx: number, ty: number, align: CanvasTextAlign) => {
    ctx.textAlign = align;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(8, 7, 6, 0.72)";
    ctx.strokeText(text, tx, ty);
    ctx.fillStyle = "rgba(255, 250, 240, 0.9)";
    ctx.fillText(text, tx, ty);
  };
  tag(formatTemperature(xMin), 8, height - 12, "left");
  tag(formatTemperature(xMax), width - 8, height - 12, "right");
  tag(formatTemperature(yMin), 8, 12, "left");
  tag(formatTemperature(yMax), 8, height - 28, "left");
  ctx.restore();

  if (plate.probe && plate.probe.i >= 0 && plate.probe.i < nx && plate.probe.j >= 0 && plate.probe.j < ny) {
    const px = (plate.probe.i / (nx - 1)) * width;
    const py = (plate.probe.j / (ny - 1)) * height;
    ctx.save();
    ctx.strokeStyle = "rgba(8, 7, 6, 0.85)";
    ctx.fillStyle = "#e0673d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, Math.PI * 2);
    ctx.fillStyle = "#fffaf0";
    ctx.fill();
    ctx.restore();
  }
}

export const THERMAL_FIGURE_SIDE = 1200;
export const THERMAL_FIGURE_LEGEND = 168;

/** Figure for download: the plate plus a labeled color scale. */
export function paintThermalFigure(
  ctx: CanvasRenderingContext2D,
  plate: PlateScene,
  unit: string,
): void {
  const side = THERMAL_FIGURE_SIDE;
  const legend = THERMAL_FIGURE_LEGEND;
  ctx.fillStyle = "#14120f";
  ctx.fillRect(0, 0, side + legend, side);
  paintThermalPlate(ctx, side, side, plate);

  const barX = side + 46;
  const barY = 72;
  const barW = 22;
  const barH = side - 160;
  const strip = ctx.createImageData(barW, barH);
  const pixels = strip.data;
  for (let py = 0; py < barH; py++) {
    const t = 1 - (py + 0.5) / barH;
    const rgb = colormapRgb(plate.colormap, t);
    for (let px = 0; px < barW; px++) {
      const offset = (py * barW + px) * 4;
      pixels[offset] = rgb.r;
      pixels[offset + 1] = rgb.g;
      pixels[offset + 2] = rgb.b;
      pixels[offset + 3] = 255;
    }
  }
  ctx.putImageData(strip, barX, barY);
  ctx.strokeStyle = "rgba(255,250,240,0.7)";
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);
  ctx.fillStyle = "#f0eee5";
  ctx.font = "13px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const labelX = barX + barW + 8;
  ctx.fillText(formatTemperature(plate.max), labelX, barY);
  ctx.fillText(formatTemperature((plate.min + plate.max) / 2), labelX, barY + barH / 2);
  ctx.fillText(formatTemperature(plate.min), labelX, barY + barH);
  ctx.fillText(unit, labelX, barY + barH + 22);
}
