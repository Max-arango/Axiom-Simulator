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
    id: "calc-v2-series-nl",
    milestone: "Series and natural-language in /calc",
    title: copy(
      "Series, sums and natural language in /calc",
      "Series, sumas y lenguaje natural en /calc",
    ),
    summary: copy(
      "Commit 3520786 on 2027-01-02. Pull request #63, stacked on #62. It adds series in /calc (Taylor/Maclaurin with order, finite sums, infinite sums, convergence tests, plots of function vs Taylor polynomial, series example chips), rule-based EN/ES natural-language input without LLM showing \"Interpreted as\"/\"Interpretado como\" (derivada de x al cuadrado -> 2x; what is the derivative of x^2? -> 2x), exact definite integrals (integrate x^2 from 0 to 1 = 1/3), fully Spanish results in ES mode (tables in the active language only, no English \"and\"); removed duplicated expressions in results; bounded y-range for plot tan(x). Package version 0.2.1.",
      "Commit 3520786 del 2027-01-02. Pull request #63, basado en #62. Añade series en /calc (Taylor/Maclaurin con orden, sumas finitas, sumas infinitas, pruebas de convergencia, gráficas de función frente al polinomio de Taylor, ejemplos de series), entrada natural EN/ES basada en reglas sin LLM que muestra \"Interpretado como: …\" (derivada de x al cuadrado -> 2x; what is the derivative of x^2? -> 2x), integrales definitas exactas (integral de x^2 de 0 a 1 = 1/3), resultados completamente en español en el modo ES (tablas solo en el idioma activo, sin la palabra inglesa \"and\"); expresiones duplicadas eliminadas de los resultados; rango vertical acotado para la gráfica de tan(x). Versión del paquete 0.2.1.",
    ),
    date: "2027-01-02",
    committedAt: "2027-01-02T12:02:56.000Z",
    commit: "3520786",
    commitFull: "3520786aa17c6fcf69a498c2906454747baec882",
    packageVersion: "0.2.1",
    items: [
      {
        id: "calc-v2-series-added",
        category: "added",
        title: copy(
          "Series in /calc",
          "Series en /calc",
        ),
        detail: copy(
          "/calc adds Taylor/Maclaurin series with order (e.g. series sin(x) to order 7 = x - x^3/6 + x^5/120 - x^7/5040), finite sums (e.g. sum k^2 from k=1 to 10 = 385), infinite sums (e.g. sum 1/n^2 = pi^2/6, sum 1/n^4 = pi^4/90), convergence tests (e.g. does sum 1/n converge -> diverges), plot of function vs Taylor polynomial, and series example chips. Commit: 3520786.",
          "/calc añade series Taylor/Maclaurin con orden (ej. serie sen(x) hasta orden 7 = x - x^3/6 + x^5/120 - x^7/5040), sumas finitas (ej. sum k^2 de k=1 a 10 = 385), sumas infinitas (ej. sum 1/n^2 = pi^2/6, sum 1/n^4 = pi^4/90), pruebas de convergencia (ej. «¿la suma 1/n converge?» → diverge), gráfica de función frente al polinomio de Taylor, y ejemplos de series. Commit: 3520786.",
        ),
        commits: ["3520786"],
      },
      {
        id: "calc-v2-series-nl",
        category: "added",
        title: copy(
          "Rule-based EN/ES natural-language input without LLM",
          "Entrada natural EN/ES sin LLM",
        ),
        detail: copy(
          "Rule-based input showing \"Interpreted as\"/\"Interpretado como\" (derivada de x al cuadrado -> 2x; what is the derivative of x^2? -> 2x). Commit: 3520786.",
          "Entrada basada en reglas que muestra \"Interpretado como: …\" (derivada de x al cuadrado -> 2x; what is the derivative of x^2? -> 2x). Commit: 3520786.",
        ),
        commits: ["3520786"],
      },
      {
        id: "calc-v2-series-fixed",
        category: "fixed",
        title: copy(
          "Exact definite integrals and Spanish results",
          "Integrales definitas exactas y resultados en español",
        ),
        detail: copy(
          "Exact definite integrals (integrate x^2 from 0 to 1 = 1/3); fully Spanish results in ES mode (tables in the active language only, no English \"and\"); removed duplicated expressions in results; bounded y-range for plot tan(x). Commit: 3520786.",
          "Integrales definitas exactas (integral de x^2 de 0 a 1 = 1/3); resultados completamente en español en el modo ES (tablas solo en el idioma activo, sin la palabra inglesa \"and\"); expresiones duplicadas eliminadas de los resultados; rango vertical acotado para la gráfica de tan(x). Commit: 3520786.",
        ),
        commits: ["3520786"],
      },
    ],
  },
  {
    id: "calc-v2-extended-math",
    milestone: "Extended math in /calc",
    title: copy(
      "Trigonometry, user functions, calculus, conics, geometry and plots in /calc",
      "Trigonometría, funciones del usuario, cálculo, cónicas, geometría y gráficas en /calc",
    ),
    summary: copy(
      "Commit c2c537c on 2027-01-02. Pull request #62. It adds exact trigonometry and trigonometric equations, user-defined functions, calculus with steps, conic sections, geometry, and SVG plots to /calc, with example chips in English and Spanish and both themes. Package version 0.2.1.",
      "Commit c2c537c del 2027-01-02. Pull request #62. Añade trigonometría exacta y ecuaciones trigonométricas, funciones definidas por el usuario, cálculo con pasos, secciones cónicas, geometría y gráficas SVG a /calc, con ejemplos para cada área en inglés y español y ambos temas. Versión del paquete 0.2.1.",
    ),
    date: "2027-01-02",
    committedAt: "2027-01-02T11:03:55.000Z",
    commit: "c2c537c",
    commitFull: "c2c537c6727e6e7aaf72959cbd5f4fbb20d0521d",
    packageVersion: "0.2.1",
    items: [
      {
        id: "calc-v2-trig",
        category: "added",
        title: copy("Exact trigonometry and trigonometric equations", "Trigonometría exacta y ecuaciones trigonométricas"),
        detail: copy(
          "/calc now computes exact trigonometric values and general solutions to trigonometric equations (sin(pi/6) = 1/2; solve tan(x)=1 gives x = π/4 + πk), with local computation in the browser. Commit: c2c537c.",
          "/calc ahora calcula valores trigonométricos exactos y soluciones generales de ecuaciones trigonométricas (sin(pi/6) = 1/2; solve tan(x)=1 da x = π/4 + πk), con cálculo local en el navegador. Commit: c2c537c.",
        ),
        commits: ["c2c537c"],
      },
      {
        id: "calc-v2-functions",
        category: "added",
        title: copy("User-defined functions", "Funciones definidas por el usuario"),
        detail: copy(
          "Users can define, evaluate, edit, and delete their own functions (f(x) = x^2 + 1, f(3) = 10). Commit: c2c537c.",
          "Los usuarios pueden definir, evaluar, editar y borrar sus propias funciones (f(x) = x^2 + 1, f(3) = 10). Commit: c2c537c.",
        ),
        commits: ["c2c537c"],
      },
      {
        id: "calc-v2-calculus",
        category: "added",
        title: copy("Derivatives, integrals, and limits with steps", "Derivadas, integrales y límites con pasos"),
        detail: copy(
          "/calc computes derivatives, derivatives at a point, indefinite and definite integrals, and limits with steps. Commit: c2c537c.",
          "/calc calcula derivadas, derivadas en un punto, integrales indefinidas y definidas, y límites con pasos. Commit: c2c537c.",
        ),
        commits: ["c2c537c"],
      },
      {
        id: "calc-v2-conics-geometry-plots",
        category: "added",
        title: copy("Conics, geometry, and plots", "Cónicas, geometría y gráficas"),
        detail: copy(
          "/calc adds conic sections with exact foci and eccentricity, geometry (distance, lines, midpoints, areas, volumes), and SVG plots, with example chips for each area, in English and Spanish and both themes. Commit: c2c537c.",
          "/calc añade secciones cónicas con focos y excentricidad exactos, geometría (distancia, rectas, puntos medios, áreas, volúmenes) y gráficas SVG, con ejemplos para cada área, en inglés y español y ambos temas. Commit: c2c537c.",
        ),
        commits: ["c2c537c"],
      },
      {
        id: "calc-v2-fixes",
        category: "fixed",
        title: copy("Calculus and function handling", "Manejo de cálculo y funciones"),
        detail: copy(
          "Derivative at a point no longer prints a redundant fraction; undefined functions return a symbolic derivative f'(x); user-defined functions are expanded in calculus and plot queries; unknown words return a translated error instead of incorrect multiplication. Commit: c2c537c.",
          "La derivada en un punto ya no imprime una fracción redundante; las funciones no definidas devuelven una derivada simbólica f'(x); las funciones definidas por el usuario se expanden en consultas de cálculo y de gráficas; las palabras desconocidas devuelven un error traducido en lugar de una multiplicación incorrecta. Commit: c2c537c.",
        ),
        commits: ["c2c537c"],
      },
      {
        id: "calc-v2-verified",
        category: "verified",
        title: copy("Extended math unit and e2e coverage", "Cobertura unitaria y e2e de matemáticas extendidas"),
        detail: copy(
          "Unit tests per module and e2e/calc-v2.spec.ts cover these areas, including 360 px mobile. Commit: c2c537c.",
          "Pruebas unitarias por módulo y e2e/calc-v2.spec.ts cubren estas áreas, incluido móvil de 360 px. Commit: c2c537c.",
        ),
        commits: ["c2c537c"],
      },
    ],
  },
  {
    id: "simulator-calc-area",
    milestone: "Simulator Calculator area",
    title: copy("Axiom Calculator area in the simulator", "Área de Calculadora Axiom en el simulador"),
    summary: copy(
      "Commit 7f0d463 on 2027-01-02. Pull request #61. It adds an Axiom Calculator navigation entry and home card to /simulator, a quick calculation form that opens /calc, and keeps the existing graphing workspace /simulator/calculator unchanged. Package version 0.2.1.",
      "Commit 7f0d463 del 2027-01-02. Pull request #61. Añade una entrada de navegación y una tarjeta de inicio de Calculadora Axiom a /simulator, un formulario de cálculo rápido que abre /calc y mantiene sin cambios el espacio de graficación existente /simulator/calculator. Versión del paquete 0.2.1.",
    ),
    date: "2027-01-02",
    committedAt: "2027-01-02T05:27:03.000Z",
    commit: "7f0d463",
    commitFull: "7f0d463910f7739bdf7b0dabf9b5615764bc7200",
    packageVersion: "0.2.1",
    items: [
      {
        id: "simulator-calc-nav-card-form",
        category: "added",
        title: copy("Axiom Calculator navigation, home card, and quick calculation form", "Navegación, tarjeta de inicio y formulario de cálculo rápido de Calculadora Axiom"),
        detail: copy(
          "/simulator now includes an Axiom Calculator / Calculadora Axiom navigation entry in both the SSR shell and interactive workspace navigation, plus a home card linking to /calc with an icon, description, and tags covering arithmetic, algebra, proofs (demostraciones), ternary, qutrits, and T9. A quick calculation form on the simulator home sends a typed query to /calc#q=<encoded query>. The area supports EN/ES and both themes, and the existing graphing workspace /simulator/calculator is unchanged. Commit: 7f0d463.",
          "/simulator ahora incluye una entrada de navegación Calculadora Axiom / Axiom Calculator tanto en el shell SSR como en la navegación interactiva de espacios de trabajo, además de una tarjeta de inicio que enlaza a /calc con un icono, una descripción y etiquetas de aritmética, álgebra, demostraciones (proofs), ternario, qutrits y T9. Un formulario de cálculo rápido en la página de inicio del simulador envía una consulta escrita a /calc#q=<consulta codificada>. El área admite EN/ES y ambos temas, y el espacio de graficación existente /simulator/calculator no cambia. Commit: 7f0d463.",
        ),
        commits: ["7f0d463"],
      },
      {
        id: "simulator-calc-verified",
        category: "verified",
        title: copy("Simulator Calculator unit and e2e coverage", "Cobertura unitaria y e2e de la Calculadora del simulador"),
        detail: copy(
          "Adds src/simulator/simulator-index-calc.test.ts and e2e/simulator-calc.spec.ts covering the navigation entry, home card, quick calculation form, and bilingual and theme behavior. Commit: 7f0d463.",
          "Añade src/simulator/simulator-index-calc.test.ts y e2e/simulator-calc.spec.ts para cubrir la entrada de navegación, la tarjeta de inicio, el formulario de cálculo rápido y el comportamiento bilingüe y de temas. Commit: 7f0d463.",
        ),
        commits: ["7f0d463"],
      },
    ],
  },
  {
    id: "calc-step-by-step-proofs",
    milestone: "Step-by-step proofs",
    title: copy("Step-by-step proofs in the local calculator", "Demostraciones paso a paso en la calculadora local"),
    summary: copy(
      "Commit 9f19ef9 on 2026-12-30. Pull request #60. It adds step-by-step proofs to /calc with numbered justifications, bilingual proof examples, and verifiable checks across algebra, ternary logic, qutrit gates, and the Axiom-T9 CPU. Package version 0.2.1.",
      "Commit 9f19ef9 del 2026-12-30. Pull request #60. Añade demostraciones paso a paso a /calc con justificaciones numeradas, ejemplos bilingües y comprobaciones verificables de álgebra, lógica ternaria, compuertas qutrit y la CPU Axiom-T9. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-30",
    committedAt: "2026-12-31T04:30:47.000Z",
    commit: "9f19ef9",
    commitFull: "9f19ef9cc317ad568f8af72ce29d2ad3d6719cbc",
    packageVersion: "0.2.1",
    items: [
      {
        id: "calc-proofs",
        category: "added",
        title: copy("Step-by-step proofs in /calc", "Demostraciones paso a paso en /calc"),
        detail: copy(
          "/calc recognizes proof queries triggered by demuestra, demostrar, prueba que, prove, show that, verify, or verifica and returns Proved, False with a counterexample, or Not proved within limits. Proofs show numbered steps with justifications rendered in KaTeX. The engine checks polynomial and rational identities with the denominator domain stated, induction for sums of k, k^2, k^3 and geometric sums, exhaustive ternary case tables, qutrit unitarity and matrix identities with exact Q(ω) arithmetic or a stated numeric tolerance, and T9 range facts and programs verified by execution. Results link to /ternary, /qutrit, and /cpu, and the Proofs / Demostraciones example chips cover each proof kind. Commit: 9f19ef9.",
          "/calc reconoce consultas de demostración que empiezan por demuestra, demostrar, prueba que, prove, show that, verify o verifica y devuelve Demostrado, Falso con un contraejemplo o No demostrado dentro de los límites. Las demostraciones muestran pasos numerados con justificaciones renderizadas en KaTeX. El motor comprueba identidades polinómicas y racionales con el dominio de los denominadores indicado, inducción para sumas de k, k^2, k^3 y sumas geométricas, tablas de casos ternarios exhaustivas, unitariedad y identidades matriciales qutrit con aritmética exacta en Q(ω) o una tolerancia numérica indicada, y el rango y los programas T9 verificados por ejecución. Los resultados enlazan a /ternary, /qutrit y /cpu, y los ejemplos Demostraciones / Proofs cubren cada tipo de demostración. Commit: 9f19ef9.",
        ),
        commits: ["9f19ef9"],
      },
      {
        id: "calc-proof-soundness",
        category: "fixed",
        title: copy("Proof soundness and false equation guidance", "Solidez de las demostraciones y guía para ecuaciones falsas"),
        detail: copy(
          "Proof checking was hardened so conjunctions, negations, trapped T9 programs, sqrt, and qualifiers cannot produce false Proved verdicts. Equations that are not identities are reported as not an identity with a counterexample and a suggestion to use solve, in English and Spanish. Commit: 9f19ef9.",
          "Se reforzó la comprobación de demostraciones para que las conjunciones, las negaciones, los programas T9 atrapados, sqrt y los calificativos no puedan producir veredictos Demostrado falsos. Las ecuaciones que no son identidades se informan como no una identidad con un contraejemplo y una sugerencia para usar solve, en inglés y español. Commit: 9f19ef9.",
        ),
        commits: ["9f19ef9"],
      },
    ],
  },
  {
    id: "calc-local-calculator",
    milestone: "Local calculator",
    title: copy("Local calculator for ternary, qutrit, Axiom-T9 CPU, and algebra", "Calculadora local para ternario, qutrits, CPU Axiom-T9 y álgebra"),
    summary: copy(
      "Commit a37ab81 on 2026-12-29. It adds a new /calc page with a fully local calculation engine, step-by-step results, and links that open matching results in the Ternary, Qutrit, and CPU labs, plus a share link for /cpu. Pull request #59.",
      "Commit a37ab81 del 2026-12-29. Añade la página /calc con un motor de cálculo totalmente local, resultados paso a paso y enlaces que abren los resultados correspondientes en los laboratorios Ternary, Qutrit y CPU, además de un enlace para compartir en /cpu. Pull request #59.",
    ),
    date: "2026-12-29",
    committedAt: "2026-12-30T03:20:48.000Z",
    commit: "a37ab81",
    commitFull: "a37ab81d4e93ce3376de9add9c4b24f120df5787",
    packageVersion: "0.2.1",
    items: [
      {
        id: "calc-page",
        category: "added",
        title: copy("Calculator page /calc", "Página de calculadora /calc"),
        detail: copy(
          "/calc evaluates arithmetic with exact fractions, linear and quadratic equations, polynomial simplification, balanced ternary conversions, arithmetic and gates, qutrit gates and states, and Axiom-T9 encoding, instruction explanations, and programs. Every result shows the interpretation, the answer, and step-by-step details in English and Spanish. The page keeps a local history, supports share links with #q=, and offers example queries for each domain. When a result corresponds to a lab, an Open in lab link loads it in /ternary, /qutrit, or /cpu. Commit: a37ab81.",
          "/calc evalúa aritmética con fracciones exactas, ecuaciones lineales y cuadráticas, simplificación de polinomios, conversiones de ternario balanceado, aritmética y compuertas, compuertas y estados de qutrits, y codificación, explicación de instrucciones y programas de Axiom-T9. Cada resultado muestra la interpretación, la respuesta y los pasos en inglés y español. La página guarda un historial local, admite enlaces para compartir con #q= y ofrece consultas de ejemplo para cada dominio. Cuando un resultado corresponde a un laboratorio, el enlace Abrir en el laboratorio lo carga en /ternary, /qutrit o /cpu. Commit: a37ab81.",
        ),
        commits: ["a37ab81"],
      },
      {
        id: "calc-cpu-share",
        category: "added",
        title: copy("Share links for the Virtual CPU", "Enlaces para compartir de la CPU virtual"),
        detail: copy(
          "/cpu gains a Share button and #s= links that load a shared program, with readable errors for invalid links in English and Spanish. Commit: a37ab81.",
          "/cpu incorpora un botón Compartir y enlaces #s= que cargan un programa compartido, con errores legibles para enlaces no válidos en inglés y español. Commit: a37ab81.",
        ),
        commits: ["a37ab81"],
      },
      {
        id: "calc-classification-robustness",
        category: "fixed",
        title: copy("Calculator query classification and robustness", "Clasificación de consultas y robustez de la calculadora"),
        detail: copy(
          "NEG, MIN, and MAX with trit literals are evaluated as ternary gates instead of CPU instructions, single-line run programs, resuelve equations, and reversed truth-table queries are recognized, and a CPU program that runs past its last instruction without HALT ends with a clear explanation instead of an OUT_OF_BOUNDS trap. Clear and Clear history remove the #q= hash so a reload does not restore the cleared query, browser Back and Forward move between calculations, the interpretation label is shown once, over-limit input is not stored in history or the URL, and a blocked localStorage no longer raises an error. Scrollable result tables and traces are keyboard focusable, and the active language button meets WCAG AA contrast. Follow-up fixes: a multiline arithmetic expression such as 2 + 3 * 4 followed by + 1 on the next line is evaluated as arithmetic unless the lines look like real T9 assembly, arithmetic results show intermediate reductions in precedence order (2 + 3 * 4 becomes 2 + 12, then 14), and the shared theme toggle label follows the selected language in English and Spanish. Commit: 17b11b5. Commit: a37ab81.",
          "NEG, MIN y MAX con literales trit se evalúan como compuertas ternarias en lugar de instrucciones de la CPU; se reconocen los programas run de una línea, las ecuaciones con resuelve y las consultas de tabla de verdad en orden inverso, y un programa de CPU que pasa de su última instrucción sin HALT termina con una explicación clara en lugar de una trampa OUT_OF_BOUNDS. Limpiar y Borrar historial quitan el hash #q= para que al recargar no vuelva la consulta borrada, los botones Atrás y Adelante del navegador recorren los cálculos, la etiqueta de interpretación aparece una sola vez, las entradas que superan el límite no se guardan en el historial ni en la URL, y un localStorage bloqueado ya no genera un error. Las tablas de resultados y las trazas con desplazamiento reciben el foco del teclado, y el botón de idioma activo cumple el contraste WCAG AA. Correcciones posteriores: una expresión aritmética de varias líneas, como 2 + 3 * 4 seguida de + 1 en la línea siguiente, se evalúa como aritmética salvo que las líneas parezcan ensamblador T9 real, los resultados aritméticos muestran reducciones intermedias en orden de precedencia (2 + 3 * 4 pasa a 2 + 12 y luego a 14), y la etiqueta del botón de tema compartido sigue el idioma seleccionado en inglés y español. Commit: 17b11b5. Commit: a37ab81.",
        ),
        commits: ["a37ab81", "17b11b5"],
      },
    ],
  },
  {
    id: "labs-qa-p2-stability",
    milestone: "Labs QA P2 stability fixes",
    title: copy("Stability, accessibility, and performance fixes across Ternary, Qutrit, and CPU labs", "Correcciones de estabilidad, accesibilidad y rendimiento en los laboratorios Ternary, Qutrit y CPU"),
    summary: copy(
      "Commit 1740fae on 2026-12-29. It resolves QA findings and improves usability and resource use in /ternary, /qutrit, and /cpu, with more complete Spanish translations and a document language that follows the selected language.",
      "Commit 1740fae del 2026-12-29. Resuelve hallazgos de QA y mejora la usabilidad y el uso de recursos en /ternary, /qutrit y /cpu, con traducciones al español más completas y un idioma del documento que sigue el idioma seleccionado.",
    ),
    date: "2026-12-29",
    committedAt: "2026-12-29T23:51:15.000Z",
    commit: "1740fae",
    commitFull: "1740faed5d1189a24014a7eec088a8e32059388e",
    packageVersion: "0.2.1",
    items: [
      {
        id: "labs-qa-p2-ternary",
        category: "fixed",
        title: copy("Ternary Lab mobile header and Spanish workbench", "Encabezado móvil y entorno en español de Ternary Lab"),
        detail: copy(
          "/ternary uses a compact two-row mobile header that shrinks from 371 px to about 105 px at 360 px and scrolls away with the page. Its modules, gate descriptions, validation messages, and sharing errors are available in Spanish. Fixes also cover stale gate tooltips, empty circuits, cyclic shared links, sequential preset inputs, automatic evaluation after input changes, restored circuit names, shortcuts dialog and node accessibility, light-theme output contrast, and mobile tab scrolling hints. Commit: d1abc49.",
          "/ternary usa un encabezado móvil compacto de dos filas que pasa de 371 px a unos 105 px en pantallas de 360 px y se desplaza junto con la página. Sus módulos, descripciones de compuertas, mensajes de validación y errores al compartir están disponibles en español. También se corrigen las descripciones emergentes de compuertas que quedaban en pantalla, los circuitos vacíos, los enlaces compartidos con ciclos, las entradas de preajustes secuenciales, la evaluación automática al cambiar entradas, la restauración de nombres de circuitos, la accesibilidad del diálogo de atajos y de los nodos, el contraste de las salidas en el tema claro y la indicación de desplazamiento de las pestañas móviles. Commit: d1abc49.",
        ),
        commits: ["d1abc49"],
      },
      {
        id: "labs-qa-p2-qutrit",
        category: "fixed",
        title: copy("Qutrit Lab bounded imports, shared links, and accessible controls", "Importaciones limitadas, enlaces compartidos y controles accesibles en Qutrit Lab"),
        detail: copy(
          "/qutrit rejects imported files over 256 KB and circuits over 512 steps with translated messages while keeping the current circuit. Shared #s= links load in the same tab, and sharing notices are available in English and Spanish. The angle and step sliders expose accessible names and values. Docs and Math render formulas correctly, the 3D viewer supports keyboard rotation and a fallback message, mobile theme and undo/redo buttons use clear SVG icons, metrics and presets are translated, and the Math tab renders only expanded steps to reduce memory and DOM usage. Commit: 17ac80e, 9f1e41a, a64de50, 6993b71.",
          "/qutrit rechaza archivos importados de más de 256 KB y circuitos de más de 512 pasos con mensajes traducidos, y conserva el circuito actual. Los enlaces compartidos #s= se cargan en la misma pestaña y los avisos al compartir están disponibles en inglés y español. Los controles deslizantes de ángulo y de pasos tienen nombres y valores accesibles. Docs y Matemática muestran correctamente las fórmulas, el visor 3D permite rotar con el teclado y muestra un aviso alternativo, los botones móviles de tema, deshacer y rehacer usan iconos SVG claros, las métricas y los preajustes están traducidos, y la pestaña Matemática solo renderiza los pasos expandidos para reducir la memoria y el DOM. Commit: 17ac80e, 9f1e41a, a64de50, 6993b71.",
        ),
        commits: ["17ac80e", "9f1e41a", "a64de50", "6993b71"],
      },
      {
        id: "labs-qa-p2-cpu",
        category: "fixed",
        title: copy("Virtual CPU consistent execution, bounded imports, and contrast", "Ejecución coherente, importaciones limitadas y contraste en Virtual CPU"),
        detail: copy(
          "/cpu blocks Run, Step, and Play after the source is edited or imported, or when assembly fails, until the program is assembled again. Ctrl/Cmd+Enter assembles from inside the editor, and Play stops at Max Cycles. Imports over 64 KB or 2,000 lines are rejected with clear messages. Both themes meet WCAG AA contrast and show visible keyboard focus. Empty programs are rejected, all assembler errors are reported together, presets and errors are translated into Spanish, and long execution traces render far fewer DOM nodes. Commit: 3b8d8eb.",
          "/cpu bloquea Run, Step y Play después de editar o importar el código, o cuando falla el ensamblado, hasta que el programa se vuelva a ensamblar. Ctrl/Cmd+Enter ensambla desde el editor y Play se detiene al llegar a Max Cycles. Las importaciones de más de 64 KB o 2.000 líneas se rechazan con mensajes claros. Ambos temas cumplen el contraste WCAG AA y muestran el foco del teclado. Los programas vacíos se rechazan, todos los errores del ensamblador se muestran juntos, los preajustes y los errores están traducidos al español, y las trazas de ejecución largas renderizan muchos menos nodos DOM. Commit: 3b8d8eb.",
        ),
        commits: ["3b8d8eb"],
      },
      {
        id: "labs-qa-p2-language",
        category: "fixed",
        title: copy("Document language follows lab settings", "El idioma del documento sigue la configuración del laboratorio"),
        detail: copy(
          "Each of the three lab pages sets the document language to English or Spanish after hydration, matching the selected language, and restores the previous document language when leaving the lab. Commit: 6993b71.",
          "Cada una de las tres páginas de laboratorio establece el idioma del documento en inglés o español después de la hidratación, según el idioma seleccionado, y restaura el idioma anterior del documento al salir del laboratorio. Commit: 6993b71.",
        ),
        commits: ["6993b71"],
      },
      {
        id: "labs-qa-p2-verified",
        category: "verified",
        title: copy("Lab regression and Playwright coverage", "Cobertura de regresión y de Playwright de los laboratorios"),
        detail: copy(
          "Adds unit and component regression tests in src/lib/cpu, src/lib/qutrit, src/lib/ternary, src/components/cpu, src/components/qutrit and src/components/ternary, extends e2e/cpu-lab.spec.ts, and adds e2e/qutrit-qa-p2.spec.ts and e2e/ternary-qa-p2.spec.ts. Commit: 6993b71.",
          "Añade pruebas de regresión unitarias y de componentes en src/lib/cpu, src/lib/qutrit, src/lib/ternary, src/components/cpu, src/components/qutrit y src/components/ternary, amplía e2e/cpu-lab.spec.ts y añade e2e/qutrit-qa-p2.spec.ts y e2e/ternary-qa-p2.spec.ts. Commit: 6993b71.",
        ),
        commits: ["6993b71"],
      },
      {
        id: "labs-qa-p2-requa",
        category: "fixed",
        title: copy("Re-QA follow-up fixes for the three labs", "Correcciones de seguimiento de la nueva QA en los tres laboratorios"),
        detail: copy(
          "/cpu disables Play and the Space shortcut once the CPU is halted or trapped, lets the import error banner be dismissed, clears it on edit, preset, assemble, reset, and language change, translates schema validation details into Spanish, and labels the trace expansion button with the total row count. /qutrit keeps the current circuit when a same-tab #s= link is invalid, renders the P1 and P2 docs formulas without KaTeX errors, shows palette tooltips for P1, P2, and CZ3 without raw TeX braces, and translates the error for saved circuits over 512 steps. /ternary loads same-tab #s= share links without a reload and keeps the current circuit when a link is invalid, stops the header from sticking below the large breakpoint and keeps the Spanish desktop header on one row, localizes the default circuit name and gives it an accessible label, uses singular '1 trit' in Research, asks for confirmation before resetting an edited circuit, gives the module scroll buttons distinct labels, and evaluates saved circuits when they are loaded. Commit: 1740fae.",
          "/cpu desactiva Reproducir y el atajo Espacio cuando la CPU está detenida o en trampa, permite cerrar el aviso de error de importación, lo borra al editar, cambiar de preajuste, ensamblar, reiniciar o cambiar de idioma, traduce al español los detalles de validación del esquema y etiqueta el botón de expansión de la traza con el total de filas. /qutrit conserva el circuito actual cuando un enlace #s= no válido se abre en la misma pestaña, muestra las fórmulas de P1 y P2 en Docs sin errores de KaTeX, presenta las descripciones emergentes de P1, P2 y CZ3 sin llaves TeX sin procesar y traduce el error de los circuitos guardados de más de 512 pasos. /ternary carga los enlaces compartidos #s= en la misma pestaña sin recargar y conserva el circuito actual si el enlace no es válido, deja de fijar el encabezado por debajo del punto de corte grande y mantiene el encabezado de escritorio en español en una sola fila, localiza el nombre de circuito predeterminado y le da una etiqueta accesible, usa el singular '1 trit' en Investigación, pide confirmación antes de reiniciar un circuito editado, da etiquetas distintas a los botones de desplazamiento de módulos y evalúa los circuitos guardados al cargarlos. Commit: 1740fae.",
        ),
        commits: ["1740fae"],
      },
    ],
  },
  {
    id: "qutrit-3d-bloch-analog",
    milestone: "Qutrit Lab 3D Bloch-analog viewer",
    title: copy("Qutrit Lab interactive 3D Bloch-analog viewer", "Visor 3D interactivo análogo a Bloch en Qutrit Lab"),
    summary: copy(
      "Pull request #54 merged onto main as 2c81f31 on 2026-12-25. It adds an interactive 3D Bloch-analog viewer to the /qutrit Phases panel, grounded in three peer-reviewed representations of SU(3) / spin-1 state space, as mathematical state-space geometry only. Package version 0.2.1.",
      "El pull request #54 se fusionó en main como 2c81f31 el 2026-12-25. Añade un visor 3D interactivo análogo a Bloch en el panel Phases de /qutrit, basado en tres representaciones revisadas por pares del espacio de estados SU(3) / espín 1, únicamente como geometría matemática del espacio de estados. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-25",
    committedAt: "2026-12-25T10:49:22.000Z",
    commit: "2c81f31",
    commitFull: "2c81f314f1d5d7fd7bd77013a57a193a6407ffdc",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-3d-majorana-husimi",
        category: "added",
        title: copy("Majorana stars and spin-1 Husimi Q surface", "Estrellas de Majorana y superficie de Husimi Q de espín 1"),
        detail: copy(
          "src/lib/qutrit/bloch3d.ts and src/components/qutrit/qutrit-bloch-3d.tsx add the default view: the spin-1 Husimi surface Q(θ,φ) = ⟨n|ρ|n⟩ plus the two Majorana stars (1932) for numerically pure states, with basis mapping |0⟩, |1⟩, |2⟩ ↔ |+1⟩, |0⟩, |−1⟩; mixed states show a stars-undefined badge. Merged as 2c81f31 (PR #54).",
          "src/lib/qutrit/bloch3d.ts y src/components/qutrit/qutrit-bloch-3d.tsx añaden la vista por defecto: la superficie de Husimi de espín 1 Q(θ,φ) = ⟨n|ρ|n⟩ junto con las dos estrellas de Majorana (1932) para estados numéricamente puros, con el mapeo de base |0⟩, |1⟩, |2⟩ ↔ |+1⟩, |0⟩, |−1⟩; los estados mixtos muestran un aviso de estrellas no definidas. Fusionado como 2c81f31 (PR #54).",
        ),
        commits: ["2c81f31"],
      },
      {
        id: "qutrit-3d-omega3-ellipsoid",
        category: "added",
        title: copy("Ω₃ (SU(3)) sections and polarization ellipsoid", "Secciones Ω₃ (SU(3)) y elipsoide de polarización"),
        detail: copy(
          "The viewer also draws Ω₃ sections (Goyal et al., J. Phys. A 49, 165203, 2016) with the exact det ρ ≥ 0 boundary for (λ₃,λ₈,λ₁), (λ₁,λ₂,λ₈), (λ₁,λ₄,λ₆) and (λ₁,λ₂,λ₃), and the polarization ellipsoid (Kurzyński et al., Phys. Rev. A 93, 062126, 2016) with a = ⟨S⟩ and degenerate det R ≈ 0 handling. Merged as 2c81f31 (PR #54).",
          "El visor también dibuja secciones Ω₃ (Goyal et al., J. Phys. A 49, 165203, 2016) con la frontera exacta det ρ ≥ 0 para (λ₃,λ₈,λ₁), (λ₁,λ₂,λ₈), (λ₁,λ₄,λ₆) y (λ₁,λ₂,λ₃), y el elipsoide de polarización (Kurzyński et al., Phys. Rev. A 93, 062126, 2016) con a = ⟨S⟩ y manejo del caso degenerado det R ≈ 0. Fusionado como 2c81f31 (PR #54).",
        ),
        commits: ["2c81f31"],
      },
      {
        id: "qutrit-3d-viewer-ui",
        category: "added",
        title: copy("Dependency-free canvas viewer with orbit controls", "Visor en canvas sin dependencias con controles de órbita"),
        detail: copy(
          "A DPR-aware canvas renderer with drag-to-orbit and reset, dark and light themes, EN/ES, a 360px layout, and a q₀/q₁/q₂ selector for multi-qutrit registers; the existing SU(2) disks, HSV wheel and Argand clocks stay unchanged. Merged as 2c81f31 (PR #54).",
          "Un renderizador en canvas adaptado al DPR con órbita por arrastre y reinicio, temas oscuro y claro, EN/ES, diseño para 360px y un selector q₀/q₁/q₂ para registros de varios qutrits; los discos SU(2), la rueda HSV y los relojes de Argand existentes no cambian. Fusionado como 2c81f31 (PR #54).",
        ),
        commits: ["2c81f31"],
      },
      {
        id: "qutrit-3d-verified",
        category: "verified",
        title: copy("3D viewer unit and Playwright coverage", "Cobertura unitaria y de Playwright del visor 3D"),
        detail: copy(
          "Adds src/lib/qutrit/bloch3d.test.ts, src/components/qutrit/qutrit-bloch-3d.test.tsx and e2e/qutrit-3d-bloch.spec.ts. Merged as 2c81f31 (PR #54).",
          "Añade src/lib/qutrit/bloch3d.test.ts, src/components/qutrit/qutrit-bloch-3d.test.tsx y e2e/qutrit-3d-bloch.spec.ts. Fusionado como 2c81f31 (PR #54).",
        ),
        commits: ["2c81f31"],
      },
    ],
  },
  {
    id: "ternary-wire-schematic",
    milestone: "Ternary Lab wire-schematic circuit editor",
    title: copy("Ternary Lab circuit editor aligned with the wire-schematic design", "Editor de circuitos de Ternary Lab alineado con el diseño de esquema de cables"),
    summary: copy(
      "Pull request #53 merged onto main as 9a1e95f on 2026-12-25. It replaces the card-and-dropdown depth columns of the classical /ternary circuit editor with a wire schematic canvas aligned with the Qutrit Lab and Quantum Lab designs, keeping classical ternary DAG semantics, persistence, share URLs and drag-and-drop. Package version 0.2.1.",
      "El pull request #53 se fusionó en main como 9a1e95f el 2026-12-25. Sustituye las columnas por profundidad de tarjetas y desplegables del editor de circuitos clásico de /ternary por un lienzo de esquema de cables alineado con los diseños de Qutrit Lab y Quantum Lab, conservando la semántica de DAG ternario clásico, la persistencia, las URL compartidas y arrastrar y soltar. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-25",
    committedAt: "2026-12-25T10:47:30.000Z",
    commit: "9a1e95f",
    commitFull: "9a1e95f4adca106ad06e35389cc8c67ab43fda51",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-schematic-canvas",
        category: "added",
        title: copy("Schematic canvas with input rails, gate tiles and output probes", "Lienzo de esquema con rieles de entrada, fichas de compuertas y sondas de salida"),
        detail: copy(
          "src/components/ternary/circuit/circuit-canvas.tsx adds a dotted-grid canvas with IN · t1..tk · OUT column headers, left rail-head pills that cycle the trit value on click, category-colored gate tiles (unary, binary, COMPARE) with live trit badges, and right-hand OUT probes. Merged as 9a1e95f (PR #53).",
          "src/components/ternary/circuit/circuit-canvas.tsx añade un lienzo de cuadrícula punteada con cabeceras de columna IN · t1..tk · OUT, píldoras de riel a la izquierda que cambian el valor del trit al hacer clic, fichas de compuertas coloreadas por categoría (unarias, binarias, COMPARE) con insignias de trit en vivo y sondas OUT a la derecha. Fusionado como 9a1e95f (PR #53).",
        ),
        commits: ["9a1e95f"],
      },
      {
        id: "ternary-schematic-wires-inspector",
        category: "added",
        title: copy("Orthogonal signal-colored wires and node inspector", "Cables ortogonales coloreados por señal e inspector de nodos"),
        detail: copy(
          "src/components/ternary/circuit/circuit-wires.tsx and circuit-layout.ts route orthogonal SVG wires colored by live trit value, with fan-out junctions and dashed stubs for unwired ports; circuit-inspector.tsx opens a panel below the canvas for port wiring, label/value editing and delete. Merged as 9a1e95f (PR #53).",
          "src/components/ternary/circuit/circuit-wires.tsx y circuit-layout.ts trazan cables SVG ortogonales coloreados según el valor de trit en vivo, con uniones de fan-out y extremos discontinuos para puertos sin cablear; circuit-inspector.tsx abre un panel bajo el lienzo para cablear puertos, editar etiquetas/valores y eliminar. Fusionado como 9a1e95f (PR #53).",
        ),
        commits: ["9a1e95f"],
      },
      {
        id: "ternary-schematic-verified",
        category: "verified",
        title: copy("Layout and editor tests for the schematic", "Pruebas de disposición y del editor para el esquema"),
        detail: copy(
          "Adds circuit-layout.test.ts and extends circuit-editor.test.tsx and e2e/ternary-lab.spec.ts with schematic, inspector, delete and 360px checks; ADR-008 isolation kept with no cross-lab imports. Merged as 9a1e95f (PR #53).",
          "Añade circuit-layout.test.ts y amplía circuit-editor.test.tsx y e2e/ternary-lab.spec.ts con comprobaciones del esquema, el inspector, la eliminación y 360px; se mantiene el aislamiento ADR-008 sin importaciones entre laboratorios. Fusionado como 9a1e95f (PR #53).",
        ),
        commits: ["9a1e95f"],
      },
    ],
  },
  {
    id: "qutrit-wave-2c-integration",
    milestone: "Qutrit Lab Wave 2C integration",
    title: copy("Qutrit Lab lazy Phases, Math and Docs tabs with 3-qutrit UI polish", "Pestañas perezosas Phases, Math y Docs de Qutrit Lab con pulido de la interfaz de 3 qutrits"),
    summary: copy(
      "Pull request #52 merged onto main as b549fd2 on 2026-12-23. It wires the Wave 2B panels into /qutrit as lazy Phases, Math and Docs tabs and polishes the 3-qutrit UI. Package version 0.2.1.",
      "El pull request #52 se fusionó en main como b549fd2 el 2026-12-23. Integra los paneles de la Wave 2B en /qutrit como pestañas perezosas Phases, Math y Docs y pule la interfaz de 3 qutrits. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-23",
    committedAt: "2026-12-23T11:01:44.000Z",
    commit: "b549fd2",
    commitFull: "b549fd20acce3e3edfc5bed10c8cfb104700d853",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-2c-lazy-tabs",
        category: "added",
        title: copy("Lazy Phases, Math and Docs tabs", "Pestañas perezosas Phases, Math y Docs"),
        detail: copy(
          "src/components/qutrit/qutrit-lab.tsx loads the Phases/Fases (key 5), Math/Matemática (key 6) and Docs (key 7) tabs with next/dynamic, feeds them the live circuit snapshot, and adds click-to-docs buttons on placed gates and under the palette hover card. Merged as b549fd2 (PR #52).",
          "src/components/qutrit/qutrit-lab.tsx carga las pestañas Phases/Fases (tecla 5), Math/Matemática (tecla 6) y Docs (tecla 7) con next/dynamic, les pasa el estado vivo del circuito y añade botones de acceso a Docs en las compuertas colocadas y bajo la tarjeta emergente de la paleta. Fusionado como b549fd2 (PR #52).",
        ),
        commits: ["b549fd2"],
      },
      {
        id: "qutrit-2c-initial-state-fix",
        category: "fixed",
        title: copy("Sidebar initial-state quick buttons and mobile overlap fixes", "Botones rápidos de estado inicial de la barra lateral y correcciones de solapamiento en móvil"),
        detail: copy(
          "Fixes a bug where |001⟩ in 2/3-qutrit mode set wire q0 instead of the last wire; hover tooltips are suppressed below 640px, the page header is sticky only from lg up, the wire column header keeps the delete button clear of the label, and the Math panel intro renders its inline KaTeX. Merged as b549fd2 (PR #52).",
          "Corrige un error por el que |001⟩ en modo de 2/3 qutrits fijaba el cable q0 en lugar del último cable; las ayudas emergentes se suprimen por debajo de 640px, la cabecera de página solo es fija desde lg, la cabecera de columna del cable mantiene el botón de eliminar separado de la etiqueta y la introducción del panel Math renderiza su KaTeX en línea. Fusionado como b549fd2 (PR #52).",
        ),
        commits: ["b549fd2"],
      },
      {
        id: "qutrit-2c-verified",
        category: "verified",
        title: copy("Wave 2C component and E2E tests", "Pruebas de componentes y E2E de la Wave 2C"),
        detail: copy(
          "Adds qutrit-2c-wire.test.tsx and extends e2e/qutrit-p1-ux.spec.ts (GHZ3, Phases/Math/Docs, EN/ES, 360px) and e2e/qutrit-lab.spec.ts (tab count 7). Merged as b549fd2 (PR #52).",
          "Añade qutrit-2c-wire.test.tsx y amplía e2e/qutrit-p1-ux.spec.ts (GHZ3, Phases/Math/Docs, EN/ES, 360px) y e2e/qutrit-lab.spec.ts (7 pestañas). Fusionado como b549fd2 (PR #52).",
        ),
        commits: ["b549fd2"],
      },
    ],
  },
  {
    id: "qutrit-wave-2b-panels",
    milestone: "Qutrit Lab Wave 2B panels",
    title: copy("Qutrit Lab standalone gate docs, phase and math derivation panels", "Paneles independientes de documentación de compuertas, fase y derivación matemática de Qutrit Lab"),
    summary: copy(
      "Pull request #51 merged onto main as 6ef2390 on 2026-12-23. It adds three standalone bilingual panels and shared KaTeX helpers under src/components/qutrit, not yet wired into qutrit-lab.tsx. Package version 0.2.1.",
      "El pull request #51 se fusionó en main como 6ef2390 el 2026-12-23. Añade tres paneles bilingües independientes y utilidades KaTeX compartidas en src/components/qutrit, todavía sin integrar en qutrit-lab.tsx. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-23",
    committedAt: "2026-12-23T10:44:13.000Z",
    commit: "6ef2390",
    commitFull: "6ef23909189e18e3771f11ddbd501f346bc4d3e8",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-2b-panels",
        category: "added",
        title: copy("GateDocsPanel, PhasePanel and MathPanel", "GateDocsPanel, PhasePanel y MathPanel"),
        detail: copy(
          "gate-docs-panel.tsx lists all 19 gates with search, category pills and a detail card; phase-panel.tsx draws a probability-simplex triangle per qutrit, SU(2) phase disks, an HSV phase wheel and Argand clocks; math-panel.tsx shows a symbolic/polar derivation with a step timeline. Merged as 6ef2390 (PR #51).",
          "gate-docs-panel.tsx lista las 19 compuertas con búsqueda, píldoras de categoría y una tarjeta de detalle; phase-panel.tsx dibuja un triángulo simplex de probabilidades por qutrit, discos de fase SU(2), una rueda de fase HSV y relojes de Argand; math-panel.tsx muestra una derivación simbólica/polar con una línea de tiempo de pasos. Fusionado como 6ef2390 (PR #51).",
        ),
        commits: ["6ef2390"],
      },
      {
        id: "qutrit-2b-katex",
        category: "added",
        title: copy("Shared KaTeX helpers and panel styles", "Utilidades KaTeX compartidas y estilos de paneles"),
        detail: copy(
          "qutrit-katex.tsx adds QutritTex, QutritMathText and renderQutritTex and imports katex.min.css; qutrit-panels.css adds shared tokens aligned with qutrit-theme.css. Merged as 6ef2390 (PR #51).",
          "qutrit-katex.tsx añade QutritTex, QutritMathText y renderQutritTex e importa katex.min.css; qutrit-panels.css añade tokens compartidos alineados con qutrit-theme.css. Fusionado como 6ef2390 (PR #51).",
        ),
        commits: ["6ef2390"],
      },
    ],
  },
  {
    id: "qutrit-wave-2a-circuit-ux",
    milestone: "Qutrit Lab Wave 2A circuit UX",
    title: copy("Qutrit Lab circuit UX: drag-reorder, delete, 3-qutrit mode, initial states and tooltips", "UX de circuitos de Qutrit Lab: reordenar arrastrando, eliminar, modo de 3 qutrits, estados iniciales y ayudas emergentes"),
    summary: copy(
      "Pull request #50 merged onto main as 02d64fe on 2026-12-23. It upgrades the /qutrit circuit editor with placed-gate drag and drop, deletion, a 1 | 2 | 3 mode switcher, per-wire initial states and gate tooltips. Package version 0.2.1.",
      "El pull request #50 se fusionó en main como 02d64fe el 2026-12-23. Mejora el editor de circuitos de /qutrit con arrastrar y soltar compuertas colocadas, eliminación, un selector de modo 1 | 2 | 3, estados iniciales por cable y ayudas emergentes de compuertas. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-23",
    committedAt: "2026-12-23T10:41:08.000Z",
    commit: "02d64fe",
    commitFull: "02d64fe6e610ac155f8445cbc1db53c6205cdfd6",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-2a-drag-delete",
        category: "added",
        title: copy("Placed-gate drag and drop and deletion", "Arrastrar y soltar y eliminación de compuertas colocadas"),
        detail: copy(
          "Placed gates can be reordered to any slot or moved across wires (moveStep, moveStepToWire in gate-dnd.ts), with Escape or drop-outside cancelling; each placed gate gets an accessible × button and Delete/Backspace removes the selected gate. Merged as 02d64fe (PR #50).",
          "Las compuertas colocadas se pueden reordenar a cualquier posición o mover entre cables (moveStep, moveStepToWire en gate-dnd.ts), y Escape o soltar fuera cancela; cada compuerta colocada recibe un botón × accesible y Delete/Backspace elimina la compuerta seleccionada. Fusionado como 02d64fe (PR #50).",
        ),
        commits: ["02d64fe"],
      },
      {
        id: "qutrit-2a-mode3-initial-tooltips",
        category: "added",
        title: copy("3-qutrit mode, per-wire initial states and tooltips", "Modo de 3 qutrits, estados iniciales por cable y ayudas emergentes"),
        detail: copy(
          "A 1 | 2 | 3 mode switcher shows three wires with connectors across q0..q2 and the QUTRIT_PRESETS_3Q presets; per-wire initial-state selects (|0⟩, |1⟩, |2⟩, |+⟩, |ω⟩, |ω²⟩, (|0⟩+|1⟩)/√2) persist in initialQutrits and #s= share URLs; palette and placed gates show bilingual tooltips. Merged as 02d64fe (PR #50).",
          "Un selector de modo 1 | 2 | 3 muestra tres cables con conectores entre q0..q2 y los preajustes QUTRIT_PRESETS_3Q; los selectores de estado inicial por cable (|0⟩, |1⟩, |2⟩, |+⟩, |ω⟩, |ω²⟩, (|0⟩+|1⟩)/√2) se conservan en initialQutrits y en las URL compartidas #s=; las compuertas de la paleta y las colocadas muestran ayudas emergentes bilingües. Fusionado como 02d64fe (PR #50).",
        ),
        commits: ["02d64fe"],
      },
    ],
  },
  {
    id: "qutrit-3q-engine",
    milestone: "Qutrit Lab 3-qutrit engine",
    title: copy("Qutrit engine extended to 3 qutrits with phase, math derivation and bilingual gate docs", "Motor de qutrits ampliado a 3 qutrits con fase, derivación matemática y documentación bilingüe de compuertas"),
    summary: copy(
      "Pull request #49 merged onto main as 48c59fb on 2026-12-23. It extends the qutrit simulation engine and data layer to 1, 2 and 3 qutrits (Hilbert space up to C^27) and adds phase, derivation and gate-documentation data. Package version 0.2.1.",
      "El pull request #49 se fusionó en main como 48c59fb el 2026-12-23. Amplía el motor de simulación de qutrits y su capa de datos a 1, 2 y 3 qutrits (espacio de Hilbert hasta C^27) y añade datos de fase, derivación y documentación de compuertas. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-23",
    committedAt: "2026-12-23T10:20:57.000Z",
    commit: "48c59fb",
    commitFull: "48c59fb363378c8f5d79d0705c81226eba7d3763",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-3q-states",
        category: "added",
        title: copy("1/2/3-qutrit states, gates, noise and serialization", "Estados, compuertas, ruido y serialización de 1/2/3 qutrits"),
        detail: copy(
          "src/lib/qutrit/state.ts, circuit.ts, density.ts, measurement.ts, gates.ts, noise.ts and noisy-circuit.ts support 3 qutrits with stride-based gate and Kraus updates; serialization.ts adds v1/v2 documents with per-qutrit initial states, and QUTRIT_PRESETS_3Q adds ghz3, sum-chain-3 and fourier-entangle-3. Merged as 48c59fb (PR #49).",
          "src/lib/qutrit/state.ts, circuit.ts, density.ts, measurement.ts, gates.ts, noise.ts y noisy-circuit.ts admiten 3 qutrits con actualizaciones de compuertas y Kraus basadas en strides; serialization.ts añade documentos v1/v2 con estados iniciales por qutrit, y QUTRIT_PRESETS_3Q añade ghz3, sum-chain-3 y fourier-entangle-3. Fusionado como 48c59fb (PR #49).",
        ),
        commits: ["48c59fb"],
      },
      {
        id: "qutrit-3q-phase-math-docs",
        category: "added",
        title: copy("Phase extraction, math derivation and bilingual gate docs", "Extracción de fase, derivación matemática y documentación bilingüe de compuertas"),
        detail: copy(
          "phase.ts extracts per-basis and relative phases, math-derivation.ts builds a step-by-step LaTeX derivation of the circuit, and src/components/qutrit/gate-docs.ts adds EN/ES documentation for each gate; the canvas renders q₀/q₁/q₂ rows in mode 3. Merged as 48c59fb (PR #49).",
          "phase.ts extrae fases por base y relativas, math-derivation.ts construye una derivación paso a paso en LaTeX del circuito y src/components/qutrit/gate-docs.ts añade documentación EN/ES de cada compuerta; el lienzo muestra las filas q₀/q₁/q₂ en modo 3. Fusionado como 48c59fb (PR #49).",
        ),
        commits: ["48c59fb"],
      },
      {
        id: "qutrit-3q-verified",
        category: "verified",
        title: copy("3-qutrit engine tests", "Pruebas del motor de 3 qutrits"),
        detail: copy(
          "Adds qutrit-3q.test.ts, phase.test.ts, math-derivation.test.ts and gate-docs.test.tsx, plus qutrit-lab-mode3.test.tsx. Merged as 48c59fb (PR #49).",
          "Añade qutrit-3q.test.ts, phase.test.ts, math-derivation.test.ts y gate-docs.test.tsx, además de qutrit-lab-mode3.test.tsx. Fusionado como 48c59fb (PR #49).",
        ),
        commits: ["48c59fb"],
      },
    ],
  },
  {
    id: "simulator-p1-portability",
    milestone: "Simulator P1 portability",
    title: copy("P1 portability: WebGL fallbacks, mobile layouts, landing 320px fix and PWA manifest", "Portabilidad P1: alternativas WebGL, diseños móviles, corrección de la landing a 320px y manifiesto PWA"),
    summary: copy(
      "Pull request #42 merged onto main as 0cd4072 on 2026-12-23. It adds WebGL fallbacks and context-loss recovery, mobile layouts at 360px, a landing fix at 320px and a PWA manifest. Package version 0.2.1.",
      "El pull request #42 se fusionó en main como 0cd4072 el 2026-12-23. Añade alternativas WebGL y recuperación ante pérdida de contexto, diseños móviles a 360px, una corrección de la landing a 320px y un manifiesto PWA. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-23",
    committedAt: "2026-12-23T08:21:53.000Z",
    commit: "0cd4072",
    commitFull: "0cd407225354dfc9eaf646a057d41975d1452784",
    packageVersion: "0.2.1",
    items: [
      {
        id: "simulator-webgl-status",
        category: "added",
        title: copy("WebGL fallbacks and context-loss recovery", "Alternativas WebGL y recuperación ante pérdida de contexto"),
        detail: copy(
          "webgl/WebGLStatus.tsx adds useWebGLStatus and WebGLStatusOverlay, wired into Bloch Sphere, Fractal Lab, 4D, Topology, Calculator 3D and Quantum Lab spheres, with a reload on webglcontextrestored. Merged as 0cd4072 (PR #42).",
          "webgl/WebGLStatus.tsx añade useWebGLStatus y WebGLStatusOverlay, conectados a la esfera de Bloch, Fractal Lab, 4D, Topología, Calculadora 3D y las esferas de Quantum Lab, con recarga en webglcontextrestored. Fusionado como 0cd4072 (PR #42).",
        ),
        commits: ["0cd4072"],
      },
      {
        id: "simulator-mobile-pwa",
        category: "added",
        title: copy("Mobile layouts and PWA manifest", "Diseños móviles y manifiesto PWA"),
        detail: copy(
          "/simulator/life stacks vertically below md, WorkspaceShell and the Fractal panel turn the control panel into a bottom sheet on mobile, and public/manifest.webmanifest is linked from the root layout metadata. Merged as 0cd4072 (PR #42).",
          "/simulator/life se apila verticalmente por debajo de md, WorkspaceShell y el panel de Fractal convierten el panel de control en una hoja inferior en móvil, y public/manifest.webmanifest se enlaza desde los metadatos del layout raíz. Fusionado como 0cd4072 (PR #42).",
        ),
        commits: ["0cd4072"],
      },
      {
        id: "landing-320-overflow-fix",
        category: "fixed",
        title: copy("Landing horizontal overflow at 320px", "Desbordamiento horizontal de la landing a 320px"),
        detail: copy(
          "The engine-section connector label and the instrument-frame meta label can wrap or shrink, bringing the landing scrollWidth from 326 to 320. Merged as 0cd4072 (PR #42).",
          "La etiqueta del conector de engine-section y la etiqueta meta de instrument-frame pueden ajustarse o encogerse, reduciendo el scrollWidth de la landing de 326 a 320. Fusionado como 0cd4072 (PR #42).",
        ),
        commits: ["0cd4072"],
      },
    ],
  },
  {
    id: "simulator-ssr-shell-raf",
    milestone: "Simulator SSR shell and rAF guards",
    title: copy("SSR shell for /simulator and paused idle or hidden animation loops", "Shell SSR para /simulator y pausa de bucles de animación inactivos u ocultos"),
    summary: copy(
      "Pull request #48 merged onto main as bb3a4dd on 2026-12-22. It renders an SSR shell for /simulator and /simulator/[workspace] and pauses idle or hidden requestAnimationFrame loops. Package version 0.2.1.",
      "El pull request #48 se fusionó en main como bb3a4dd el 2026-12-22. Renderiza un shell SSR para /simulator y /simulator/[workspace] y pausa los bucles requestAnimationFrame inactivos u ocultos. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-22",
    committedAt: "2026-12-22T07:55:35.000Z",
    commit: "bb3a4dd",
    commitFull: "bb3a4ddb79c754e5a4155fe7af64c95ced3b0f4f",
    packageVersion: "0.2.1",
    items: [
      {
        id: "simulator-ssr-shell",
        category: "added",
        title: copy("SSR shell and lazy workspace views", "Shell SSR y vistas de espacios de trabajo perezosas"),
        detail: copy(
          "src/app/simulator/simulator-shell.tsx and simulator-client.tsx render the launcher or workspace frame in the initial HTML, and src/simulator/App.tsx lazy-loads the heavy workspace views. Merged as bb3a4dd (PR #48).",
          "src/app/simulator/simulator-shell.tsx y simulator-client.tsx renderizan el lanzador o el marco del espacio de trabajo en el HTML inicial, y src/simulator/App.tsx carga de forma perezosa las vistas pesadas. Fusionado como bb3a4dd (PR #48).",
        ),
        commits: ["bb3a4dd"],
      },
      {
        id: "simulator-raf-guard",
        category: "added",
        title: copy("Visibility and idle guards for animation loops", "Guardas de visibilidad e inactividad para bucles de animación"),
        detail: copy(
          "src/simulator/lib/raf-guard.ts adds createManagedRafLoop, createDemandRaf and subscribeVisibility, wired into App, GraphView, FractalCanvas, LifeCanvas, LifeView, Plot4D, TopoSurface, ThermalWorkspace, DynamicsView and Dynamics3DView. Merged as bb3a4dd (PR #48).",
          "src/simulator/lib/raf-guard.ts añade createManagedRafLoop, createDemandRaf y subscribeVisibility, conectados a App, GraphView, FractalCanvas, LifeCanvas, LifeView, Plot4D, TopoSurface, ThermalWorkspace, DynamicsView y Dynamics3DView. Fusionado como bb3a4dd (PR #48).",
        ),
        commits: ["bb3a4dd"],
      },
      {
        id: "simulator-raf-verified",
        category: "verified",
        title: copy("rAF guard tests and FCP coverage", "Pruebas de las guardas rAF y cobertura de FCP"),
        detail: copy(
          "Adds src/simulator/lib/raf-guard.test.ts and e2e/simulator-p0-fcp-raf.spec.ts. Merged as bb3a4dd (PR #48).",
          "Añade src/simulator/lib/raf-guard.test.ts y e2e/simulator-p0-fcp-raf.spec.ts. Fusionado como bb3a4dd (PR #48).",
        ),
        commits: ["bb3a4dd"],
      },
    ],
  },
  {
    id: "labs-lazy-modules",
    milestone: "Labs lazy-loaded modules",
    title: copy("Lazy-loaded non-default modules in /ternary and /qutrit", "Carga perezosa de módulos no predeterminados en /ternary y /qutrit"),
    summary: copy(
      "Pull request #46 merged onto main as fe5b6b3 on 2026-12-22. It lazy-loads non-default modules in /ternary and /qutrit with next/dynamic. Package version 0.2.1.",
      "El pull request #46 se fusionó en main como fe5b6b3 el 2026-12-22. Carga de forma perezosa los módulos no predeterminados de /ternary y /qutrit con next/dynamic. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-22",
    committedAt: "2026-12-22T07:53:37.000Z",
    commit: "fe5b6b3",
    commitFull: "fe5b6b32183b360ffe83a7d3a9c2f0b230bac68a",
    packageVersion: "0.2.1",
    items: [
      {
        id: "labs-lazy-modules-entry",
        category: "added",
        title: copy("next/dynamic loading for lab modules", "Carga con next/dynamic de los módulos de los laboratorios"),
        detail: copy(
          "/ternary keeps the Converter static and loads the other nine modules via next/dynamic with a theme-aware skeleton; /qutrit keeps Statevector and the circuit canvas static and lazy-loads Density Matrix, Gell-Mann, Research and the shortcuts dialog. Merged as fe5b6b3 (PR #46).",
          "/ternary mantiene estático el Converter y carga los otros nueve módulos con next/dynamic y un esqueleto acorde al tema; /qutrit mantiene estáticos Statevector y el lienzo del circuito y carga de forma perezosa Density Matrix, Gell-Mann, Research y el diálogo de atajos. Fusionado como fe5b6b3 (PR #46).",
        ),
        commits: ["fe5b6b3"],
      },
    ],
  },
  {
    id: "cpu-ram-virtualization",
    milestone: "Axiom-T9 RAM virtualization",
    title: copy("Virtualized 729-row Von Neumann RAM table in /cpu", "Tabla de RAM Von Neumann de 729 filas virtualizada en /cpu"),
    summary: copy(
      "Pull request #47 merged onto main as ea480ef on 2026-12-22. It renders only the visible RAM rows in /cpu instead of mounting all 729 rows. Package version 0.2.1.",
      "El pull request #47 se fusionó en main como ea480ef el 2026-12-22. Renderiza solo las filas visibles de RAM en /cpu en lugar de montar las 729 filas. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-22",
    committedAt: "2026-12-22T07:52:58.000Z",
    commit: "ea480ef",
    commitFull: "ea480ef0ab66a024561ea9e4e5ece5f6c50a89e3",
    packageVersion: "0.2.1",
    items: [
      {
        id: "cpu-ram-windowed-list",
        category: "added",
        title: copy("Windowed RAM list", "Lista de RAM por ventana"),
        detail: copy(
          "src/components/cpu/ram-inspector.tsx mounts only the visible window with a fixed 30px row pitch and 8-row overscan inside a spacer of exact height; jumps, the Non-zero filter, PC/SP/Written styling, EN/ES and themes are preserved, and jumped-to rows are highlighted and focused. Merged as ea480ef (PR #47).",
          "src/components/cpu/ram-inspector.tsx monta solo la ventana visible con un paso fijo de 30px por fila y 8 filas de margen dentro de un espaciador de altura exacta; se conservan los saltos, el filtro Non-zero, los estilos PC/SP/Written, EN/ES y los temas, y las filas a las que se salta se resaltan y reciben el foco. Fusionado como ea480ef (PR #47).",
        ),
        commits: ["ea480ef"],
      },
      {
        id: "cpu-ram-verified",
        category: "verified",
        title: copy("Playwright coverage for RAM windowing", "Cobertura de Playwright para la ventana de RAM"),
        detail: copy(
          "e2e/cpu-lab.spec.ts adds checks for DOM size, scroll windowing, jumps and filtering. Merged as ea480ef (PR #47).",
          "e2e/cpu-lab.spec.ts añade comprobaciones del tamaño del DOM, la ventana de desplazamiento, los saltos y el filtrado. Fusionado como ea480ef (PR #47).",
        ),
        commits: ["ea480ef"],
      },
    ],
  },
  {
    id: "bundle-p0-trim",
    milestone: "Root bundle trim",
    title: copy("Bundle trim: deduplicated Inter font, lazy Supabase Auth and no eager Zod in client serialization", "Reducción del bundle: fuente Inter sin duplicar, Supabase Auth perezoso y sin Zod anticipado en la serialización del cliente"),
    summary: copy(
      "Pull request #45 merged onto main as 59b2b37 on 2026-12-22. It reduces initial JS and font payloads by deduplicating the Inter font, lazy-loading Supabase Auth and replacing eager Zod in client serialization. Package version 0.2.1.",
      "El pull request #45 se fusionó en main como 59b2b37 el 2026-12-22. Reduce la carga inicial de JS y fuentes eliminando la duplicación de la fuente Inter, cargando Supabase Auth de forma perezosa y sustituyendo Zod anticipado en la serialización del cliente. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-22",
    committedAt: "2026-12-22T07:51:34.000Z",
    commit: "59b2b37",
    commitFull: "59b2b376620ff22b4b9c58f8f5dc7422cf3f30d5",
    packageVersion: "0.2.1",
    items: [
      {
        id: "bundle-font-auth",
        category: "added",
        title: copy("Deduplicated Inter font and deferred Supabase Auth", "Fuente Inter sin duplicar y Supabase Auth diferido"),
        detail: copy(
          "src/app/globals.css drops redundant @font-face rules for fonts already self-hosted via next/font/local, and src/components/auth/auth-provider.tsx dynamically imports the Supabase client only when a session, auth callback or auth action needs it. Merged as 59b2b37 (PR #45).",
          "src/app/globals.css elimina reglas @font-face redundantes de fuentes ya autoalojadas con next/font/local, y src/components/auth/auth-provider.tsx importa dinámicamente el cliente de Supabase solo cuando una sesión, un callback de autenticación o una acción de autenticación lo necesita. Fusionado como 59b2b37 (PR #45).",
        ),
        commits: ["59b2b37"],
      },
      {
        id: "bundle-no-eager-zod",
        category: "added",
        title: copy("Zero-dependency validators in client serialization", "Validadores sin dependencias en la serialización del cliente"),
        detail: copy(
          "src/lib/share-url.ts, src/lib/cpu/serialization.ts and src/lib/qutrit/serialization.ts replace runtime zod imports with TypeScript validators behind a SafeParseSchema<T> interface. Merged as 59b2b37 (PR #45).",
          "src/lib/share-url.ts, src/lib/cpu/serialization.ts y src/lib/qutrit/serialization.ts sustituyen las importaciones de zod en tiempo de ejecución por validadores TypeScript tras una interfaz SafeParseSchema<T>. Fusionado como 59b2b37 (PR #45).",
        ),
        commits: ["59b2b37"],
      },
    ],
  },
  {
    id: "qutrit-p1-ux",
    milestone: "Qutrit Lab P1 UX",
    title: copy("P1 UX upgrades for Qutrit Lab", "Mejoras de UX P1 para Qutrit Lab"),
    summary: copy(
      "Pull request #44 merged onto main as a50410e on 2026-12-21. It adds a theme toggle, EN/ES, keyboard shortcuts with help, undo/redo, drag-and-drop gates and mobile touch targets to /qutrit. Package version 0.2.1.",
      "El pull request #44 se fusionó en main como a50410e el 2026-12-21. Añade a /qutrit un selector de tema, EN/ES, atajos de teclado con ayuda, deshacer/rehacer, compuertas arrastrables y objetivos táctiles móviles. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-21",
    committedAt: "2026-12-21T21:08:29.000Z",
    commit: "a50410e",
    commitFull: "a50410eec355c8b8e564631efa5bfd7de533726f",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-p1-theme-lang",
        category: "added",
        title: copy("Theme and language toggles", "Selectores de tema e idioma"),
        detail: copy(
          "A light/dark toggle scoped to /qutrit is persisted in axiom-qutrit-theme, and an EN/ES toggle synced with axiom-lang translates the header, toolbar, palette, tabs, canvas and shortcuts dialog. Merged as a50410e (PR #44).",
          "Un selector claro/oscuro limitado a /qutrit se guarda en axiom-qutrit-theme, y un selector EN/ES sincronizado con axiom-lang traduce la cabecera, la barra de herramientas, la paleta, las pestañas, el lienzo y el diálogo de atajos. Fusionado como a50410e (PR #44).",
        ),
        commits: ["a50410e"],
      },
      {
        id: "qutrit-p1-shortcuts-dnd",
        category: "added",
        title: copy("Keyboard shortcuts, undo/redo and drag-and-drop gates", "Atajos de teclado, deshacer/rehacer y compuertas arrastrables"),
        detail: copy(
          "use-qutrit-shortcuts.ts and shortcuts-dialog.tsx add playhead, step, undo/redo, clear, tab and ? help shortcuts; palette gates can be dropped onto q₀/q₁ wire lanes and step slots; controls get at least 40px touch targets on mobile. Merged as a50410e (PR #44).",
          "use-qutrit-shortcuts.ts y shortcuts-dialog.tsx añaden atajos de reproducción, paso, deshacer/rehacer, limpiar, pestañas y ayuda con ?; las compuertas de la paleta se pueden soltar en los carriles q₀/q₁ y posiciones de paso; los controles tienen objetivos táctiles de al menos 40px en móvil. Fusionado como a50410e (PR #44).",
        ),
        commits: ["a50410e"],
      },
    ],
  },
  {
    id: "ternary-p1-ux",
    milestone: "Ternary Lab P1 UX",
    title: copy("P1 UX upgrades for Ternary Lab", "Mejoras de UX P1 para Ternary Lab"),
    summary: copy(
      "Pull request #43 merged onto main as cd51507 on 2026-12-21. It adds a theme toggle, ES/EN, drag-and-drop gates and mobile touch targets to /ternary. Package version 0.2.1.",
      "El pull request #43 se fusionó en main como cd51507 el 2026-12-21. Añade a /ternary un selector de tema, ES/EN, compuertas arrastrables y objetivos táctiles móviles. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-21",
    committedAt: "2026-12-21T21:07:07.000Z",
    commit: "cd51507",
    commitFull: "cd51507d9388d2572bcc6af5690d05734afa608a",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-p1-theme-lang",
        category: "added",
        title: copy("Theme and language toggles", "Selectores de tema e idioma"),
        detail: copy(
          "workbench/preferences.tsx adds a dark/light toggle persisted in axiom-ternary-theme and an ES/EN toggle persisted in axiom-lang, both SSR-safe. Merged as cd51507 (PR #43).",
          "workbench/preferences.tsx añade un selector oscuro/claro guardado en axiom-ternary-theme y un selector ES/EN guardado en axiom-lang, ambos seguros para SSR. Fusionado como cd51507 (PR #43).",
        ),
        commits: ["cd51507"],
      },
      {
        id: "ternary-p1-dnd-touch",
        category: "added",
        title: copy("Drag-and-drop gates and mobile touch targets", "Compuertas arrastrables y objetivos táctiles móviles"),
        detail: copy(
          "Palette chips can be dropped onto the circuit canvas to add a gate, and controls inside the /ternary workbench get at least 40px touch targets below 640px. Merged as cd51507 (PR #43).",
          "Las fichas de la paleta se pueden soltar en el lienzo del circuito para añadir una compuerta, y los controles del banco de trabajo de /ternary tienen objetivos táctiles de al menos 40px por debajo de 640px. Fusionado como cd51507 (PR #43).",
        ),
        commits: ["cd51507"],
      },
    ],
  },
  {
    id: "cpu-p1-ux",
    milestone: "Axiom-T9 P1 UX",
    title: copy("P1 UX upgrades for the Axiom-T9 lab", "Mejoras de UX P1 para el laboratorio Axiom-T9"),
    summary: copy(
      "Pull request #41 merged onto main as ad38103 on 2026-12-21. It adds a theme toggle, keyboard shortcuts with help, ES/EN and mobile touch targets to /cpu. Package version 0.2.1.",
      "El pull request #41 se fusionó en main como ad38103 el 2026-12-21. Añade a /cpu un selector de tema, atajos de teclado con ayuda, ES/EN y objetivos táctiles móviles. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-21",
    committedAt: "2026-12-21T20:15:08.000Z",
    commit: "ad38103",
    commitFull: "ad38103d5df49c661ba74be52694994e99dcaabb",
    packageVersion: "0.2.1",
    items: [
      {
        id: "cpu-p1-theme-lang-shortcuts",
        category: "added",
        title: copy("Theme, language and shortcuts", "Tema, idioma y atajos"),
        detail: copy(
          "src/components/cpu/lab-toolbar.tsx and cpu-prefs.ts add a light/dark toggle persisted in axiom-cpu-theme and an EN/ES toggle synced with axiom-lang; shortcuts Space, S, R, Ctrl/Cmd+Enter and ? open a shortcuts dialog. Merged as ad38103 (PR #41).",
          "src/components/cpu/lab-toolbar.tsx y cpu-prefs.ts añaden un selector claro/oscuro guardado en axiom-cpu-theme y un selector EN/ES sincronizado con axiom-lang; los atajos Space, S, R, Ctrl/Cmd+Enter y ? abren un diálogo de atajos. Fusionado como ad38103 (PR #41).",
        ),
        commits: ["ad38103"],
      },
      {
        id: "cpu-p1-mobile",
        category: "fixed",
        title: copy("Mobile touch targets and metrics separators", "Objetivos táctiles móviles y separadores de métricas"),
        detail: copy(
          "Interactive controls are at least 40px tall below sm, and the metrics-bar pipe separators are hidden below sm to remove a dangling separator on 360/390px. Merged as ad38103 (PR #41).",
          "Los controles interactivos miden al menos 40px de alto por debajo de sm, y los separadores de barra vertical de la barra de métricas se ocultan por debajo de sm para eliminar un separador suelto a 360/390px. Fusionado como ad38103 (PR #41).",
        ),
        commits: ["ad38103"],
      },
    ],
  },
  {
    id: "ternary-ui-polish",
    milestone: "Ternary Lab UI polish",
    title: copy("Ternary Lab UI/UX and circuit editor polish", "Pulido de la UI/UX y del editor de circuitos de Ternary Lab"),
    summary: copy(
      "Pull request #40 merged onto main as d6d6bd4 on 2026-12-20. It polishes the /ternary shell, module navigation, circuit editor and module views as a presentation-only change. Package version 0.2.1.",
      "El pull request #40 se fusionó en main como d6d6bd4 el 2026-12-20. Pule el shell, la navegación de módulos, el editor de circuitos y las vistas de módulos de /ternary como un cambio solo de presentación. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-20",
    committedAt: "2026-12-21T04:06:48.000Z",
    commit: "d6d6bd4",
    commitFull: "d6d6bd494146ac33ac583caed241d4a7288f47dd",
    packageVersion: "0.2.1",
    items: [
      {
        id: "ternary-polish-shell-modules",
        category: "added",
        title: copy("Workbench shell, module navigation and module views", "Shell del banco de trabajo, navegación de módulos y vistas de módulos"),
        detail: copy(
          "ternary-lab.tsx, module-nav.tsx and metrics-bar.tsx restyle the header, metric pills and grouped module navigation; converter, tryte inspector, gate explorer, truth table, arithmetic, multi-trit and waveform views get card layouts. Merged as d6d6bd4 (PR #40).",
          "ternary-lab.tsx, module-nav.tsx y metrics-bar.tsx rediseñan la cabecera, las píldoras de métricas y la navegación agrupada de módulos; las vistas de conversor, inspector de tryte, explorador de compuertas, tabla de verdad, aritmética, multi-trit y forma de onda reciben diseños de tarjetas. Fusionado como d6d6bd4 (PR #40).",
        ),
        commits: ["d6d6bd4"],
      },
      {
        id: "ternary-polish-circuit-editor",
        category: "added",
        title: copy("Circuit editor diagram polish", "Pulido del diagrama del editor de circuitos"),
        detail: copy(
          "circuit/circuit-editor.tsx groups the toolbar and gate palette and lays out node cards by dependency depth with colored rails, kind badges and live trit values. Merged as d6d6bd4 (PR #40).",
          "circuit/circuit-editor.tsx agrupa la barra de herramientas y la paleta de compuertas y dispone las tarjetas de nodos por profundidad de dependencia con rieles de color, insignias de tipo y valores de trit en vivo. Fusionado como d6d6bd4 (PR #40).",
        ),
        commits: ["d6d6bd4"],
      },
    ],
  },
  {
    id: "qutrit-wire-canvas-polish",
    milestone: "Qutrit Lab wire canvas polish",
    title: copy("Qutrit Lab UI/UX polish with a Quantum Lab-style wire circuit canvas", "Pulido de la UI/UX de Qutrit Lab con un lienzo de circuito de cables al estilo de Quantum Lab"),
    summary: copy(
      "Pull request #39 merged onto main as 8544497 on 2026-12-20. It polishes /qutrit with a wire circuit canvas and restyled panels, limited to src/components/qutrit. Package version 0.2.1.",
      "El pull request #39 se fusionó en main como 8544497 el 2026-12-20. Pule /qutrit con un lienzo de circuito de cables y paneles rediseñados, limitado a src/components/qutrit. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-20",
    committedAt: "2026-12-21T04:06:11.000Z",
    commit: "8544497",
    commitFull: "8544497a31f3883ccdbd52cb4b2df3331acc214c",
    packageVersion: "0.2.1",
    items: [
      {
        id: "qutrit-wire-canvas",
        category: "added",
        title: copy("Wire circuit canvas and grouped gate palette", "Lienzo de circuito de cables y paleta de compuertas agrupada"),
        detail: copy(
          "circuit-wire-canvas.tsx draws q0/q1 rails, per-step columns, control/target connectors for CSUM/CZ3/SWAP3, a step scrubber and per-step move/duplicate/remove actions; the palette is grouped by family with color-coded chips. Merged as 8544497 (PR #39).",
          "circuit-wire-canvas.tsx dibuja rieles q0/q1, columnas por paso, conectores de control/objetivo para CSUM/CZ3/SWAP3, un depurador de pasos y acciones de mover/duplicar/eliminar por paso; la paleta se agrupa por familia con fichas codificadas por color. Fusionado como 8544497 (PR #39).",
        ),
        commits: ["8544497"],
      },
      {
        id: "qutrit-panels-mobile-order",
        category: "fixed",
        title: copy("Restyled panels and mobile ordering", "Paneles rediseñados y orden en móvil"),
        detail: copy(
          "Header, metrics, presets, statevector, density, Gell-Mann and research panels are restyled; below lg the circuit and visualizers render before the palette, and the empty-circuit hint wraps instead of clipping. Merged as 8544497 (PR #39).",
          "Se rediseñan la cabecera, las métricas, los preajustes y los paneles de vector de estado, densidad, Gell-Mann e investigación; por debajo de lg el circuito y los visualizadores se muestran antes que la paleta, y la pista de circuito vacío se ajusta en lugar de recortarse. Fusionado como 8544497 (PR #39).",
        ),
        commits: ["8544497"],
      },
    ],
  },
  {
    id: "cpu-ui-polish",
    milestone: "Axiom-T9 UI polish",
    title: copy("Axiom-T9 Virtual CPU UI/UX and visual hierarchy polish", "Pulido de la UI/UX y la jerarquía visual de la CPU virtual Axiom-T9"),
    summary: copy(
      "Pull request #38 merged onto main as 5a2a2ca on 2026-12-20. It aligns /cpu and its workbench panels with the laboratory design tokens and upgrades the editor, registers, RAM and trace views. Package version 0.2.1.",
      "El pull request #38 se fusionó en main como 5a2a2ca el 2026-12-20. Alinea /cpu y sus paneles con los tokens de diseño del laboratorio y mejora las vistas de editor, registros, RAM y traza. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-20",
    committedAt: "2026-12-21T03:48:05.000Z",
    commit: "5a2a2ca",
    commitFull: "5a2a2ca0b899c961e537719c3fd8180b460177cb",
    packageVersion: "0.2.1",
    items: [
      {
        id: "cpu-polish-theme-transport",
        category: "fixed",
        title: copy("Laboratory tokens and transport controls", "Tokens del laboratorio y controles de transporte"),
        detail: copy(
          "The /cpu page and panels use the light/dark laboratory tokens, removing broken vermilion classes and dark-only surfaces; transport controls add timed Play/Pause auto-stepping with a speed selector while keeping Run to HALT. Merged as 5a2a2ca (PR #38).",
          "La página /cpu y sus paneles usan los tokens claro/oscuro del laboratorio, eliminando clases vermilion inexistentes y superficies solo oscuras; los controles de transporte añaden reproducción automática Play/Pause temporizada con selector de velocidad y conservan Run to HALT. Fusionado como 5a2a2ca (PR #38).",
        ),
        commits: ["5a2a2ca"],
      },
      {
        id: "cpu-polish-panels",
        category: "added",
        title: copy("Editor gutter, ISA guide, registers, RAM and trace", "Margen del editor, guía ISA, registros, RAM y traza"),
        detail: copy(
          "The assembly editor gets a line-number gutter with the active PC line, preset descriptions and a collapsible ISA guide; registers, RAM and the execution trace get color-coded balanced ternary trits and change highlights. Merged as 5a2a2ca (PR #38).",
          "El editor de ensamblador recibe un margen con números de línea y la línea activa del PC, descripciones de preajustes y una guía ISA plegable; los registros, la RAM y la traza de ejecución reciben trits ternarios balanceados codificados por color y resaltados de cambios. Fusionado como 5a2a2ca (PR #38).",
        ),
        commits: ["5a2a2ca"],
      },
    ],
  },
  {
    id: "share-url-circuits",
    milestone: "Shareable circuit URLs",
    title: copy("URL-shareable circuit links for /ternary and /qutrit", "Enlaces de circuitos compartibles por URL para /ternary y /qutrit"),
    summary: copy(
      "Pull request #37 merged onto main as 01e8de9 on 2026-12-20. It adds Share URL buttons to /ternary and /qutrit that encode the circuit in a #s= fragment, with a JSON download fallback for oversized circuits. Package version 0.2.1.",
      "El pull request #37 se fusionó en main como 01e8de9 el 2026-12-20. Añade botones Share URL a /ternary y /qutrit que codifican el circuito en un fragmento #s=, con descarga JSON alternativa para circuitos demasiado grandes. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-20",
    committedAt: "2026-12-20T21:29:53.000Z",
    commit: "01e8de9",
    commitFull: "01e8de9d0bf0896fd36d2e50caaa5409ffca2427",
    packageVersion: "0.2.1",
    items: [
      {
        id: "share-url-codec",
        category: "added",
        title: copy("Lab-agnostic share URL codec", "Códec de URL compartida independiente del laboratorio"),
        detail: copy(
          "src/lib/share-url.ts encodes a base64url envelope {v:1, lab, data} as #s=v1b.…, with no imports from the ternary, qutrit or cpu modules. Merged as 01e8de9 (PR #37).",
          "src/lib/share-url.ts codifica un sobre base64url {v:1, lab, data} como #s=v1b.…, sin importaciones de los módulos ternary, qutrit o cpu. Fusionado como 01e8de9 (PR #37).",
        ),
        commits: ["01e8de9"],
      },
      {
        id: "share-url-restore",
        category: "added",
        title: copy("Share buttons and validated restore", "Botones de compartir y restauración validada"),
        detail: copy(
          "/qutrit and /ternary decode and validate a #s= fragment on mount through a hydration-safe snapshot; a corrupt link shows a safe error notice and keeps the defaults. Merged as 01e8de9 (PR #37).",
          "/qutrit y /ternary decodifican y validan un fragmento #s= al montar mediante una instantánea segura para la hidratación; un enlace corrupto muestra un aviso de error seguro y conserva los valores por defecto. Fusionado como 01e8de9 (PR #37).",
        ),
        commits: ["01e8de9"],
      },
    ],
  },
  {
    id: "seo-labs-docs",
    milestone: "Specialized labs SEO and docs",
    title: copy("Specialized labs landing section, metadata, docs, CONTRIBUTING and brand cleanup", "Sección de laboratorios especializados en la landing, metadatos, documentación, CONTRIBUTING y limpieza de marca"),
    summary: copy(
      "Pull request #36 merged onto main as 0acf962 on 2026-12-20. It adds a data-driven bilingual specialized labs section, updates metadata and docs, adds CONTRIBUTING.md and removes legacy brand references. Package version 0.2.1.",
      "El pull request #36 se fusionó en main como 0acf962 el 2026-12-20. Añade una sección bilingüe de laboratorios especializados basada en datos, actualiza metadatos y documentación, añade CONTRIBUTING.md y elimina referencias de marca heredadas. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-20",
    committedAt: "2026-12-20T21:09:08.000Z",
    commit: "0acf962",
    commitFull: "0acf962e0335d3b3ed15e6047d5cea239587489a",
    packageVersion: "0.2.1",
    items: [
      {
        id: "seo-labs-section",
        category: "added",
        title: copy("Labs data, landing section and metadata", "Datos de laboratorios, sección de la landing y metadatos"),
        detail: copy(
          "src/data/labs.ts and src/components/landing/labs-section.tsx add the bilingual #labs section for Ternary Lab, Qutrit Lab and Virtual CPU Axiom-T9; root and /ternary metadata name the labs, and /simulator Docs gains a bilingual Specialized Labs section. Merged as 0acf962 (PR #36).",
          "src/data/labs.ts y src/components/landing/labs-section.tsx añaden la sección bilingüe #labs para Ternary Lab, Qutrit Lab y la CPU virtual Axiom-T9; los metadatos raíz y de /ternary nombran los laboratorios, y la documentación de /simulator gana una sección bilingüe de laboratorios especializados. Fusionado como 0acf962 (PR #36).",
        ),
        commits: ["0acf962"],
      },
      {
        id: "seo-contributing-brand",
        category: "added",
        title: copy("CONTRIBUTING guide and brand cleanup", "Guía CONTRIBUTING y limpieza de marca"),
        detail: copy(
          "CONTRIBUTING.md documents setup, ADR-008 isolation and the quality gate; legacy Mathematics-simulator references are removed from robots.txt, the open-source section, site.ts, layout.tsx and worklog.md, and stale hardcoded counts are replaced with timeless phrasing. Merged as 0acf962 (PR #36).",
          "CONTRIBUTING.md documenta la configuración, el aislamiento ADR-008 y el control de calidad; se eliminan referencias heredadas a Mathematics-simulator de robots.txt, la sección de código abierto, site.ts, layout.tsx y worklog.md, y los recuentos fijos obsoletos se sustituyen por una redacción atemporal. Fusionado como 0acf962 (PR #36).",
        ),
        commits: ["0acf962"],
      },
    ],
  },
  {
    id: "landing-about-section",
    milestone: "Landing Who We Are section",
    title: copy("Bilingual Who We Are / ¿Quiénes somos? landing section", "Sección bilingüe Who We Are / ¿Quiénes somos? en la landing"),
    summary: copy(
      "Direct commit on main c3c4f2e on 2026-12-20 (no pull request). It adds a bilingual Who We Are / ¿Quiénes somos? section with the author profile to the landing page. Package version 0.2.1.",
      "Commit directo en main c3c4f2e el 2026-12-20 (sin pull request). Añade a la landing una sección bilingüe Who We Are / ¿Quiénes somos? con el perfil del autor. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-20",
    committedAt: "2026-12-20T19:52:58.000Z",
    commit: "c3c4f2e",
    commitFull: "c3c4f2e8f8bdf967a9dba3928fd6ec563381c7d7",
    packageVersion: "0.2.1",
    items: [
      {
        id: "landing-about-profile",
        category: "added",
        title: copy("About section and navbar link", "Sección About y enlace en la barra de navegación"),
        detail: copy(
          "src/components/landing/about-section.tsx adds the #quienes-somos section with the author profile and GitHub and LinkedIn links, and navbar.tsx adds an About link to /#quienes-somos. Direct commit on main c3c4f2e.",
          "src/components/landing/about-section.tsx añade la sección #quienes-somos con el perfil del autor y enlaces a GitHub y LinkedIn, y navbar.tsx añade un enlace About a /#quienes-somos. Commit directo en main c3c4f2e.",
        ),
        commits: ["c3c4f2e"],
      },
      {
        id: "landing-about-verified",
        category: "verified",
        title: copy("Landing About Playwright coverage", "Cobertura de Playwright de la sección About"),
        detail: copy(
          "e2e/landing-about.spec.ts checks that the About section renders, switches language and links to /#quienes-somos. Direct commit on main c3c4f2e.",
          "e2e/landing-about.spec.ts comprueba que la sección About se muestra, cambia de idioma y enlaza a /#quienes-somos. Commit directo en main c3c4f2e.",
        ),
        commits: ["c3c4f2e"],
      },
    ],
  },
  {
    id: "cpu-phase-2-workbench",
    milestone: "Axiom-T9 Phase 2",
    title: copy("Phase 2 — Axiom-T9 Virtual CPU workbench UI (/cpu) and /simulator integration", "Fase 2 — Interfaz del banco de trabajo de la CPU virtual Axiom-T9 (/cpu) e integración en /simulator"),
    summary: copy(
      "Pull request #35 merged onto main as 48a3704 on 2026-12-20. It adds the interactive /cpu workbench UI and integrates it into /simulator, the landing catalog and the sitemap. Package version 0.2.1.",
      "El pull request #35 se fusionó en main como 48a3704 el 2026-12-20. Añade la interfaz interactiva del banco de trabajo /cpu y la integra en /simulator, el catálogo de la landing y el sitemap. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-20",
    committedAt: "2026-12-20T11:12:44.000Z",
    commit: "48a3704",
    commitFull: "48a3704729836f573ede27c4deaeaf7d640d4a41",
    packageVersion: "0.2.1",
    items: [
      {
        id: "cpu-workbench-ui",
        category: "added",
        title: copy("/cpu workbench", "Banco de trabajo /cpu"),
        detail: copy(
          "src/app/cpu/page.tsx and src/components/cpu/ add an assembly editor with presets, Step / Run to HALT / Reset controls with a status badge, registers and flags, the 729-word RAM inspector, an execution trace, localStorage persistence and JSON export/import. Merged as 48a3704 (PR #35).",
          "src/app/cpu/page.tsx y src/components/cpu/ añaden un editor de ensamblador con preajustes, controles Step / Run to HALT / Reset con insignia de estado, registros y banderas, el inspector de RAM de 729 palabras, una traza de ejecución, persistencia en localStorage y exportación/importación JSON. Fusionado como 48a3704 (PR #35).",
        ),
        commits: ["48a3704"],
      },
      {
        id: "cpu-site-integration",
        category: "added",
        title: copy("/simulator, catalog and sitemap integration", "Integración en /simulator, catálogo y sitemap"),
        detail: copy(
          "/cpu is wired into src/data/workspaces.ts, the /simulator index, HomeView, search, the sitemap and README. Merged as 48a3704 (PR #35).",
          "/cpu se conecta en src/data/workspaces.ts, el índice de /simulator, HomeView, la búsqueda, el sitemap y el README. Fusionado como 48a3704 (PR #35).",
        ),
        commits: ["48a3704"],
      },
      {
        id: "cpu-workbench-verified",
        category: "verified",
        title: copy("Component and E2E tests for /cpu", "Pruebas de componentes y E2E para /cpu"),
        detail: copy(
          "Adds cpu-lab.test.tsx, simulator-index-cpu.test.ts and e2e/cpu-lab.spec.ts. Merged as 48a3704 (PR #35).",
          "Añade cpu-lab.test.tsx, simulator-index-cpu.test.ts y e2e/cpu-lab.spec.ts. Fusionado como 48a3704 (PR #35).",
        ),
        commits: ["48a3704"],
      },
    ],
  },
  {
    id: "cpu-phase-1-engine",
    milestone: "Axiom-T9 Phase 1",
    title: copy("Phase 1 — Axiom-T9 VirtualCPU ISA, 9-trit Von Neumann engine, assembler and serialization", "Fase 1 — ISA de la VirtualCPU Axiom-T9, motor Von Neumann de 9 trits, ensamblador y serialización"),
    summary: copy(
      "Pull request #34 merged onto main as 028918d on 2026-12-19. It implements the engine-only Phase 1 of the Axiom-T9 VirtualCPU under src/lib/cpu/, isolated per ADR-008. Package version 0.2.1.",
      "El pull request #34 se fusionó en main como 028918d el 2026-12-19. Implementa la Fase 1, solo motor, de la VirtualCPU Axiom-T9 en src/lib/cpu/, aislada según ADR-008. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-19",
    committedAt: "2026-12-20T02:54:30.000Z",
    commit: "028918d",
    commitFull: "028918da4c03a21c3821317e862425bbddf3f9bf",
    packageVersion: "0.2.1",
    items: [
      {
        id: "cpu-isa-vm",
        category: "added",
        title: copy("ISA specification, 9-trit words and Von Neumann VM", "Especificación ISA, palabras de 9 trits y VM Von Neumann"),
        detail: copy(
          "docs/cpu/ADR-CPU-ISA.md specifies 9-trit balanced words, registers R0..R8, 729-word RAM and 25 opcodes; trit-word.ts, isa.ts and vm.ts implement balanced ternary arithmetic, the codec and disassembler, and a deterministic VM with cycle traces and traps. Merged as 028918d (PR #34).",
          "docs/cpu/ADR-CPU-ISA.md especifica palabras balanceadas de 9 trits, registros R0..R8, RAM de 729 palabras y 25 opcodes; trit-word.ts, isa.ts y vm.ts implementan la aritmética ternaria balanceada, el códec y desensamblador, y una VM determinista con trazas de ciclos y traps. Fusionado como 028918d (PR #34).",
        ),
        commits: ["028918d"],
      },
      {
        id: "cpu-assembler-presets",
        category: "added",
        title: copy("Assembler, presets and serialization", "Ensamblador, preajustes y serialización"),
        detail: copy(
          "assembler.ts is a two-pass assembler with labels, directives and source maps; presets.ts adds fibonacci, array-sum, ternary-sign-classifier and recursive-factorial; serialization.ts adds versioned schemas for programs and snapshots. Merged as 028918d (PR #34).",
          "assembler.ts es un ensamblador de dos pasadas con etiquetas, directivas y mapas de código fuente; presets.ts añade fibonacci, array-sum, ternary-sign-classifier y recursive-factorial; serialization.ts añade esquemas versionados para programas e instantáneas. Fusionado como 028918d (PR #34).",
        ),
        commits: ["028918d"],
      },
    ],
  },
  {
    id: "changelog-sync-p4-1-p4-2",
    milestone: "Changelog sync for PRs #31–#32",
    title: copy("Changelog sync for PRs #31–#32 and roadmap update", "Sincronización del changelog para los PR #31–#32 y actualización de la hoja de ruta"),
    summary: copy(
      "Pull request #33 merged onto main as cd592aa on 2026-12-19. It adds bilingual changelog entries for Qutrit Lab P4.1 and P4.2 and updates the roadmap. Package version 0.2.1.",
      "El pull request #33 se fusionó en main como cd592aa el 2026-12-19. Añade entradas bilingües del changelog para Qutrit Lab P4.1 y P4.2 y actualiza la hoja de ruta. Versión del paquete 0.2.1.",
    ),
    date: "2026-12-19",
    committedAt: "2026-12-20T02:31:52.000Z",
    commit: "cd592aa",
    commitFull: "cd592aa71cd99b689ec2661a016646ed1475515f",
    packageVersion: "0.2.1",
    items: [
      {
        id: "changelog-sync-p4-entries",
        category: "added",
        title: copy("Changelog entries for PRs #31 and #32", "Entradas del changelog para los PR #31 y #32"),
        detail: copy(
          "src/data/changelog.ts and CHANGELOG.md add entries for PRs #31 and #32, src/simulator/changelog.test.ts and e2e/landing-changelog.spec.ts expect 20 releases, and grokbot/03-progress-and-roadmap.md marks P4.1 and P4.2 as shipped. Merged as cd592aa (PR #33).",
          "src/data/changelog.ts y CHANGELOG.md añaden entradas para los PR #31 y #32, src/simulator/changelog.test.ts y e2e/landing-changelog.spec.ts esperan 20 releases, y grokbot/03-progress-and-roadmap.md marca P4.1 y P4.2 como publicadas. Fusionado como cd592aa (PR #33).",
        ),
        commits: ["cd592aa"],
      },
    ],
  },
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
