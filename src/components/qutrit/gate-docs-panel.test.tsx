import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import {
  QUTRIT_GATE_DOCS_LIST,
  QUTRIT_GATE_IDS,
  type QutritGateId,
} from "./gate-docs";
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  GateDocsPanel,
  buildGateSelectHandler,
  filterGateDocs,
  normalizeSearch,
  type GateDocsCategory,
} from "./gate-docs-panel";

const PANEL_SOURCE = readFileSync(
  new URL("./gate-docs-panel.tsx", import.meta.url),
  "utf8",
);

function idsFor(
  query: string,
  category: GateDocsCategory,
  lang: "en" | "es",
): QutritGateId[] {
  return filterGateDocs(QUTRIT_GATE_DOCS_LIST, query, category, lang).map(
    (doc) => doc.id,
  );
}

describe("gate-docs-panel pure helpers", () => {
  it("normalizes case, accents and whitespace", () => {
    expect(normalizeSearch("  Rotación  ")).toBe("rotacion");
    expect(normalizeSearch("HADAMARD")).toBe("hadamard");
    expect(normalizeSearch("  Two   Qutrit ")).toBe("two qutrit");
  });

  it("filters by search across name (en/es), symbol, id and localized summary", () => {
    expect(idsFor("swap", "all", "en")).toEqual(
      expect.arrayContaining(["SWAP01", "SWAP12", "SWAP02", "SWAP3"]),
    );
    expect(idsFor("fourier", "all", "en")).toEqual(["H3", "H3_DAG"]);
    expect(idsFor("h₃†", "all", "en")).toEqual(["H3_DAG"]);
    expect(idsFor("⊕₃", "all", "en")).toEqual(["CSUM"]);
    expect(idsFor("×", "all", "en")).toEqual(["SWAP3"]);
    expect(idsFor("rotacion", "all", "es")).toEqual(
      expect.arrayContaining(["R01", "R12", "R02"]),
    );
    expect(idsFor("IDENTITY", "all", "en")).toContain("I3");
    expect(idsFor("suma modular", "all", "es")).toEqual(
      expect.arrayContaining(["CSUM", "CSUM_DAG"]),
    );
  });

  it("filters by category and category counts sum to 19", () => {
    expect(CATEGORY_ORDER).toEqual([
      "all",
      "basic",
      "swap",
      "rotation",
      "phase",
      "two",
    ]);
    const counts = CATEGORY_ORDER.map(
      (category) => idsFor("", category, "en").length,
    );
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(19 + 19);
    expect(counts[0]).toBe(19);
    expect(counts.slice(1).reduce((sum, count) => sum + count, 0)).toBe(19);
    const nonAll = CATEGORY_ORDER.filter(
      (category) => category !== "all",
    ).map((category) => idsFor("", category, "en").length);
    expect(nonAll.reduce((sum, count) => sum + count, 0)).toBe(19);
    expect(idsFor("", "two", "en")).toEqual([
      "CSUM",
      "CSUM_DAG",
      "CZ3",
      "SWAP3",
    ]);
    expect(idsFor("", "phase", "en")).toEqual(["P1", "P2"]);
  });

  it("provides bilingual category labels", () => {
    expect(CATEGORY_LABELS.all.en).toBe("All");
    expect(CATEGORY_LABELS.all.es).toBe("Todas");
    expect(CATEGORY_LABELS.two.en).toBe("Two-Qutrit");
    expect(CATEGORY_LABELS.two.es).toBe("Dos qutrits");
    for (const category of CATEGORY_ORDER) {
      expect(CATEGORY_LABELS[category].en.trim().length).toBeGreaterThan(0);
      expect(CATEGORY_LABELS[category].es.trim().length).toBeGreaterThan(0);
      expect(CATEGORY_LABELS[category].en).not.toBe(CATEGORY_LABELS[category].es);
    }
  });

  it("builds a select handler that forwards the selected gate id", () => {
    const onSelect = vi.fn<(id: QutritGateId) => void>();
    const handler = buildGateSelectHandler(onSelect);
    handler("X3");
    handler("CSUM");
    expect(onSelect).toHaveBeenNthCalledWith(1, "X3");
    expect(onSelect).toHaveBeenNthCalledWith(2, "CSUM");

    const safe = buildGateSelectHandler();
    expect(() => safe("I3")).not.toThrow();
  });
});

describe("gate-docs-panel SSR rendering", () => {
  it("renders all 19 gates as selectable list buttons", () => {
    const html = renderToString(<GateDocsPanel lang="en" />);
    for (const id of QUTRIT_GATE_IDS) {
      expect(html, `missing list item ${id}`).toContain(
        `data-testid="gate-docs-item-${id}"`,
      );
    }
    expect(html).toContain('data-testid="gate-docs-search"');
    const defaultPressed =
      /data-testid="gate-docs-item-([A-Z0-9_]+)"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-testid="gate-docs-item-([A-Z0-9_]+)"/.exec(
        html,
      );
    expect(defaultPressed).not.toBeNull();
    expect(html).toContain("katex");
  });

  it("renders every gate detail in en and es with KaTeX markup", () => {
    for (const lang of ["en", "es"] as const) {
      for (const id of QUTRIT_GATE_IDS) {
        const html = renderToString(
          <GateDocsPanel lang={lang} selectedGateId={id} />,
        );
        expect(html, `${lang}/${id}`).toContain("katex");
        expect(html, `${lang}/${id}`).toContain("qutrit-katex-block");
        expect(html, `${lang}/${id}`).toContain('data-testid="gate-docs-geometry"');
        expect(html, `${lang}/${id}`).toContain('data-testid="gate-docs-example"');
        const escapedSymbol = html.includes(
          `data-testid="gate-docs-item-${id}"`,
        );
        expect(escapedSymbol, `${lang}/${id} item`).toBe(true);
      }
    }
  });

  it("marks the selected gate with aria-pressed=true", () => {
    const html = renderToString(
      <GateDocsPanel lang="en" selectedGateId="CSUM" />,
    );
    expect(html).toMatch(
      /data-testid="gate-docs-item-CSUM"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-testid="gate-docs-item-CSUM"/,
    );
    expect(html).toMatch(
      /data-testid="gate-docs-item-I3"[^>]*aria-pressed="false"|aria-pressed="false"[^>]*data-testid="gate-docs-item-I3"/,
    );
  });

  it("renders different English and Spanish copy", () => {
    const en = renderToString(
      <GateDocsPanel lang="en" selectedGateId="CSUM" />,
    );
    const es = renderToString(
      <GateDocsPanel lang="es" selectedGateId="CSUM" />,
    );
    expect(en).not.toBe(es);
    expect(en).toContain("Controlled modular sum");
    expect(es).toContain("Suma modular controlada");
    expect(en).toContain("Geometric intuition");
    expect(es).toContain("Intuición geométrica");
    expect(en).not.toContain("Todas");
    expect(es).toContain("Todas");
  });

  it("respects initialQuery, initialCategory and shows the empty message", () => {
    const html = renderToString(
      <GateDocsPanel lang="en" initialQuery="swap" initialCategory="swap" />,
    );
    expect(html).toContain('data-testid="gate-docs-item-SWAP01"');
    expect(html).toContain('data-testid="gate-docs-item-SWAP12"');
    expect(html).toContain('data-testid="gate-docs-item-SWAP02"');
    expect(html).not.toContain('data-testid="gate-docs-item-SWAP3"');
    expect(html).not.toContain('data-testid="gate-docs-item-I3"');
    expect(html).toContain('value="swap"');
    expect(html).toMatch(
      /data-testid="gate-docs-category-swap"[^>]*aria-pressed="true"|aria-pressed="true"[^>]*data-testid="gate-docs-category-swap"/,
    );

    const empty = renderToString(
      <GateDocsPanel lang="es" initialQuery="zzzz-no-such-gate" />,
    );
    expect(empty).toContain('data-testid="gate-docs-empty"');
    expect(empty).toContain("Ninguna puerta coincide");
    expect(empty).not.toContain('data-testid="gate-docs-item-');
    expect(empty).toContain('data-testid="gate-docs-detail-empty"');

    const phase = renderToString(
      <GateDocsPanel lang="en" initialCategory="phase" />,
    );
    expect(phase).toContain('data-testid="gate-docs-item-P1"');
    expect(phase).toContain('data-testid="gate-docs-item-P2"');
    expect(phase).not.toContain('data-testid="gate-docs-item-X3"');
  });
});

describe("gate-docs-panel ADR-008 isolation", () => {
  it("has no forbidden imports, zod, or any escapes", () => {
    expect(PANEL_SOURCE).not.toMatch(
      /from ["'][^"']*(cpu|ternary|simulator)/,
    );
    expect(PANEL_SOURCE.toLowerCase()).not.toContain("zod");
    expect(PANEL_SOURCE).not.toContain(": any");
    expect(PANEL_SOURCE).not.toContain("as any");
    expect(PANEL_SOURCE).not.toContain("@ts-ignore");
    expect(PANEL_SOURCE).not.toContain("@ts-expect-error");
    expect(PANEL_SOURCE).not.toContain("eslint-disable");
    expect(PANEL_SOURCE).not.toContain(".skip");
    expect(PANEL_SOURCE).not.toContain(".only");
    expect(PANEL_SOURCE.split("\n")[0]).toBe('"use client";');
  });
});
