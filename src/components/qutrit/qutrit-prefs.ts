"use client";

import { useSyncExternalStore } from "react";

export type QutritTheme = "dark" | "light";
export type QutritLang = "en" | "es";

const THEME_KEY = "axiom-qutrit-theme";
const LANG_KEY = "axiom-lang";

let currentTheme: QutritTheme = "dark";
const themeListeners = new Set<() => void>();
let themeInitialized = false;

let currentLang: QutritLang = "en";
const langListeners = new Set<() => void>();
let langInitialized = false;

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === THEME_KEY) {
      const stored = event.newValue;
      const nextTheme: QutritTheme = stored === "light" ? "light" : "dark";
      if (nextTheme !== currentTheme) {
        currentTheme = nextTheme;
        themeListeners.forEach((l) => l());
      }
    } else if (event.key === LANG_KEY) {
      const stored = event.newValue;
      const nextLang: QutritLang = stored === "es" ? "es" : "en";
      if (nextLang !== currentLang) {
        currentLang = nextLang;
        langListeners.forEach((l) => l());
      }
    }
  });
}

function getThemeSnapshot(): QutritTheme {
  return currentTheme;
}

function getServerThemeSnapshot(): QutritTheme {
  return "dark";
}

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  if (!themeInitialized) {
    themeInitialized = true;
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem(THEME_KEY);
        if (stored === "light" || stored === "dark") {
          if (stored !== currentTheme) {
            currentTheme = stored;
            themeListeners.forEach((l) => l());
          }
        }
      } catch {
        // ignore
      }
    });
  }
  return () => {
    themeListeners.delete(listener);
  };
}

export function useQutritTheme(): { theme: QutritTheme; toggleTheme: () => void } {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const toggleTheme = () => {
    const next: QutritTheme = theme === "dark" ? "light" : "dark";
    currentTheme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
    themeListeners.forEach((l) => l());
  };
  return { theme, toggleTheme };
}

function getLangSnapshot(): QutritLang {
  return currentLang;
}

function getServerLangSnapshot(): QutritLang {
  return "en";
}

function subscribeLang(listener: () => void): () => void {
  langListeners.add(listener);
  if (!langInitialized) {
    langInitialized = true;
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem(LANG_KEY);
        const nextLang: QutritLang = stored === "es" ? "es" : "en";
        if (nextLang !== currentLang) {
          currentLang = nextLang;
          langListeners.forEach((l) => l());
        }
      } catch {
        // ignore
      }
    });
  }
  return () => {
    langListeners.delete(listener);
  };
}

export function useQutritLang(): { lang: QutritLang; toggleLang: () => void } {
  const lang = useSyncExternalStore(subscribeLang, getLangSnapshot, getServerLangSnapshot);
  const toggleLang = () => {
    const next: QutritLang = lang === "en" ? "es" : "en";
    currentLang = next;
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
    langListeners.forEach((l) => l());
  };
  return { lang, toggleLang };
}

export type QutritTextKey =
  | "simulator"
  | "subtitle"
  | "save"
  | "export"
  | "share"
  | "import"
  | "importAria"
  | "oneQutrit"
  | "twoQutrit"
  | "threeQutrit"
  | "countAria"
  | "live"
  | "presets"
  | "saved"
  | "tabStatevector"
  | "tabDensity"
  | "tabGellmann"
  | "tabResearch"
  | "tabPhases"
  | "tabMath"
  | "tabDocs"
  | "openGateDocs"
  | "gateDocsFor"
  | "initialHint"
  | "initialCurrent"
  | "infoAria"
  | "tabsAria"
  | "view"
  | "shortcutsBtn"
  | "shortcutsTitle"
  | "shortcutsClose"
  | "scTabs"
  | "scReset"
  | "scHelp"
  | "scEscape"
  | "themeToLight"
  | "themeToDark"
  | "langToEs"
  | "langToEn"
  | "initialState"
  | "gatePalette"
  | "twoQutritGates"
  | "noiseModel"
  | "dragHint"
  | "quantumCircuit"
  | "clearCircuit"
  | "emptyCircuit"
  | "previous"
  | "next"
  | "dropHere"
  | "builderAria"
  | "scPlay"
  | "scStep"
  | "scUndo"
  | "scRedo"
  | "scDelete"
  | "play"
  | "pause"
  | "undo"
  | "redo"
  | "catShiftClock"
  | "catFourier"
  | "catSubspaceSwap"
  | "catRotation"
  | "catPhase"
  | "angleHint"
  | "su3Action"
  | "hoverGate"
  | "target"
  | "control"
  | "controlTargetDiffer"
  | "channel"
  | "strength"
  | "active"
  | "noiseNone"
  | "noiseDepolarizing"
  | "noiseDephasing"
  | "noiseAmplitude"
  | "gatesOne"
  | "gatesMany"
  | "moveEarlier"
  | "moveLater"
  | "duplicate"
  | "remove"
  | "dropOnWire"
  | "keysHint"
  | "stepWord"
  | "themeLight"
  | "themeDark"
  | "metricDimension"
  | "metricPurity"
  | "metricNoisyPurity"
  | "metricFidelity"
  | "metricEntropy"
  | "metricDepth"
  | "metricBadge"
  | "angleAria"
  | "scrubberAria"
  | "importTooLarge"
  | "importTooManySteps"
  | "importInvalidJson"
  | "importInvalidDocument"
  | "importReadFailed"
  | "importKept";

export const QUTRIT_TEXT: Record<QutritLang, Record<QutritTextKey, string>> = {
  en: {
    simulator: "Simulator",
    subtitle: "3-Level Quantum Workbench · SU(3)",
    save: "Save",
    export: "Export",
    share: "Share URL",
    import: "Import",
    importAria: "Import circuit JSON",
    oneQutrit: "1-Qutrit",
    twoQutrit: "2-Qutrit",
    threeQutrit: "3-Qutrit",
    countAria: "Qutrit count",
    live: "Live",
    presets: "Presets",
    saved: "Saved",
    tabStatevector: "Statevector",
    tabDensity: "Density Matrix",
    tabGellmann: "Gell-Mann",
    tabResearch: "Research",
    tabPhases: "Phases",
    tabMath: "Math",
    tabDocs: "Docs",
    openGateDocs: "Open gate documentation",
    gateDocsFor: "Docs",
    initialHint: "Quick basis states set the last wire. Use the selectors left of each wire for per-qutrit states.",
    initialCurrent: "Current input",
    infoAria: "Open documentation for gate",
    tabsAria: "Qutrit visualizers",
    view: "View",
    shortcutsBtn: "Keyboard shortcuts",
    shortcutsTitle: "Keyboard shortcuts",
    shortcutsClose: "Close",
    scTabs: "Switch view tabs (Statevector, Density Matrix, Gell-Mann, Research, Phases, Math, Docs)",
    scReset: "Clear the circuit",
    scHelp: "Show or hide this shortcuts help",
    scEscape: "Close this dialog",
    themeToLight: "Switch to light theme",
    themeToDark: "Switch to dark theme",
    langToEs: "Switch language to Spanish",
    langToEn: "Switch language to English",
    initialState: "Initial state",
    gatePalette: "Gate palette",
    twoQutritGates: "Two-qutrit gates",
    noiseModel: "Noise model",
    dragHint: "Tip: drag a gate onto a wire to place it there",
    quantumCircuit: "Quantum Circuit",
    clearCircuit: "Clear Circuit",
    emptyCircuit: "Empty circuit — click a gate in the palette, drag one onto a wire, or load a preset above",
    previous: "Previous",
    next: "Next",
    dropHere: "Drop",
    builderAria: "Qutrit circuit builder",
    scPlay: "Play / pause the playhead",
    scStep: "Move the playhead one step forward / back",
    scUndo: "Undo the last circuit edit",
    scRedo: "Redo the last undone edit",
    scDelete: "Delete the selected gate",
    play: "Play",
    pause: "Pause",
    undo: "Undo",
    redo: "Redo",
    catShiftClock: "Shift & Clock",
    catFourier: "Fourier (QFT₃)",
    catSubspaceSwap: "Subspace Swap",
    catRotation: "SU(3) Rotation",
    catPhase: "Phase",
    angleHint: "θ drives R gates; φ drives phase gates.",
    su3Action: "SU(3) Action",
    hoverGate: "Hover a gate to see its 3-level SU(3) action",
    target: "Target",
    control: "Control",
    controlTargetDiffer: "Control and target must differ.",
    channel: "Channel",
    strength: "Strength p",
    active: "Active",
    noiseNone: "None",
    noiseDepolarizing: "Depolarizing",
    noiseDephasing: "Dephasing",
    noiseAmplitude: "Amplitude Damping",
    gatesOne: "gate",
    gatesMany: "gates",
    moveEarlier: "Move step earlier",
    moveLater: "Move step later",
    duplicate: "Duplicate step",
    remove: "Remove step",
    dropOnWire: "Drop on",
    keysHint: "keys 1–7 · r · ?",
    stepWord: "step",
    themeLight: "Light",
    themeDark: "Dark",
    metricDimension: "Dimension",
    metricPurity: "Purity Tr(ρ²)",
    metricNoisyPurity: "Noisy Purity Tr(ρ²)",
    metricFidelity: "Fidelity vs Ideal",
    metricEntropy: "Entropy S",
    metricDepth: "Circuit Depth",
    metricBadge: "Quantum · 3-level",
    angleAria: "Angle θ / φ",
    scrubberAria: "Circuit step",
    importTooLarge: "File too large: {size} KB (limit {limit} KB).",
    importTooManySteps: "Circuit has {count} steps; the maximum is {limit}.",
    importInvalidJson: "The file is not valid JSON.",
    importInvalidDocument: "Not a valid qutrit circuit: {detail}",
    importReadFailed: "Could not read the selected file.",
    importKept: "The current circuit was kept.",
  },
  es: {
    simulator: "Simulador",
    subtitle: "Banco de trabajo cuántico de 3 niveles · SU(3)",
    save: "Guardar",
    export: "Exportar",
    share: "Compartir URL",
    import: "Importar",
    importAria: "Importar circuito JSON",
    oneQutrit: "1 Qutrit",
    twoQutrit: "2 Qutrits",
    threeQutrit: "3 Qutrits",
    countAria: "Número de qutrits",
    live: "En vivo",
    presets: "Preajustes",
    saved: "Guardados",
    tabStatevector: "Vector de estado",
    tabDensity: "Matriz de densidad",
    tabGellmann: "Gell-Mann",
    tabResearch: "Investigación",
    tabPhases: "Fases",
    tabMath: "Matemática",
    tabDocs: "Docs",
    openGateDocs: "Abrir documentación de la compuerta",
    gateDocsFor: "Docs",
    initialHint: "Los estados base rápidos fijan el último cable. Usa los selectores a la izquierda de cada cable para estados por qutrit.",
    initialCurrent: "Entrada actual",
    infoAria: "Abrir documentación de la compuerta",
    tabsAria: "Visualizadores de qutrit",
    view: "Vista",
    shortcutsBtn: "Atajos de teclado",
    shortcutsTitle: "Atajos de teclado",
    shortcutsClose: "Cerrar",
    scTabs: "Cambiar pestaña de vista (Vector de estado, Matriz de densidad, Gell-Mann, Investigación, Fases, Matemática, Docs)",
    scReset: "Limpiar el circuito",
    scHelp: "Mostrar u ocultar esta ayuda de atajos",
    scEscape: "Cerrar este diálogo",
    themeToLight: "Cambiar a tema claro",
    themeToDark: "Cambiar a tema oscuro",
    langToEs: "Cambiar idioma a español",
    langToEn: "Cambiar idioma a inglés",
    initialState: "Estado inicial",
    gatePalette: "Paleta de compuertas",
    twoQutritGates: "Compuertas de dos qutrits",
    noiseModel: "Modelo de ruido",
    dragHint: "Consejo: arrastra una compuerta a un cable para colocarla ahí",
    quantumCircuit: "Circuito cuántico",
    clearCircuit: "Limpiar circuito",
    emptyCircuit: "Circuito vacío: haz clic en una compuerta de la paleta, arrástrala a un cable o carga un preajuste",
    previous: "Anterior",
    next: "Siguiente",
    dropHere: "Soltar",
    builderAria: "Constructor de circuitos de qutrit",
    scPlay: "Reproducir / pausar el cabezal",
    scStep: "Mover el cabezal un paso adelante / atrás",
    scUndo: "Deshacer la última edición del circuito",
    scRedo: "Rehacer la última edición deshecha",
    scDelete: "Eliminar la compuerta seleccionada",
    play: "Reproducir",
    pause: "Pausar",
    undo: "Deshacer",
    redo: "Rehacer",
    catShiftClock: "Desplazamiento y reloj",
    catFourier: "Fourier (QFT₃)",
    catSubspaceSwap: "Intercambio de subespacios",
    catRotation: "Rotación SU(3)",
    catPhase: "Fase",
    angleHint: "θ controla las compuertas R; φ controla las compuertas de fase.",
    su3Action: "Acción SU(3)",
    hoverGate: "Pasa el cursor sobre una compuerta para ver su acción SU(3) de 3 niveles",
    target: "Objetivo",
    control: "Control",
    controlTargetDiffer: "El control y el objetivo deben ser distintos.",
    channel: "Canal",
    strength: "Intensidad p",
    active: "Activo",
    noiseNone: "Ninguno",
    noiseDepolarizing: "Despolarizante",
    noiseDephasing: "Desfase",
    noiseAmplitude: "Amortiguación de amplitud",
    gatesOne: "compuerta",
    gatesMany: "compuertas",
    moveEarlier: "Mover paso antes",
    moveLater: "Mover paso después",
    duplicate: "Duplicar paso",
    remove: "Eliminar paso",
    dropOnWire: "Soltar en",
    keysHint: "teclas 1–7 · r · ?",
    stepWord: "paso",
    themeLight: "Claro",
    themeDark: "Oscuro",
    metricDimension: "Dimensión",
    metricPurity: "Pureza Tr(ρ²)",
    metricNoisyPurity: "Pureza con ruido Tr(ρ²)",
    metricFidelity: "Fidelidad vs ideal",
    metricEntropy: "Entropía S",
    metricDepth: "Profundidad del circuito",
    metricBadge: "Cuántico · 3 niveles",
    angleAria: "Ángulo θ / φ",
    scrubberAria: "Paso del circuito",
    importTooLarge: "Archivo demasiado grande: {size} KB (límite {limit} KB).",
    importTooManySteps: "El circuito tiene {count} pasos; el máximo es {limit}.",
    importInvalidJson: "El archivo no es un JSON válido.",
    importInvalidDocument: "No es un circuito de qutrit válido: {detail}",
    importReadFailed: "No se pudo leer el archivo seleccionado.",
    importKept: "Se conservó el circuito actual.",
  },
};

export function useQutritText(): { lang: QutritLang; t: (key: QutritTextKey) => string } {
  const { lang } = useQutritLang();
  const t = (key: QutritTextKey): string => {
    return QUTRIT_TEXT[lang][key] ?? QUTRIT_TEXT.en[key] ?? key;
  };
  return { lang, t };
}
