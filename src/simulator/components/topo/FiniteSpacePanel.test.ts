import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
// Production imports: the input adapter + examples + panel (no browser, no jsdom).
import { parseTopoScenario, EXAMPLES, FiniteSpacePanel } from "./FiniteSpacePanel";
import {
  isTopology,
  isContinuous,
  isHomeomorphism,
  preimage,
  type FMap,
} from "../../topo/core/finiteSpace";

const findExample = (label: string) => {
  const ex = EXAMPLES.find((e) => e.label.includes(label));
  if (!ex) throw new Error(`missing example: ${label}`);
  return ex.json;
};

describe("parseTopoScenario: JSON validation with clear messages", () => {
  it("accepts the default scenario and preserves point types", () => {
    const r = parseTopoScenario(EXAMPLES[0].json);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.scenario.X.points).toEqual(["a", "b"]);
    expect(r.scenario.Y.points).toEqual(["a", "b"]);
    expect(r.scenario.F).toEqual({ a: "a", b: "b" });
    expect(r.scenario.U).toEqual(["a"]);
  });
  it("rejects malformed JSON with an explanatory error", () => {
    const r = parseTopoScenario("{ X: ///");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/invalid JSON/i);
  });
  it("rejects a non-object root", () => {
    const r = parseTopoScenario("[1, 2, 3]");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/object/i);
  });
  it("reports each missing key (X, Y, F)", () => {
    expect(parseTopoScenario("{}").ok).toBe(false);
    const noY = parseTopoScenario('{"X": {"points": ["a"], "opens": [[]]}}');
    expect(noY.ok).toBe(false);
    if (noY.ok) return;
    expect(noY.error).toMatch(/"Y"/);
    const noF = parseTopoScenario('{"X": {"points": ["a"], "opens": [[]]}, "Y": {"points": ["a"], "opens": [[]]}}');
    expect(noF.ok).toBe(false);
    if (noF.ok) return;
    expect(noF.error).toMatch(/"F"/);
  });
  it("rejects points that are not string|number, with the offending path", () => {
    const r = parseTopoScenario('{"X": {"points": ["a", null], "opens": [[]]}, "Y": {"points": ["a"], "opens": [[]]}, "F": {}}');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/X\.points\[1\]/);
  });
  it("rejects opens entries that are not arrays, and non-Pt members", () => {
    const r1 = parseTopoScenario('{"X": {"points": ["a"], "opens": ["a"]}, "Y": {"points": ["a"], "opens": [[]]}, "F": {}}');
    expect(r1.ok).toBe(false);
    if (r1.ok) return;
    expect(r1.error).toMatch(/X\.opens\[0\]/);
    const r2 = parseTopoScenario('{"X": {"points": ["a"], "opens": [[true]]}, "Y": {"points": ["a"], "opens": [[]]}, "F": {}}');
    expect(r2.ok).toBe(false);
  });
  it("rejects F values that are not string|number, and non-array U", () => {
    const r1 = parseTopoScenario('{"X": {"points": ["a"], "opens": [[]]}, "Y": {"points": ["x"], "opens": [[]]}, "F": {"a": {"bad": 1}}}');
    expect(r1.ok).toBe(false);
    if (r1.ok) return;
    expect(r1.error).toMatch(/F\["a"\]/);
    const r2 = parseTopoScenario('{"X": {"points": ["a"], "opens": [[]]}, "Y": {"points": ["x"], "opens": [[]]}, "F": {}, "U": "a"}');
    expect(r2.ok).toBe(false);
  });
});

describe("abstract engine results through the parsed scenarios", () => {
  it("default example: both topologies valid", () => {
    const r = parseTopoScenario(EXAMPLES[0].json);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(isTopology(r.scenario.X).valid).toBe(true);
    expect(isTopology(r.scenario.Y).valid).toBe(true);
  });
  it("invalid-topology example: isTopology explains the open set outside X", () => {
    const r = parseTopoScenario(findExample("Invalid topology"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const t = isTopology(r.scenario.X);
    expect(t.valid).toBe(false);
    expect(t.reason).toMatch(/not in X/);
  });
  it("default example: continuous but NOT a homeomorphism (inverse discontinuous)", () => {
    const r = parseTopoScenario(EXAMPLES[0].json);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const f: FMap = { map: r.scenario.F };
    expect(isContinuous(f, r.scenario.X, r.scenario.Y)).toBe(true);
    const hom = isHomeomorphism(f, r.scenario.X, r.scenario.Y);
    expect(hom.homeomorphism).toBe(false);
    expect(hom.bijective).toBe(true);
    expect(hom.continuous).toBe(true);
    expect(hom.inverseContinuous).toBe(false);
    expect(hom.reason).toBe("inverse map is not continuous");
    expect(hom.invalid_input).toBeUndefined();
  });
  it("preimage of U through the parsed map is exact", () => {
    const r = parseTopoScenario(EXAMPLES[0].json);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const f: FMap = { map: r.scenario.F };
    expect(preimage(f, r.scenario.X, r.scenario.U ?? [])).toEqual(["a"]);
  });
  it("incomplete-map example: verdict is invalid input, not a false boolean proof", () => {
    const r = parseTopoScenario(findExample("Incomplete map"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const f: FMap = { map: r.scenario.F };
    expect(isContinuous(f, r.scenario.X, r.scenario.Y)).toBe(false);
    const hom = isHomeomorphism(f, r.scenario.X, r.scenario.Y);
    expect(hom.homeomorphism).toBe(false);
    expect(hom.reason).toMatch(/^invalid input:/);
    expect(hom.reason).toMatch(/not total/);
  });
  it("types example: 1 and '1' are distinct and the preimage picks the STRING point", () => {
    const r = parseTopoScenario(findExample("1 ≠"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { X, Y } = r.scenario;
    const f: FMap = { map: r.scenario.F };
    expect(X.points).toEqual([1, "1"]);           // number 1 and string '1'
    expect(isTopology(X).valid).toBe(true);        // NOT duplicates
    expect(isHomeomorphism(f, X, Y).homeomorphism).toBe(true); // typed keys resolve
    expect(preimage(f, X, ["b"])).toEqual(["1"]);  // the string '1', not the number 1
  });
  it("legacy example: String-keyed swap table resolves through the engine fallback", () => {
    const r = parseTopoScenario(findExample("Legacy"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const f: FMap = { map: r.scenario.F };
    expect(isHomeomorphism(f, r.scenario.X, r.scenario.Y).homeomorphism).toBe(true);
    expect(preimage(f, r.scenario.X, ["b"])).toEqual(["a"]); // swap: a↦b ⇒ b⁻¹={a}
  });
});

describe("FiniteSpacePanel default render (static markup, not a browser test)", () => {
  const html = renderToStaticMarkup(createElement(FiniteSpacePanel));

  it("renders the default scenario's verdict text: continuous but not a homeomorphism", () => {
    expect(html).toContain("inverse map is not continuous");
    expect(html).toContain("not a homeomorphism");
  });
  it("shows topology verdicts and the preimage by default", () => {
    expect(html).toMatch(/Topology of X/);
    expect(html).toMatch(/Topology of Y/);
    expect(html).toMatch(/valid/i);
    expect(html).toMatch(/Preimage/);
    expect(html).toContain("a"); // preimage [ &quot;a&quot; ] rendered
  });
  it("never mounts WebGL machinery in this panel", () => {
    expect(html).not.toMatch(/canvas/i);
  });
  it("shows the derived subspace, product, and singleton quotient from the engine", () => {
    expect(html).toContain("Subspace on the first point: topology yes");
    expect(html).toContain("Product X×Y: 4 points, topology yes, projection continuous yes");
    expect(html).toContain("Quotient by singletons: homeomorphic to X");
  });
});
