import { describe, it, expect } from "vitest";
import {
  type FiniteSpace,
  type FMap,
  apply,
  isTopology,
  isHomeomorphism,
  isBijective,
  identity,
  compose,
  inverseMap,
  isContinuous,
  isOpen,
  preimage,
  subsetKey,
} from "./finiteSpace.ts";

// Power set for building the discrete topology.
const powerSet = <T>(a: T[]): T[][] =>
  a.reduce<T[][]>((acc, x) => acc.concat(acc.map((s) => [...s, x])), [[]]);

const discrete = (points: FiniteSpace["points"]): FiniteSpace => ({ points, opens: powerSet(points) });
const indiscrete = (points: FiniteSpace["points"]): FiniteSpace => ({ points, opens: [[], points] });
const sierpinski: FiniteSpace = { points: ["a", "b"], opens: [[], ["a"], ["a", "b"]] };

describe("isTopology", () => {
  it("accepts discrete and indiscrete", () => {
    expect(isTopology(discrete(["a", "b", "c"])).valid).toBe(true);
    expect(isTopology(indiscrete(["a", "b", "c"])).valid).toBe(true);
    expect(isTopology(sierpinski).valid).toBe(true);
  });
  it("rejects a set not closed under union with a reason", () => {
    const bad: FiniteSpace = { points: ["a", "b", "c"], opens: [[], ["a"], ["b"], ["a", "b", "c"]] };
    const r = isTopology(bad);
    expect(r.valid).toBe(false);
    expect(r.reason).toBeTruthy();
  });
});

describe("identity is a homeomorphism", () => {
  for (const [name, X] of [
    ["discrete", discrete(["a", "b", "c"])],
    ["indiscrete", indiscrete(["a", "b", "c"])],
    ["sierpinski", sierpinski],
  ] as const) {
    it(name, () => {
      expect(isHomeomorphism(identity(X), X, X).homeomorphism).toBe(true);
    });
  }
});

describe("finer vs coarser topology on {a,b}", () => {
  const X = discrete(["a", "b"]); // finer
  const Y = indiscrete(["a", "b"]); // coarser
  const id: FMap = { map: { a: "a", b: "b" } };

  it("id: X→Y (finer→coarser) is continuous & bijective but NOT a homeomorphism", () => {
    const r = isHomeomorphism(id, X, Y);
    expect(r.bijective).toBe(true);
    expect(r.continuous).toBe(true);
    expect(r.inverseContinuous).toBe(false);
    expect(r.homeomorphism).toBe(false);
  });
  it("id: Y→X (coarser→finer) is NOT continuous", () => {
    const r = isHomeomorphism(id, Y, X);
    expect(r.continuous).toBe(false);
    expect(r.homeomorphism).toBe(false);
  });
});

describe("non-bijective map", () => {
  it("collapsing 2 points is not bijective ⇒ not a homeomorphism", () => {
    const X = discrete(["a", "b"]);
    const Y = discrete(["a", "b"]);
    const collapse: FMap = { map: { a: "a", b: "a" } };
    expect(isBijective(collapse, X, Y).bijective).toBe(false);
    expect(isHomeomorphism(collapse, X, Y).homeomorphism).toBe(false);
  });
});

describe("composition", () => {
  it("composite of two homeomorphisms is a homeomorphism and (g∘f)⁻¹ = f⁻¹∘g⁻¹", () => {
    const X = discrete(["a", "b", "c"]);
    const Y = discrete(["x", "y", "z"]);
    const Z = discrete(["p", "q", "r"]);
    const f: FMap = { map: { a: "x", b: "y", c: "z" } };
    const g: FMap = { map: { x: "p", y: "q", z: "r" } };
    expect(isHomeomorphism(f, X, Y).homeomorphism).toBe(true);
    expect(isHomeomorphism(g, Y, Z).homeomorphism).toBe(true);

    const gf = compose(g, f);
    expect(isHomeomorphism(gf, X, Z).homeomorphism).toBe(true);

    const gfInv = inverseMap(gf, X, Z)!;
    const fInv = inverseMap(f, X, Y)!;
    const gInv = inverseMap(g, Y, Z)!;
    const composedInv = compose(fInv, gInv); // f⁻¹∘g⁻¹ : Z→X
    for (const z of Z.points) expect(apply(gfInv, z)).toBe(apply(composedInv, z));
  });
});

// ---------------------------------------------------------------------------
// P0-04 adversarial: ambiguous identity (1 vs '1'), validation order,
// invalid-input verdicts and legacy-table compatibility.
// ---------------------------------------------------------------------------

const discreteX = (pts: FiniteSpace["points"]): FiniteSpace => ({ points: pts, opens: powerSet(pts) });

describe("typed keys: 1 and '1' are distinct points", () => {
  // Sierpiński-style topology on {1, '1'}: only [1] is a nontrivial open.
  const S: FiniteSpace = { points: [1, "1"], opens: [[], [1], [1, "1"]] };
  const id = identity({ points: [1, "1"], opens: powerSet([1, "1"]) });

  it("subsetKey distinguishes [1] from ['1']", () => {
    expect(subsetKey([1])).not.toBe(subsetKey(["1"]));
  });
  it("isOpen distinguishes [1] from ['1'] (no String() conflation)", () => {
    expect(isOpen(S, [1])).toBe(true);
    expect(isOpen(S, ["1"])).toBe(false);
  });
  it("apply/identity round-trips both points without collision", () => {
    expect(apply(id, 1)).toBe(1);
    expect(apply(id, "1")).toBe("1");
  });
  it("preimage of ['1'] is exactly ['1'], not [1, '1']", () => {
    const X: FiniteSpace = { points: [1, "1"], opens: powerSet([1, "1"]) };
    expect(preimage(id, X, ["1"])).toEqual(["1"]);
  });
  it("isTopology accepts {1, '1'} — distinct typed points are NOT duplicates", () => {
    expect(isTopology({ points: [1, "1"], opens: powerSet([1, "1"]) }).valid).toBe(true);
  });
});

describe("apply on an incomplete table throws an explanatory error", () => {
  it("missing image reports the point and totality requirement", () => {
    expect(() => apply({ map: { a: "b" } }, "c")).toThrow(/no image/);
  });
});

describe("isTopology validation order and duplicates", () => {
  it("rejects duplicate points", () => {
    const r = isTopology({ points: ["a", "a"], opens: [[], ["a", "a"]] });
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/duplicate/i);
  });
  it("reports an open set containing a point outside X before the ∅ check", () => {
    const r = isTopology({ points: ["a"], opens: [["b"]] });
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/not in X/);
  });
  it("rejects a topology missing ∅", () => {
    const r = isTopology({ points: ["a"], opens: [["a"]] });
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/empty set/);
  });
  it("rejects a topology missing X", () => {
    const r = isTopology({ points: ["a"], opens: [[]] });
    expect(r.valid).toBe(false);
    expect(r.reason).toMatch(/whole set/);
  });
});

describe("verdicts for malformed maps start with 'invalid input:'", () => {
  it("incomplete FMap (not total on X): all verdicts false, explanatory reason", () => {
    const X = discreteX(["a", "b"]);
    const Y = discreteX(["x", "y"]);
    const f: FMap = { map: { a: "x" } };
    expect(isContinuous(f, X, Y)).toBe(false);
    expect(isBijective(f, X, Y).bijective).toBe(false);
    expect(inverseMap(f, X, Y)).toBeNull();
    const r = isHomeomorphism(f, X, Y);
    expect(r.homeomorphism).toBe(false);
    expect(r.reason).toMatch(/^invalid input:/);
    expect(r.invalid_input).toBeTruthy();
  });
  it("image outside Y is invalid input, not 'not bijective'", () => {
    const X = discreteX(["a", "b"]);
    const Y = discreteX(["x", "y"]);
    const f: FMap = { map: { a: "x", b: "zzz" } };
    expect(isContinuous(f, X, Y)).toBe(false);
    const r = isHomeomorphism(f, X, Y);
    expect(r.reason).toMatch(/^invalid input:/);
    expect(r.reason).toMatch(/not in Y/);
  });
  it("X not a topology ⇒ no false-positive homeomorphism", () => {
    const X: FiniteSpace = { points: ["a"], opens: [[]] }; // X itself not open
    expect(isContinuous(identity(X), X, X)).toBe(false);
    const r = isHomeomorphism(identity(X), X, X);
    expect(r.homeomorphism).toBe(false);
    expect(r.reason).toMatch(/^invalid input: X is not a topology/);
  });
  it("Y not a topology ⇒ invalid input", () => {
    const Y: FiniteSpace = { points: ["a"], opens: [["a"]] }; // ∅ missing
    const X = discreteX(["a"]);
    const r = isHomeomorphism(identity(X), X, Y);
    expect(r.reason).toMatch(/^invalid input: Y is not a topology/);
  });
});

describe("well-formed non-bijective maps keep the plain 'not bijective' verdict", () => {
  it("non-surjective injection", () => {
    const X = discreteX(["a", "b"]);
    const Y = discreteX(["x", "y", "z"]);
    const f: FMap = { map: { a: "x", b: "y" } };
    const b = isBijective(f, X, Y);
    expect(b.injective).toBe(true);
    expect(b.surjective).toBe(false);
    const r = isHomeomorphism(f, X, Y);
    expect(r.bijective).toBe(false);
    expect(r.reason).toBe("not bijective");
    expect(r.invalid_input).toBeUndefined();
  });
  it("non-injective collapse", () => {
    const X = discreteX(["a", "b"]);
    const Y = discreteX(["a", "b"]);
    const collapse: FMap = { map: { a: "a", b: "a" } };
    const r = isHomeomorphism(collapse, X, Y);
    expect(r.bijective).toBe(false);
    expect(r.reason).toBe("not bijective");
  });
});

describe("legacy String-keyed tables still work when unambiguous", () => {
  it("legacy swap on an indiscrete space is a homeomorphism", () => {
    const X: FiniteSpace = { points: ["a", "b"], opens: [[], ["a", "b"]] };
    const f: FMap = { map: { a: "b", b: "a" } };
    expect(isHomeomorphism(f, X, X).homeomorphism).toBe(true);
    const inv = inverseMap(f, X, X)!;
    for (const p of X.points) expect(apply(inv, p)).toBe(f.map[p]);
  });
  it("ambiguous legacy table over a domain mixing 1 and '1' is rejected", () => {
    const X = discreteX([1, "1"]);
    const Y = discreteX(["a", "b"]);
    const f: FMap = { map: { "1": "a" } }; // String(1) === String('1') === "1"
    expect(isContinuous(f, X, Y)).toBe(false);
    expect(isBijective(f, X, Y).bijective).toBe(false);
    expect(inverseMap(f, X, Y)).toBeNull();
    const r = isHomeomorphism(f, X, Y);
    expect(r.reason).toMatch(/^invalid input:/);
    expect(r.reason).toMatch(/ambigu|share/i);
  });
});
