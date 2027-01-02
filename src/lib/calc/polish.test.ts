import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHANGELOG_RELEASES } from "@/data/changelog";
import { evaluateQuery } from "./index";

describe("calc polish", () => {
  it("localizes natural-language interpretations in EN and ES", () => {
    const r = evaluateQuery("derivada de x al cuadrado");
    if (!r.ok) throw new Error(`Expected success: ${r.error.en}`);
    expect(r.interpretation.es).toBe("Interpretado como: derivada de x^2");
    expect(r.interpretation.en).toBe("Interpreted as: derivative of x^2");
    const pod = r.pods?.find((item) => item.id === "natural-language");
    expect(pod).toBeTruthy();
    expect(pod?.text?.es).toBe("Interpretado como: derivada de x^2");
  });

  it("localizes the definite-integral interpretation in ES", () => {
    const r = evaluateQuery("integral de x^2 de 0 a 1");
    if (!r.ok) throw new Error(`Expected success: ${r.error.en}`);
    expect(r.interpretation.es).toBe("Interpretado como: integral de x^2 de 0 a 1");
  });

  it("localizes the Taylor series plot legend", () => {
    const r = evaluateQuery("series sin(x) to order 7");
    if (!r.ok) throw new Error(`Expected success: ${r.error.en}`);
    const plot = r.pods?.find((item) => item.id === "plot")?.plot;
    if (!plot) throw new Error("Expected a plot pod");
    expect(plot.curves[1]?.label).toEqual({
      en: "T_n(x) around x=0",
      es: "T_n(x) alrededor de x=0",
    });
  });

  it("keeps derivative and other step titles and details as plain text", () => {
    const queries = [
      "derivative of x^2",
      "derivative of sin(x)",
      "second derivative of cos(x)*x^3",
      "integrate x^2 from 0 to 1",
      "series sin(x) to order 7",
      "solve tan(x)=1",
      "x^2/9 - y^2/4 = 1",
    ];
    for (const query of queries) {
      const r = evaluateQuery(query);
      if (!r.ok) throw new Error(`Expected success for "${query}": ${r.error.en}`);
      for (const step of r.steps) {
        const texts = [
          step.title.en,
          step.title.es,
          ...(step.detail ? [step.detail.en, step.detail.es] : []),
        ];
        for (const text of texts) {
          expect(text, `${query}: ${text}`).not.toMatch(/\\|\^\{|_\{/);
        }
      }
    }
  });

  it("keeps the Taylor plot y-range adaptive and tan(x) finite", () => {
    const series = evaluateQuery("series sin(x) to order 7");
    if (!series.ok) throw new Error(`Expected series success: ${series.error.en}`);
    const seriesPlot = series.pods?.find((item) => item.id === "plot")?.plot;
    if (!seriesPlot) throw new Error("Expected a series plot pod");
    expect(seriesPlot.yRange[0]).toBeLessThan(-1);
    expect(seriesPlot.yRange[0]).toBeGreaterThanOrEqual(-2);
    expect(seriesPlot.yRange[1]).toBeGreaterThan(1);
    expect(seriesPlot.yRange[1]).toBeLessThanOrEqual(2);

    const tangent = evaluateQuery("plot tan(x)");
    if (!tangent.ok) throw new Error(`Expected tan plot success: ${tangent.error.en}`);
    const tanPlot = tangent.pods?.find((item) => item.plot)?.plot ?? tangent.pods?.[0]?.plot;
    if (!tanPlot) throw new Error("Expected a tan plot pod");
    expect(Number.isFinite(tanPlot.yRange[0])).toBe(true);
    expect(Number.isFinite(tanPlot.yRange[1])).toBe(true);
  });

  it("keeps the series/NL changelog copy free of old wording", () => {
    const release = CHANGELOG_RELEASES.find((item) => item.id === "calc-v2-series-nl");
    if (!release) throw new Error("Missing calc-v2-series-nl release");
    expect(release.summary.es).not.toContain("bounded");
    expect(release.summary.es).not.toContain("superpuesto");
    expect((release.summary.es.match(/Interpretado como/g) ?? []).length).toBeLessThanOrEqual(1);
    for (const item of release.items) {
      expect(item.detail.es).not.toContain("bounded");
      expect(item.detail.es).not.toContain("superpuesto");
      expect((item.detail.es.match(/Interpretado como/g) ?? []).length).toBeLessThanOrEqual(1);
    }

    const fixed = release.items.find((item) => item.id === "calc-v2-series-fixed");
    if (!fixed) throw new Error("Missing calc-v2-series-fixed item");
    expect(fixed.detail.es).toContain("rango vertical acotado");
    expect(release.summary.en.startsWith("Commit 3520786 on")).toBe(true);

    const changelog = readFileSync(new URL("../../../CHANGELOG.md", import.meta.url), "utf8");
    expect(changelog).toContain(release.title.en);
  });
});
