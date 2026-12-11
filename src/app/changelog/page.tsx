import type { Metadata } from "next";
import { Navbar } from "@/components/landing/navbar";
import { Footer } from "@/components/landing/footer";
import { ChangelogBrowser } from "@/app/changelog/changelog-browser";

export const metadata: Metadata = {
  title: "Changelog",
  description:
    "Shipped AXIOM milestones from git history: P0 recovery, the 13-workspace catalog, the static quality gate, Thermal Lab, Topology P1, and the P1 complete merge.",
  alternates: { canonical: "/changelog" },
};

export default function ChangelogPage() {
  return (
    <>
      <Navbar />
      <main id="main" className="flex-1 bg-paper">
        <ChangelogBrowser />
      </main>
      <Footer />
    </>
  );
}
