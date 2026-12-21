export type ModuleId =
  | "circuits"
  | "sequential"
  | "waveform"
  | "gates"
  | "truth-table"
  | "converter"
  | "tryte"
  | "arithmetic"
  | "multi-trit"
  | "research";

export interface ModuleDefinition {
  readonly id: ModuleId;
  readonly label: string;
  readonly description: string;
}

export interface ModuleGroup {
  readonly title: string;
  readonly modules: readonly ModuleDefinition[];
}

export const MODULE_GROUPS: readonly ModuleGroup[] = [
  {
    title: "Circuits & Execution",
    modules: [
      {
        id: "circuits",
        label: "Circuits",
        description: "Visual circuit schematic builder with signal propagation and logic gates",
      },
      {
        id: "sequential",
        label: "Sequential",
        description: "Stateful ternary memory elements, latches, and clocked registers",
      },
      {
        id: "waveform",
        label: "Waveform",
        description: "Timing diagrams and signal propagation over simulation cycles",
      },
    ],
  },
  {
    title: "Logic & Tables",
    modules: [
      {
        id: "gates",
        label: "Gates",
        description: "Unary, binary, and ternary logical operator exploration",
      },
      {
        id: "truth-table",
        label: "Truth Table",
        description: "Exhaustive truth table evaluation and custom operator synthesis",
      },
    ],
  },
  {
    title: "Representation & Arithmetic",
    modules: [
      {
        id: "converter",
        label: "Converter",
        description: "Decimal to balanced/unbalanced ternary radix conversion",
      },
      {
        id: "tryte",
        label: "Tryte",
        description: "6-trit tryte breakdown, range analysis, and packing",
      },
      {
        id: "arithmetic",
        label: "Arithmetic",
        description: "Step-by-step trace of balanced ternary addition and multiplication",
      },
      {
        id: "multi-trit",
        label: "Multi-Trit",
        description: "Multi-trit arithmetic workbench with carry propagation",
      },
    ],
  },
  {
    title: "Research & Reproducibility",
    modules: [
      {
        id: "research",
        label: "Research",
        description: "Reproducibility harness, batch evaluation, and experiment runner",
      },
    ],
  },
];

export const MODULES: readonly ModuleDefinition[] = MODULE_GROUPS.flatMap(
  (group) => group.modules,
);

export const moduleLabel = (id: ModuleId): string =>
  MODULES.find((module) => module.id === id)?.label ?? id;

export const moduleDescription = (id: ModuleId): string =>
  MODULES.find((module) => module.id === id)?.description ?? "";
