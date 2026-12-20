import { SITE } from "@/lib/site";

/**
 * Local workspace metadata.
 *
 * This mirrors the future `workspace_metadata` table in supabase/schema.sql
 * (workspace · name · description · icon · route · enabled · sort_order).
 * The landing renders entirely from this local data — no backend required.
 * Later, this module can be swapped for a Supabase query without
 * redesigning the components.
 */
export type WorkspaceId =
  | "calculator"
  | "fractal_lab"
  | "bloch_sphere"
  | "quantum_lab"
  | "four_d"
  | "topology"
  | "dynamics"
  | "dynamics_3d"
  | "game_of_life"
  | "inspector"
  | "notebook"
  | "docs"
  | "thermal_lab";

export interface Workspace {
  id: WorkspaceId;
  workspace: WorkspaceId;
  name: string;
  description: string;
  icon: string;
  route: string;
  enabled: boolean;
  sortOrder: number;
}

export const workspaceMetadata: Workspace[] = [
  {
    id: "calculator",
    workspace: "calculator",
    name: "Calculator",
    description: "2D & 3D graphing",
    icon: "calculator",
    route: "/calculator",
    enabled: true,
    sortOrder: 1,
  },
  {
    id: "fractal_lab",
    workspace: "fractal_lab",
    name: "Fractal Lab",
    description: "GPU fractals and complex dynamics",
    icon: "fractal",
    route: "/fractal",
    enabled: true,
    sortOrder: 2,
  },
  {
    id: "bloch_sphere",
    workspace: "bloch_sphere",
    name: "Bloch Sphere",
    description: "Single-qubit visualization",
    icon: "bloch",
    route: "/bloch",
    enabled: true,
    sortOrder: 3,
  },
  {
    id: "quantum_lab",
    workspace: "quantum_lab",
    name: "Quantum Lab",
    description: "Qubit circuits, gates, and measurement",
    icon: "quantum",
    route: "/quantum",
    enabled: true,
    sortOrder: 4,
  },
  {
    id: "four_d",
    workspace: "four_d",
    name: "4D",
    description: "Polytopes and higher-dimensional geometry",
    icon: "four-d",
    route: "/4d", // maps to /simulator/4d
    enabled: true,
    sortOrder: 5,
  },
  {
    id: "topology",
    workspace: "topology",
    name: "Topology",
    description: "Shapes, deformation and homeomorphisms",
    icon: "topology",
    route: "/topology",
    enabled: true,
    sortOrder: 6,
  },
  {
    id: "dynamics",
    workspace: "dynamics",
    name: "Dynamics",
    description: "Dynamical systems and phase portraits",
    icon: "dynamics",
    route: "/dynamics",
    enabled: true,
    sortOrder: 7,
  },
  {
    id: "dynamics_3d",
    workspace: "dynamics_3d",
    name: "Dynamics 3D",
    description: "Gravity, orbits, and spacetime",
    icon: "dynamics-3d",
    route: "/dynamics-3d",
    enabled: true,
    sortOrder: 8,
  },
  {
    id: "game_of_life",
    workspace: "game_of_life",
    name: "Game of Life",
    description: "Conway's cellular automaton — emergent complexity from four rules",
    icon: "life",
    route: "/life",
    enabled: true,
    sortOrder: 9,
  },
  {
    id: "inspector",
    workspace: "inspector",
    name: "Inspector",
    description: "Mathematical structure analysis",
    icon: "inspector",
    route: "/inspector",
    enabled: true,
    sortOrder: 10,
  },
  {
    id: "notebook",
    workspace: "notebook",
    name: "Notebook",
    description: "Reproducible mathematical experiments",
    icon: "notebook",
    route: "/notebook",
    enabled: true,
    sortOrder: 11,
  },
  {
    id: "docs",
    workspace: "docs",
    name: "Docs",
    description: "Mathematical reference and documentation",
    icon: "docs",
    route: "/docs",
    enabled: true,
    sortOrder: 12,
  },
  {
    id: "thermal_lab",
    workspace: "thermal_lab",
    name: "Thermal Lab",
    description: "2D heat equation, gradients, and probes",
    icon: "thermal",
    route: "/thermal",
    enabled: true,
    sortOrder: 13,
  },
];

/**
 * The landing "Workspaces" grid: the 13 routed simulator workspaces plus the
 * public Ternary and Qutrit labs, which live at their own top-level routes.
 * The simulator catalog itself (`workspaceMetadata`) stays pinned to the 13
 * routed modes.
 */
export type LandingLabId = WorkspaceId | "ternary_lab" | "qutrit_lab" | "cpu_lab";

export interface LandingLabCard {
  id: LandingLabId;
  name: string;
  description: string;
  icon: string;
  href: string;
  sortOrder: number;
}

export const landingLabIndex: LandingLabCard[] = [
  ...workspaceMetadata.map((ws) => ({
    id: ws.id,
    name: ws.name,
    description: ws.description,
    icon: ws.icon,
    href: `${SITE.simulatorPath}${ws.route}`,
    sortOrder: ws.sortOrder,
  })),
  {
    id: "ternary_lab",
    name: "Ternary Lab",
    description: "Balanced ternary logic, arithmetic, and circuits",
    icon: "ternary",
    href: "/ternary",
    sortOrder: 14,
  },
  {
    id: "qutrit_lab",
    name: "Qutrit Lab",
    description: "3-level quantum states, gates, and Gell-Mann geometry",
    icon: "qutrit",
    href: "/qutrit",
    sortOrder: 15,
  },
  {
    id: "cpu_lab",
    name: "Virtual CPU",
    description: "Axiom-T9 balanced ternary Von Neumann architecture",
    icon: "cpu",
    href: "/cpu",
    sortOrder: 16,
  },
];

/**
 * Capabilities of the shared mathematical core, taken from the repository
 * README ("one engine, no duplicates, no eval"). Used in the engine section
 * as a specimen-sheet of the core. No invented features.
 */
export const engineCapabilities: string[] = [
  "lexer",
  "parser",
  "AST",
  "evaluator",
  "symbolic differentiation",
  "calculus",
  "gradients",
  "Hessian",
  "Jacobian",
  "Laplacian",
  "numerical methods",
  "roots",
  "integration",
  "linear algebra",
  "SVD",
  "eigenvalues / eigenvectors",
  "ODE solvers",
  "dynamical systems",
  "optimization",
  "probability",
  "statistics",
  "number theory",
  "units",
  "complex numbers",
  "PDE",
  "special functions",
  "AST → GLSL compilation",
];

/** Technology stack (evidence: repository README). */
export const stackChips: string[] = [
  "React 19",
  "TypeScript",
  "Next.js",
  "TailwindCSS",
  "Zustand",
  "WebGL",
  "KaTeX",
  "Vitest",
  "Vercel",
];
