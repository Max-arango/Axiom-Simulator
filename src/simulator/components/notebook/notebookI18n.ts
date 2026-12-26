import type { CellKind, LabId } from "../../experiment/types.ts";
import type { NotebookLang } from "./notebookPrefs.ts";

export interface TourStepText {
  title: string;
  body: string;
  tryIt?: string;
}

export interface NotebookStrings {
  notebook: string;
  titleLabel: string;
  addCell: string;
  kinds: Record<CellKind, string>;
  kindHints: Record<CellKind, string>;
  labs: Record<LabId, string>;
  labShort: Record<LabId, string>;
  addLab: string;
  runAll: string;
  runCell: string;
  ranAt: (n: number) => string;
  undo: string;
  redo: string;
  snapshot: string;
  snapshots: string;
  examples: string;
  exportJson: string;
  exportMd: string;
  importFile: string;
  tutorial: string;
  shortcuts: string;
  themeToLight: string;
  themeToDark: string;
  langToggle: string;
  savedLocally: string;
  cellsCount: (n: number) => string;
  moveUp: string;
  moveDown: string;
  duplicate: string;
  deleteCell: string;
  insertBelow: string;
  cellNumber: (n: number) => string;
  emptyTitle: string;
  emptyBody: string;
  startStarter: string;
  loadExample: string;
  addText: string;
  markdownPlaceholder: string;
  preview: string;
  edit: string;
  paramValue: string;
  min: string;
  max: string;
  step: string;
  inspect: string;
  resolved: string;
  value: string;
  output: string;
  labTitle: string;
  labNotes: string;
  labNotesPlaceholder: string;
  labLink: string;
  labLinkPlaceholder: string;
  labLinkInvalid: (reason: string) => string;
  labPreset: string;
  choosePreset: string;
  openIn: (lab: string) => string;
  copyLink: string;
  copyAssembly: string;
  copySummary: string;
  copied: string;
  assembly: string;
  assemblyPlaceholder: string;
  cpuHint: string;
  qutrits: string;
  sharedCircuit: string;
  labHome: string;
  lines: (n: number) => string;
  importError: string;
  imported: string;
  shortcutsTitle: string;
  shortcutList: { keys: string; action: string }[];
  close: string;
  tour: {
    label: string;
    stepOf: (i: number, n: number) => string;
    next: string;
    back: string;
    skip: string;
    done: string;
    steps: TourStepText[];
  };
}

const en: NotebookStrings = {
  notebook: "Notebook",
  titleLabel: "Notebook title",
  addCell: "Add cell",
  kinds: { markdown: "Text", parameter: "Parameter", expression: "Expression", analysis: "Analysis", lab: "Lab" },
  kindHints: {
    markdown: "Notes with $math$",
    parameter: "A slider value",
    expression: "A named formula",
    analysis: "Inspect an expression",
    lab: "Ternary, Qutrit or CPU",
  },
  labs: { ternary: "Ternary Lab", qutrit: "Qutrit Lab", cpu: "Virtual CPU Axiom-T9" },
  labShort: { ternary: "Ternary", qutrit: "Qutrit", cpu: "CPU" },
  addLab: "Add lab block",
  runAll: "Run all",
  runCell: "Run",
  ranAt: (n) => `Evaluated ${n} ${n === 1 ? "cell" : "cells"}`,
  undo: "Undo",
  redo: "Redo",
  snapshot: "Snapshot",
  snapshots: "Snapshots",
  examples: "Examples…",
  exportJson: "Export JSON",
  exportMd: "Export Markdown",
  importFile: "Import",
  tutorial: "Tutorial",
  shortcuts: "Shortcuts",
  themeToLight: "Switch to light theme",
  themeToDark: "Switch to dark theme",
  langToggle: "Cambiar a español",
  savedLocally: "Autosaved in this browser",
  cellsCount: (n) => `${n} ${n === 1 ? "cell" : "cells"}`,
  moveUp: "Move up",
  moveDown: "Move down",
  duplicate: "Duplicate",
  deleteCell: "Delete",
  insertBelow: "Insert below",
  cellNumber: (n) => `Cell ${n}`,
  emptyTitle: "Your notebook is empty",
  emptyBody: "Start with a small example, add a text or math cell, or bring in a circuit from the Ternary, Qutrit or Virtual CPU labs.",
  startStarter: "Start with an example notebook",
  loadExample: "Load a math example",
  addText: "Add a text cell",
  markdownPlaceholder: "Write notes. Use $x^2$ for inline math and # for a heading.",
  preview: "Preview",
  edit: "Edit",
  paramValue: "value",
  min: "min",
  max: "max",
  step: "step",
  inspect: "inspect",
  resolved: "resolved:",
  value: "value =",
  output: "Output",
  labTitle: "Title",
  labNotes: "Notes",
  labNotesPlaceholder: "What does this lab show? Add observations or questions.",
  labLink: "Share link",
  labLinkPlaceholder: "Paste a #s= share link, or leave empty to open the lab",
  labLinkInvalid: (reason) => `Invalid link: ${reason}`,
  labPreset: "Preset",
  choosePreset: "Choose a preset…",
  openIn: (lab) => `Open in ${lab}`,
  copyLink: "Copy link",
  copyAssembly: "Copy assembly",
  copySummary: "Copy summary",
  copied: "Copied",
  assembly: "Assembly",
  assemblyPlaceholder: "; Write Axiom-T9 assembly here\nLDI R0, 1\nHALT",
  cpuHint: "Edit the program here, copy it, then paste it into the Axiom-T9 editor.",
  qutrits: "Qutrits",
  sharedCircuit: "Shared circuit",
  labHome: "Lab home (no shared circuit)",
  lines: (n) => `${n} ${n === 1 ? "line" : "lines"}`,
  importError: "Could not import this file:",
  imported: "Notebook imported",
  shortcutsTitle: "Keyboard shortcuts",
  shortcutList: [
    { keys: "Ctrl/⌘ + Enter", action: "Run all cells" },
    { keys: "Alt + ↑ / Alt + ↓", action: "Move the focused cell up or down" },
    { keys: "Ctrl/⌘ + Z", action: "Undo (outside text fields)" },
    { keys: "Ctrl/⌘ + Shift + Z", action: "Redo (outside text fields)" },
    { keys: "?", action: "Show this list" },
    { keys: "Esc", action: "Close dialogs or the tutorial" },
    { keys: "← / →", action: "Previous / next tutorial step" },
  ],
  close: "Close",
  tour: {
    label: "Notebook tutorial",
    stepOf: (i, n) => `Step ${i} of ${n}`,
    next: "Next",
    back: "Back",
    skip: "Skip",
    done: "Finish",
    steps: [
      {
        title: "Welcome to the Axiom notebook",
        body: "Combine notes, math and reproducible lab circuits in one document. This short tour points at the real controls. Use Next, Back, the arrow keys, or Esc to leave.",
      },
      {
        title: "Add cells from the toolbar",
        body: "Text holds notes with $math$. Parameter is a slider, Expression defines a named formula, and Analysis inspects it. Try adding a text cell.",
        tryIt: "Try it: add a text cell",
      },
      {
        title: "Math cells update live",
        body: "Expressions recompute as you type or move a parameter, and Analysis shows structure, classification and domain. Run all re-evaluates the notebook and reports the result.",
        tryIt: "Try it: run all",
      },
      {
        title: "Bring in the specialized labs",
        body: "A lab block references a Ternary Lab or Qutrit Lab circuit through its #s= share link, or holds an editable Axiom-T9 assembly program. Each block opens its lab in one click.",
        tryIt: "Try it: add a Ternary Lab block",
      },
      {
        title: "Organize each cell",
        body: "Every cell header shows its number and type, with buttons to run, move up or down, duplicate and delete. The + button under a cell inserts a new one right there.",
      },
      {
        title: "Save, export and import",
        body: "Your notebook autosaves in this browser. Export JSON or Markdown with lab blocks preserved, and import either format back.",
      },
      {
        title: "Shortcuts, language and theme",
        body: "Press ? for shortcuts, switch English/Español and dark/light here. You can replay this tutorial anytime with the Tutorial button.",
      },
    ],
  },
};

const es: NotebookStrings = {
  notebook: "Cuaderno",
  titleLabel: "Título del cuaderno",
  addCell: "Agregar celda",
  kinds: { markdown: "Texto", parameter: "Parámetro", expression: "Expresión", analysis: "Análisis", lab: "Laboratorio" },
  kindHints: {
    markdown: "Notas con $matemáticas$",
    parameter: "Un valor con deslizador",
    expression: "Una fórmula con nombre",
    analysis: "Inspecciona una expresión",
    lab: "Ternario, Qutrit o CPU",
  },
  labs: { ternary: "Laboratorio Ternario", qutrit: "Laboratorio de Qutrits", cpu: "CPU Virtual Axiom-T9" },
  labShort: { ternary: "Ternario", qutrit: "Qutrit", cpu: "CPU" },
  addLab: "Agregar bloque de laboratorio",
  runAll: "Ejecutar todo",
  runCell: "Ejecutar",
  ranAt: (n) => `Se evaluaron ${n} ${n === 1 ? "celda" : "celdas"}`,
  undo: "Deshacer",
  redo: "Rehacer",
  snapshot: "Captura",
  snapshots: "Capturas",
  examples: "Ejemplos…",
  exportJson: "Exportar JSON",
  exportMd: "Exportar Markdown",
  importFile: "Importar",
  tutorial: "Tutorial",
  shortcuts: "Atajos",
  themeToLight: "Cambiar a tema claro",
  themeToDark: "Cambiar a tema oscuro",
  langToggle: "Switch to English",
  savedLocally: "Guardado automático en este navegador",
  cellsCount: (n) => `${n} ${n === 1 ? "celda" : "celdas"}`,
  moveUp: "Subir",
  moveDown: "Bajar",
  duplicate: "Duplicar",
  deleteCell: "Eliminar",
  insertBelow: "Insertar debajo",
  cellNumber: (n) => `Celda ${n}`,
  emptyTitle: "Tu cuaderno está vacío",
  emptyBody: "Empieza con un ejemplo pequeño, agrega una celda de texto o matemáticas, o trae un circuito de los laboratorios Ternario, de Qutrits o CPU Virtual.",
  startStarter: "Empezar con un cuaderno de ejemplo",
  loadExample: "Cargar un ejemplo matemático",
  addText: "Agregar una celda de texto",
  markdownPlaceholder: "Escribe notas. Usa $x^2$ para matemáticas en línea y # para un título.",
  preview: "Vista previa",
  edit: "Editar",
  paramValue: "valor",
  min: "mín",
  max: "máx",
  step: "paso",
  inspect: "inspeccionar",
  resolved: "resultado:",
  value: "valor =",
  output: "Salida",
  labTitle: "Título",
  labNotes: "Notas",
  labNotesPlaceholder: "¿Qué muestra este laboratorio? Agrega observaciones o preguntas.",
  labLink: "Enlace compartido",
  labLinkPlaceholder: "Pega un enlace #s= o déjalo vacío para abrir el laboratorio",
  labLinkInvalid: (reason) => `Enlace no válido: ${reason}`,
  labPreset: "Preajuste",
  choosePreset: "Elige un preajuste…",
  openIn: (lab) => `Abrir en ${lab}`,
  copyLink: "Copiar enlace",
  copyAssembly: "Copiar ensamblador",
  copySummary: "Copiar resumen",
  copied: "Copiado",
  assembly: "Ensamblador",
  assemblyPlaceholder: "; Escribe ensamblador Axiom-T9 aquí\nLDI R0, 1\nHALT",
  cpuHint: "Edita el programa aquí, cópialo y pégalo en el editor de Axiom-T9.",
  qutrits: "Qutrits",
  sharedCircuit: "Circuito compartido",
  labHome: "Inicio del laboratorio (sin circuito compartido)",
  lines: (n) => `${n} ${n === 1 ? "línea" : "líneas"}`,
  importError: "No se pudo importar este archivo:",
  imported: "Cuaderno importado",
  shortcutsTitle: "Atajos de teclado",
  shortcutList: [
    { keys: "Ctrl/⌘ + Enter", action: "Ejecutar todas las celdas" },
    { keys: "Alt + ↑ / Alt + ↓", action: "Subir o bajar la celda enfocada" },
    { keys: "Ctrl/⌘ + Z", action: "Deshacer (fuera de campos de texto)" },
    { keys: "Ctrl/⌘ + Shift + Z", action: "Rehacer (fuera de campos de texto)" },
    { keys: "?", action: "Mostrar esta lista" },
    { keys: "Esc", action: "Cerrar diálogos o el tutorial" },
    { keys: "← / →", action: "Paso anterior / siguiente del tutorial" },
  ],
  close: "Cerrar",
  tour: {
    label: "Tutorial del cuaderno",
    stepOf: (i, n) => `Paso ${i} de ${n}`,
    next: "Siguiente",
    back: "Atrás",
    skip: "Omitir",
    done: "Finalizar",
    steps: [
      {
        title: "Bienvenido al cuaderno de Axiom",
        body: "Combina notas, matemáticas y circuitos reproducibles de los laboratorios en un solo documento. Este recorrido señala los controles reales. Usa Siguiente, Atrás, las flechas o Esc para salir.",
      },
      {
        title: "Agrega celdas desde la barra",
        body: "Texto guarda notas con $matemáticas$. Parámetro es un deslizador, Expresión define una fórmula con nombre y Análisis la inspecciona. Prueba a agregar una celda de texto.",
        tryIt: "Pruébalo: agrega una celda de texto",
      },
      {
        title: "Las celdas matemáticas se actualizan solas",
        body: "Las expresiones se recalculan al escribir o mover un parámetro, y Análisis muestra estructura, clasificación y dominio. Ejecutar todo reevalúa el cuaderno e informa el resultado.",
        tryIt: "Pruébalo: ejecutar todo",
      },
      {
        title: "Trae los laboratorios especializados",
        body: "Un bloque de laboratorio referencia un circuito del Laboratorio Ternario o de Qutrits mediante su enlace #s=, o guarda un programa editable en ensamblador Axiom-T9. Cada bloque abre su laboratorio con un clic.",
        tryIt: "Pruébalo: agrega un bloque del Laboratorio Ternario",
      },
      {
        title: "Organiza cada celda",
        body: "El encabezado de cada celda muestra su número y tipo, con botones para ejecutar, subir, bajar, duplicar y eliminar. El botón + debajo de una celda inserta otra justo ahí.",
      },
      {
        title: "Guarda, exporta e importa",
        body: "Tu cuaderno se guarda solo en este navegador. Exporta JSON o Markdown conservando los bloques de laboratorio, e importa cualquiera de los dos formatos.",
      },
      {
        title: "Atajos, idioma y tema",
        body: "Presiona ? para ver los atajos, y cambia aquí entre español/English y tema oscuro/claro. Puedes repetir este tutorial cuando quieras con el botón Tutorial.",
      },
    ],
  },
};

export function notebookStrings(lang: NotebookLang): NotebookStrings {
  return lang === "es" ? es : en;
}
