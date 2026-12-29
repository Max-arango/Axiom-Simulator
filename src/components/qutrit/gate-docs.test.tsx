import { describe, expect, it } from "vitest";
import {
  QUTRIT_GATE_DOCS,
  QUTRIT_GATE_DOCS_LIST,
  QUTRIT_GATE_IDS,
  getQutritGateDoc,
  type QutritGateDoc,
} from "./gate-docs";
import { splitMathSegments } from "./qutrit-katex";

const EXPECTED_IDS = [
  "I3",
  "X3",
  "X3_DAG",
  "Z3",
  "Z3_DAG",
  "H3",
  "H3_DAG",
  "SWAP01",
  "SWAP12",
  "SWAP02",
  "R01",
  "R12",
  "R02",
  "P1",
  "P2",
  "CSUM",
  "CSUM_DAG",
  "CZ3",
  "SWAP3",
] as const;

function assertLocalized(text: { en: string; es: string }, label: string): void {
  expect(typeof text.en, `${label}.en`).toBe("string");
  expect(typeof text.es, `${label}.es`).toBe("string");
  expect(text.en.trim().length, `${label}.en`).toBeGreaterThan(0);
  expect(text.es.trim().length, `${label}.es`).toBeGreaterThan(0);
}

describe("qutrit gate documentation", () => {
  it("documents all 19 gate ids exactly once in a stable order", () => {
    expect(QUTRIT_GATE_IDS).toEqual([...EXPECTED_IDS]);
    expect(QUTRIT_GATE_DOCS_LIST).toHaveLength(19);
    expect(Object.keys(QUTRIT_GATE_DOCS)).toHaveLength(19);
    expect(new Set(QUTRIT_GATE_IDS).size).toBe(19);
    expect(new Set(QUTRIT_GATE_DOCS_LIST.map((doc) => doc.symbol)).size).toBe(19);
    for (const id of EXPECTED_IDS) {
      expect(getQutritGateDoc(id).id).toBe(id);
      expect(QUTRIT_GATE_DOCS[id].id).toBe(id);
    }
    expect(QUTRIT_GATE_DOCS_LIST).toEqual(EXPECTED_IDS.map((id) => QUTRIT_GATE_DOCS[id]));
  });

  it("provides complete bilingual content, examples and matrices for every gate", () => {
    for (const id of EXPECTED_IDS) {
      const doc: QutritGateDoc = QUTRIT_GATE_DOCS[id];
      expect(doc.id).toBe(id);
      expect(doc.symbol.trim().length).toBeGreaterThan(0);
      expect(["basic", "swap", "rotation", "phase", "two"]).toContain(doc.category);
      assertLocalized(doc.name, `${id}.name`);
      assertLocalized(doc.shortTooltip, `${id}.shortTooltip`);
      assertLocalized(doc.geometry, `${id}.geometry`);
      assertLocalized(doc.summary, `${id}.summary`);
      assertLocalized(doc.example, `${id}.example`);
      assertLocalized(doc.properties.binaryAnalogy, `${id}.properties.binaryAnalogy`);
      expect(doc.matrixTex).toContain("\\begin{pmatrix}");
      expect(doc.matrixTex.endsWith("\\end{pmatrix}")).toBe(true);
      expect(doc.matrixTex).toContain("&");
      expect(doc.effects.en.length).toBeGreaterThanOrEqual(2);
      expect(doc.effects.es.length).toBeGreaterThanOrEqual(2);
      expect(doc.effects.en).toEqual(doc.effects.es);
      for (const effect of doc.effects.en) {
        expect(effect.trim().length).toBeGreaterThan(0);
        expect(effect).toContain("$");
      }
      expect(typeof doc.properties.order).toBe("string");
      expect(doc.properties.order.trim().length).toBeGreaterThan(0);
      expect(doc.properties.unitary).toBe(true);
      expect(typeof doc.properties.hermitian).toBe("boolean");
    }
  });

  it("sets arity, parametrization and key gate properties correctly", () => {
    const twoQutrit = new Set(["CSUM", "CSUM_DAG", "CZ3", "SWAP3"]);
    const rotations = new Set(["R01", "R12", "R02", "P1", "P2"]);
    for (const id of EXPECTED_IDS) {
      const doc = QUTRIT_GATE_DOCS[id];
      expect(doc.arity).toBe(twoQutrit.has(id) ? 2 : 1);
      expect(doc.parametric).toBe(rotations.has(id));
    }

    expect(QUTRIT_GATE_DOCS.X3.effects.en[0]).toBe("$X_3|0\\rangle = |1\\rangle$");
    expect(QUTRIT_GATE_DOCS.X3.effects.en[2]).toBe("$X_3|2\\rangle = |0\\rangle$");
    expect(QUTRIT_GATE_DOCS.H3.effects.en[0]).toContain("H_3|0\\rangle");
    expect(QUTRIT_GATE_DOCS.H3.matrixTex).toContain("\\omega");
    expect(QUTRIT_GATE_DOCS.CSUM.matrixTex).toContain(
      "0&0&0&0&0&1&0&0&0",
    );
    expect(QUTRIT_GATE_DOCS.CSUM_DAG.matrixTex).toContain(
      "0&0&0&0&1&0&0&0&0",
    );
    expect(QUTRIT_GATE_DOCS.CZ3.matrixTex).toContain("\\omega^2");
    expect(QUTRIT_GATE_DOCS.SWAP3.matrixTex).toContain("&");
    expect(QUTRIT_GATE_DOCS.SWAP3.effects.en[1]).toBe(
      "$\\mathrm{SWAP}_3|0,2\\rangle = |2,0\\rangle$",
    );

    expect(QUTRIT_GATE_DOCS.I3.properties.hermitian).toBe(true);
    expect(QUTRIT_GATE_DOCS.X3.properties.hermitian).toBe(false);
    expect(QUTRIT_GATE_DOCS.Z3.properties.hermitian).toBe(false);
    expect(QUTRIT_GATE_DOCS.H3.properties.hermitian).toBe(false);
    expect(QUTRIT_GATE_DOCS.CSUM.properties.hermitian).toBe(false);
    expect(QUTRIT_GATE_DOCS.SWAP3.properties.hermitian).toBe(true);
    expect(QUTRIT_GATE_DOCS.X3.properties.order).toBe("3");
    expect(QUTRIT_GATE_DOCS.CSUM.properties.order).toBe("3");
    expect(QUTRIT_GATE_DOCS.SWAP3.properties.order).toBe("2");
    expect(QUTRIT_GATE_DOCS.R01.properties.order).toContain("θ");
    expect(QUTRIT_GATE_DOCS.P1.properties.order).toContain("φ");
  });

  it("keeps English and Spanish prose localized for representative gates", () => {
    for (const id of ["X3", "H3", "CSUM"] as const) {
      const doc = QUTRIT_GATE_DOCS[id];
      expect(doc.name.en).not.toBe(doc.name.es);
      expect(doc.shortTooltip.en).not.toBe(doc.shortTooltip.es);
      expect(doc.summary.en).not.toBe(doc.summary.es);
      expect(doc.geometry.en).not.toBe(doc.geometry.es);
    }
    for (const id of EXPECTED_IDS) {
      const doc = QUTRIT_GATE_DOCS[id];
      expect(doc.properties.binaryAnalogy.en).not.toHaveLength(0);
      expect(doc.properties.binaryAnalogy.es).not.toHaveLength(0);
    }
  });

  it("describes H3 squared as SWAP12 without an X3-inverse claim", () => {
    const h3 = QUTRIT_GATE_DOCS.H3;
    expect(h3.example.en).toContain("H3^2 = SWAP12");
    expect(h3.example.es).toContain("H3^2 = SWAP12");
    expect(h3.example.en.toLowerCase()).not.toContain("x3-inverse");
    expect(h3.example.en.toLowerCase()).not.toContain("x3 inverse");
    expect(h3.example.es.toLowerCase()).not.toContain("x3 inverso");
  });
});

describe("qutrit docs math rendering (QA P2)", () => {
  it("wraps the second H3† example expression in math delimiters", () => {
    for (const lang of ["en", "es"] as const) {
      const text = QUTRIT_GATE_DOCS.H3_DAG.example[lang];
      expect((text.match(/\$/g) ?? []).length).toBe(4);
      const segments = splitMathSegments(text);
      expect(segments.filter((s) => s.kind === "math")).toHaveLength(2);
      expect(segments.some((s) => s.kind === "text" && s.value.includes("$"))).toBe(false);
      expect(segments.some((s) => s.kind === "text" && s.value.includes("\\tfrac"))).toBe(false);
    }
  });

  it("leaves no raw TeX superscripts in summaries or geometry", () => {
    for (const id of QUTRIT_GATE_IDS) {
      const doc = QUTRIT_GATE_DOCS[id];
      for (const lang of ["en", "es"] as const) {
        for (const text of [doc.summary[lang], doc.geometry[lang]]) {
          for (const segment of splitMathSegments(text)) {
            if (segment.kind === "text") expect(segment.value, `${id}.${lang}`).not.toContain("^{");
          }
        }
      }
    }
  });

  it("renders every gate doc formula through KaTeX without errors or control characters", async () => {
    const katex = (await import("katex")).default;
    const control = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;
    for (const id of QUTRIT_GATE_IDS) {
      const doc = QUTRIT_GATE_DOCS[id];
      expect(() => katex.renderToString(doc.matrixTex, { throwOnError: true, displayMode: true }), id).not.toThrow();
      for (const lang of ["en", "es"] as const) {
        const texts = [
          doc.summary[lang],
          doc.example[lang],
          doc.geometry[lang],
          doc.shortTooltip[lang],
          doc.properties.binaryAnalogy[lang],
          ...doc.effects[lang],
        ];
        for (const text of texts) {
          expect(control.test(text), id + "." + lang + " control char").toBe(false);
          for (const segment of splitMathSegments(text)) {
            if (segment.kind !== "math") continue;
            expect(
              () => katex.renderToString(segment.value, { throwOnError: true }),
              id + "." + lang + ": " + segment.value,
            ).not.toThrow();
          }
        }
        expect(doc.shortTooltip[lang], id).not.toContain("^{");
      }
    }
    expect(QUTRIT_GATE_DOCS.P1.summary.en).toContain("\\varphi");
  });
});
