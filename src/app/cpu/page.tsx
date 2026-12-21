import type { Metadata } from "next";
import CpuLab from "@/components/cpu/cpu-lab";

export const metadata: Metadata = {
  title: "Virtual CPU (Axiom-T9) — Balanced Ternary Von Neumann Simulator",
  description: "Advanced workbench for the Axiom-T9 balanced-ternary Von Neumann virtual CPU, featuring registers, RAM inspector, and execution trace.",
  keywords: ["virtual cpu", "axiom-t9", "von neumann", "balanced ternary cpu", "assembly simulator"],
  alternates: {
    canonical: "/cpu",
  },
  openGraph: {
    title: "Virtual CPU (Axiom-T9) — Balanced Ternary Von Neumann Simulator",
    description: "Advanced workbench for the Axiom-T9 balanced-ternary Von Neumann virtual CPU, featuring registers, RAM inspector, and execution trace.",
    url: "https://axiom-simulator.vercel.app/cpu",
  },
};

export default function CpuPage() {
  return (
    <main className="min-h-screen bg-paper text-ink">
      <CpuLab />
    </main>
  );
}
