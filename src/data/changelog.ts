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
