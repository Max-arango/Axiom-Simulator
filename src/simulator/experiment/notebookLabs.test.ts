import { describe, expect, it } from "vitest";
import { checkLabLink, hasSharePayload, labHref } from "./labLinks.ts";
import { LAB_PRESETS, findLabPreset, presetsForLab } from "./labPresets.ts";
import { deserialize, serialize, validate } from "./serialize.ts";
import { exportMarkdown, importMarkdown, importNotebookText } from "./notebookMarkdown.ts";
import { defaultLabCell, starterExperiment, useNotebook } from "./notebookStore.ts";
import { runAll } from "./engine.ts";
import { emptyExperiment, type Experiment, type LabCell } from "./types.ts";

function withLabs(): Experiment {
  const e = emptyExperiment("Labs notebook");
  e.cells = [
    { id: "m1", kind: "markdown", source: "# Notes\n\nWith $x^2$ math" },
    { id: "e1", kind: "expression", name: "f", source: "x^2" },
    { id: "a1", kind: "analysis", targetName: "f" },
    defaultLabCell("ternary", "ternary-min"),
    defaultLabCell("qutrit", "qutrit-generalized-bell"),
    defaultLabCell("cpu", "cpu-fibonacci"),
  ];
  return e;
}

describe("lab links", () => {
  it("normalizes fragments, bare payloads and absolute URLs to the lab path", () => {
    expect(checkLabLink("qutrit", "")).toEqual({ ok: true, href: "/qutrit" });
    expect(checkLabLink("qutrit", "#s=v1b.abc-_")).toEqual({ ok: true, href: "/qutrit#s=v1b.abc-_" });
    expect(checkLabLink("ternary", "v1b.abc")).toEqual({ ok: true, href: "/ternary#s=v1b.abc" });
    expect(checkLabLink("ternary", "/ternary/#s=v1b.abc")).toEqual({ ok: true, href: "/ternary#s=v1b.abc" });
    expect(checkLabLink("qutrit", "https://axiom-simulator.vercel.app/qutrit#s=v1b.zz")).toEqual({ ok: true, href: "/qutrit#s=v1b.zz" });
    expect(checkLabLink("cpu", "/cpu")).toEqual({ ok: true, href: "/cpu" });
  });

  it("rejects unsafe or cross-lab links", () => {
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.example/ternary", "/qutrit", "/ternary?x=1", "/ternary#other", "https://u:p@x.test/ternary"]) {
      expect(checkLabLink("ternary", bad).ok, bad).toBe(false);
    }
    expect(labHref("ternary", "javascript:alert(1)")).toBe("/ternary");
    expect(hasSharePayload("/ternary#s=v1b.a")).toBe(true);
    expect(hasSharePayload("/ternary")).toBe(false);
  });

  it("ships presets whose links validate for their own lab", () => {
    expect(presetsForLab("cpu")).toHaveLength(4);
    expect(presetsForLab("qutrit").length).toBeGreaterThanOrEqual(3);
    expect(presetsForLab("ternary").length).toBeGreaterThanOrEqual(1);
    for (const p of LAB_PRESETS) {
      expect(checkLabLink(p.lab, p.link).ok, p.id).toBe(true);
      if (p.lab !== "cpu") expect(p.link).toContain("#s=v1b.");
      else expect(p.source).toContain("HALT");
    }
    expect(findLabPreset("cpu-fibonacci")?.source).toContain("fib_loop");
  });
});

describe("lab cells serialization", () => {
  it("round-trips lab cells through JSON", () => {
    const e = withLabs();
    const r = deserialize(serialize(e));
    expect(r.ok).toBe(true);
    expect(r.experiment?.cells).toEqual(e.cells);
  });

  it("keeps loading legacy notebooks without lab cells", () => {
    const e = emptyExperiment("Legacy");
    e.cells = [{ id: "m", kind: "markdown", source: "hi" }];
    expect(deserialize(serialize(e)).ok).toBe(true);
  });

  it("rejects malformed lab cells", () => {
    const base = { id: "l", kind: "lab", lab: "ternary", title: "t", notes: "", link: "", source: "", qutrits: 0 };
    const mk = (patch: Record<string, unknown>) => {
      const e = emptyExperiment("x");
      const input: unknown = { ...e, cells: [{ ...base, ...patch }] };
      return validate(input);
    };
    expect(mk({}).ok).toBe(true);
    expect(mk({ lab: "quantum" }).ok).toBe(false);
    expect(mk({ link: "javascript:alert(1)" }).errors.some((m) => m.includes("link rejected"))).toBe(true);
    expect(mk({ link: "/qutrit" }).ok).toBe(false);
    expect(mk({ notes: 3 }).ok).toBe(false);
    expect(mk({ qutrits: 9 }).ok).toBe(false);
    expect(mk({ source: "x".repeat(8001) }).ok).toBe(false);
  });

  it("lab cells produce no engine output", () => {
    const e = withLabs();
    const out = runAll(e);
    for (const c of e.cells) if (c.kind === "lab") expect(out[c.id]).toEqual({ kind: "none" });
  });
});

describe("markdown export / import", () => {
  it("round-trips every cell kind including lab cells", () => {
    const e = withLabs();
    e.cells.push({ id: "p1", kind: "parameter", name: "a", value: 2, min: -5, max: 5, step: 0.5 });
    const md = exportMarkdown(e);
    expect(md).toContain("# Labs notebook");
    expect(md).toContain("```axiom-lab");
    expect(md).toContain("```asm");
    const r = importMarkdown(md);
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
    const strip = (cells: Experiment["cells"]) => cells.map(({ id: _id, ...rest }) => rest);
    expect(strip(r.experiment?.cells ?? [])).toEqual(strip(e.cells));
    expect(r.experiment?.metadata.title).toBe("Labs notebook");
  });

  it("imports plain Markdown as one text cell and detects JSON", () => {
    const r = importMarkdown("# Hello\n\nplain notes");
    expect(r.ok).toBe(true);
    expect(r.experiment?.cells).toHaveLength(1);
    const json = importNotebookText(serialize(withLabs()), deserialize);
    expect(json.ok).toBe(true);
    expect(json.experiment?.cells.filter((c) => c.kind === "lab")).toHaveLength(3);
  });

  it("rejects Markdown lab blocks with unsafe links", () => {
    const e = withLabs();
    const md = exportMarkdown(e).replace(/"link":"\/ternary#s=[^"]*"/, '"link":"javascript:alert(1)"');
    expect(importMarkdown(md).ok).toBe(false);
  });
});

describe("notebook store lab actions", () => {
  it("adds lab cells from presets, inserts at a position, and supports starter/clear", () => {
    const st = useNotebook.getState();
    st.load(emptyExperiment("t"));
    const id = st.addLabCell("cpu", "cpu-array-sum");
    st.addLabCell("qutrit", undefined, 0);
    let cells = useNotebook.getState().exp.cells;
    expect(cells).toHaveLength(2);
    expect(cells[0].kind === "lab" && cells[0].lab).toBe("qutrit");
    const cpu = cells.find((c): c is LabCell => c.id === id);
    expect(cpu?.source).toContain("sum_loop");
    useNotebook.getState().loadStarter();
    cells = useNotebook.getState().exp.cells;
    expect(cells.map((c) => c.kind)).toEqual(["markdown", "expression", "analysis"]);
    expect(starterExperiment().cells).toHaveLength(3);
    useNotebook.getState().clearAll();
    expect(useNotebook.getState().exp.cells).toHaveLength(0);
  });

  it("default lab cells for unknown presets fall back to blank lab cells", () => {
    const c = defaultLabCell("ternary", "nope");
    expect(c.link).toBe("");
    expect(c.lab).toBe("ternary");
  });
});
