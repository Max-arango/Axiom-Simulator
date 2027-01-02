import { describe, expect, it } from "vitest";
import { solveGeometry } from "./geometry";

function ok(q: string) {
  const r = solveGeometry(q);
  expect(r).not.toBeNull();
  if (!r || !r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r;
}

describe("solveGeometry localization", () => {
  it("localizes table rows and result pods for Spanish without English connectors", () => {
    const r = ok("line through (1,2) and (3,6)");
    const table = r.pods?.find((p) => p.id === "properties")?.table;
    const esRows = (table?.localizedRows ?? []).flat().map((cell) => cell.es);
    const joined = esRows.join(" | ");
    expect(joined).toContain("Ecuación");
    expect(joined).not.toContain("Equation");
    expect(joined).not.toContain("/");
    const pod = r.pods?.find((p) => p.id === "result");
    expect(pod?.text?.es).not.toContain(" and ");
  });
});

describe("solveGeometry distance", () => {
  it("distance between (1,2) and (4,6) = 5", () => {
    const r = ok("distance between (1,2) and (4,6)");
    expect(r.domain).toBe("geometry");
    expect(r.copyText).toBe("5");
    expect(r.result.en).toBe("Distance: 5");
    expect(r.result.es).toBe("Distancia: 5");
  });

  it("supports NL formal distance (1, 2) to (4, 6)", () => {
    expect(ok("distance (1, 2) to (4, 6)").copyText).toBe("5");
    expect(ok("distancia entre (1,2) y (4,6)").copyText).toBe("5");
  });

  it("keeps irrational distances exact", () => {
    const r = ok("distance between (0,0) and (1,1)");
    expect(r.result.en).toContain("√2");
    expect(r.copyText).toBe("1.414214");
  });
});

describe("solveGeometry slope", () => {
  it("slope of line through (1,2) and (3,6) = 2", () => {
    const r = ok("slope of the line through (1,2) and (3,6)");
    expect(r.domain).toBe("geometry");
    expect(r.copyText).toBe("2");
    expect(ok("slope through (1, 2) and (3, 6)").copyText).toBe("2");
    expect(ok("pendiente de la recta que pasa por (1,2) y (3,6)").copyText).toBe("2");
  });

  it("reports undefined slope for a vertical line", () => {
    expect(ok("slope through (2,1) and (2,5)").copyText).toBe("undefined");
  });
});

describe("solveGeometry line", () => {
  it("line through (1,2) and (3,6) -> y = 2x", () => {
    const r = ok("line through (1,2) and (3,6)");
    expect(r.domain).toBe("geometry");
    expect(r.copyText).toBe("y = 2x");
    expect(r.steps.some((s) => s.detail?.en.includes("4x - (2)y"))).toBe(true);
  });

  it("line through (0,1) and (2,5) -> y = 2x + 1", () => {
    const r = ok("line through (1, 2) and (3, 6)".replace("(1, 2)", "(0, 1)").replace("(3, 6)", "(2, 5)"));
    expect(r.copyText).toBe("y = 2x + 1");
  });

  it("handles vertical lines and Spanish phrasing", () => {
    expect(ok("line through (5,1) and (5,9)").copyText).toBe("x = 5");
    expect(ok("recta que pasa por (1,2) y (3,6)").copyText).toBe("y = 2x");
  });
});

describe("solveGeometry midpoint", () => {
  it("midpoint between (1,2) and (4,6) = (5/2, 4)", () => {
    const r = ok("punto medio entre (1,2) y (4,6)");
    expect(r.domain).toBe("geometry");
    expect(r.result.en).toBe("Midpoint: (5/2, 4)");
    expect(r.copyText).toBe("(2.5, 4)");
    expect(ok("midpoint (1, 2) to (4, 6)").result.en).toBe("Midpoint: (5/2, 4)");
  });
});

describe("solveGeometry circle through 3 points", () => {
  it("(1,0), (0,1), (-1,0) -> center (0,0), radius 1", () => {
    const r = ok("circle through (1,0), (0,1), (-1,0)");
    expect(r.copyText).toBe("Circle: center (0, 0), radius 1");
    expect(r.latex).toBe("\\left(x - 0\\right)^2 + \\left(y - 0\\right)^2 = 1");
  });

  it("(0,0), (2,0), (1,1) -> center (1,0), radius 1", () => {
    const r = ok("circle through (0,0), (2,0), (1,1)");
    expect(r.copyText).toBe("Circle: center (1, 0), radius 1");
  });

  it("rejects collinear points", () => {
    const r = solveGeometry("circle through (0,0), (1,1), (2,2)");
    expect(r?.ok).toBe(false);
    if (r && !r.ok) expect(r.code).toBe("domain");
  });
});

describe("solveGeometry vertex form", () => {
  it("vertex form of x^2 - 4x + 3 -> (x - 2)^2 - 1", () => {
    const r = ok("vertex form of x^2 - 4x + 3");
    expect(r.result.en).toContain("1(x - 2)² - 1");
    expect(r.copyText).toContain("vertex (2, -1)");
    expect(ok("forma vértice de y = x^2 - 4x + 3").copyText).toContain("vertex (2, -1)");
  });
});

describe("solveGeometry area of circle", () => {
  it("area of a circle with radius 3 = 9π", () => {
    const r = ok("area of a circle with radius 3");
    expect(r.domain).toBe("geometry");
    expect(r.copyText).toContain("9π");
    expect(ok("área de un círculo de radio 3").copyText).toContain("9π");
  });
});

describe("solveGeometry volume of sphere", () => {
  it("volume of a sphere with radius 2 = 32π/3", () => {
    const r = ok("volume of a sphere with radius 2");
    expect(r.domain).toBe("geometry");
    expect(r.copyText).toContain("32π/3");
    expect(ok("volumen de una esfera de radio 2").copyText).toContain("32π/3");
  });
});

describe("solveGeometry pods and guards", () => {
  it("provides bilingual input and result pods", () => {
    const r = ok("distance between (1,2) and (4,6)");
    expect(r.pods?.some((p) => p.id === "input")).toBe(true);
    expect(r.pods?.some((p) => p.id === "result")).toBe(true);
    expect(r.pods?.[0].title).toEqual({ en: "Input interpretation", es: "Interpretación de la entrada" });
  });

  it("returns null for unrelated or malformed queries", () => {
    expect(solveGeometry("2 + 3")).toBeNull();
    expect(solveGeometry("")).toBeNull();
    expect(solveGeometry("distance between (a,b) and (c,d)")).toBeNull();
  });
});
