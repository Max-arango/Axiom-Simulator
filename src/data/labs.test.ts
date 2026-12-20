import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LABS } from "./labs.ts";
import { SECTIONS } from "../simulator/components/docs/content.ts";

function readRepoFile(p: string): string {
  return readFileSync(new URL("../../" + p, import.meta.url), "utf8");
}

describe("labs data and references", () => {
  it("has unique ids and unique hrefs", () => {
    const ids = LABS.map((l) => l.id);
    const hrefs = LABS.map((l) => l.href);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("hrefs include /ternary, /qutrit, /cpu", () => {
    const hrefs = LABS.map((l) => l.href);
    expect(hrefs).toContain("/ternary");
    expect(hrefs).toContain("/qutrit");
    expect(hrefs).toContain("/cpu");
  });

  it("every lab href starts with / and corresponding page exists", () => {
    for (const lab of LABS) {
      expect(lab.href.startsWith("/")).toBe(true);
      const pagePath = new URL("../../src/app" + lab.href + "/page.tsx", import.meta.url);
      expect(existsSync(pagePath)).toBe(true);
    }
  });

  it("lab fields are valid and sorted by sortOrder", () => {
    let prevOrder = -Infinity;
    for (const lab of LABS) {
      expect(typeof lab.sortOrder).toBe("number");
      expect(lab.sortOrder).toBeGreaterThanOrEqual(prevOrder);
      prevOrder = lab.sortOrder;

      for (const lang of ["en", "es"] as const) {
        expect(lab.name[lang].trim().length).toBeGreaterThan(0);
        expect(lab.tagline[lang].trim().length).toBeGreaterThan(0);
        expect(lab.description[lang].trim().length).toBeGreaterThan(0);
        expect(lab.statusLabel[lang].trim().length).toBeGreaterThan(0);

        expect(lab.tags[lang].length).toBeGreaterThanOrEqual(1);
        for (const tag of lab.tags[lang]) {
          expect(tag.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("no lab text matches forbidden keywords", () => {
    const allText = LABS.map((l) => JSON.stringify(l)).join(" ");
    expect(allText).not.toMatch(/silicon|voltage|spice|physical quantum/i);
  });

  it("layout.tsx contains expected lab titles and omits old names", () => {
    const layout = readRepoFile("src/app/layout.tsx");
    expect(layout).toContain("Ternary Lab");
    expect(layout).toContain("Qutrit Lab");
    expect(layout).toContain("Axiom-T9");
    expect(layout.toLowerCase()).not.toContain("mathematics" + "_simulator");
  });

  it("repository files do not contain forbidden references", () => {
    const files = [
      "public/robots.txt",
      "src/lib/site.ts",
      "src/app/layout.tsx",
      "src/components/landing/open-source-section.tsx",
      "worklog.md",
    ];
    const legacy = ["mathematics" + "-simulator", "mathematics" + "_simulator", "5443" + "07434"];
    for (const f of files) {
      const content = readRepoFile(f);
      for (const s of legacy) {
        expect(content.toLowerCase()).not.toContain(s);
      }
    }
  });

  it("site.ts contains LinkedIn profile", () => {
    const site = readRepoFile("src/lib/site.ts");
    expect(site).toContain("https://www.linkedin.com/in/max-arango-acosta/");
  });

  it("docs content sections contain labs and lab hrefs", () => {
    const labs = SECTIONS.find((s) => s.id === "labs");
    expect(labs).toBeDefined();
    const text = JSON.stringify(labs);
    expect(text).toContain("/ternary");
    expect(text).toContain("/qutrit");
    expect(text).toContain("/cpu");
  });
});
