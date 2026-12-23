"use client";

import { useMemo, useState } from "react";
import {
  QUTRIT_GATE_DOCS_LIST,
  getQutritGateDoc,
  type QutritGateDoc,
  type QutritGateId,
} from "./gate-docs";
import { QutritMathText, QutritTex } from "./qutrit-katex";

export type GateDocsCategory = "all" | QutritGateDoc["category"];
export type GateDocsLang = "en" | "es";

export const CATEGORY_ORDER: readonly GateDocsCategory[] = [
  "all",
  "basic",
  "swap",
  "rotation",
  "phase",
  "two",
];

export const CATEGORY_LABELS: Record<
  GateDocsCategory,
  { readonly en: string; readonly es: string }
> = {
  all: { en: "All", es: "Todas" },
  basic: { en: "Basic", es: "Básicas" },
  swap: { en: "Swap", es: "Intercambio" },
  rotation: { en: "Rotation", es: "Rotación" },
  phase: { en: "Phase", es: "Fase" },
  two: { en: "Two-Qutrit", es: "Dos qutrits" },
};

const COPY = {
  en: {
    title: "Gate documentation",
    lead: "Browse all 19 single- and two-qutrit gates: definitions, matrix, geometric intuition and worked examples.",
    searchLabel: "Search gates",
    searchPlaceholder: "Search by name, symbol or id…",
    categoryAria: "Filter gates by category",
    listAria: "Gate list",
    detailAria: "Gate details",
    empty: "No gates match this search.",
    matrix: "Matrix",
    effects: "Action on basis states",
    geometryTitle: "Geometric intuition",
    binaryTitle: "Binary analogy",
    exampleTitle: "Worked example",
    badgeCategory: "Category",
    badgeArity: "Arity",
    badgeOrder: "Order",
    badgeUnitary: "Unitary",
    badgeHermitian: "Hermitian",
    yes: "yes",
    no: "no",
    oneQubit: "1Q",
    twoQubit: "2Q",
  },
  es: {
    title: "Documentación de puertas",
    lead: "Explora las 19 puertas de uno y dos qutrits: definiciones, matriz, intuición geométrica y ejemplos resueltos.",
    searchLabel: "Buscar puertas",
    searchPlaceholder: "Buscar por nombre, símbolo o id…",
    categoryAria: "Filtrar puertas por categoría",
    listAria: "Lista de puertas",
    detailAria: "Detalles de la puerta",
    empty: "Ninguna puerta coincide con esta búsqueda.",
    matrix: "Matriz",
    effects: "Acción sobre estados base",
    geometryTitle: "Intuición geométrica",
    binaryTitle: "Analogía binaria",
    exampleTitle: "Ejemplo resuelto",
    badgeCategory: "Categoría",
    badgeArity: "Ariedad",
    badgeOrder: "Orden",
    badgeUnitary: "Unitaria",
    badgeHermitian: "Hermítica",
    yes: "sí",
    no: "no",
    oneQubit: "1Q",
    twoQubit: "2Q",
  },
} as const;

/** Case- and accent-insensitive search normalization. */
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function filterGateDocs(
  docs: readonly QutritGateDoc[],
  query: string,
  category: GateDocsCategory,
  lang: GateDocsLang,
): readonly QutritGateDoc[] {
  const needle = normalizeSearch(query);
  return docs.filter((doc) => {
    if (category !== "all" && doc.category !== category) return false;
    if (needle.length === 0) return true;
    const haystack = [
      doc.name.en,
      doc.name.es,
      doc.symbol,
      doc.id,
      doc.summary[lang],
    ]
      .map(normalizeSearch)
      .join(" ");
    return haystack.includes(needle);
  });
}

/** Build the pure selection handler used by gate-list buttons. */
export function buildGateSelectHandler(
  onSelectGate?: (id: QutritGateId) => void,
): (id: QutritGateId) => void {
  return (id: QutritGateId) => {
    onSelectGate?.(id);
  };
}

export interface GateDocsPanelProps {
  lang: "en" | "es";
  selectedGateId?: QutritGateId;
  onSelectGate?: (id: QutritGateId) => void;
  initialQuery?: string;
  initialCategory?: GateDocsCategory;
}

export function GateDocsPanel({
  lang,
  selectedGateId,
  onSelectGate,
  initialQuery = "",
  initialCategory = "all",
}: GateDocsPanelProps) {
  const [query, setQuery] = useState<string>(initialQuery);
  const [category, setCategory] = useState<GateDocsCategory>(initialCategory);
  const [internalSelected, setInternalSelected] = useState<QutritGateId | null>(null);
  const copy = COPY[lang];

  const filtered = useMemo(
    () => filterGateDocs(QUTRIT_GATE_DOCS_LIST, query, category, lang),
    [query, category, lang],
  );

  const activeId: QutritGateId | null = useMemo(() => {
    if (selectedGateId !== undefined) return selectedGateId;
    if (
      internalSelected !== null &&
      filtered.some((doc) => doc.id === internalSelected)
    ) {
      return internalSelected;
    }
    return filtered.length > 0 ? filtered[0].id : null;
  }, [selectedGateId, internalSelected, filtered]);

  const activeDoc: QutritGateDoc | null =
    activeId !== null && filtered.length > 0 ? getQutritGateDoc(activeId) : null;

  const handleSelect = useMemo(
    () => buildGateSelectHandler(onSelectGate),
    [onSelectGate],
  );

  const handleGateClick = (id: QutritGateId) => {
    setInternalSelected(id);
    handleSelect(id);
  };

  return (
    <section className="qutrit-panel" data-testid="gate-docs-panel">
      <header className="flex flex-col gap-1">
        <h2 className="qutrit-panel-title">{copy.title}</h2>
        <p className="qutrit-panel-lead">{copy.lead}</p>
      </header>

      <div className="qutrit-docs-layout">
        <div className="qutrit-panel-card flex flex-col gap-3" data-testid="gate-docs-list">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label={copy.categoryAria}
            data-testid="gate-docs-categories"
          >
            {CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                className="qutrit-pill"
                aria-pressed={category === cat}
                data-testid={`gate-docs-category-${cat}`}
                onClick={() => setCategory(cat)}
              >
                {CATEGORY_LABELS[cat][lang]}
              </button>
            ))}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-mono text-[10px] text-graphite">
              {copy.searchLabel}
            </span>
            <input
              type="search"
              className="qutrit-input"
              aria-label={copy.searchLabel}
              placeholder={copy.searchPlaceholder}
              value={query}
              data-testid="gate-docs-search"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          {filtered.length === 0 ? (
            <p
              className="font-mono text-[10px] text-graphite"
              role="status"
              data-testid="gate-docs-empty"
            >
              {copy.empty}
            </p>
          ) : (
            <div
              className="qutrit-docs-grid"
              role="group"
              aria-label={copy.listAria}
              data-testid="gate-docs-grid"
            >
              {filtered.map((doc) => {
                const active = doc.id === activeId;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    className="qutrit-pill flex items-center justify-between gap-2"
                    aria-pressed={active}
                    data-testid={`gate-docs-item-${doc.id}`}
                    onClick={() => handleGateClick(doc.id)}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-xs text-ink">{doc.symbol}</span>
                      <span className="truncate text-left text-[11px]">
                        {doc.name[lang]}
                      </span>
                    </span>
                    <span className="qutrit-badge shrink-0 font-mono text-[10px]">
                      {doc.arity === 2 ? copy.twoQubit : copy.oneQubit}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="qutrit-panel-card min-w-0" data-testid="gate-docs-detail">
          {activeDoc === null ? (
            <p
              className="qutrit-panel-lead"
              data-testid="gate-docs-detail-empty"
            >
              {copy.empty}
            </p>
          ) : (
            <article
              className="flex flex-col gap-4"
              aria-label={`${activeDoc.name[lang]} ${copy.detailAria}`}
            >
              <header className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className="font-display text-2xl text-vermilion-400"
                    data-testid="gate-docs-symbol"
                  >
                    {activeDoc.symbol}
                  </span>
                  <div className="flex flex-col">
                    <h3
                      className="font-display text-base text-ink"
                      data-testid="gate-docs-name"
                    >
                      {activeDoc.name[lang]}
                    </h3>
                    <span className="font-mono text-[10px] text-graphite">
                      {activeDoc.id}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span className="qutrit-badge" data-testid="gate-docs-badge-category">
                    {copy.badgeCategory}: {CATEGORY_LABELS[activeDoc.category][lang]}
                  </span>
                  <span className="qutrit-badge" data-testid="gate-docs-badge-arity">
                    {copy.badgeArity}:{" "}
                    {activeDoc.arity === 2 ? copy.twoQubit : copy.oneQubit}
                  </span>
                  <span
                    className="qutrit-badge"
                    data-testid="gate-docs-badge-order"
                  >
                    {copy.badgeOrder}: {activeDoc.properties.order}
                  </span>
                  <span
                    className="qutrit-badge"
                    data-tone={activeDoc.properties.unitary ? "ok" : "warn"}
                    data-testid="gate-docs-badge-unitary"
                  >
                    {copy.badgeUnitary}:{" "}
                    {activeDoc.properties.unitary ? copy.yes : copy.no}
                  </span>
                  <span
                    className="qutrit-badge"
                    data-tone={activeDoc.properties.hermitian ? "ok" : "warn"}
                    data-testid="gate-docs-badge-hermitian"
                  >
                    {copy.badgeHermitian}:{" "}
                    {activeDoc.properties.hermitian ? copy.yes : copy.no}
                  </span>
                </div>
              </header>

              <p
                className="text-sm leading-relaxed text-ink"
                data-testid="gate-docs-summary"
              >
                <QutritMathText text={activeDoc.summary[lang]} />
              </p>

              <section className="qutrit-panel-card bg-void/40 flex flex-col gap-2">
                <h4 className="qutrit-panel-title">{copy.matrix}</h4>
                <div data-testid="gate-docs-matrix">
                  <QutritTex tex={activeDoc.matrixTex} display />
                </div>
              </section>

              <section className="flex flex-col gap-2">
                <h4 className="qutrit-panel-title">{copy.effects}</h4>
                <ul className="flex flex-col gap-1.5">
                  {activeDoc.effects[lang].map((effect, index) => (
                    <li
                      key={index}
                      className="text-xs text-ink"
                      data-testid="gate-docs-effect"
                    >
                      <QutritMathText text={effect} />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="flex flex-col gap-2">
                <h4 className="qutrit-panel-title">{copy.geometryTitle}</h4>
                <p
                  className="text-xs leading-relaxed text-graphite"
                  data-testid="gate-docs-geometry"
                >
                  <QutritMathText text={activeDoc.geometry[lang]} />
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h4 className="qutrit-panel-title">{copy.binaryTitle}</h4>
                <p
                  className="text-xs leading-relaxed text-graphite"
                  data-testid="gate-docs-binary"
                >
                  <QutritMathText text={activeDoc.properties.binaryAnalogy[lang]} />
                </p>
              </section>

              <section className="flex flex-col gap-2">
                <h4 className="qutrit-panel-title">{copy.exampleTitle}</h4>
                <p
                  className="text-xs leading-relaxed text-ink"
                  data-testid="gate-docs-example"
                >
                  <QutritMathText text={activeDoc.example[lang]} />
                </p>
              </section>
            </article>
          )}
        </div>
      </div>
    </section>
  );
}
