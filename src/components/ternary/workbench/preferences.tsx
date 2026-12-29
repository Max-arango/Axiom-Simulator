"use client";

import { useSyncExternalStore } from "react";
import type { ModuleId } from "./modules";

export type TernaryTheme = "dark" | "light";

const THEME_KEY = "axiom-ternary-theme";
const LANG_KEY = "axiom-lang";

type Listener = () => void;

function readTheme(): TernaryTheme {
  if (typeof window === "undefined") return "dark";
  const value = window.localStorage.getItem(THEME_KEY);
  return value === "light" || value === "dark" ? value : "dark";
}

let themeSnapshot: TernaryTheme = "dark";
let themeLoaded = false;
const themeListeners = new Set<Listener>();

function publishTheme(next: TernaryTheme): void {
  if (themeSnapshot === next && themeLoaded) return;
  themeSnapshot = next;
  themeLoaded = true;
  for (const listener of themeListeners) {
    listener();
  }
}

function subscribeTheme(listener: Listener): () => void {
  themeListeners.add(listener);
  if (!themeLoaded) {
    queueMicrotask(() => {
      publishTheme(readTheme());
    });
  }
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent): void => {
      if (event.key === THEME_KEY || event.key === null) {
        publishTheme(readTheme());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      themeListeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    themeListeners.delete(listener);
  };
}

function getThemeSnapshot(): TernaryTheme {
  return themeSnapshot;
}

function getThemeServerSnapshot(): TernaryTheme {
  return "dark";
}

export function useTernaryTheme(): {
  theme: TernaryTheme;
  toggleTheme: () => void;
} {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot,
  );
  const toggleTheme = (): void => {
    const next: TernaryTheme = themeSnapshot === "dark" ? "light" : "dark";
    if (typeof window !== "undefined") {
      window.localStorage.setItem(THEME_KEY, next);
    }
    publishTheme(next);
  };
  return { theme, toggleTheme };
}

export type TernaryLang = "en" | "es";

function readLang(): TernaryLang {
  if (typeof window === "undefined") return "en";
  const value = window.localStorage.getItem(LANG_KEY);
  return value === "en" || value === "es" ? value : "en";
}

let langSnapshot: TernaryLang = "en";
let langLoaded = false;
const langListeners = new Set<Listener>();

function publishLang(next: TernaryLang): void {
  if (langSnapshot === next && langLoaded) return;
  langSnapshot = next;
  langLoaded = true;
  for (const listener of langListeners) {
    listener();
  }
}

function subscribeLang(listener: Listener): () => void {
  langListeners.add(listener);
  if (!langLoaded) {
    queueMicrotask(() => {
      publishLang(readLang());
    });
  }
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent): void => {
      if (event.key === LANG_KEY || event.key === null) {
        publishLang(readLang());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      langListeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    langListeners.delete(listener);
  };
}

function getLangSnapshot(): TernaryLang {
  return langSnapshot;
}

function getLangServerSnapshot(): TernaryLang {
  return "en";
}

export function useTernaryLang(): {
  lang: TernaryLang;
  setLang: (l: TernaryLang) => void;
  toggleLang: () => void;
} {
  const lang = useSyncExternalStore(
    subscribeLang,
    getLangSnapshot,
    getLangServerSnapshot,
  );
  const setLang = (l: TernaryLang): void => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LANG_KEY, l);
    }
    publishLang(l);
  };
  const toggleLang = (): void => {
    setLang(langSnapshot === "en" ? "es" : "en");
  };
  return { lang, setLang, toggleLang };
}

export interface TernaryStrings {
  backToSimulator: string;
  subtitle: string;
  live: string;
  balanced: string;
  unbalanced: string;
  metricActiveSystem: string;
  metricTritAlphabet: string;
  metricTryteRadix: string;
  metricActiveModule: string;
  classicalLogic: string;
  moduleLabelLabel: string;
  classical: string;
  groups: Record<
    | "Circuits & Execution"
    | "Logic & Tables"
    | "Representation & Arithmetic"
    | "Research & Reproducibility",
    string
  >;
  moduleDescriptions: Record<ModuleId, string>;
  moduleLabels: Record<ModuleId, string>;
  shareLoaded: string;
  contextQuickLegend: string;
  contextSystemDomain: string;
  contextScope: string;
  contextScopeText: string;
  contextBalancedTitle: string;
  contextUnbalancedTitle: string;
  contextBalancedDesc: string;
  contextUnbalancedDesc: string;
  meaningNeg: string;
  meaningZero: string;
  meaningPos: string;
  meaningLow: string;
  meaningMid: string;
  meaningHigh: string;
  toolbarAddNodes: string;
  toolbarSimulate: string;
  toolbarSaveLoadShare: string;
  addInput: string;
  addOutput: string;
  addGate: string;
  run: string;
  step: string;
  reset: string;
  save: string;
  load: string;
  shareUrl: string;
  savedPlaceholder: string;
  namePlaceholder: string;
  gatePalette: string;
  gatePaletteHint: string;
  paletteUnary: string;
  paletteBinary: string;
  paletteCompare: string;
  dropHint: string;
  dropActive: string;
  gateAdded: string;
  dragHandle: string;
  depth: string;
  nodes: string;
  node: string;
  themeToggleToLight: string;
  themeToggleToDark: string;
  langToggle: string;
  themeLight: string;
  themeDark: string;
  circuitTitle: string;
  selectNodeHint: string;
  inspectorTitle: string;
  closeInspector: string;
  deleteNode: string;
  inputLabel: string;
  tritValue: string;
  feeds: string;
  noDownstream: string;
  port: string;
  unwired: string;
  gates: string;
}

export const TERNARY_STRINGS: Record<TernaryLang, TernaryStrings> = {
  en: {
    backToSimulator: "Simulator",
    subtitle: "Classical ternary logic workbench",
    live: "Live",
    balanced: "Balanced",
    unbalanced: "Unbalanced",
    metricActiveSystem: "Active System",
    metricTritAlphabet: "Trit Alphabet",
    metricTryteRadix: "Tryte Radix",
    metricActiveModule: "Active Module",
    classicalLogic: "Classical logic",
    moduleLabelLabel: "Module",
    classical: "classical",
    groups: {
      "Circuits & Execution": "Circuits & Execution",
      "Logic & Tables": "Logic & Tables",
      "Representation & Arithmetic": "Representation & Arithmetic",
      "Research & Reproducibility": "Research & Reproducibility",
    },
    moduleDescriptions: {
      circuits:
        "Visual circuit schematic builder with signal propagation and logic gates",
      sequential:
        "Stateful ternary memory elements, latches, and clocked registers",
      waveform:
        "Timing diagrams and signal propagation over simulation cycles",
      gates: "Unary, binary, and ternary logical operator exploration",
      "truth-table":
        "Exhaustive truth table evaluation and custom operator synthesis",
      converter:
        "Decimal to balanced/unbalanced ternary radix conversion",
      tryte: "6-trit tryte breakdown, range analysis, and packing",
      arithmetic:
        "Step-by-step trace of balanced ternary addition and multiplication",
      "multi-trit": "Multi-trit arithmetic workbench with carry propagation",
      research:
        "Reproducibility harness, batch evaluation, and experiment runner",
    },
    moduleLabels: {
      circuits: "Circuits",
      sequential: "Sequential",
      waveform: "Waveform",
      gates: "Gates",
      "truth-table": "Truth Table",
      converter: "Converter",
      tryte: "Tryte",
      arithmetic: "Arithmetic",
      "multi-trit": "Multi-Trit",
      research: "Research",
    },
    shareLoaded: "Shared circuit loaded",
    contextQuickLegend: "Quick trit legend",
    contextSystemDomain: "System domain",
    contextScope: "Classical ternary scope",
    contextScopeText:
      "This workbench models classical logical trits only. Values, gates and traces are deterministic symbolic data; no physical quantity, hardware state or measurement process is represented.",
    contextBalancedTitle: "Balanced ternary",
    contextUnbalancedTitle: "Unbalanced ternary",
    contextBalancedDesc:
      "Signed base-3 alphabet centred on zero. Every integer has a finite representation.",
    contextUnbalancedDesc:
      "Unsigned base-3 alphabet starting at zero. Values are non-negative.",
    meaningNeg: "Negative sign",
    meaningZero: "Zero / unknown",
    meaningPos: "Positive sign",
    meaningLow: "Low level",
    meaningMid: "Middle level",
    meaningHigh: "High level",
    toolbarAddNodes: "Add Nodes",
    toolbarSimulate: "Simulate",
    toolbarSaveLoadShare: "Save · Load · Share",
    addInput: "+ Input",
    addOutput: "+ Output",
    addGate: "+ Gate",
    run: "Run",
    step: "Step",
    reset: "Reset",
    save: "Save",
    load: "Load",
    shareUrl: "Share URL",
    savedPlaceholder: "saved…",
    namePlaceholder: "name",
    gatePalette: "Gate Palette",
    gatePaletteHint: 'Click a chip to select for "+ Gate", or drag a chip onto the circuit',
    paletteUnary: "Unary",
    paletteBinary: "Binary",
    paletteCompare: "Compare",
    dropHint: "Drop a gate here to add it",
    dropActive: "Release to add this gate",
    gateAdded: "added to the circuit",
    dragHandle: "Drag onto the circuit or click to select",
    depth: "Depth",
    nodes: "nodes",
    node: "node",
    themeToggleToLight: "Switch to light theme",
    themeToggleToDark: "Switch to dark theme",
    langToggle: "Switch language to Spanish",
    themeLight: "Light",
    themeDark: "Dark",
    circuitTitle: "Ternary Circuit",
    selectNodeHint: "Select a node to wire its ports",
    inspectorTitle: "Inspector",
    closeInspector: "Close",
    deleteNode: "Delete node",
    inputLabel: "Label",
    tritValue: "Trit value",
    feeds: "Feeds",
    noDownstream: "No downstream nodes",
    port: "Port",
    unwired: "unwired",
    gates: "gates",
  },
  es: {
    backToSimulator: "Simulador",
    subtitle: "Banco de trabajo de lógica ternaria clásica",
    live: "En vivo",
    balanced: "Balanceado",
    unbalanced: "No balanceado",
    metricActiveSystem: "Sistema activo",
    metricTritAlphabet: "Alfabeto de trits",
    metricTryteRadix: "Base del tryte",
    metricActiveModule: "Módulo activo",
    classicalLogic: "Lógica clásica",
    moduleLabelLabel: "Módulo",
    classical: "clásico",
    groups: {
      "Circuits & Execution": "Circuitos y ejecución",
      "Logic & Tables": "Lógica y tablas",
      "Representation & Arithmetic": "Representación y aritmética",
      "Research & Reproducibility": "Investigación y reproducibilidad",
    },
    moduleDescriptions: {
      circuits:
        "Constructor visual de esquemas de circuitos con propagación de señales y compuertas lógicas",
      sequential:
        "Elementos de memoria ternaria con estado, latches y registros sincronizados",
      waveform:
        "Diagramas temporales y propagación de señales a lo largo de ciclos de simulación",
      gates:
        "Exploración de operadores lógicos unarios, binarios y ternarios",
      "truth-table":
        "Evaluación exhaustiva de tablas de verdad y síntesis de operadores personalizados",
      converter:
        "Conversión de decimal a ternario balanceado/no balanceado",
      tryte: "Desglose de tryte de 6 trits, análisis de rango y empaquetado",
      arithmetic:
        "Traza paso a paso de la suma y multiplicación ternaria balanceada",
      "multi-trit":
        "Banco de trabajo de aritmética multi-trit con propagación de acarreo",
      research:
        "Entorno de reproducibilidad, evaluación por lotes y ejecución de experimentos",
    },
    moduleLabels: {
      circuits: "Circuitos",
      sequential: "Secuencial",
      waveform: "Forma de onda",
      gates: "Compuertas",
      "truth-table": "Tabla de verdad",
      converter: "Conversor",
      tryte: "Tryte",
      arithmetic: "Aritmética",
      "multi-trit": "Multi-trit",
      research: "Investigación",
    },
    shareLoaded: "Circuito compartido cargado",
    contextQuickLegend: "Leyenda rápida de trits",
    contextSystemDomain: "Dominio del sistema",
    contextScope: "Alcance de la ternaria clásica",
    contextScopeText:
      "Este banco de trabajo modela solo trits lógicos clásicos. Los valores, compuertas y trazas son datos simbólicos deterministas; no se representa ninguna cantidad física, estado de hardware ni proceso de medición.",
    contextBalancedTitle: "Ternario balanceado",
    contextUnbalancedTitle: "Ternario no balanceado",
    contextBalancedDesc:
      "Alfabeto de base 3 con signo centrado en cero. Todo entero tiene una representación finita.",
    contextUnbalancedDesc:
      "Alfabeto de base 3 sin signo que empieza en cero. Los valores no son negativos.",
    meaningNeg: "Signo negativo",
    meaningZero: "Cero / desconocido",
    meaningPos: "Signo positivo",
    meaningLow: "Nivel bajo",
    meaningMid: "Nivel medio",
    meaningHigh: "Nivel alto",
    toolbarAddNodes: "Añadir nodos",
    toolbarSimulate: "Simular",
    toolbarSaveLoadShare: "Guardar · Cargar · Compartir",
    addInput: "+ Entrada",
    addOutput: "+ Salida",
    addGate: "+ Compuerta",
    run: "Ejecutar",
    step: "Paso",
    reset: "Reiniciar",
    save: "Guardar",
    load: "Cargar",
    shareUrl: "Compartir URL",
    savedPlaceholder: "guardado…",
    namePlaceholder: "nombre",
    gatePalette: "Paleta de compuertas",
    gatePaletteHint:
      'Haz clic en una ficha para seleccionarla con "+ Compuerta", o arrástrala al circuito',
    paletteUnary: "Unarias",
    paletteBinary: "Binarias",
    paletteCompare: "Comparación",
    dropHint: "Suelta una compuerta aquí para añadirla",
    dropActive: "Suelta para añadir esta compuerta",
    gateAdded: "añadida al circuito",
    dragHandle: "Arrastra al circuito o haz clic para seleccionar",
    depth: "Profundidad",
    nodes: "nodos",
    node: "nodo",
    themeToggleToLight: "Cambiar a tema claro",
    themeToggleToDark: "Cambiar a tema oscuro",
    langToggle: "Cambiar idioma a inglés",
    themeLight: "Claro",
    themeDark: "Oscuro",
    circuitTitle: "Circuito ternario",
    selectNodeHint: "Selecciona un nodo para cablear sus puertos",
    inspectorTitle: "Inspector",
    closeInspector: "Cerrar",
    deleteNode: "Eliminar nodo",
    inputLabel: "Etiqueta",
    tritValue: "Valor trit",
    feeds: "Alimenta a",
    noDownstream: "Sin nodos posteriores",
    port: "Puerto",
    unwired: "sin cablear",
    gates: "compuertas",
  },
};

/* QA P2 fixes scoped to the Ternary Lab: light-theme contrast for output nodes
   and wires (graphical strokes >= 3:1 against the canvas). */
const TERNARY_CONTRAST_CSS = `
[data-ternary-theme="light"] .light-output-node {
  border-color: #8a6116;
}
[data-ternary-theme="light"] [data-testid^="ternary-node-"][role],
[data-ternary-theme="light"] .light-output-node {
  border-width: 1.5px;
}
[data-ternary-theme="light"] [data-testid="ternary-circuit-wires"] path,
[data-ternary-theme="light"] [data-testid="ternary-circuit-wires"] circle {
  opacity: 1;
}
[data-ternary-theme="light"] [data-testid="ternary-circuit-wires"] path[stroke="var(--color-line, #3a3832)"] {
  stroke: #6e6b60;
}
`;

export const TERNARY_LIGHT_CSS = TERNARY_CONTRAST_CSS + `
[data-ternary-theme="light"] {
  color-scheme: light;
  --vermilion-soft: #f5e6de;
  --teal-soft: #e2eeea;
  --background: #faf9f5;
  --foreground: #1b1a16;
  --card: #ffffff;
  --card-foreground: #1b1a16;
  --popover: #ffffff;
  --popover-foreground: #1b1a16;
  --primary: #c2451d;
  --primary-foreground: #fdf9f4;
  --secondary: #efece3;
  --secondary-foreground: #2a2921;
  --muted: #f1efe7;
  --muted-foreground: #6e6b60;
  --accent: #f1efe7;
  --accent-foreground: #232219;
  --destructive: #b3261e;
  --border: #e5e2d6;
  --input: #e5e2d6;
  --ring: #c2451d;
  --color-void: #faf9f5;
  --color-void-soft: #f1efe7;
  --color-vermilion-100: #7a2a10;
  --color-vermilion-200: #8f3214;
  --color-vermilion-300: #a33715;
  --color-teal-100: #1d5449;
  --color-teal-200: #235f53;
  --color-teal-300: #27695b;
  --color-amber-100: #6b4a0f;
  --color-amber-200: #7a5512;
  --color-amber-300: #8a6116;
  --color-sky-100: #0c4a6e;
  --color-sky-200: #075985;
  --color-sky-300: #0369a1;
}
[data-ternary-theme="light"] [class*="hover:bg-white"]:hover {
  background-color: rgba(27, 26, 22, 0.06);
}
[data-ternary-theme="light"] [class*="radial-gradient"] {
  background-image: radial-gradient(rgba(27, 26, 22, 0.12) 1px, transparent 1px);
}

/* Tailwind inlines the literal --color-void / --color-void-soft values into
   bg-void*, from-void* and to-void* utilities, so light mode re-paints those
   surfaces explicitly instead of only overriding the custom properties. */
[data-ternary-theme="light"].bg-void,
[data-ternary-theme="light"] .bg-void {
  background-color: #faf9f5;
}
[data-ternary-theme="light"] [class*="bg-void/"] {
  background-color: rgba(250, 249, 245, 0.6);
}
[data-ternary-theme="light"] .bg-void-soft {
  background-color: #f1efe7;
}
[data-ternary-theme="light"] [class*="bg-void-soft/"] {
  background-color: rgba(241, 239, 231, 0.75);
}
[data-ternary-theme="light"] [class*="from-void"] {
  --tw-gradient-from: rgba(250, 249, 245, 0.95);
}
[data-ternary-theme="light"] [data-testid="ternary-tabs-scroll-left"] {
  background-image: linear-gradient(to right, #faf9f5, rgba(250, 249, 245, 0.8), transparent);
}
[data-ternary-theme="light"] [data-testid="ternary-tabs-scroll-right"] {
  background-image: linear-gradient(to left, #faf9f5, rgba(250, 249, 245, 0.8), transparent);
}
[data-ternary-theme="light"] [class*="to-void"] {
  --tw-gradient-to: rgba(241, 239, 231, 0.9);
}
[data-ternary-theme="light"] [class*="bg-cream/"] {
  background-color: rgba(27, 26, 22, 0.05);
}
[data-ternary-theme="light"] [data-slot="button"],
[data-ternary-theme="light"] [data-slot="input"],
[data-ternary-theme="light"] [data-slot="select-trigger"] {
  background-color: #ffffff;
  border-color: #d9d5c7;
  color: #1b1a16;
}
[data-ternary-theme="light"] [data-slot="button"]:hover {
  background-color: #efece3;
}
[data-ternary-theme="light"] [data-ternary-dropzone][data-drag-over="true"] {
  background-color: rgba(194, 69, 29, 0.08);
}
@media (max-width: 639px) {
  [data-testid="ternary-workbench"] :is(button, a[href], summary, [data-slot="select-trigger"], [data-slot="toggle-group-item"], [data-slot="input"], input:not([type="checkbox"]):not([type="range"]), select) {
    min-height: 40px;
  }
  [data-testid="ternary-workbench"] :is(button, [role="tab"]) {
    min-width: 40px;
  }
}
`;
