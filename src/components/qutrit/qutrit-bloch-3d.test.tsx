import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { c, densityMatrix, type Matrix } from "@/lib/qutrit";
import { QutritBloch3DSection, qutritWireLabel } from "./qutrit-bloch-3d";

const s3 = 1 / Math.sqrt(3);
const pure: Matrix = densityMatrix([c(s3), c(s3), c(s3)]);
const mixed: Matrix = [0, 1, 2].map((i) => [0, 1, 2].map((j) => c(i === j ? 1 / 3 : 0)));

describe("QutritBloch3DSection", () => {
  it("renders the three model pills and a canvas in English", () => {
    const html = renderToString(<QutritBloch3DSection reducedDensityMatrices={[pure]} lang="en" />);
    expect(html).toContain('data-testid="qutrit-3d-section"');
    expect(html).toContain('data-testid="qutrit-3d-canvas"');
    expect(html).toContain("Majorana + Husimi Q");
    expect(html).toContain("Polarization Ellipsoid");
    expect(html).toContain("Pure: 2 Majorana stars");
    expect(html).toContain("Majorana, 1932");
  });
  it("renders Spanish copy and the mixed-state badge", () => {
    const html = renderToString(<QutritBloch3DSection reducedDensityMatrices={[mixed]} lang="es" />);
    expect(html).toContain("Elipsoide de polarización");
    expect(html).toContain("Estado mezcla: estrellas de Majorana indefinidas");
    expect(html).toContain("Reiniciar vista");
  });
  it("offers q₀/q₁/q₂ selectors for three reduced matrices", () => {
    const html = renderToString(
      <QutritBloch3DSection reducedDensityMatrices={[mixed, mixed, mixed]} lang="en" />,
    );
    for (const q of [0, 1, 2]) expect(html).toContain('data-testid="qutrit-3d-qutrit-' + q + '"');
    expect(html).toContain("q₂");
    expect(qutritWireLabel(1)).toBe("q₁");
  });
  it("stays isolated and free of prohibited suppressions", () => {
    const source = readFileSync(fileURLToPath(new URL("./qutrit-bloch-3d.tsx", import.meta.url)), "utf8");
    expect(source.startsWith('"use client";')).toBe(true);
    expect(source).not.toMatch(/from ["'][^"']*(cpu|ternary|simulator|three)/);
    expect(source).not.toMatch(/:\s*any\b/);
    expect(source).not.toContain("@ts-ignore");
    expect(source).not.toContain("eslint-disable");
  });
});
