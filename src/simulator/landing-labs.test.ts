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

  it("adds the public labs to the landing index with absolute hrefs", () => {
    const ternary = landingLabIndex.find((lab) => lab.id === "ternary_lab");
    expect(ternary).toBeDefined();
    expect(ternary?.name).toBe("Ternary Lab");
    expect(ternary?.href).toBe("/ternary");
    const qutrit = landingLabIndex.find((lab) => lab.id === "qutrit_lab");
    expect(qutrit).toBeDefined();
    expect(qutrit?.name).toBe("Qutrit Lab");
    expect(qutrit?.href).toBe("/qutrit");
    const cpu = landingLabIndex.find((lab) => lab.id === "cpu_lab");
    expect(cpu).toBeDefined();
    expect(cpu?.name).toBe("Virtual CPU");
    expect(cpu?.href).toBe("/cpu");
    expect(landingLabIndex).toHaveLength(16);
    for (const lab of landingLabIndex) {
      if (lab.id === "ternary_lab" || lab.id === "qutrit_lab" || lab.id === "cpu_lab") continue;
      expect(lab.href.startsWith("/simulator/"), lab.id).toBe(true);
    }
  });

  it("publishes all public labs in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://axiom-simulator.vercel.app/ternary");
    expect(urls).toContain("https://axiom-simulator.vercel.app/qutrit");
    expect(urls).toContain("https://axiom-simulator.vercel.app/cpu");
  });
});
