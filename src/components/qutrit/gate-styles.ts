import type { SingleGateName, TwoQutritGateName } from "@/lib/qutrit";

export type GateFamily = "shift" | "fourier" | "swap" | "rotation" | "phase" | "entangling";

export interface GateVisualMetadata {
  readonly name: SingleGateName | TwoQutritGateName;
  readonly family: GateFamily;
  readonly shortSymbol: string;
  readonly description: string;
  readonly tileClass: string;
  readonly badgeClass: string;
  readonly dotClass: string;
}

export interface GateCategory {
  readonly title: string;
  readonly family: GateFamily;
  readonly gates: readonly SingleGateName[];
}

const GATE_VISUAL_MAP: Record<SingleGateName | TwoQutritGateName, GateVisualMetadata> = {
  I3: {
    name: "I3",
    family: "shift",
    shortSymbol: "I₃",
    description: "Identity operator (no-op)",
    tileClass: "bg-indigo-500/15 border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/25",
    badgeClass: "bg-indigo-500/20 text-indigo-200 border-indigo-500/30",
    dotClass: "bg-indigo-400",
  },
  X3: {
    name: "X3",
    family: "shift",
    shortSymbol: "X₃",
    description: "Cyclic shift |k⟩ → |k+1 mod 3⟩",
    tileClass: "bg-indigo-500/15 border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/25",
    badgeClass: "bg-indigo-500/20 text-indigo-200 border-indigo-500/30",
    dotClass: "bg-indigo-400",
  },
  X3_DAG: {
    name: "X3_DAG",
    family: "shift",
    shortSymbol: "X₃†",
    description: "Inverse cyclic shift |k⟩ → |k-1 mod 3⟩",
    tileClass: "bg-indigo-500/15 border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/25",
    badgeClass: "bg-indigo-500/20 text-indigo-200 border-indigo-500/30",
    dotClass: "bg-indigo-400",
  },
  Z3: {
    name: "Z3",
    family: "shift",
    shortSymbol: "Z₃",
    description: "Clock phase shift |k⟩ → ωᵏ|k⟩",
    tileClass: "bg-indigo-500/15 border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/25",
    badgeClass: "bg-indigo-500/20 text-indigo-200 border-indigo-500/30",
    dotClass: "bg-indigo-400",
  },
  Z3_DAG: {
    name: "Z3_DAG",
    family: "shift",
    shortSymbol: "Z₃†",
    description: "Inverse clock phase shift |k⟩ → ω⁻ᵏ|k⟩",
    tileClass: "bg-indigo-500/15 border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/25",
    badgeClass: "bg-indigo-500/20 text-indigo-200 border-indigo-500/30",
    dotClass: "bg-indigo-400",
  },
  H3: {
    name: "H3",
    family: "fourier",
    shortSymbol: "H₃",
    description: "3-level Quantum Fourier Transform F₃",
    tileClass: "bg-teal-500/15 border-teal-400/40 text-teal-200 hover:bg-teal-500/25",
    badgeClass: "bg-teal-500/20 text-teal-200 border-teal-500/30",
    dotClass: "bg-teal-400",
  },
  H3_DAG: {
    name: "H3_DAG",
    family: "fourier",
    shortSymbol: "H₃†",
    description: "Inverse 3-level Quantum Fourier Transform F₃†",
    tileClass: "bg-teal-500/15 border-teal-400/40 text-teal-200 hover:bg-teal-500/25",
    badgeClass: "bg-teal-500/20 text-teal-200 border-teal-500/30",
    dotClass: "bg-teal-400",
  },
  SWAP01: {
    name: "SWAP01",
    family: "swap",
    shortSymbol: "S₀₁",
    description: "Swap qutrit subspace |0⟩ ↔ |1⟩",
    tileClass: "bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25",
    badgeClass: "bg-amber-500/20 text-amber-200 border-amber-500/30",
    dotClass: "bg-amber-400",
  },
  SWAP12: {
    name: "SWAP12",
    family: "swap",
    shortSymbol: "S₁₂",
    description: "Swap qutrit subspace |1⟩ ↔ |2⟩",
    tileClass: "bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25",
    badgeClass: "bg-amber-500/20 text-amber-200 border-amber-500/30",
    dotClass: "bg-amber-400",
  },
  SWAP02: {
    name: "SWAP02",
    family: "swap",
    shortSymbol: "S₀₂",
    description: "Swap qutrit subspace |0⟩ ↔ |2⟩",
    tileClass: "bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25",
    badgeClass: "bg-amber-500/20 text-amber-200 border-amber-500/30",
    dotClass: "bg-amber-400",
  },
  R01: {
    name: "R01",
    family: "rotation",
    shortSymbol: "R₀₁",
    description: "SU(2) rotation in |0⟩-|1⟩ subspace by angle θ",
    tileClass: "bg-orange-500/15 border-orange-400/40 text-orange-200 hover:bg-orange-500/25",
    badgeClass: "bg-orange-500/20 text-orange-200 border-orange-500/30",
    dotClass: "bg-orange-400",
  },
  R12: {
    name: "R12",
    family: "rotation",
    shortSymbol: "R₁₂",
    description: "SU(2) rotation in |1⟩-|2⟩ subspace by angle θ",
    tileClass: "bg-orange-500/15 border-orange-400/40 text-orange-200 hover:bg-orange-500/25",
    badgeClass: "bg-orange-500/20 text-orange-200 border-orange-500/30",
    dotClass: "bg-orange-400",
  },
  R02: {
    name: "R02",
    family: "rotation",
    shortSymbol: "R₀₂",
    description: "SU(2) rotation in |0⟩-|2⟩ subspace by angle θ",
    tileClass: "bg-orange-500/15 border-orange-400/40 text-orange-200 hover:bg-orange-500/25",
    badgeClass: "bg-orange-500/20 text-orange-200 border-orange-500/30",
    dotClass: "bg-orange-400",
  },
  P1: {
    name: "P1",
    family: "phase",
    shortSymbol: "P₁",
    description: "Phase rotation on |1⟩ state by angle φ",
    tileClass: "bg-violet-500/15 border-violet-400/40 text-violet-200 hover:bg-violet-500/25",
    badgeClass: "bg-violet-500/20 text-violet-200 border-violet-500/30",
    dotClass: "bg-violet-400",
  },
  P2: {
    name: "P2",
    family: "phase",
    shortSymbol: "P₂",
    description: "Phase rotation on |2⟩ state by angle φ",
    tileClass: "bg-violet-500/15 border-violet-400/40 text-violet-200 hover:bg-violet-500/25",
    badgeClass: "bg-violet-500/20 text-violet-200 border-violet-500/30",
    dotClass: "bg-violet-400",
  },
  CSUM: {
    name: "CSUM",
    family: "entangling",
    shortSymbol: "⊕₃",
    description: "Controlled modular addition |a,b⟩ → |a, (b+a) mod 3⟩",
    tileClass: "bg-rose-500/15 border-rose-400/40 text-rose-200 hover:bg-rose-500/25",
    badgeClass: "bg-rose-500/20 text-rose-200 border-rose-500/30",
    dotClass: "bg-rose-400",
  },
  CSUM_DAG: {
    name: "CSUM_DAG",
    family: "entangling",
    shortSymbol: "⊖₃",
    description: "Inverse controlled modular addition |a,b⟩ → |a, (b-a) mod 3⟩",
    tileClass: "bg-rose-500/15 border-rose-400/40 text-rose-200 hover:bg-rose-500/25",
    badgeClass: "bg-rose-500/20 text-rose-200 border-rose-500/30",
    dotClass: "bg-rose-400",
  },
  CZ3: {
    name: "CZ3",
    family: "entangling",
    shortSymbol: "Z₃",
    description: "Controlled-Z₃ phase gate ω^(a·b)|a,b⟩",
    tileClass: "bg-rose-500/15 border-rose-400/40 text-rose-200 hover:bg-rose-500/25",
    badgeClass: "bg-rose-500/20 text-rose-200 border-rose-500/30",
    dotClass: "bg-rose-400",
  },
  SWAP3: {
    name: "SWAP3",
    family: "entangling",
    shortSymbol: "×",
    description: "Full 2-qutrit swap operator |a,b⟩ → |b,a⟩",
    tileClass: "bg-rose-500/15 border-rose-400/40 text-rose-200 hover:bg-rose-500/25",
    badgeClass: "bg-rose-500/20 text-rose-200 border-rose-500/30",
    dotClass: "bg-rose-400",
  },
};

export const GATE_CATEGORIES: readonly GateCategory[] = [
  {
    title: "Shift & Clock",
    family: "shift",
    gates: ["X3", "X3_DAG", "Z3", "Z3_DAG"],
  },
  {
    title: "Fourier (QFT₃)",
    family: "fourier",
    gates: ["H3", "H3_DAG"],
  },
  {
    title: "Subspace Swap",
    family: "swap",
    gates: ["SWAP01", "SWAP12", "SWAP02"],
  },
  {
    title: "SU(3) Rotation",
    family: "rotation",
    gates: ["R01", "R12", "R02"],
  },
  {
    title: "Phase",
    family: "phase",
    gates: ["P1", "P2"],
  },
];

export function getGateVisual(gate: SingleGateName | TwoQutritGateName): GateVisualMetadata {
  return GATE_VISUAL_MAP[gate] ?? {
    name: gate,
    family: "shift",
    shortSymbol: gate,
    description: `Gate ${gate}`,
    tileClass: "bg-secondary/50 border-line text-ink hover:bg-secondary",
    badgeClass: "bg-secondary text-secondary-foreground border-line",
    dotClass: "bg-graphite",
  };
}

/**
 * Hover tooltips only make sense with a real hover-capable pointer on a screen
 * wide enough that a floating card cannot cover the sticky metrics bar. Touch
 * and narrow (<640px) viewports rely on the in-card hint and the Docs tab.
 * SSR / jsdom (no matchMedia) default to enabled.
 */
export function hoverTooltipsEnabled(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(min-width: 640px) and (hover: hover)").matches;
}

export interface TooltipPosition {
  readonly left: number;
  readonly top: number;
  readonly placement: "above" | "below";
}

/** Places a fixed tooltip near a target box, clamped to the viewport and flipped when needed. */
export function computeTooltipPosition(
  box: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number },
  viewport: { readonly width: number; readonly height: number },
  size: { readonly width: number; readonly height: number } = { width: 256, height: 48 },
): TooltipPosition {
  const margin = 8;
  const maxLeft = Math.max(margin, viewport.width - size.width - margin);
  const centered = box.left + (box.right - box.left) / 2 - size.width / 2;
  const left = Math.max(margin, Math.min(centered, maxLeft));
  let placement: "above" | "below" = "above";
  let top = box.top - size.height - margin;
  if (top < margin) {
    placement = "below";
    top = box.bottom + margin;
  }
  const maxTop = Math.max(margin, viewport.height - size.height - margin);
  top = Math.max(margin, Math.min(top, maxTop));
  return { left, top, placement };
}
