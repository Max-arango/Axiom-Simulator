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
}

export interface ModuleGroup {
  readonly title: string;
  readonly modules: readonly ModuleDefinition[];
}

export const MODULE_GROUPS: readonly ModuleGroup[] = [
  {
    title: "Circuits & Execution",
    modules: [
      { id: "circuits", label: "Circuits" },
      { id: "sequential", label: "Sequential" },
      { id: "waveform", label: "Waveform" },
    ],
  },
  {
    title: "Logic & Tables",
    modules: [
      { id: "gates", label: "Gates" },
      { id: "truth-table", label: "Truth Table" },
    ],
  },
  {
    title: "Representation & Arithmetic",
    modules: [
      { id: "converter", label: "Converter" },
      { id: "tryte", label: "Tryte" },
      { id: "arithmetic", label: "Arithmetic" },
      { id: "multi-trit", label: "Multi-Trit" },
    ],
  },
  {
    title: "Research & Reproducibility",
    modules: [{ id: "research", label: "Research" }],
  },
];

export const MODULES: readonly ModuleDefinition[] = MODULE_GROUPS.flatMap(
  (group) => group.modules,
);

export const moduleLabel = (id: ModuleId): string =>
  MODULES.find((module) => module.id === id)?.label ?? id;
