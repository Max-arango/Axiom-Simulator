// Shipped milestones only. Dates, SHAs, and the package version were read from
// git history at those commits (author date, package.json "version"). Nothing
// in this file is a planned release.

export type ChangelogLang = "en" | "es";

export type ChangelogCopy = { readonly en: string; readonly es: string };

export const CHANGELOG_CATEGORIES = ["added", "fixed", "verified"] as const;

export type ChangelogCategory = (typeof CHANGELOG_CATEGORIES)[number];

export interface ChangelogItem {
  readonly id: string;
  readonly category: ChangelogCategory;
  readonly title: ChangelogCopy;
  readonly detail: ChangelogCopy;
  /** Short SHAs cited in `detail`. Each one is a real commit. */
  readonly commits: readonly string[];
}

export interface ChangelogRelease {
  readonly id: string;
  readonly milestone: string;
  readonly title: ChangelogCopy;
  readonly summary: ChangelogCopy;
  /** Author-date calendar day of `commit` (the commit's own timezone). */
  readonly date: string;
  /** Author instant in UTC, used only to order cards. */
  readonly committedAt: string;
  /** Anchor commit, 7 hex characters. */
  readonly commit: string;
  readonly commitFull: string;
  /** package.json version at the anchor commit. It did not change across P0 or P1. */
  readonly packageVersion: "0.2.1";
  readonly items: readonly ChangelogItem[];
}

export const CHANGELOG_REPOSITORY = "https://github.com/Max-arango/Axiom-Simulator";

export const CHANGELOG_UI = {
  title: { en: "Changelog", es: "Registro de cambios" },
  eyebrow: { en: "Shipped milestones", es: "Hitos publicados" },
  intro: {
    en: "What AXIOM has actually shipped. Each card is a git milestone: the date is the anchor commit's author date, and the package version at every one of these commits is 0.2.1. No tags were created, and nothing listed here is unreleased.",
    es: "Lo que AXIOM ha publicado de verdad. Cada tarjeta es un hito de git: la fecha es la fecha de autor del commit ancla, y la versión del paquete en todos estos commits es 0.2.1. No hay tags, y nada de esta lista está sin publicar.",
  },
  searchLabel: { en: "Search milestones", es: "Buscar hitos" },
  searchPlaceholder: { en: "Search commits, workspaces, or fixes", es: "Busca commits, espacios o correcciones" },
  filtersLabel: { en: "Filter by category", es: "Filtrar por categoría" },
  categories: {
    all: { en: "All", es: "Todo" },
    added: { en: "Added", es: "Añadido" },
    fixed: { en: "Fixed", es: "Corregido" },
    verified: { en: "Verified", es: "Verificado" },
  },
  empty: {
    en: "No entries match that filter.",
    es: "Ninguna entrada coincide con ese filtro.",
  },
  viewCommit: { en: "View commit", es: "Ver commit" },
  packageLabel: { en: "package", es: "paquete" },
} as const satisfies Record<string, ChangelogCopy | Record<string, ChangelogCopy>>;

const copy = (en: string, es: string): ChangelogCopy => ({ en, es });

export const CHANGELOG_RELEASES: readonly ChangelogRelease[] = [
  {
    id: "qutrit-lab-p4-2",
    milestone: "Qutrit Lab Phase P4.2",
    title: copy("Phase P4.2 — Noisy simulation, density matrices, and Research workbench", "Fase P4.2 — Simulación con ruido, matrices de densidad y banco de trabajo de investigación"),
    summary: copy(
      "Pull request #32 merged onto main as b2c213b on 2026-12-19. It introduces 1- and 2-qutrit density-matrix simulation, Kraus noise channels (depolarizing, dephasing, amplitude damping), fidelity vs ideal metrics, and the Research tab for seeded noise sweeps with SVG charts and canonical digests. Package version 0.2.1.",
      "El pull request #32 se fusionó en main como b2c213b el 2026-12-19. Introduce simulación con matrices de densidad de 1 y 2 qutrits, canales de ruido de Kraus (despolarización, desfase, amortiguamiento de amplitud), métricas de fidelidad frente al caso ideal y la pestaña Research para barridos de ruido con semilla, gráficos SVG y digests canónicos. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-19",
    committedAt: "2026-12-19T08:38:05.000Z",
    commit: "b2c213b",
    commitFull: "b2c213b0e9527706aadf84aa80fe51a2278197a4",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-density-engine",
        category: "added",
        title: copy("Density-matrix engine and Kraus noise channels", "Motor de matrices de densidad y canales de ruido de Kraus"),
        detail: copy(
          "src/lib/qutrit/density.ts and noise.ts provide 1/2-qutrit density matrix evolution, purity, and Kraus channels for depolarizing, dephasing, and amplitude damping noise. Merged as b2c213b (PR #32).",
          "src/lib/qutrit/density.ts y noise.ts proporcionan evolución de matrices de densidad de 1/2 qutrits, pureza y canales de Kraus para ruido de despolarización, desfase y amortiguamiento de amplitud. Fusionado como b2c213b (PR #32).",
        ),
        commits: ["b2c213b"],
      },
      {
        id: "qutrit-noisy-sim",
        category: "added",
        title: copy("Noisy circuit simulation and fidelity", "Simulación de circuitos con ruido y fidelidad"),
        detail: copy(
          "src/lib/qutrit/noisy-circuit.ts and fidelity.ts compute the noisy density-matrix evolution and the fidelity of the noisy density matrix against the ideal statevector. Merged as b2c213b (PR #32).",
          "src/lib/qutrit/noisy-circuit.ts y fidelity.ts calculan la evolución de la matriz de densidad con ruido y la fidelidad de ese estado frente al vector de estado ideal. Fusionado como b2c213b (PR #32).",
        ),
        commits: ["b2c213b"],
      },
      {
        id: "qutrit-research-tab",
        category: "added",
        title: copy("Research tab with noise sweeps and SVG charts", "Pestaña Research con barridos de ruido y gráficos SVG"),
        detail: copy(
          "src/components/qutrit/research-panel.tsx adds the Research tab for deterministic seeded noise sweeps, featuring an SVG chart, a canonical digest, and JSON export, plus noise controls in the workbench. Merged as b2c213b (PR #32).",
          "src/components/qutrit/research-panel.tsx añade la pestaña Research para barridos de ruido deterministas con semilla, con un gráfico SVG, un digest canónico y exportación JSON, además de controles de ruido en el banco de trabajo. Fusionado como b2c213b (PR #32).",
        ),
        commits: ["b2c213b"],
      },
    ],
  },
  {
    id: "qutrit-lab-p4-1",
    milestone: "Qutrit Lab Phase P4.1",
    title: copy("Phase P4.1 — Projective measurement, shot sampling, and circuit persistence", "Fase P4.1 — Medición proyectiva, muestreo de disparos y persistencia de circuitos"),
    summary: copy(
      "Pull request #31 merged onto main as f8304dd on 2026-12-13. It adds full-register projective measurement with state collapse, seeded shot sampling, initial state selection, circuit step reordering, and JSON/localStorage persistence. Package version 0.2.1.",
      "El pull request #31 se fusionó en main como f8304dd el 2026-12-13. Añade medición proyectiva de registro completo con colapso de estado, muestreo de disparos con semilla, selección de estado inicial, reordenamiento de pasos del circuito y persistencia en JSON y localStorage. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-13",
    committedAt: "2026-12-13T21:02:45.000Z",
    commit: "f8304dd",
    commitFull: "f8304dd0be09a588234b055168cdb113bfb5d4c2",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-measurement",
        category: "added",
        title: copy("Full-register measurement and shot sampling", "Medición de registro completo y muestreo de disparos"),
        detail: copy(
          "src/lib/qutrit/measurement.ts implements projective measurement in the computational basis (1/2 qutrits) with state collapse and seeded shot sampling via mulberry32. Merged as f8304dd (PR #31).",
          "src/lib/qutrit/measurement.ts implementa la medición proyectiva en la base computacional (1/2 qutrits) con colapso de estado y muestreo de disparos con semilla mediante mulberry32. Fusionado como f8304dd (PR #31).",
        ),
        commits: ["f8304dd"],
      },
      {
        id: "qutrit-persistence",
        category: "added",
        title: copy("Circuit persistence and initial state selector", "Persistencia de circuitos y selector de estado inicial"),
        detail: copy(
          "src/lib/qutrit/serialization.ts and qutrit-lab.tsx add JSON import/export, axiom.qutrit. localStorage persistence, and an initial state selector. Merged as f8304dd (PR #31).",
          "src/lib/qutrit/serialization.ts y qutrit-lab.tsx añaden importación/exportación JSON, persistencia en localStorage axiom.qutrit. y un selector de estado inicial. Fusionado como f8304dd (PR #31).",
        ),
        commits: ["f8304dd"],
      },
      {
        id: "qutrit-ux-reorder",
        category: "fixed",
        title: copy("Step reordering and register-wide measurement fix", "Reordenamiento de pasos y corrección de la medición de registro completo"),
        detail: copy(
          "The circuit builder adds step reordering and insertion, and a review fix makes measurement in 2-qutrit mode cover the whole register instead of only the first qutrit. Merged as f8304dd (PR #31).",
          "El constructor de circuitos añade el reordenamiento e inserción de pasos, y una corrección de revisión hace que la medición en modo de 2 qutrits abarque el registro completo en lugar de solo el primer qutrit. Fusionado como f8304dd (PR #31).",
        ),
        commits: ["f8304dd"],
      },
    ],
  },
  {
    id: "qutrit-lab-p4",
    milestone: "Qutrit Lab Phase P4",
    title: copy("Phase P4 — Independent Qutrit Lab engine, workbench UI, and /simulator index", "Fase P4 — Qutrit Lab independiente: motor, interfaz de banco de trabajo e índice en /simulator"),
    summary: copy(
      "Pull request #29 merged onto main as 81cdfa0 on 2026-12-12. It introduces Phase P4, an independent Qutrit Lab with a C^3/C^9 quantum simulation engine (ADR-008 isolated from ternary code), a rich workbench UI at /qutrit, lab indexer integration, and 30 engine tests. Package version 0.2.1.",
      "El pull request #29 se fusionó en main como 81cdfa0 el 2026-12-12. Introduce la Fase P4, un Qutrit Lab independiente con motor de simulación cuántica C^3/C^9 (aislado del código ternario según ADR-008), una rica interfaz de banco de trabajo en /qutrit, integración en el indexador de laboratorios y 30 pruebas del motor. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-12",
    committedAt: "2026-12-12T13:41:34.000Z",
    commit: "81cdfa0",
    commitFull: "81cdfa0063c25dc0a618a9041466947d1b0fc423",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-engine-adr008",
        category: "added",
        title: copy("Independent qutrit simulation engine (ADR-008)", "Motor de simulación de qutrits independiente (ADR-008)"),
        detail: copy(
          "src/lib/qutrit/ provides complex arithmetic, C^3/C^9 statevectors, density matrices, purity, von Neumann entropy, 8D Gell-Mann Bloch vectors, exact unitary single/two-qutrit gates, mulberry32 seeded shot sampler, and 4 presets with zero imports from ternary code (ADR-008). Merged as 81cdfa0 (PR #29).",
          "src/lib/qutrit/ proporciona aritmética compleja, vectores de estado C^3/C^9, matrices de densidad, pureza, entropía de von Neumann, vectores de Bloch Gell-Mann 8D, compuertas unitarias exactas de uno y dos qutrits, muestreador de disparos con semilla mulberry32 y 4 preajustes sin importaciones del código ternario (ADR-008). Fusionado como 81cdfa0 (PR #29).",
        ),
        commits: ["81cdfa0"],
      },
      {
        id: "qutrit-workbench-ui",
        category: "added",
        title: copy("Qutrit Lab workbench UI and /simulator integration", "Interfaz de banco de trabajo de Qutrit Lab e integración en /simulator"),
        detail: copy(
          "src/app/qutrit/ and src/components/qutrit/ add the Qutrit Lab workbench (metrics bar, 1/2-qutrit mode, presets, circuit builder, statevector, density heatmaps, Gell-Mann panels, step scrubber, keyboard shortcuts), registered in /simulator, search, header, landing labs index and sitemap. Merged as 81cdfa0 (PR #29).",
          "src/app/qutrit/ y src/components/qutrit/ añaden el banco de trabajo de Qutrit Lab (barra de métricas, modo 1/2-qutrit, preajustes, constructor de circuitos, vector de estado, mapas de calor de densidad, paneles Gell-Mann, depurador de pasos, atajos de teclado), registrado en /simulator, búsqueda, cabecera, índice de laboratorios de la landing y sitemap. Fusionado como 81cdfa0 (PR #29).",
        ),
        commits: ["81cdfa0"],
      },
      {
        id: "qutrit-verified",
        category: "verified",
        title: copy("Qutrit engine tests and ADR-008 boundary verification", "Pruebas del motor de qutrits y verificación de frontera ADR-008"),
        detail: copy(
          "Verified with 30 qutrit engine unit tests (src/lib/qutrit/qutrit.test.ts), component tests, and ADR-008 boundary checks. Merged as 81cdfa0 (PR #29).",
          "Verificado con 30 pruebas unitarias del motor de qutrits (src/lib/qutrit/qutrit.test.ts), pruebas de componentes y comprobaciones de frontera ADR-008. Fusionado como 81cdfa0 (PR #29).",
        ),
        commits: ["81cdfa0"],
      },
    ],
  },
  {
    id: "ternary-shortcuts-e2e",
    milestone: "Ternary Lab · keyboard shortcuts & E2E",
    title: copy("Ternary Lab keyboard shortcuts and Playwright E2E suite", "Atajos de teclado de Ternary Lab y suite E2E de Playwright"),
    summary: copy(
      "Pull request #28 merged onto main as 1b6880b on 2026-12-12. It adds Quantum-Lab-style keyboard shortcuts, an accessible help panel, unit tests, and a 7-test deterministic Playwright suite for /ternary. Package version 0.2.1.",
      "El pull request #28 se fusionó en main como 1b6880b el 2026-12-12. Añade atajos de teclado estilo Quantum Lab, un panel de ayuda accesible, pruebas unitarias y una suite determinista de Playwright de 7 pruebas para /ternary. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-12",
    committedAt: "2026-12-12T13:41:19.000Z",
    commit: "1b6880b",
    commitFull: "1b6880b6e6a8c3733d0bf2f928e93dfd7025afce",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-shortcuts-ux",
        category: "added",
        title: copy("Quantum-Lab-style keyboard shortcuts and help panel", "Atajos de teclado estilo Quantum Lab y panel de ayuda"),
        detail: copy(
          "src/components/ternary/workbench/keyboard-shortcuts.tsx adds 1-9/0 module switching, b system toggle, ? help modal, and Esc dismissal with a typing guard and accessible help panel. Merged as 1b6880b (PR #28).",
          "src/components/ternary/workbench/keyboard-shortcuts.tsx añade el cambio de módulos 1-9/0, conmutador de sistema b, modal de ayuda ? y cierre con Esc con protección de tecleo y panel de ayuda accesible. Fusionado como 1b6880b (PR #28).",
        ),
        commits: ["1b6880b"],
      },
      {
        id: "ternary-playwright-e2e",
        category: "verified",
        title: copy("Deterministic Playwright E2E test suite", "Suite de pruebas E2E determinista de Playwright"),
        detail: copy(
          "e2e/ternary-lab.spec.ts adds a 7-test deterministic Playwright test suite covering navigation, conversion, arithmetic, simulation, and keyboard shortcuts. Merged as 1b6880b (PR #28).",
          "e2e/ternary-lab.spec.ts añade una suite de pruebas E2E determinista de 7 pruebas que cubre navegación, conversión, aritmética, simulación y atajos de teclado. Fusionado como 1b6880b (PR #28).",
        ),
        commits: ["1b6880b"],
      },
    ],
  },
  {
    id: "changelog-sync-p3-p4",
    milestone: "Changelog sync — PRs #25–#26",
    title: copy("Changelog sync for PRs #25–#26 and grokbot markdown formatting", "Sincronización del registro de cambios para PRs #25–#26 y formato markdown de grokbot"),
    summary: copy(
      "Pull request #27 merged onto main as 61e59d3 on 2026-12-12. It adds bilingual changelog entries for PRs #25 and #26, updates changelog tests to 15 releases, and adds inline backtick formatting to the five grokbot/ documentation files. Package version 0.2.1.",
      "El pull request #27 se fusionó en main como 61e59d3 el 2026-12-12. Añade entradas bilingües de changelog para los PRs #25 y #26, actualiza las pruebas de changelog a 15 versiones y añade formato de comillas invertidas en línea a los cinco archivos de documentación de grokbot/. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-12",
    committedAt: "2026-12-12T13:40:39.000Z",
    commit: "61e59d3",
    commitFull: "61e59d3d1abb5bba7165314527de2047946f14bd",
    packageVersion: "0.2.1",
    items: [
      {
        id: "changelog-sync-p3-p4-entry",
        category: "added",
        title: copy("Changelog entries and Grok Bot documentation formatting", "Entradas de changelog y formato de documentación de Grok Bot"),
        detail: copy(
          "src/data/changelog.ts and CHANGELOG.md add entries for PRs #25 and #26, src/simulator/changelog.test.ts updates expectations to 15 releases, and the 5 grokbot/ markdown files receive inline backtick formatting without content changes. Merged as 61e59d3 (PR #27).",
          "src/data/changelog.ts y CHANGELOG.md añaden entradas para los PRs #25 y #26, src/simulator/changelog.test.ts actualiza las expectativas a 15 versiones y los 5 archivos markdown de grokbot/ reciben formato de comillas invertidas sin cambios de contenido. Fusionado como 61e59d3 (PR #27).",
        ),
        commits: ["61e59d3"],
      },
    ],
  },
  {
    id: "grokbot-docs",
    milestone: "grokbot/ documentation",
    title: copy("Grok Bot documentation folder", "Carpeta de documentación de Grok Bot"),
    summary: copy(
      "Pull request #26 merged onto main as 8dd7ade on 2026-12-11. It adds the grokbot/ documentation folder describing how Grok Bot operated, in five files and 385 insertions. Package version 0.2.1.",
      "El pull request #26 se fusionó en main como 8dd7ade el 2026-12-11. Añade la carpeta de documentación grokbot/, que describe cómo operó Grok Bot, en cinco archivos y 385 inserciones. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-12T04:37:58.000Z",
    commit: "8dd7ade",
    commitFull: "8dd7ade04a8142bfe908fe8121a124d85ed051bb",
    packageVersion: "0.2.1",
    items: [
      {
        id: "grokbot-docs-folder",
        category: "added",
        title: copy("grokbot/ documentation folder", "Carpeta de documentación grokbot/"),
        detail: copy(
          "Adds grokbot/README.md, grokbot/01-modus-operandi.md, grokbot/02-opencode-orchestration.md, grokbot/03-progress-and-roadmap.md and grokbot/04-architecture-and-decisions.md (5 files, 385 insertions), describing how Grok Bot operated. Merged as 8dd7ade (PR #26).",
          "Añade grokbot/README.md, grokbot/01-modus-operandi.md, grokbot/02-opencode-orchestration.md, grokbot/03-progress-and-roadmap.md y grokbot/04-architecture-and-decisions.md (5 archivos, 385 inserciones), que describen cómo operó Grok Bot. Fusionado como 8dd7ade (PR #26).",
        ),
        commits: ["8dd7ade"],
      },
    ],
  },
  {
    id: "ternary-p3",
    milestone: "Ternary Lab P3",
    title: copy("Research Workbench, reproducible experiments, and binary baseline", "Banco de trabajo de investigación, experimentos reproducibles y línea base binaria"),
    summary: copy(
      "Pull request #25 merged onto main as 1656dbd on 2026-12-11. It lands Ternary Lab Phase P3, the Research Workbench, deterministic experiments and a binary baseline comparator, completing the P0 -> P3 roadmap. Package version 0.2.1.",
      "El pull request #25 se fusionó en main como 1656dbd el 2026-12-11. Trae la fase P3 de Ternary Lab, el banco de trabajo de investigación, experimentos deterministas y un comparador de línea base binaria, y completa el roadmap P0 -> P3. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-12T04:25:23.000Z",
    commit: "1656dbd",
    commitFull: "1656dbd24de23eb23bc37bf1a497831b971ca124",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-p3-research-metrics",
        category: "added",
        title: copy("Research metrics and binary baseline", "Métricas de investigación y línea base binaria"),
        detail: copy(
          "src/lib/ternary/research-metrics.ts adds computeCircuitMetrics, computeSwitchingActivity, computeConversionCost and compareWithBinaryBaseline with explicit assumptions. Merged as 1656dbd (PR #25).",
          "src/lib/ternary/research-metrics.ts añade computeCircuitMetrics, computeSwitchingActivity, computeConversionCost y compareWithBinaryBaseline con supuestos explícitos. Fusionado como 1656dbd (PR #25).",
        ),
        commits: ["1656dbd"],
      },
      {
        id: "ternary-p3-experiment-manager",
        category: "added",
        title: copy("Deterministic, versioned experiment manager", "Gestor de experimentos determinista y versionado"),
        detail: copy(
          "src/lib/ternary/experiments.ts adds a deterministic seeded generator (mulberry32), a versioned experiment config, parameter sweeps, strict serialization, a canonical digest, a reproducibility check and 5 presets. Merged as 1656dbd (PR #25).",
          "src/lib/ternary/experiments.ts añade un generador determinista con semilla (mulberry32), una configuración de experimento versionada, barridos de parámetros, serialización estricta, un digest canónico, una comprobación de reproducibilidad y 5 preajustes. Fusionado como 1656dbd (PR #25).",
        ),
        commits: ["1656dbd"],
      },
      {
        id: "ternary-p3-research-tab",
        category: "added",
        title: copy("Tenth Research tab and workbench", "Décima pestaña Research y banco de trabajo"),
        detail: copy(
          "The 10th tab \"Research\" is rendered by ResearchWorkbench (src/components/ternary/research-workbench.tsx) under Research & Reproducibility, with a preset selector, an editable seed, reproducibility verification with digest, a sweep table, JSON export and a binary baseline comparator. Merged as 1656dbd (PR #25).",
          "La décima pestaña \"Research\" la renderiza ResearchWorkbench (src/components/ternary/research-workbench.tsx) bajo Research & Reproducibility, con selector de preajustes, semilla editable, verificación de reproducibilidad con digest, tabla de barridos, exportación JSON y comparador de línea base binaria. Fusionado como 1656dbd (PR #25).",
        ),
        commits: ["1656dbd"],
      },
      {
        id: "ternary-p3-verified",
        category: "verified",
        title: copy("Full suite green and roadmap complete", "Suite completa en verde y roadmap completo"),
        detail: copy(
          "Verified with 182 test files and 2,355 tests green. Phase P3 completes the roadmap P0 -> P3. Merged as 1656dbd (PR #25).",
          "Verificado con 182 archivos de prueba y 2,355 pruebas en verde. La fase P3 completa el roadmap P0 -> P3. Fusionado como 1656dbd (PR #25).",
        ),
        commits: ["1656dbd"],
      },
    ],
  },
  {
    id: "ternary-quantum-ui",
    milestone: "Ternary Lab · scientific workbench UI",
    title: copy("Quantum-Lab-style scientific workbench UI", "Interfaz de banco de trabajo científico estilo Quantum Lab"),
    summary: copy(
      "Pull request #23 merged onto main as e6d8a88 on 2026-12-11. It replaces the Ternary Lab shell with a full-bleed, Quantum-Lab-style scientific workbench: metrics strip, grouped module navigation, and a contextual side panel. Package version 0.2.1.",
      "El pull request #23 se fusionó en main como e6d8a88 el 2026-12-11. Sustituye el armazón de Ternary Lab por un banco de trabajo científico de borde completo al estilo Quantum Lab: tira de métricas, navegación de módulos agrupada y panel lateral contextual. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-12T03:24:09.000Z",
    commit: "e6d8a88",
    commitFull: "e6d8a88a18225aaedcb275980869ff794e0f9708",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-quantum-ui-shell",
        category: "added",
        title: copy("Quantum-Lab-style workbench shell and metrics bar", "Armazón de banco de trabajo y barra de métricas estilo Quantum Lab"),
        detail: copy(
          "A full-bleed workbench shell with header, back link to /simulator, Balanced/Unbalanced system switcher (workbench/system-switcher.tsx) and live status pill, plus the TernaryMetricsBar telemetry strip (workbench/metrics-bar.tsx: system, alphabet, tryte radix 3^6 = 729, active module, classical logic badge). Merged as e6d8a88 (PR #23).",
          "Un armazón de banco de trabajo de borde completo con cabecera, enlace de vuelta a /simulator, conmutador de sistema Balanceado/No balanceado (workbench/system-switcher.tsx) y píldora de estado en vivo, además de la tira de telemetría TernaryMetricsBar (workbench/metrics-bar.tsx: sistema, alfabeto, radix del tryte 3^6 = 729, módulo activo, distintivo de lógica clásica). Fusionado como e6d8a88 (PR #23).",
        ),
        commits: ["e6d8a88"],
      },
      {
        id: "ternary-quantum-ui-navigation",
        category: "added",
        title: copy("Grouped module navigation and contextual side panel", "Navegación de módulos agrupada y panel lateral contextual"),
        detail: copy(
          "Grouped module navigation (workbench/module-nav.tsx, workbench/modules.ts) in three groups — Circuits & Execution (Circuits, Sequential, Waveform), Logic & Tables (Gates, Truth Table), and Representation & Arithmetic (Converter, Tryte, Arithmetic, Multi-Trit) — preserving all 9 tabs and accessibility, plus a contextual side panel (workbench/context-panel.tsx) with trit legend, domain reference, and classical ternary scope note. Merged as e6d8a88 (PR #23).",
          "Navegación de módulos agrupada (workbench/module-nav.tsx, workbench/modules.ts) en tres grupos — Circuits & Execution (Circuits, Sequential, Waveform), Logic & Tables (Gates, Truth Table) y Representation & Arithmetic (Converter, Tryte, Arithmetic, Multi-Trit) — conservando las 9 pestañas y la accesibilidad, además de un panel lateral contextual (workbench/context-panel.tsx) con leyenda de trits, referencia de dominio y nota sobre el alcance ternario clásico. Fusionado como e6d8a88 (PR #23).",
        ),
        commits: ["e6d8a88"],
      },
      {
        id: "ternary-quantum-ui-restyle",
        category: "added",
        title: copy("Restyled circuit and sequential workbenches", "Bancos de trabajo de circuitos y secuencial con nuevo estilo"),
        detail: copy(
          "Color-coded gate chips (workbench/gate-chip.tsx), trit badges (trit-cell.tsx), inspector cards, and monospace traces in the circuit editor and the sequential workbench. Classical ternary logic only; no quantum semantics. Merged as e6d8a88 (PR #23).",
          "Chips de compuertas con código de color (workbench/gate-chip.tsx), distintivos de trits (trit-cell.tsx), tarjetas de inspector y trazas monoespaciadas en el editor de circuitos y el banco de trabajo secuencial. Solo lógica ternaria clásica; sin semántica cuántica. Fusionado como e6d8a88 (PR #23).",
        ),
        commits: ["e6d8a88"],
      },
      {
        id: "ternary-quantum-ui-verified",
        category: "verified",
        title: copy("Workbench interaction tests", "Pruebas de interacción del banco de trabajo"),
        detail: copy(
          "New workbench interaction tests (src/components/ternary/workbench.test.tsx) use jsdom and Testing Library, with the dev dependencies @testing-library/dom, @testing-library/react, and jsdom added. Merged as e6d8a88 (PR #23).",
          "Las nuevas pruebas de interacción del banco de trabajo (src/components/ternary/workbench.test.tsx) usan jsdom y Testing Library, con las dependencias de desarrollo @testing-library/dom, @testing-library/react y jsdom añadidas. Fusionado como e6d8a88 (PR #23).",
        ),
        commits: ["e6d8a88"],
      },
    ],
  },
  {
    id: "ternary-p2",
    milestone: "Ternary Lab P2",
    title: copy("Sequential workbench, circuit validator, and sequential engine", "Banco de trabajo secuencial, validador de circuitos y motor secuencial"),
    summary: copy(
      "Pull request #22 merged onto main as fafcea2 on 2026-12-11. It adds the circuit graph validator, the sequential execution engine, and the ninth Sequential tab of the Ternary Lab. Package version 0.2.1.",
      "El pull request #22 se fusionó en main como fafcea2 el 2026-12-11. Añade el validador de grafos de circuitos, el motor de ejecución secuencial y la novena pestaña Sequential de Ternary Lab. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-12T03:08:07.000Z",
    commit: "fafcea2",
    commitFull: "fafcea26e661ed8a99cc00f40c4cbd74739f3a19",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-p2-validator",
        category: "added",
        title: copy("Circuit graph validator and reference evaluator", "Validador de grafos de circuitos y evaluador de referencia"),
        detail: copy(
          "src/lib/ternary/circuit-validator.ts adds validateCircuitGraph (IDs, references, port bounds, duplicate drivers, floating inputs, domain closure, and cycle detection that reports the exact cyclePath), evaluateReferenceCombinational, and verifyCircuitAgainstTruthTable (exhaustive 3^n). Merged as fafcea2 (PR #22).",
          "src/lib/ternary/circuit-validator.ts añade validateCircuitGraph (IDs, referencias, límites de puertos, controladores duplicados, entradas flotantes, cierre de dominio y detección de ciclos que informa el cyclePath exacto), evaluateReferenceCombinational y verifyCircuitAgainstTruthTable (exhaustivo 3^n). Fusionado como fafcea2 (PR #22).",
        ),
        commits: ["fafcea2"],
      },
      {
        id: "ternary-p2-sequential-engine",
        category: "added",
        title: copy("Sequential execution engine", "Motor de ejecución secuencial"),
        detail: copy(
          "src/lib/ternary/sequential.ts adds a sequential execution engine with clock, TRIT_REG, TRYTE_REG and TRIT_MEM elements, a deterministic step / run / reset API, execution traces, validateSequential, and presets such as \"Ternary Ring Counter (mod 3)\". Both modules are exported from src/lib/ternary/index.ts. Merged as fafcea2 (PR #22).",
          "src/lib/ternary/sequential.ts añade un motor de ejecución secuencial con reloj y elementos TRIT_REG, TRYTE_REG y TRIT_MEM, una API determinista de step / run / reset, trazas de ejecución, validateSequential y preajustes como \"Ternary Ring Counter (mod 3)\". Ambos módulos se exportan desde src/lib/ternary/index.ts. Fusionado como fafcea2 (PR #22).",
        ),
        commits: ["fafcea2"],
      },
      {
        id: "ternary-p2-sequential-tab",
        category: "added",
        title: copy("Sequential tab", "Pestaña Sequential"),
        detail: copy(
          "The 9th tab \"Sequential\" in /ternary is rendered by SequentialWorkbench (src/components/ternary/sequential-workbench.tsx) with presets, Step / Run / Reset controls, register and memory state, an execution trace, and combinational graph validation with 3^n verification, covered by circuit-validator.test.ts, sequential.test.ts, and sequential-workbench.test.tsx. Merged as fafcea2 (PR #22).",
          "La novena pestaña \"Sequential\" de /ternary la renderiza SequentialWorkbench (src/components/ternary/sequential-workbench.tsx) con preajustes, controles Step / Run / Reset, estado de registros y memoria, una traza de ejecución y validación de grafos combinacionales con verificación 3^n, cubierta por circuit-validator.test.ts, sequential.test.ts y sequential-workbench.test.tsx. Fusionado como fafcea2 (PR #22).",
        ),
        commits: ["fafcea2"],
      },
    ],
  },
  {
    id: "simulator-index-ternary",
    milestone: "Ternary Lab in the /simulator labs indexer",
    title: copy("Ternary Lab in the /simulator labs indexer", "Ternary Lab en el índice de laboratorios de /simulator"),
    summary: copy(
      "Pull request #21 merged onto main as afe62a8 on 2026-12-11. It surfaces the Ternary Lab in the /simulator labs indexer with a card, a search entry, and a navigation link. Package version 0.2.1.",
      "El pull request #21 se fusionó en main como afe62a8 el 2026-12-11. Expone Ternary Lab en el índice de laboratorios de /simulator con una tarjeta, una entrada de búsqueda y un enlace de navegación. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-12T03:01:38.000Z",
    commit: "afe62a8",
    commitFull: "afe62a8802145a0d51d94f5931fb601b6327710d",
    packageVersion: "0.2.1",
    items: [
      {
        id: "simulator-index-ternary-entry",
        category: "added",
        title: copy("Ternary Lab card, search entry and navigation link in /simulator", "Tarjeta, entrada de búsqueda y enlace de navegación de Ternary Lab en /simulator"),
        detail: copy(
          "A Ternary Lab card linking to /ternary in the /simulator home grid (\"All workspaces\", src/simulator/components/HomeView.tsx), a new \"lab\" search kind in src/simulator/search/mathSearch.ts (ternary, trit, tryte, ternario) handled in src/simulator/App.tsx, and a \"Ternary Lab ↗\" link in the ModeNav workspace switcher. Merged as afe62a8 (PR #21).",
          "Una tarjeta de Ternary Lab que enlaza a /ternary en la cuadrícula de inicio de /simulator (\"All workspaces\", src/simulator/components/HomeView.tsx), un nuevo tipo de búsqueda \"lab\" en src/simulator/search/mathSearch.ts (ternary, trit, tryte, ternario) tratado en src/simulator/App.tsx, y un enlace \"Ternary Lab ↗\" en el selector de espacios ModeNav. Fusionado como afe62a8 (PR #21).",
        ),
        commits: ["afe62a8"],
      },
      {
        id: "simulator-index-ternary-verified",
        category: "verified",
        title: copy("Indexer tests and metadata", "Pruebas del índice y metadatos"),
        detail: copy(
          "The /simulator metadata description and keywords mention the Ternary Lab (src/app/simulator/page.tsx), the indexer tests live in src/simulator/simulator-index-ternary.test.ts, and workspaceMetadata stays pinned to the 13 routed modes. Merged as afe62a8 (PR #21).",
          "La descripción y las palabras clave de los metadatos de /simulator mencionan Ternary Lab (src/app/simulator/page.tsx), las pruebas del índice viven en src/simulator/simulator-index-ternary.test.ts, y workspaceMetadata sigue fijado a los 13 modos enrutados. Fusionado como afe62a8 (PR #21).",
        ),
        commits: ["afe62a8"],
      },
    ],
  },
  {
    id: "ternary-p1",
    milestone: "Ternary Lab P1",
    title: copy("Ternary Lab P1 - explorers, waveform, landing labs index", "Ternary Lab P1 - exploradores, waveform e índice de laboratorios"),
    summary: copy(
      "Pull request #19 merged onto main as 5beb5e5 on 2026-12-11. It adds the P1 explorers, the logical waveform engine, and the landing labs index. Package version 0.2.1.",
      "El pull request #19 se fusionó en main como 5beb5e5 el 2026-12-11. Añade los exploradores P1, el motor de formas de onda lógicas y el índice de laboratorios de la portada. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-12T02:20:57.000Z",
    commit: "5beb5e5",
    commitFull: "5beb5e5971f5dc975d1dee4d4816f8d5d844d127",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-p1-explorers",
        category: "added",
        title: copy("Four new explorers and eight tabs", "Cuatro nuevos exploradores y ocho pestañas"),
        detail: copy(
          "TryteInspector (Tryte tab), TruthTableExplorer (Truth Table tab), MultiTritArith (Multi-Trit tab) and LogicalWaveform (Waveform tab), with a responsive bar of 8 tabs: Converter, Tryte, Gates, Truth Table, Arithmetic, Multi-Trit, Circuits, Waveform. Merged as 5beb5e5 (PR #19).",
          "TryteInspector (pestaña Tryte), TruthTableExplorer (pestaña Truth Table), MultiTritArith (pestaña Multi-Trit) y LogicalWaveform (pestaña Waveform), con una barra responsiva de 8 pestañas: Converter, Tryte, Gates, Truth Table, Arithmetic, Multi-Trit, Circuits, Waveform. Fusionado como 5beb5e5 (PR #19).",
        ),
        commits: ["5beb5e5"],
      },
      {
        id: "ternary-p1-waveform",
        category: "added",
        title: copy("Logical waveform engine", "Motor de formas de onda lógicas"),
        detail: copy(
          "src/lib/ternary/waveform.ts is pure and UI-free: it samples logical trit levels through an ordered stimulus, with exhaustive and preset stimulus generators, hold/ramp/sweep stimuli, and domain-closure checks. It is never a physical voltage (ADR-007), and it is exported from src/lib/ternary/index.ts. Merged as 5beb5e5 (PR #19).",
          "src/lib/ternary/waveform.ts es puro y sin interfaz: muestrea niveles de trits lógicos a través de un estímulo ordenado, con generadores de estímulo exhaustivos y predefinidos, estímulos hold/ramp/sweep y comprobaciones de cierre de dominio. Nunca es un voltaje físico (ADR-007), y se exporta desde src/lib/ternary/index.ts. Fusionado como 5beb5e5 (PR #19).",
        ),
        commits: ["5beb5e5"],
      },
      {
        id: "ternary-p1-landing-index",
        category: "added",
        title: copy("Ternary Lab moves to the landing labs index", "Ternary Lab pasa al índice de laboratorios de la portada"),
        detail: copy(
          "The Ternary Lab was removed from the top navbar (src/components/landing/navbar.tsx) and listed in the landing labs index instead (landingLabIndex in src/data/workspaces.ts, used by workspaces-section.tsx), plus a sitemap entry. Merged as 5beb5e5 (PR #19).",
          "El Ternary Lab se retiró de la barra de navegación superior (src/components/landing/navbar.tsx) y se listó en el índice de laboratorios de la portada (landingLabIndex en src/data/workspaces.ts, usado por workspaces-section.tsx), además de una entrada en el sitemap. Fusionado como 5beb5e5 (PR #19).",
        ),
        commits: ["5beb5e5"],
      },
      {
        id: "ternary-p1-changelog-verified",
        category: "verified",
        title: copy("Public changelog for the public Ternary Lab and P0", "Registro de cambios público para el Ternary Lab público y P0"),
        detail: copy(
          "PR #19 also added the changelog entry for the public Ternary Lab and P0 (CHANGELOG.md, src/data/changelog.ts). Merged as 5beb5e5 (PR #19).",
          "El PR #19 también añadió la entrada del registro de cambios para el Ternary Lab público y P0 (CHANGELOG.md, src/data/changelog.ts). Fusionado como 5beb5e5 (PR #19).",
        ),
        commits: ["5beb5e5"],
      },
    ],
  },
  {
    id: "ternary-public-p0",
    milestone: "Ternary Lab public · P0",
    title: copy("Ternary Lab goes public and P0 lands", "Ternary Lab se abre al público y aterriza P0"),
    summary: copy(
      "The Ternary Lab opened to the public at 078c7a0 (PR #17) and the P0 architecture and hardening merged at 76ec76b (PR #18) on 2026-12-11. Package version 0.2.1.",
      "El Ternary Lab se abrió al público en 078c7a0 (PR #17) y la arquitectura y el endurecimiento P0 se fusionaron en 76ec76b (PR #18) el 2026-12-11. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-12T01:31:53.000Z",
    commit: "76ec76b",
    commitFull: "76ec76b326ae33dd5f6867ac78df4ac1b98352e3",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-public",
        category: "added",
        title: copy("Ternary Lab opens to the public", "Ternary Lab se abre al público"),
        detail: copy(
          "The limited-beta gate on /ternary was removed, so the lab is reachable without an access guard or beta badges. Merged as 078c7a0 (PR #17).",
          "Se retiró la compuerta de beta limitada de /ternary, así que el laboratorio queda accesible sin guardia de acceso ni distintivos beta. Fusionado como 078c7a0 (PR #17).",
        ),
        commits: ["078c7a0"],
      },
      {
        id: "ternary-p0-architecture",
        category: "added",
        title: copy("P0 ternary architecture and contracts", "Arquitectura y contratos ternarios P0"),
        detail: copy(
          "ADR-001 through ADR-008 in docs/ternary/ADR-P0.md and versioned Zod v1 contracts under src/lib/ternary/contracts/. Merged as 76ec76b (PR #18).",
          "ADR-001 a ADR-008 en docs/ternary/ADR-P0.md y contratos Zod v1 versionados en src/lib/ternary/contracts/. Fusionado como 76ec76b (PR #18).",
        ),
        commits: ["76ec76b"],
      },
      {
        id: "ternary-p0-hardening",
        category: "fixed",
        title: copy("Bug A and Bug B closure", "Cierre de los errores A y B"),
        detail: copy(
          "Domain closure for bCOMPARE and uCOMPARE (Bug A), BigInt safe-integer conversion in convert.ts with neg() validation, guarded balanced <-> unbalanced switching for SUM and CARRY (Bug B, SystemSwitchBlockedError), and an exhaustive 3^n QA suite. Merged as 76ec76b (PR #18).",
          "Cierre de dominio para bCOMPARE y uCOMPARE (error A), conversión BigInt de enteros seguros en convert.ts con validación de neg(), cambio balanceado <-> no balanceado protegido para SUM y CARRY (error B, SystemSwitchBlockedError), y una suite QA exhaustiva 3^n. Fusionado como 76ec76b (PR #18).",
        ),
        commits: ["76ec76b"],
      },
    ],
  },
  {
    id: "thermal-p3-lanes",
    milestone: "Thermal Lab P3 · lanes A and C",
    title: copy("Thermal Lab P3 - lanes A and C", "Thermal Lab P3 - carriles A y C"),
    summary: copy(
      "Pull request #16 merged onto main as 9ceac56 on 2026-12-11. It lands Thermal Lab P3 lanes A and C: numerical hardening, a validated Web Worker solver, and canvas performance. Package version 0.2.1.",
      "El pull request #16 se fusionó en main como 9ceac56 el 2026-12-11. Trae los carriles A y C de Thermal Lab P3: endurecimiento numérico, un solver validado en Web Worker y rendimiento del lienzo. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-11T22:44:57.000Z",
    commit: "9ceac56",
    commitFull: "9ceac5615e0ea4f77427eb984ee8b2b288f2a431",
    packageVersion: "0.2.1",
    items: [
      {
        id: "thermal-p3-lane-a-hardening",
        category: "fixed",
        title: copy("Lane A numerical hardening", "Endurecimiento numérico del carril A"),
        detail: copy(
          "Reject infinite or non-increasing grids (grid.ts), warn on non-monotone Crank-Nicolson (crankNicolson.ts), guard against overflow with hypot (derivedFields.ts), and compute the FTCS range in a single pass (solver.ts). Merged as 9ceac56 (PR #16).",
          "Se rechazan mallas infinitas o no crecientes (grid.ts), se avisa de un Crank-Nicolson no monótono (crankNicolson.ts), se protege contra el desbordamiento con hypot (derivedFields.ts) y se calcula el rango FTCS en una sola pasada (solver.ts). Fusionado como 9ceac56 (PR #16).",
        ),
        commits: ["9ceac56"],
      },
      {
        id: "thermal-p3-worker",
        category: "added",
        title: copy("Validated Web Worker solver protocol", "Protocolo validado de solver en Web Worker"),
        detail: copy(
          "solverProtocol.ts, solverWorker.ts, and solverClient.ts add a worker solver with a client fallback. Messages carry data only, and incoming messages are treated as untrusted. Merged as 9ceac56 (PR #16).",
          "solverProtocol.ts, solverWorker.ts y solverClient.ts añaden un solver en worker con respaldo en el cliente. Los mensajes solo llevan datos y los mensajes entrantes se tratan como no confiables. Fusionado como 9ceac56 (PR #16).",
        ),
        commits: ["9ceac56"],
      },
      {
        id: "thermal-p3-canvas",
        category: "added",
        title: copy("Lane C canvas performance", "Rendimiento del lienzo del carril C"),
        detail: copy(
          "A cached 256-entry colormap LUT (colormaps.ts), grid-resolution painting through a reusable scratch canvas (paintPlate.ts), and batched flux and isotherm strokes (fluxOverlay.ts, isotherms.ts). Merged as 9ceac56 (PR #16).",
          "Una LUT de mapa de color en caché de 256 entradas (colormaps.ts), pintado a resolución de malla mediante un lienzo de borrador reutilizable (paintPlate.ts) y trazos de flujo e isotermas por lotes (fluxOverlay.ts, isotherms.ts). Fusionado como 9ceac56 (PR #16).",
        ),
        commits: ["9ceac56"],
      },
    ],
  },
  {
    id: "thermal-instrument",
    milestone: "Thermal Lab · scientific instrument",
    title: copy("Thermal Lab becomes a scientific instrument", "Thermal Lab se convierte en un instrumento científico"),
    summary: copy(
      "Pull request #15 merged onto main as 42f79e7 on 2026-12-11. It turns the Thermal Lab into a scientific instrument with six presets, perceptually uniform colormaps, overlays, telemetry, and export. Package version 0.2.1.",
      "El pull request #15 se fusionó en main como 42f79e7 el 2026-12-11. Convierte Thermal Lab en un instrumento científico con seis preajustes, mapas de color perceptualmente uniformes, superposiciones, telemetría y exportación. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-11T09:36:04.000Z",
    commit: "42f79e7",
    commitFull: "42f79e7680c7cbeb0bca716dd9799e7421b526fa",
    packageVersion: "0.2.1",
    items: [
      {
        id: "thermal-instrument-presets",
        category: "added",
        title: copy("Six physical presets", "Seis preajustes físicos"),
        detail: copy(
          "src/thermal/presets.ts adds Copper Heat Conduction, Thermal Dipole (Source & Sink), Adiabatic Hot Spot, Standing Thermal Wave (AST Field), Stiff Large-Step Showcase (Crank-Nicolson), and Aluminum Quench / Multi-Source Plate. Merged as 42f79e7 (PR #15).",
          "src/thermal/presets.ts añade conducción en cobre, dipolo térmico (fuente y sumidero), punto caliente adiabático, onda térmica estacionaria (campo AST), paso largo rígido (Crank-Nicolson) y temple de aluminio / placa multifuente. Fusionado como 42f79e7 (PR #15).",
        ),
        commits: ["42f79e7"],
      },
      {
        id: "thermal-instrument-visuals",
        category: "added",
        title: copy("Colormaps, overlays, telemetry, and export", "Mapas de color, superposiciones, telemetría y exportación"),
        detail: copy(
          "Perceptually uniform inferno, viridis, magma, plasma, and coolwarm colormaps (src/thermal/colormaps.ts), isotherms, a normalized heat-flux overlay (fluxOverlay.ts), probe telemetry (telemetry.ts), and JSON/CSV/PNG export. Existing playback, probe, and FTCS contracts are unchanged. Merged as 42f79e7 (PR #15).",
          "Mapas de color perceptualmente uniformes inferno, viridis, magma, plasma y coolwarm (src/thermal/colormaps.ts), isotermas, una superposición normalizada de flujo de calor (fluxOverlay.ts), telemetría de sonda (telemetry.ts) y exportación JSON/CSV/PNG. Los contratos existentes de reproducción, sonda y FTCS no cambian. Fusionado como 42f79e7 (PR #15).",
        ),
        commits: ["42f79e7"],
      },
      {
        id: "thermal-instrument-verified",
        category: "verified",
        title: copy("Browser coverage", "Cobertura de navegador"),
        detail: copy(
          "Browser coverage lives in e2e/thermal-lab-viz.spec.ts. Merged as 42f79e7 (PR #15).",
          "La cobertura de navegador vive en e2e/thermal-lab-viz.spec.ts. Fusionado como 42f79e7 (PR #15).",
        ),
        commits: ["42f79e7"],
      },
    ],
  },
  {
    id: "core-hardening-pr14",
    milestone: "Core hardening · quantum, topology, heat",
    title: copy("Core hardening for quantum, topology, and heat", "Endurecimiento del núcleo para quantum, topología y calor"),
    summary: copy(
      "Pull request #14 merged onto main as 1c83be0 on 2026-12-11. It hardens quantum entropy, embeddings, homology, and heat time-stepping. Package version 0.2.1.",
      "El pull request #14 se fusionó en main como 1c83be0 el 2026-12-11. Endurece la entropía cuántica, los encajes, la homología y la integración temporal del calor. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-11T07:38:12.000Z",
    commit: "1c83be0",
    commitFull: "1c83be085df1ce8505300d0dd086e0a31f170daf",
    packageVersion: "0.2.1",
    items: [
      {
        id: "core-hardening-quantum",
        category: "fixed",
        title: copy("Quantum entropy and result finiteness", "Entropía cuántica y finitud de resultados"),
        detail: copy(
          "A Bloch-radius excess of at most 1e-9 is projected onto the unit ball, and larger radii are rejected (density.ts). MathResult hasValue uses the same depth-capped finiteness walk as exact (result.ts, CONTRACT.md). Merged as 1c83be0 (PR #14).",
          "Un exceso de radio de Bloch de como mucho 1e-9 se proyecta sobre la bola unitaria, y se rechazan los radios mayores (density.ts). MathResult hasValue usa el mismo recorrido de finitud con profundidad limitada que exact (result.ts, CONTRACT.md). Fusionado como 1c83be0 (PR #14).",
        ),
        commits: ["1c83be0"],
      },
      {
        id: "core-hardening-topology",
        category: "added",
        title: copy("Coplanar overlap detection and exact Betti numbers", "Detección de solapamientos coplanares y números de Betti exactos"),
        detail: copy(
          "Topology detects coplanar non-adjacent triangle overlaps in the shared plane (embedding.ts) and computes exact simplicial Betti numbers over Z2 and Q (homology.ts), shown in TopoView and the inspector. Merged as 1c83be0 (PR #14).",
          "La topología detecta solapamientos de triángulos coplanares no adyacentes en el plano compartido (embedding.ts) y calcula números de Betti simpliciales exactos sobre Z2 y Q (homology.ts), mostrados en TopoView y el inspector. Fusionado como 1c83be0 (PR #14).",
        ),
        commits: ["1c83be0"],
      },
      {
        id: "core-hardening-heat",
        category: "added",
        title: copy("Crank-Nicolson solver and field snapshots", "Solver Crank-Nicolson y capturas de campo"),
        detail: copy(
          "Heat adds an unconditionally stable Crank-Nicolson solver (crankNicolson.ts) and JSON/CSV field snapshots (fieldSnapshot.ts). Merged as 1c83be0 (PR #14).",
          "El calor añade un solver Crank-Nicolson incondicionalmente estable (crankNicolson.ts) y capturas de campo JSON/CSV (fieldSnapshot.ts). Fusionado como 1c83be0 (PR #14).",
        ),
        commits: ["1c83be0"],
      },
    ],
  },
  {
    id: "thermal-showcase-changelog",
    milestone: "Thermal Lab showcase · changelog",
    title: copy("Thermal Lab showcase and the P0/P1 changelog", "Escaparate de Thermal Lab y el registro P0/P1"),
    summary: copy(
      "Pull request #13 merged onto main as 644a6d5 on 2026-12-11. It showcases the Thermal Lab and publishes the P0/P1 changelog. Package version 0.2.1.",
      "El pull request #13 se fusionó en main como 644a6d5 el 2026-12-11. Presenta Thermal Lab y publica el registro de cambios P0/P1. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-11T07:35:33.000Z",
    commit: "644a6d5",
    commitFull: "644a6d584b7a40662a9b40e7714e78a94c932adc",
    packageVersion: "0.2.1",
    items: [
      {
        id: "thermal-showcase-landing",
        category: "added",
        title: copy("Bilingual Thermal Lab section", "Sección bilingüe de Thermal Lab"),
        detail: copy(
          "A bilingual Thermal Lab section on the landing page (src/components/landing/thermal-section.tsx) with a route to the lab, plus a landing language toggle (lang-toggle.tsx). Merged as 644a6d5 (PR #13).",
          "Una sección bilingüe de Thermal Lab en la portada (src/components/landing/thermal-section.tsx) con una ruta al laboratorio, además de un selector de idioma en la portada (lang-toggle.tsx). Fusionado como 644a6d5 (PR #13).",
        ),
        commits: ["644a6d5"],
      },
      {
        id: "thermal-showcase-changelog-entry",
        category: "added",
        title: copy("Public changelog and /changelog page", "Registro de cambios público y página /changelog"),
        detail: copy(
          "CHANGELOG.md, src/data/changelog.ts, the /changelog page (src/app/changelog/), and a sitemap entry document the P0 and P1 milestones. Merged as 644a6d5 (PR #13).",
          "CHANGELOG.md, src/data/changelog.ts, la página /changelog (src/app/changelog/) y una entrada en el sitemap documentan los hitos P0 y P1. Fusionado como 644a6d5 (PR #13).",
        ),
        commits: ["644a6d5"],
      },
      {
        id: "thermal-showcase-ci-verified",
        category: "verified",
        title: copy("CI and browser coverage", "CI y cobertura de navegador"),
        detail: copy(
          "CI generates the Prisma client before typecheck (.github/workflows/ci.yml), and browser coverage lives in e2e/landing-changelog.spec.ts. Merged as 644a6d5 (PR #13).",
          "La CI genera el cliente Prisma antes del typecheck (.github/workflows/ci.yml), y la cobertura de navegador vive en e2e/landing-changelog.spec.ts. Fusionado como 644a6d5 (PR #13).",
        ),
        commits: ["644a6d5"],
      },
    ],
  },
  {
    id: "p1-complete",
    milestone: "P1 Complete",
    title: copy("P1 Complete", "P1 completo"),
    summary: copy(
      "Pull request #12 merged onto main as cdb7cb0 on 2026-12-11. It lands Mathematical Core, the ternary trust boundary, Quantum Lab invariants, Thermal Lab P1, and Topology P1. Package version 0.2.1. The README at this commit records Vitest 3 (1991 tests).",
      "El pull request #12 se fusionó en main como cdb7cb0 el 2026-12-11. Trae el núcleo matemático, la frontera de confianza ternaria, los invariantes de Quantum Lab, Thermal Lab P1 y Topology P1. Versión del paquete 0.2.1. El README en este commit registra Vitest 3 (1991 pruebas).",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-11T07:02:28.000Z",
    commit: "cdb7cb0",
    commitFull: "cdb7cb0efe29a770271c837f7e8b1948c8dba7fb",
    packageVersion: "0.2.1",
    items: [
      {
        id: "p1-thermal",
        category: "added",
        title: copy("Thermal Lab P1", "Thermal Lab P1"),
        detail: copy(
          "2D heat conduction, custom AST temperature fields T(x, y, t) via ThermalField, material presets Copper, Aluminum, Water, Air, and Glass, Gaussian heat sources and sinks, Dirichlet and adiabatic boundaries, real-time marching-squares isotherms, adiabatic energy conservation, and continuous Play, Pause, and Step. Merged as 49709a7 from f10a157.",
          "Conducción de calor en 2D, campos de temperatura AST T(x, y, t) con ThermalField, materiales Cobre, Aluminio, Agua, Aire y Vidrio, fuentes y sumideros gaussianos, fronteras de Dirichlet y adiabáticas, isotermas por marching squares en tiempo real, conservación de energía adiabática, y Play, Pause y Step continuos. Fusionado como 49709a7 desde f10a157.",
        ),
        commits: ["49709a7", "f10a157"],
      },
      {
        id: "p1-topology",
        category: "added",
        title: copy("Topology P1", "Topology P1"),
        detail: copy(
          "Intrinsic orientability, non-orientable surfaces (Klein bottle, real projective plane RP², and connected sums of k copies of RP²), the genus-2 pretzel, embedding checks, and finite point-set topology. Merged as 931b577 from a65274d.",
          "Orientabilidad intrínseca, superficies no orientables (botella de Klein, plano proyectivo real RP² y sumas conexas de k copias de RP²), el pretzel de género 2, comprobaciones de encaje y topología de conjuntos finitos de puntos. Fusionado como 931b577 desde a65274d.",
        ),
        commits: ["931b577", "a65274d"],
      },
      {
        id: "p1-math-ternary-quantum",
        category: "added",
        title: copy("Mathematical Core, ternary persistence, Quantum Lab", "Núcleo matemático, persistencia ternaria, Quantum Lab"),
        detail: copy(
          "The Mathematical Core contract (MathResult kinds, the finite-value rule, and the MathError map), the ternary persistence trust boundary (untrusted JSON is copied field by field; illegal trits and unknown gates are refused), and Quantum Lab invariants (statevector norm, unitary gates, the Bloch ball, and the Born rule). Commit 05a164e, merged as ef4443e.",
          "El contrato del núcleo matemático (clases de MathResult, la regla de valor finito y el mapa MathError), la frontera de confianza de la persistencia ternaria (el JSON no confiable se copia campo a campo; se rechazan trits ilegales y compuertas desconocidas) y los invariantes de Quantum Lab (norma del vector de estado, compuertas unitarias, la bola de Bloch y la regla de Born). Commit 05a164e, fusionado como ef4443e.",
        ),
        commits: ["05a164e", "ef4443e"],
      },
      {
        id: "p1-play-loop",
        category: "fixed",
        title: copy("Thermal Play keeps advancing", "Play térmico sigue avanzando"),
        detail: copy(
          "Play no longer stops after a single frame. The playback clock chains frames, and the browser test expects the solution to keep advancing. Fixed in f10a157; the end-to-end expectation landed in 30cefe3.",
          "Play ya no se detiene tras un solo cuadro. El reloj de reproducción encadena cuadros, y la prueba de navegador espera que la solución siga avanzando. Corregido en f10a157; la expectativa de extremo a extremo quedó en 30cefe3.",
        ),
        commits: ["f10a157", "30cefe3"],
      },
      {
        id: "p1-saddle-isotherms",
        category: "fixed",
        title: copy("Saddle isotherms join through the cell center", "Las isotermas de silla se unen por el centro de la celda"),
        detail: copy(
          "Marching squares joins a saddle contour through the inside center of the bilinear cell instead of leaving a gap. Fixed in 958eaf6.",
          "Marching squares une el contorno de una silla por el centro interior de la celda bilineal, en lugar de dejar un hueco. Corregido en 958eaf6.",
        ),
        commits: ["958eaf6"],
      },
      {
        id: "p1-merge-verified",
        category: "verified",
        title: copy("P1 integration merge", "Fusión de integración P1"),
        detail: copy(
          "PR #12 merged the Wave 1 static gate, the 13-workspace catalog, and the Wave 2 labs onto main at cdb7cb0. The recorded gate is typecheck, lint, the Vitest suite, a Next.js build that typechecks, and Playwright end-to-end tests.",
          "El PR #12 fusionó en main, en cdb7cb0, la compuerta estática de la oleada 1, el catálogo de 13 espacios y los laboratorios de la oleada 2. La compuerta registrada es typecheck, lint, la suite de Vitest, un build de Next.js que verifica tipos y pruebas de extremo a extremo con Playwright.",
        ),
        commits: ["cdb7cb0"],
      },
    ],
  },
  {
    id: "p1-wave-1",
    milestone: "P1 Wave 1",
    title: copy("P1 Wave 1 — static gate and 13 workspaces", "P1 oleada 1 — compuerta estática y 13 espacios"),
    summary: copy(
      "On 2026-12-11 the public catalog was synced to the 13 routed workspaces (e71478c) and the static validation gate closed (e8d985c, merged as 62dd6fe, PR #7). FINDING-018 merged as 814a03c (PR #6). Package version 0.2.1.",
      "El 2026-12-11 el catálogo público quedó sincronizado con los 13 espacios enrutados (e71478c) y se cerró la compuerta de validación estática (e8d985c, fusionada como 62dd6fe, PR #7). FINDING-018 se fusionó como 814a03c (PR #6). Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-11T05:43:55.000Z",
    commit: "62dd6fe",
    commitFull: "62dd6fe9da05974f247e78d6529e3af58e7ebf05",
    packageVersion: "0.2.1",
    items: [
      {
        id: "p1-catalog",
        category: "added",
        title: copy("Thirteen routed workspaces", "Trece espacios enrutados"),
        detail: copy(
          "Home, the public metadata, docs, search, and the sitemap name the same 13 workspaces: Calculator, Fractal Lab, Bloch Sphere, Quantum Lab, 4D, Topology, Dynamics, Dynamics 3D, Game of Life, Inspector, Notebook, Docs, and Thermal Lab. Catalog sync is e71478c. Home search indexes Dynamics, Docs, and Thermal Lab in a635202.",
          "Inicio, los metadatos públicos, la documentación, la búsqueda y el sitemap nombran los mismos 13 espacios: Calculator, Fractal Lab, Bloch Sphere, Quantum Lab, 4D, Topology, Dynamics, Dynamics 3D, Game of Life, Inspector, Notebook, Docs y Thermal Lab. La sincronización del catálogo es e71478c. La búsqueda de inicio indexa Dynamics, Docs y Thermal Lab en a635202.",
        ),
        commits: ["e71478c", "a635202"],
      },
      {
        id: "p1-finding-018",
        category: "verified",
        title: copy("Workspace catalog stays in lockstep", "El catálogo de espacios queda alineado"),
        detail: copy(
          "FINDING-018, merged as 814a03c (PR #6), checks that routes, the home grid, docs, and the landing catalog cannot drift back to an older workspace count.",
          "FINDING-018, fusionado como 814a03c (PR #6), comprueba que las rutas, la cuadrícula de inicio, la documentación y el catálogo de la portada no vuelvan a un conteo antiguo de espacios.",
        ),
        commits: ["814a03c"],
      },
      {
        id: "p1-finding-017",
        category: "verified",
        title: copy("Static validation gate", "Compuerta de validación estática"),
        detail: copy(
          "FINDING-017 closed in e8d985c and merged as 62dd6fe (PR #7). typescript.ignoreBuildErrors was removed, so the Next.js build typechecks. CI runs pnpm typecheck, pnpm lint (0 warnings), pnpm test, and pnpm build. Playwright stays the browser gate via pnpm e2e.",
          "FINDING-017 se cerró en e8d985c y se fusionó como 62dd6fe (PR #7). Se quitó typescript.ignoreBuildErrors, así que el build de Next.js verifica tipos. CI ejecuta pnpm typecheck, pnpm lint (0 avisos), pnpm test y pnpm build. Playwright sigue siendo la compuerta de navegador con pnpm e2e.",
        ),
        commits: ["e8d985c", "62dd6fe"],
      },
    ],
  },
  {
    id: "p0-confirmation",
    milestone: "P0 Recovery confirmation",
    title: copy("P0 recovery confirmation", "Confirmación de la recuperación P0"),
    summary: copy(
      "Independent integration review merged as pull request #5 at 2d0eea9 on 2026-12-11, after the thermal probe and isolated-vertex fixes. Package version 0.2.1.",
      "La revisión de integración independiente se fusionó como pull request #5 en 2d0eea9 el 2026-12-11, después de las correcciones de la sonda térmica y de los vértices aislados. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-11",
    committedAt: "2026-12-11T05:18:01.000Z",
    commit: "2d0eea9",
    commitFull: "2d0eea9687be4b7289eb0c46ad7bb505e5f0d412",
    packageVersion: "0.2.1",
    items: [
      {
        id: "p0-probe-node",
        category: "fixed",
        title: copy("Thermal probe hits the node under the cursor", "La sonda térmica lee el nodo bajo el cursor"),
        detail: copy(
          "The probe maps the pointer to the grid node underneath it, instead of a neighboring cell. Fixed in 2c804e0 and merged with the P0-07 browser coverage (PR #3).",
          "La sonda lleva el puntero al nodo de la malla que está debajo, en lugar de a una celda vecina. Corregido en 2c804e0 y fusionado con la cobertura de navegador P0-07 (PR #3).",
        ),
        commits: ["2c804e0"],
      },
      {
        id: "p0-isolated-vertices",
        category: "fixed",
        title: copy("Meshes with isolated vertices stay unclassified", "Las mallas con vértices aislados no se clasifican"),
        detail: copy(
          "Topology no longer classifies a mesh that still has isolated vertices. Fixed in 1f428f4 (PR #4), with P0-08 coverage for the surface, orbit, wireframe, and resolution.",
          "Topology ya no clasifica una malla que todavía tiene vértices aislados. Corregido en 1f428f4 (PR #4), con cobertura P0-08 de superficie, órbita, malla de alambre y resolución.",
        ),
        commits: ["1f428f4"],
      },
      {
        id: "p0-review-verified",
        category: "verified",
        title: copy("Independent P0 review", "Revisión independiente de P0"),
        detail: copy(
          "The confirmation run was recorded and merged as 2d0eea9 (PR #5), on top of the P0 recovery at dfa2613.",
          "La corrida de confirmación quedó registrada y se fusionó como 2d0eea9 (PR #5), encima de la recuperación P0 en dfa2613.",
        ),
        commits: ["2d0eea9"],
      },
    ],
  },
  {
    id: "p0-recovery",
    milestone: "P0 Recovery",
    title: copy("P0 recovery", "Recuperación P0"),
    summary: copy(
      "Pull request #1 merged the P0 recovery onto main as dfa2613 on 2026-12-10. Thermal P0-01..03 and Topology P0-04..08 came back with a Playwright gate. Package version 0.2.1.",
      "El pull request #1 fusionó la recuperación P0 en main como dfa2613 el 2026-12-10. Volvieron Thermal P0-01..03 y Topology P0-04..08, con una compuerta de Playwright. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-10",
    committedAt: "2026-12-11T01:58:05.000Z",
    commit: "dfa2613",
    commitFull: "dfa261332427b4d0c5cafdd7a033551d7ea59610",
    packageVersion: "0.2.1",
    items: [
      {
        id: "p0-e2e",
        category: "added",
        title: copy("Playwright end-to-end gate", "Compuerta de extremo a extremo con Playwright"),
        detail: copy(
          "Browser coverage for the landing page, the simulator home, and the repaired thermal and topology flows. Added in dbed32b and merged with the recovery at dfa2613.",
          "Cobertura de navegador para la portada, el inicio del simulador y los flujos reparados de thermal y topology. Añadida en dbed32b y fusionada con la recuperación en dfa2613.",
        ),
        commits: ["dbed32b"],
      },
      {
        id: "p0-thermal-foundation",
        category: "fixed",
        title: copy("Thermal P0-01..03", "Thermal P0-01..03"),
        detail: copy(
          "The probe callback fires, derived fields stay pure, and the controls persist across updates. Fixed in c42f30d.",
          "El callback de la sonda se dispara, los campos derivados siguen siendo puros y los controles persisten entre actualizaciones. Corregido en c42f30d.",
        ),
        commits: ["c42f30d"],
      },
      {
        id: "p0-topology-foundation",
        category: "fixed",
        title: copy("Topology P0-04..08", "Topology P0-04..08"),
        detail: copy(
          "Finite-space validation, mesh invariants, the topology UI, and picking. Fixed in 5c90717 and integrated alongside the thermal recovery.",
          "Validación de espacios finitos, invariantes de malla, la interfaz de topology y la selección. Corregido en 5c90717 e integrado junto con la recuperación térmica.",
        ),
        commits: ["5c90717"],
      },
      {
        id: "p0-merge-verified",
        category: "verified",
        title: copy("Recovery merge", "Fusión de la recuperación"),
        detail: copy(
          "PR #1 merged as dfa2613. That commit is the P0 recovery baseline later confirmed by 2d0eea9.",
          "El PR #1 se fusionó como dfa2613. Ese commit es la línea base de la recuperación P0 que después confirmó 2d0eea9.",
        ),
        commits: ["dfa2613"],
      },
    ],
  },
];

export function changelogCommitUrl(fullSha: string): string {
  return `${CHANGELOG_REPOSITORY}/commit/${fullSha}`;
}

export function changelogText(copy: ChangelogCopy, lang: ChangelogLang): string {
  return copy[lang];
}

function haystack(parts: readonly string[]): string {
  return parts.join("\n").toLowerCase();
}

function releaseHaystack(release: ChangelogRelease): string {
  return haystack([
    release.id,
    release.milestone,
    release.commit,
    release.commitFull,
    release.date,
    release.packageVersion,
    release.title.en,
    release.title.es,
    release.summary.en,
    release.summary.es,
  ]);
}

function itemHaystack(item: ChangelogItem): string {
  return haystack([
    item.id,
    item.category,
    item.title.en,
    item.title.es,
    item.detail.en,
    item.detail.es,
    ...item.commits,
  ]);
}

export interface ChangelogFilter {
  readonly query?: string;
  readonly category?: ChangelogCategory | "all";
}

/** Returns a new list. Releases with no matching items are omitted. Order is preserved. */
export function filterChangelog(
  releases: readonly ChangelogRelease[],
  filter: ChangelogFilter = {},
): ChangelogRelease[] {
  const query = (filter.query ?? "").trim().toLowerCase();
  const category = filter.category ?? "all";
  const matched: ChangelogRelease[] = [];

  for (const release of releases) {
    const releaseMatches = query.length > 0 && releaseHaystack(release).includes(query);
    const items = release.items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (query.length === 0 || releaseMatches) return true;
      return itemHaystack(item).includes(query);
    });
    if (items.length > 0) matched.push({ ...release, items });
  }

  return matched;
}
