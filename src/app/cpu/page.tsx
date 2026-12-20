import { Metadata } from "next";
import CpuLab from "@/components/cpu/cpu-lab";

export const metadata: Metadata = {
  title: "Axiom-T9 Virtual CPU Workbench",
  description: "Advanced workbench for the Axiom-T9 ternary CPU, featuring registers, RAM inspector, and execution trace.",
};

export default function CpuPage() {
  return (
    <main className="min-h-screen bg-void">
      <CpuLab />
    </main>
  );
}
