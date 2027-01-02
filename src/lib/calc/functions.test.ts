import { describe, expect, it } from "vitest";
import { solveFunctions } from "./functions";
import { parseSym } from "./sym";
import type { CalcFunctionDef } from "./types";

function parseOk(text: string) {
  const r = parseSym(text);
  if (!r.ok) throw new Error(`parse failed for ${text}: ${r.code}`);
  return r.expr;
}

describe("fn def", () => {
  it("def f x^2+sx", () => {
    const r = solveFunctions("define f(x) as x^2 + sin(x)");
    expect(r).not.toBeNull();
    if (!r || !r.ok) throw new Error("expected definition");
    expect(r.definitions).toBeDefined();
    if (!r.definitions) throw new Error("no definitions");
    expect(r.definitions.length).toBeGreaterThan(0);
    expect(r.definitionsChanged).toBe(true);
  });

  it("def f como", () => {
    const r = solveFunctions("define f(x) como x^2 + sin(x)");
    expect(r).not.toBeNull();
    if (!r || !r.ok) throw new Error("expected definition");
    expect(r.definitionsChanged).toBe(true);
  });

  it("def g xy", () => {
    const r = solveFunctions("define g(x, y) = x^2 + y^2");
    expect(r).not.toBeNull();
    if (!r || !r.ok) throw new Error("expected definition");
    expect(r.definitions).toBeDefined();
    if (!r.definitions) throw new Error("no definitions");
    expect(r.definitions.length).toBeGreaterThan(0);
    const gDef = r.definitions.find((d) => d.name === "g");
    expect(gDef).not.toBeNull();
    if (!gDef) throw new Error("no g definition");
    expect(gDef.params).toEqual(["x", "y"]);
  });

  it("max defs", () => {
    let defs: readonly CalcFunctionDef[] = [];
    for (let i = 0; i < 12; i++) {
      const res = solveFunctions(`define f${i}(x) as x^2`, { definitions: defs });
      expect(res).not.toBeNull();
      if (!res || !res.ok) throw new Error("expected definition");
      expect(res.definitions).toBeDefined();
      if (!res.definitions) throw new Error("no definitions");
      defs = res.definitions;
    }
    const r = solveFunctions("define f13(x) as x^2", { definitions: defs });
    expect(r).not.toBeNull();
    if (!r) throw new Error("null");
    if (r.ok) throw new Error("expected failure");
    expect(r.code).toBe("limit");
  });

  it("does not repeat the definition across pods", () => {
    const r = solveFunctions("f(x) = x^2 + 1");
    expect(r).not.toBeNull();
    if (!r || !r.ok) throw new Error("expected definition");
    const pods = r.pods ?? [];
    expect(pods.filter((pod) => pod.id === "definition")).toHaveLength(1);
    const definitionPod = pods.find((pod) => pod.id === "definition");
    expect(definitionPod?.text?.en).toBe("f(x) = x^2 + 1");
    expect(definitionPod?.latex).toBeUndefined();
    expect(definitionPod?.mono).toBeUndefined();
    const podsWithDefinition = pods.filter(
      (pod) => pod.text?.en === "f(x) = x^2 + 1" || pod.text?.es === "f(x) = x^2 + 1",
    );
    expect(podsWithDefinition).toHaveLength(1);
  });

  it("reserved sin", () => {
    const r = solveFunctions("define sin(x) as x");
    expect(r).not.toBeNull();
    if (!r) throw new Error("null");
    if (r.ok) throw new Error("expected failure");
    expect(r.code).toBe("domain");
  });
});

describe("fn eval", () => {
  it("f2", () => {
    const defRes = solveFunctions("define f(x) as x^2 + sin(x)");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok) throw new Error("expected definition");
    const evalRes = solveFunctions("f(2)", { definitions: defRes.definitions });
    expect(evalRes).not.toBeNull();
    if (!evalRes || !evalRes.ok) throw new Error("expected evaluation");
    const exactPod = evalRes.pods?.find((p) => p.id === "exact");
    expect(exactPod).not.toBeNull();
  });

  it("f pi", () => {
    const defRes = solveFunctions("define f(x) as x^2 + sin(x)");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok) throw new Error("expected definition");
    const evalRes = solveFunctions("f(pi)", { definitions: defRes.definitions });
    expect(evalRes).not.toBeNull();
    if (!evalRes || !evalRes.ok) throw new Error("expected evaluation");
  });

  it("g 1 2", () => {
    const defRes = solveFunctions("define g(x, y) = x^2 + y^2");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok) throw new Error("expected definition");
    const evalRes = solveFunctions("g(1, 2)", { definitions: defRes.definitions });
    expect(evalRes).not.toBeNull();
    if (!evalRes || !evalRes.ok) throw new Error("expected evaluation");
    const exactPod = evalRes.pods?.find((p) => p.id === "exact");
    expect(exactPod).not.toBeNull();
  });
});

describe("fn del clr", () => {
  it("del f", () => {
    const defRes = solveFunctions("define f(x) as x^2");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok) throw new Error("expected definition");
    const delRes = solveFunctions("delete f", { definitions: defRes.definitions });
    expect(delRes).not.toBeNull();
    if (!delRes || !delRes.ok) throw new Error("expected deletion");
    expect(delRes.definitionsChanged).toBe(true);
  });

  it("borra f", () => {
    const defRes = solveFunctions("define f(x) as x^2");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok) throw new Error("expected definition");
    const delRes = solveFunctions("borra f", { definitions: defRes.definitions });
    expect(delRes).not.toBeNull();
    if (!delRes || !delRes.ok) throw new Error("expected deletion");
    expect(delRes.definitionsChanged).toBe(true);
  });

  it("clr defs", () => {
    const defRes = solveFunctions("define f(x) as x^2");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok) throw new Error("expected definition");
    const clearRes = solveFunctions("clear definitions", { definitions: defRes.definitions });
    expect(clearRes).not.toBeNull();
    if (!clearRes || !clearRes.ok) throw new Error("expected clear");
    expect(clearRes.definitionsChanged).toBe(true);
    expect(clearRes.definitions).toHaveLength(0);
  });

  it("bd definiciones", () => {
    const defRes = solveFunctions("define f(x) as x^2");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok) throw new Error("expected definition");
    const clearRes = solveFunctions("borrar definiciones", { definitions: defRes.definitions });
    expect(clearRes).not.toBeNull();
    if (!clearRes || !clearRes.ok) throw new Error("expected clear");
    expect(clearRes.definitionsChanged).toBe(true);
  });
});

describe("fn guards", () => {
  it("undef returns null", () => {
    const r = solveFunctions("undefFunc(2)");
    expect(r).toBeNull();
  });

  it("reserved param", () => {
    const r = solveFunctions("define sin_p(x) as x");
    expect(r).not.toBeNull();
    if (!r) throw new Error("null");
    if (r.ok) throw new Error("expected failure");
    expect(r.code).toBe("domain");
  });

  it("max 3 params", () => {
    const r = solveFunctions("define f(a, b, c, d) as a + b + c + d");
    expect(r).not.toBeNull();
    if (!r) throw new Error("null");
    if (r.ok) throw new Error("expected failure");
    expect(r.code).toBe("limit");
  });

  it("body len", () => {
    const longBody = "x".repeat(200);
    const r = solveFunctions(`define f(x) as ${longBody}`);
    expect(r).not.toBeNull();
    if (!r) throw new Error("null");
    if (r.ok) throw new Error("expected failure");
    expect(r.code).toBe("limit");
  });
});

describe("fn comp", () => {
  it("f g x", () => {
    const defRes = solveFunctions("define f(x) as x^2 + 1");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok) throw new Error("expected definition");
    const defRes2 = solveFunctions("define g(x) as 2x", { definitions: defRes.definitions });
    expect(defRes2).not.toBeNull();
    if (!defRes2 || !defRes2.ok) throw new Error("expected definition");
    const compRes = solveFunctions("f(g(x))", { definitions: defRes2.definitions });
    expect(compRes).not.toBeNull();
    if (!compRes || !compRes.ok) throw new Error("expected composition");
  });
});

describe("fn foreign phrases", () => {
  function makeDefs(): readonly CalcFunctionDef[] {
    const defRes = solveFunctions("define f(x) as x^2 + sin(x)");
    expect(defRes).not.toBeNull();
    if (!defRes || !defRes.ok || !defRes.definitions) throw new Error("expected definition");
    return defRes.definitions;
  }

  it("leaves calculus and plot phrases to their own modules", () => {
    const defs = makeDefs();
    const queries = [
      "derivative of f(x)",
      "derivada de f(x)",
      "second derivative of f(x)",
      "d/dx f(x)",
      "integral of f(x)",
      "limit of f(x) as x -> 0",
      "plot f(x)",
      "grafica f(x)",
      "graph f(x)",
    ];
    for (const q of queries) {
      expect(solveFunctions(q, { definitions: defs }), q).toBeNull();
      expect(solveFunctions(q), q).toBeNull();
    }
  });

  it("does not treat unknown words as implicit multiplication", () => {
    const defs = makeDefs();
    for (const q of ["derivada de seno de x", "integral of cosine of x", "plot seno de x"]) {
      const r = solveFunctions(q, { definitions: defs });
      expect(r === null || !r.ok, q).toBe(true);
      if (r !== null && !r.ok) expect(JSON.stringify(r)).not.toContain("de*seno");
    }
  });

  it("still evaluates and differentiates defined functions", () => {
    const defs = makeDefs();
    const evalRes = solveFunctions("f(2)", { definitions: defs });
    expect(evalRes).not.toBeNull();
    if (!evalRes || !evalRes.ok) throw new Error("expected evaluation");
    expect(evalRes.result.en).toContain("sin(2)");

    const deriv = solveFunctions("f'(x)", { definitions: defs });
    expect(deriv).not.toBeNull();
    if (!deriv || !deriv.ok) throw new Error("expected derivative");
    expect(deriv.result.en).toContain("cos(x)");
    expect(deriv.result.en).toContain("2*x");
  });
});
