// Ternary Lab is a public route outside /simulator; the simulator indexer
// (home grid, search, and workspace switcher) must still lead users to it
// without adding it to the 13 routed workspace modes.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { workspaceMetadata } from "../data/workspaces.ts";
import { HOME_EXTERNAL_LABS, HOME_WORKSPACES } from "./components/HomeView.tsx";
import { searchMath } from "./search/mathSearch.ts";

function readRepoFile(relativePath: string): string {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

describe("simulator Ternary Lab index", () => {
  it("lists Ternary Lab in the home grid data with href /ternary", () => {
    const ternary = HOME_EXTERNAL_LABS.find((lab) => lab.name === "Ternary Lab");
    expect(ternary).toBeDefined();
    expect(ternary?.href).toBe("/ternary");
    expect(
      HOME_EXTERNAL_LABS.every(
        (lab) =>
          lab.href === "/ternary" ||
          lab.href === "/qutrit" ||
          lab.href === "/cpu" ||
          lab.href === "/calc",
      ),
    ).toBe(true);
    expect(HOME_WORKSPACES.some((ws) => ws.name === "Ternary Lab")).toBe(false);
  });

  it("keeps the routed workspace catalog at 13 modes", () => {
    expect(workspaceMetadata).toHaveLength(13);
    expect(HOME_WORKSPACES).toHaveLength(13);
  });

  it.each(["ternary", "trit", "tryte", "ternario", "balanced ternary"])(
    "searching %s returns Ternary Lab at /ternary",
    (query) => {
      const hits = searchMath(query);
      const ternary = hits.find((entry) => entry.title === "Ternary Lab");
      expect(ternary).toBeDefined();
      expect(ternary?.kind).toBe("lab");
      expect(ternary?.href).toBe("/ternary");
    },
  );

  it("workspace switcher and search navigation reference /ternary", () => {
    const app = readRepoFile("src/simulator/App.tsx");
    expect(app).toContain('href="/ternary"');
    expect(app).toContain('e.kind === "lab"');
  });

  it("simulator metadata mentions the Ternary Lab and balanced ternary", () => {
    const page = readRepoFile("src/app/simulator/page.tsx");
    expect(page).toContain("Ternary Lab");
    expect(page).toContain("balanced ternary");
  });
});
