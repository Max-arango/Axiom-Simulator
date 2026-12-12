import type { Metadata } from "next";
import { QutritLab } from "@/components/qutrit/qutrit-lab";

export const metadata: Metadata = {
  title: "Qutrit Lab — 3-Level Quantum Simulator | Axiom Simulator",
  description:
    "Interactive 3-level quantum simulator: build qutrit circuits, inspect statevectors, density matrices, Gell-Mann vectors, and seeded measurement statistics.",
};

export default function QutritPage() {
  return <QutritLab />;
}
