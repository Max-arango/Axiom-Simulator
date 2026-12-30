export type Localized = {
  en: string;
  es: string;
};

export type LabStatus = "live" | "beta" | "alpha";

export interface LabEntry {
  id: string;
  name: Localized;
  tagline: Localized;
  description: Localized;
  status: LabStatus;
  statusLabel: Localized;
  tags: {
    en: string[];
    es: string[];
  };
  href: string;
  sortOrder: number;
}

export const LABS: readonly LabEntry[] = [
  {
    id: "ternary",
    name: { en: "Ternary Lab", es: "Laboratorio Ternario" },
    tagline: { en: "Balanced ternary logic simulator", es: "Simulador de lógica ternaria equilibrada" },
    description: {
      en: "Logical simulation of balanced ternary arithmetic, truth tables, and gates operating in the browser.",
      es: "Simulación lógica de aritmética ternaria equilibrada, tablas de verdad y compuertas operando en el navegador.",
    },
    status: "live",
    statusLabel: { en: "Live", es: "En vivo" },
    tags: {
      en: ["Logic", "Balanced Ternary", "Arithmetic"],
      es: ["Lógica", "Ternario Equilibrado", "Aritmética"],
    },
    href: "/ternary",
    sortOrder: 1,
  },
  {
    id: "qutrit",
    name: { en: "Qutrit Lab", es: "Laboratorio Qutrit" },
    tagline: { en: "3-level quantum state simulation", es: "Simulación de estado cuántico de 3 niveles" },
    description: {
      en: "Abstract 3-level quantum state simulation: build qutrit circuits, inspect statevectors, density matrices, and measurement statistics.",
      es: "Simulación abstracta de estado cuántico de 3 niveles: construye circuitos de qutrits, inspecciona vectores de estado, matrices de densidad y estadísticas de medición.",
    },
    status: "live",
    statusLabel: { en: "Live", es: "En vivo" },
    tags: {
      en: ["Quantum", "Qutrit", "Statevector"],
      es: ["Cuántica", "Qutrit", "Vector de Estado"],
    },
    href: "/qutrit",
    sortOrder: 2,
  },
  {
    id: "cpu",
    name: { en: "Virtual CPU (Axiom-T9)", es: "CPU Virtual (Axiom-T9)" },
    tagline: { en: "Balanced-ternary Von Neumann virtual CPU", es: "CPU virtual Von Neumann ternaria equilibrada" },
    description: {
      en: "Balanced-ternary Von Neumann virtual CPU featuring registers, RAM inspector, and execution trace.",
      es: "CPU virtual Von Neumann ternaria equilibrada con registros, inspector de RAM y traza de ejecución.",
    },
    status: "live",
    statusLabel: { en: "Live", es: "En vivo" },
    tags: {
      en: ["CPU", "Von Neumann", "Assembly", "Ternary"],
      es: ["CPU", "Von Neumann", "Ensamblador", "Ternario"],
    },
    href: "/cpu",
    sortOrder: 3,
  },
  {
    id: "calc",
    name: { en: "Calculator", es: "Calculadora" },
    tagline: {
      en: "Unified math, ternary, qutrit and CPU calculator",
      es: "Calculadora unificada de matemáticas, ternario, qutrit y CPU",
    },
    description: {
      en: "One input for arithmetic, algebra, balanced ternary, qutrit states, and Axiom-T9 programs with steps, tables, and shareable lab links.",
      es: "Una sola entrada para aritmética, álgebra, ternario balanceado, estados qutrit y programas Axiom-T9 con pasos, tablas y enlaces compartibles a los laboratorios.",
    },
    status: "live",
    statusLabel: { en: "Live", es: "En vivo" },
    tags: {
      en: ["Calculator", "Algebra", "Ternary", "Qutrit"],
      es: ["Calculadora", "Álgebra", "Ternario", "Qutrit"],
    },
    href: "/calc",
    sortOrder: 4,
  },
];

export function labStatusLabel(status: LabStatus, lang: "en" | "es"): string {
  switch (status) {
    case "live":
      return lang === "en" ? "Live" : "En vivo";
    case "beta":
      return lang === "en" ? "Beta" : "Beta";
    case "alpha":
      return lang === "en" ? "Alpha" : "Alfa";
    default:
      return status;
  }
}
