import type { Metadata } from "next";
import { SimulatorView } from "@/components/simulator-view";
import { workspaceMetadata } from "@/data/workspaces";

const workspaceCount = workspaceMetadata.length;

export const metadata: Metadata = {
  title: "AXIOM Simulator — Open-Source Math Playground",
  description: `${workspaceCount} interactive workspaces in one open-source math simulator: graphing calculator, Mandelbrot fractals, quantum circuits, Conway's Game of Life, topology, 4D geometry, dynamical systems, spacetime, and a thermal lab — plus the Ternary Lab for balanced ternary logic, the Qutrit Lab for 3-level quantum states, and the Axiom-T9 Virtual CPU.`,
  keywords: [
    "axiom simulator", "axiom math", "math simulator", "mathematics simulator",
    "open source math", "interactive math", "math playground", "math explorer",
    "graphing calculator online", "fractal explorer", "quantum simulator",
    "game of life", "topology explorer", "dynamical systems", "dynamics 3d",
    "thermal lab", "ternary lab", "balanced ternary", "ternary logic", "trits",
    "qutrit lab", "qutrit", "qudit", "3-level quantum", "gell-mann", "weyl",
    "virtual cpu", "axiom-t9", "ternary cpu", "von neumann", "assembly",
  ],
  alternates: { canonical: "https://axiom-simulator.vercel.app/simulator" },
  openGraph: {
    title: "AXIOM — Open-Source Math Simulator",
    description: `${workspaceCount} interactive workspaces: graphing, fractals, quantum circuits, Game of Life, topology, 4D geometry, dynamics, spacetime, a thermal lab, plus the Ternary Lab for balanced ternary logic, the Qutrit Lab for 3-level quantum states, and the Axiom-T9 Virtual CPU. Free and open source.`,
    url: "https://axiom-simulator.vercel.app/simulator",
    type: "website",
  },
};

export default function SimulatorPage() {
  return <SimulatorView />;
}
