import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { landingLabIndex } from "../data/workspaces.ts";
import sitemap from "../app/sitemap.ts";

function readRepoFile(relativePath: string): string {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

describe("landing lab index", () => {
  it("keeps Ternary Lab out of the top navigation", () => {
    const navbar = readRepoFile("src/components/landing/navbar.tsx");
    expect(navbar).not.toContain("/ternary");
    expect(navbar).not.toContain("Ternary Lab");
  });

  it("adds Ternary Lab to the landing index with an absolute href", () => {
    const ternary = landingLabIndex.find((lab) => lab.id === "ternary_lab");
    expect(ternary).toBeDefined();
    expect(ternary?.name).toBe("Ternary Lab");
    expect(ternary?.href).toBe("/ternary");
    expect(landingLabIndex).toHaveLength(14);
    for (const lab of landingLabIndex) {
      if (lab.id === "ternary_lab") continue;
      expect(lab.href.startsWith("/simulator/"), lab.id).toBe(true);
    }
  });

  it("publishes /ternary in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://axiom-simulator.vercel.app/ternary");
  });
});
