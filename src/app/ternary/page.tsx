import type { Metadata } from "next";
import { TernaryLab } from "@/components/ternary/ternary-lab";

export const metadata: Metadata = {
  title: "Ternary Lab — Balanced Ternary Logic Simulator",
  description: "Interactive balanced ternary logic simulation: truth tables, ternary gates, and arithmetic circuits in the browser.",
  keywords: ["ternary lab", "balanced ternary", "ternary logic", "ternary arithmetic", "logic simulator"],
  alternates: {
    canonical: "/ternary",
  },
  openGraph: {
    title: "Ternary Lab — Balanced Ternary Logic Simulator",
    description: "Interactive balanced ternary logic simulation: truth tables, ternary gates, and arithmetic circuits.",
    url: "https://axiom-simulator.vercel.app/ternary",
  },
};

export default function TernaryPage() {
  return <TernaryLab />;
}
