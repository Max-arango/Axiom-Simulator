import type { Metadata } from "next";
import { CalcApp } from "@/components/calc/calc-app";

export const metadata: Metadata = {
  title: "Calculator — Arithmetic, Algebra, Ternary, Qutrit & Axiom-T9",
  description:
    "One input for arithmetic, algebra, balanced ternary, qutrit states, and Axiom-T9 programs with steps, tables, and shareable lab links.",
  keywords: ["calculator", "algebra calculator", "balanced ternary", "qutrit", "axiom-t9", "math steps"],
  alternates: {
    canonical: "/calc",
  },
  openGraph: {
    title: "Calculator — Arithmetic, Algebra, Ternary, Qutrit & Axiom-T9",
    description:
      "One input for arithmetic, algebra, balanced ternary, qutrit states, and Axiom-T9 programs with steps, tables, and shareable lab links.",
    url: "https://axiom-simulator.vercel.app/calc",
  },
};

export default function CalcPage() {
  return (
    <main className="min-h-screen bg-paper text-ink">
      <CalcApp />
    </main>
  );
}
