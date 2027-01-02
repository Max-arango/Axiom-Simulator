import { describe, expect, it } from "vitest";
import { solveConics } from "./conics";

function ok(q: string) {
  const r = solveConics(q);
  expect(r).not.toBeNull();
  if (!r || !r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r;
}

function properties(r: ReturnType<typeof ok>): ReadonlyArray<readonly string[]> {
  const pod = r.pods?.find((p) => p.id === "properties");
  if (!pod?.table) throw new Error("missing properties table");
  return pod.table.rows;
}

describe("solveConics circle", () => {
  it("circle x^2+y^2-4x+6y-3=0 -> center (2,-3) radius 4", () => {
    const r = ok("x^2 + y^2 - 4x + 6y - 3 = 0");
    expect(r.domain).toBe("conics");
    expect(r.copyText).toBe("Circle: center (2, -3), radius 4");
    expect(r.latex).toBe("(x - 2)^2 + (y + 3)^2 = 16");
    expect(properties(r)).toContainEqual(["Center / Centro", "(2, -3)"]);
    expect(properties(r)).toContainEqual(["Radius / Radio", "4"]);
  });

  it("attaches bilingual pods and a plot pod", () => {
    const r = ok("x^2 + y^2 = 9");
    expect(r.pods?.some((p) => p.id === "input")).toBe(true);
    expect(r.pods?.some((p) => p.id === "plot" && p.plot)).toBe(true);
    expect(r.pods?.[0].title).toEqual({ en: "Input interpretation", es: "Interpretación de la entrada" });
    expect(r.steps.length).toBeGreaterThan(2);
  });
});

describe("solveConics ellipse", () => {
  it("ellipse x^2/25+y^2/9=1 -> foci (±4,0) e=4/5", () => {
    const r = ok("x^2/25 + y^2/9 = 1");
    expect(r.domain).toBe("conics");
    expect(r.copyText).toContain("foci (-4, 0) and (4, 0)");
    expect(r.copyText).toContain("e=4/5");
    expect(properties(r)).toContainEqual(["Semi-axes / Semiejes", "5, 3"]);
    expect(properties(r)).toContainEqual(["Eccentricity / Excentricidad", "4/5"]);
    expect(properties(r)).toContainEqual(["Directrices / Directrices", "x = -25/4 and x = 25/4"]);
  });

  it("completes the square for a translated ellipse", () => {
    const r = ok("(x-2)^2/25 + (y+1)^2/10 = 1");
    expect(r.copyText).toContain("center (2, -1)");
    expect(r.copyText).toContain("foci (2 - sqrt(15), -1) and (2 + sqrt(15), -1)");
    expect(r.latex).toContain("(x - 2)^2}{25}");
    expect(properties(r)).toContainEqual(["Center / Centro", "(2, -1)"]);
    expect(properties(r)).toContainEqual(["Foci / Focos", "(2 - sqrt(15), -1) and (2 + sqrt(15), -1)"]);
    expect(properties(r)).toContainEqual(["Eccentricity / Excentricidad", "sqrt(15)/5"]);
  });
});

describe("solveConics parabola", () => {
  it("parabola y^2=4x -> focus (1,0) directrix x=-1", () => {
    const r = ok("y^2 = 4x");
    expect(r.domain).toBe("conics");
    expect(r.copyText).toContain("focus (1, 0)");
    expect(r.copyText).toContain("directrix x = -1");
    expect(properties(r)).toContainEqual(["Vertex / Vértice", "(0, 0)"]);
    expect(properties(r)).toContainEqual(["Eccentricity / Excentricidad", "1"]);
  });

  it("handles y = x^2 - 4x + 3 via completing the square", () => {
    const r = ok("y = x^2 - 4x + 3");
    expect(r.copyText).toContain("vertex (2, -1)");
    expect(r.copyText).toContain("focus (2, -3/4)");
    expect(r.copyText).toContain("directrix y = -5/4");
  });
});

describe("solveConics hyperbola", () => {
  it("hyperbola x^2-y^2=1 -> asymptotes y=±x", () => {
    const r = ok("x^2 - y^2 = 1");
    expect(r.domain).toBe("conics");
    expect(r.copyText).toContain("asymptotes y = ±x");
    expect(r.copyText).toContain("foci (-sqrt(2), 0) and (sqrt(2), 0)");
    expect(r.copyText).toContain("e=sqrt(2)");
    expect(properties(r)).toContainEqual(["Semi-axes / Semiejes", "1, 1"]);
    expect(properties(r)).toContainEqual(["Foci / Focos", "(-sqrt(2), 0) and (sqrt(2), 0)"]);
    expect(properties(r)).toContainEqual(["Eccentricity / Excentricidad", "sqrt(2)"]);
  });

  it("handles a translated hyperbola", () => {
    const r = ok("x^2/9 - y^2/16 = 1");
    expect(r.copyText).toContain("y = ±4/3x");
    expect(r.copyText).toContain("foci (-5, 0) and (5, 0)");
    expect(r.copyText).toContain("e=5/3");
  });

  it("shows exact radicals for hyperbola x^2/9 - y^2/4 = 1", () => {
    const r = ok("x^2/9 - y^2/4 = 1");
    expect(r.copyText).toContain("foci (-sqrt(13), 0) and (sqrt(13), 0)");
    expect(r.copyText).toContain("e=sqrt(13)/3");
    expect(properties(r)).toContainEqual(["Foci / Focos", "(-sqrt(13), 0) and (sqrt(13), 0)"]);
    expect(properties(r)).toContainEqual(["Eccentricity / Excentricidad", "sqrt(13)/3"]);
  });

  it("simplifies radical slopes and foci for x^2 - 2y^2 = 1", () => {
    const r = ok("x^2 - 2y^2 = 1");
    expect(r.copyText).toContain("y = ±sqrt(2)/2x");
    expect(r.copyText).toContain("foci (-sqrt(6)/2, 0) and (sqrt(6)/2, 0)");
    expect(r.copyText).toContain("e=sqrt(6)/2");
  });
});

describe("solveConics rotated", () => {
  it("2x^2-3xy+4y^2+6x-3y-4=0 classified as ellipse", () => {
    const r = ok("2x^2 - 3xy + 4y^2 + 6x - 3y - 4 = 0");
    expect(r.domain).toBe("conics");
    expect(r.copyText).toContain("ellipse");
    expect(r.copyText).toContain("center (-39/23, -6/23)");
    expect(r.steps.some((s) => s.detail?.en.includes("B² - 4AC = -23"))).toBe(true);
    expect(r.steps.some((s) => s.detail?.en.includes("cot(2θ)"))).toBe(true);
  });

  it("shows exact radicals for rotated hyperbola xy = 1", () => {
    const r = ok("xy = 1");
    expect(r.copyText).toContain("asymptotes x = 0 and y = 0");
    expect(r.copyText).toContain("foci (-sqrt(2), -sqrt(2)) and (sqrt(2), sqrt(2))");
    expect(r.copyText).toContain("e=sqrt(2)");
  });

  it("shows exact radicals for rotated ellipse x^2 + xy + y^2 = 1", () => {
    const r = ok("x^2 + xy + y^2 = 1");
    expect(r.copyText).toContain("foci (sqrt(6)/3, -sqrt(6)/3) and (-sqrt(6)/3, sqrt(6)/3)");
    expect(r.copyText).toContain("e=sqrt(6)/3");
  });
});

describe("solveConics degenerate", () => {
  it("x^2-y^2=0 -> intersecting lines", () => {
    const r = ok("x^2 - y^2 = 0");
    expect(r.domain).toBe("conics");
    expect(r.copyText).toContain("Intersecting lines");
    expect(r.copyText).toContain("y = x");
    expect(r.copyText).toContain("y = -x");
  });

  it("x^2+y^2=0 -> point at origin", () => {
    const r = ok("x^2 + y^2 = 0");
    expect(r.copyText).toBe("Point: (0, 0)");
  });

  it("x^2+y^2+1=0 -> empty set", () => {
    const r = ok("x^2 + y^2 + 1 = 0");
    expect(r.copyText).toBe("Empty set: no real solutions");
  });

  it("(x-y)^2=1 -> parallel lines", () => {
    const r = ok("(x - y)^2 = 1");
    expect(r.copyText).toContain("Parallel lines:");
    expect(r.copyText).toContain("x - y = 1");
    expect(r.copyText).toContain("x - y = -1");
  });

  it("(x-y)^2=0 -> single line", () => {
    const r = ok("(x - y)^2 = 0");
    expect(r.copyText).toBe("Line: x - y = 0");
  });
});

describe("solveConics descriptive", () => {
  it("circle center (1, 2), radius 3", () => {
    const r = ok("circle center (1, 2), radius 3");
    expect(r.copyText).toBe("Circle: center (1, 2), radius 3");
    expect(r.latex).toBe("(x - 1)^2 + (y - 2)^2 = 9");
  });

  it("ellipse center (0, 0), a=5, b=3", () => {
    const r = ok("ellipse center (0, 0), a=5, b=3");
    expect(r.copyText).toContain("foci (-4, 0) and (4, 0)");
    expect(r.copyText).toContain("e=4/5");
  });

  it("simplifies radicals for ellipse center (0, 0), a=3, b=1", () => {
    const r = ok("ellipse center (0, 0), a=3, b=1");
    expect(r.copyText).toContain("foci (-2*sqrt(2), 0) and (2*sqrt(2), 0)");
    expect(r.copyText).toContain("e=2*sqrt(2)/3");
  });

  it("parabola vertex (0, 0), focus (0, 2)", () => {
    const r = ok("parabola vertex (0, 0), focus (0, 2)");
    expect(r.copyText).toContain("focus (0, 2)");
    expect(r.copyText).toContain("directrix y = -2");
    expect(r.latex).toBe("x^2 = 8\\,y");
  });

  it("hyperbola center (0, 0), a=3, b=4", () => {
    const r = ok("hyperbola center (0, 0), a=3, b=4");
    expect(r.copyText).toContain("y = ±4/3x");
    expect(r.copyText).toContain("foci (-5, 0) and (5, 0)");
    expect(r.copyText).toContain("e=5/3");
  });

  it("accepts Spanish descriptive forms", () => {
    expect(ok("círculo con centro (0,0) y radio 5").copyText).toBe("Circle: center (0, 0), radius 5");
    expect(ok("elipse con centro (0,0), a=5, b=3").copyText).toContain("e=4/5");
    expect(ok("parábola con vértice (0,0) y foco (0,2)").copyText).toContain("directrix y = -2");
    expect(ok("hipérbola con centro (0,0), a=3, b=4").copyText).toContain("e=5/3");
  });
});

describe("solveConics localization", () => {
  it("removes English connectors and serves single-language table rows in Spanish", () => {
    const r = ok("x^2/9 - y^2/4 = 1");
    expect(r.result.es).toContain("focos (-sqrt(13), 0) y (sqrt(13), 0)");
    expect(r.result.es).not.toContain(" and ");
    const resultPod = r.pods?.find((p) => p.id === "result");
    expect(resultPod?.text?.es).not.toContain(" and ");
    for (const step of r.steps) {
      expect(step.detail?.es ?? "").not.toContain(" and ");
      expect(step.title.es).not.toContain(" and ");
    }
    const table = r.pods?.find((p) => p.id === "properties")?.table;
    expect(table?.localizedRows).toBeDefined();
    expect(table?.localizedRows?.[0]?.[0]).toEqual({ en: "Type", es: "Tipo" });
    const flatEs = (table?.localizedRows ?? []).flat().map((cell) => cell.es).join(" | ");
    expect(flatEs).toContain("hipérbola");
    expect(flatEs).not.toContain(" and ");
    expect(flatEs).not.toContain(" / ");
    expect(flatEs).not.toContain("hyperbola");
  });
});

describe("solveConics guards", () => {
  it("returns null for non-conic queries", () => {
    expect(solveConics("2 + 3")).toBeNull();
    expect(solveConics("solve 2x + 3 = 7")).toBeNull();
    expect(solveConics("")).toBeNull();
    expect(solveConics("x".repeat(600) + " = 0")).toBeNull();
  });
});
