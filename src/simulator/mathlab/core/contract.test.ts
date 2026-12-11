import { describe, expect, it } from "vitest";
import { ABS_TOL, REL_TOL, nearlyEqual, withinTolerance } from "./constants.ts";
import {
  ConvergenceError,
  DimensionError,
  DomainError,
  InvalidInputError,
  MATH_ERROR_RESULT_KIND,
  MathError,
  NumericalInstabilityError,
  ResourceLimitError,
  SingularityError,
  UnsupportedOperationError,
  mathErrorToResult,
  type ErrorCode,
} from "./errors.ts";
import {
  MATH_RESULT_KINDS,
  approx,
  divergent,
  domainError,
  exact,
  FINITE_SCAN_DEPTH,
  hasValue,
  notConverged,
  numericalError,
  requireFinite,
  requireInDomain,
  resultKind,
  undefinedResult,
  unsupported,
  type MathResult,
} from "./result.ts";

describe("MathResult kinds", () => {
  it("lists each constructor kind once", () => {
    expect(new Set(MATH_RESULT_KINDS).size).toBe(MATH_RESULT_KINDS.length);
    const built: MathResult<number>[] = [
      exact(1),
      approx(1, { error: 0 }),
      divergent("grows"),
      undefinedResult("pole"),
      notConverged(0.5, "cap"),
      unsupported("no closed form"),
      domainError("x < 0"),
      numericalError("overflow"),
    ];
    expect(built.map((r) => resultKind(r))).toEqual([...MATH_RESULT_KINDS]);
    expect(hasValue(built[0])).toBe(true);
    expect(hasValue(built[1])).toBe(true);
    for (const failure of built.slice(2)) expect(hasValue(failure)).toBe(false);
  });

  it("keeps a finite partial on notConverged without treating it as a value", () => {
    const r = notConverged(0.25, "stalled");
    expect(r.kind).toBe("notConverged");
    if (r.kind === "notConverged") expect(r.value).toBe(0.25);
    expect(hasValue(r)).toBe(false);
  });

  it("drops a non-finite partial instead of advertising it as progress", () => {
    const r = notConverged(Number.NaN, "stalled");
    expect(r.kind).toBe("notConverged");
    if (r.kind === "notConverged") expect(r.value).toBeUndefined();
    expect(r.kind === "notConverged" && r.reason).toBe("stalled");
  });
});

describe("finite-value guards", () => {
  it("rejects NaN and infinities at the exact/approx constructors", () => {
    expect(exact(Number.NaN).kind).toBe("numericalError");
    expect(exact(Number.POSITIVE_INFINITY).kind).toBe("numericalError");
    expect(exact(Number.NEGATIVE_INFINITY).kind).toBe("numericalError");
    const nested = exact({ row: [0, Number.NaN] });
    expect(nested.kind).toBe("numericalError");
    if (nested.kind === "numericalError") expect(nested.reason).toBe("value.row[1] is NaN");
    const inf = exact([1, Number.POSITIVE_INFINITY]);
    expect(inf.kind).toBe("numericalError");
    if (inf.kind === "numericalError") expect(inf.reason).toContain("not finite");
    const complex = exact({ re: 1, im: Number.NaN });
    expect(complex.kind).toBe("numericalError");
    if (complex.kind === "numericalError") expect(complex.reason).toBe("value.im is NaN");
  });

  it("accepts finite numbers, nested finites, and a cycle of finites", () => {
    expect(exact(0)).toEqual({ kind: "exact", value: 0 });
    expect(exact({ re: 0, im: -1 })).toEqual({ kind: "exact", value: { re: 0, im: -1 } });
    const box: { n: number; self?: unknown } = { n: 1 };
    box.self = box;
    const cycled = exact(box);
    expect(cycled.kind).toBe("exact");
  });

  it("does not treat a forged exact NaN as a value", () => {
    const forged: MathResult<number> = { kind: "exact", value: Number.NaN };
    expect(hasValue(forged)).toBe(false);
    const finite: MathResult<number> = { kind: "exact", value: 0 };
    expect(hasValue(finite)).toBe(true);
  });

  it("hasValue uses the same deep walk as exact, including the depth cap", () => {
    const nest = (depth: number, leaf: number): unknown => {
      let value: unknown = leaf;
      for (let i = 0; i < depth; i++) value = { child: value };
      return value;
    };
    const nestedNaN: MathResult<{ row: number[] }> = { kind: "exact", value: { row: [0, Number.NaN] } };
    expect(hasValue(nestedNaN)).toBe(false);
    const nestedInf: MathResult<number[]> = { kind: "approx", value: [1, Number.POSITIVE_INFINITY] };
    expect(hasValue(nestedInf)).toBe(false);
    const nestedFinite: MathResult<{ re: number; im: number }> = { kind: "exact", value: { re: 1, im: 0 } };
    expect(hasValue(nestedFinite)).toBe(true);

    expect(FINITE_SCAN_DEPTH).toBe(32);
    // The number itself sits at depth 32; its parent object is still opened.
    const seenNaN = exact(nest(FINITE_SCAN_DEPTH, Number.NaN));
    expect(seenNaN.kind).toBe("numericalError");
    if (seenNaN.kind === "numericalError") expect(seenNaN.reason).toContain("is NaN");
    // One more wrapper puts an object at depth 32, which is not opened.
    const tooDeep = exact(nest(FINITE_SCAN_DEPTH + 1, 1));
    expect(tooDeep.kind).toBe("numericalError");
    if (tooDeep.kind === "numericalError") expect(tooDeep.reason).toContain("finiteness is not certified");
    const forgedDeep: MathResult<unknown> = { kind: "exact", value: nest(FINITE_SCAN_DEPTH + 1, Number.NaN) };
    expect(hasValue(forgedDeep)).toBe(false);
    const reachable = exact(nest(FINITE_SCAN_DEPTH, 1));
    expect(reachable.kind).toBe("exact");
    expect(hasValue(reachable)).toBe(true);
  });

  it("requireFinite distinguishes NaN from infinity", () => {
    const nan = requireFinite(Number.NaN, "x");
    expect(nan.kind).toBe("numericalError");
    if (nan.kind === "numericalError") expect(nan.reason).toBe("x is NaN");
    const inf = requireFinite(Number.NEGATIVE_INFINITY, "x");
    expect(inf.kind).toBe("numericalError");
    if (inf.kind === "numericalError") expect(inf.reason).toContain("not finite");
    expect(requireFinite(0)).toEqual({ kind: "exact", value: 0 });
  });

  it("requireInDomain reports domain failures only after the value is finite", () => {
    const outside = requireInDomain(-1, (v) => v >= 0, "x ≥ 0");
    expect(outside).toEqual({ kind: "domainError", reason: "x ≥ 0" });
    const infinite = requireInDomain(Number.POSITIVE_INFINITY, (v) => v >= 0, "x ≥ 0");
    expect(infinite.kind).toBe("numericalError");
    expect(requireInDomain(2, (v) => v >= 0, "x ≥ 0")).toEqual({ kind: "exact", value: 2 });
  });
});

describe("approx metadata", () => {
  it("copies provenance and refuses to replace the value", () => {
    const r = approx(1.5, { method: "RK4", iterations: 3, error: 1e-9, warnings: ["estimate"] });
    expect(r.kind).toBe("approx");
    if (r.kind === "approx") {
      expect(r.value).toBe(1.5);
      expect(r.method).toBe("RK4");
      expect(r.iterations).toBe(3);
      expect(r.error).toBeCloseTo(1e-9, 12);
      expect(r.warnings).toEqual(["estimate"]);
    }
  });

  it("rejects a non-finite estimate and illegal error bars", () => {
    expect(approx(Number.NaN, { error: 0 }).kind).toBe("numericalError");
    expect(approx(1, { error: -1e-9 }).kind).toBe("numericalError");
    expect(approx(1, { error: Number.NaN }).kind).toBe("numericalError");
    expect(approx(1, { iterations: -1 }).kind).toBe("numericalError");
    expect(approx(1, { iterations: 1.5 }).kind).toBe("numericalError");
    expect(approx(1, { evals: -2 }).kind).toBe("numericalError");
    expect(approx(1, { method: "" }).kind).toBe("numericalError");
    const ok = approx(1, { error: 0, evals: 4, converged: true, method: "simpson" });
    expect(ok.kind).toBe("approx");
    expect(hasValue(ok)).toBe(true);
  });
});

describe("MathError → MathResult", () => {
  const cases: [ErrorCode, new (m?: string) => MathError, MathResult<number>["kind"]][] = [
    ["dimension", DimensionError, "domainError"],
    ["domain", DomainError, "domainError"],
    ["invalid-input", InvalidInputError, "domainError"],
    ["convergence", ConvergenceError, "notConverged"],
    ["singularity", SingularityError, "undefined"],
    ["numerical-instability", NumericalInstabilityError, "numericalError"],
    ["resource-limit", ResourceLimitError, "numericalError"],
    ["unsupported-operation", UnsupportedOperationError, "unsupported"],
  ];

  it("maps every code onto the documented kind and preserves the message", () => {
    expect(Object.keys(MATH_ERROR_RESULT_KIND).sort()).toEqual(cases.map(([code]) => code).sort());
    for (const [code, Ctor, kind] of cases) {
      expect(MATH_ERROR_RESULT_KIND[code]).toBe(kind);
      const result = mathErrorToResult(new Ctor("because"));
      expect(result.kind).toBe(kind);
      if ("reason" in result) expect(result.reason).toBe("because");
      expect(hasValue(result)).toBe(false);
    }
  });
});

describe("precision tolerances", () => {
  it("uses the published absolute and relative constants", () => {
    expect(ABS_TOL).toBe(1e-9);
    expect(REL_TOL).toBe(1e-9);
  });

  it("treats +0 and −0 as equal and refuses non-finite numbers", () => {
    expect(nearlyEqual(0, -0)).toBe(true);
    expect(withinTolerance(0, -0)).toBe(true);
    expect(nearlyEqual(Number.NaN, Number.NaN)).toBe(false);
    expect(withinTolerance(Number.NaN, 0)).toBe(false);
    expect(nearlyEqual(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(false);
    expect(withinTolerance(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY)).toBe(false);
    expect(withinTolerance(1, 2, -1, 0)).toBe(false);
    expect(nearlyEqual(1, 1, Number.NaN)).toBe(false);
  });

  it("lets a relative tolerance accept a large magnitude the absolute test rejects", () => {
    const big = 1e12;
    const neighbor = big + 1;
    expect(Math.abs(big - neighbor)).toBeGreaterThan(ABS_TOL);
    expect(nearlyEqual(big, neighbor)).toBe(false);
    expect(withinTolerance(big, neighbor)).toBe(true);
    expect(withinTolerance(1, 1 + 1e-8)).toBe(false);
    expect(withinTolerance(1, 1 + 1e-12)).toBe(true);
  });
});
