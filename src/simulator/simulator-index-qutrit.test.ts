// Qutrit Lab is a public route outside /simulator; the simulator indexer
// (home grid, search, and workspace switcher) must lead users to it without
// changing the 13 routed workspace modes.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { workspaceMetadata } from "../data/workspaces.ts";
import sitemap from "../app/sitemap.ts";
import { HOME_EXTERNAL_LABS, HOME_WORKSPACES } from "./components/HomeView.tsx";
import { searchMath } from "./search/mathSearch.ts";

function readRepoFile(relativePath: string): string {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

describe("simulator Qutrit Lab index", () => {
  it("lists Qutrit Lab in the home grid data with href /qutrit", () => {
    const qutrit = HOME_EXTERNAL_LABS.find((lab) => lab.name === "Qutrit Lab");
    expect(qutrit).toBeDefined();
    expect(qutrit?.href).toBe("/qutrit");
    expect(HOME_WORKSPACES.some((ws) => ws.name === "Qutrit Lab")).toBe(false);
  });

  it("keeps the routed workspace catalog at 13 modes", () => {
    expect(workspaceMetadata).toHaveLength(13);
    expect(HOME_WORKSPACES).toHaveLength(13);
  });

  it.each(["qutrit", "qudit", "3-level", "gell-mann", "weyl", "csum", "quantum"])(
    "searching %s returns Qutrit Lab at /qutrit",
    (query) => {
      const hits = searchMath(query);
      const qutrit = hits.find((entry) => entry.title === "Qutrit Lab");
      expect(qutrit).toBeDefined();
      expect(qutrit?.kind).toBe("lab");
      expect(qutrit?.href).toBe("/qutrit");
    },
  );

  it("workspace switcher and search navigation reference /qutrit", () => {
    const app = readRepoFile("src/simulator/App.tsx");
    expect(app).toContain('href="/qutrit"');
    expect(app).toContain('e.kind === "lab"');
  });

  it("publishes /qutrit in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://axiom-simulator.vercel.app/qutrit");
  });

  it("simulator metadata mentions the Qutrit Lab", () => {
    const page = readRepoFile("src/app/simulator/page.tsx");
    expect(page).toContain("Qutrit Lab");
    expect(page).toContain("qutrit");
  });
});
