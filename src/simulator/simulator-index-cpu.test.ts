// Virtual CPU (Axiom-T9) is a public route outside /simulator; the simulator indexer
// (home grid, search, and workspace switcher) must lead users to it without
// changing the 13 routed workspace modes, and src/lib/cpu and src/components/cpu
// must maintain zero imports from ternary or qutrit (ADR-008).
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { workspaceMetadata } from "../data/workspaces.ts";
import sitemap from "../app/sitemap.ts";
import { HOME_EXTERNAL_LABS, HOME_WORKSPACES } from "./components/HomeView.tsx";
import { searchMath } from "./search/mathSearch.ts";

function readRepoFile(relativePath: string): string {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

function walkDir(dir: string, fileList: string[] = []): string[] {
  try {
    const files = readdirSync(dir);
    for (const file of files) {
      const filePath = path.join(dir, file);
      const stat = statSync(filePath);
      if (stat.isDirectory()) {
        walkDir(filePath, fileList);
      } else if (filePath.endsWith(".ts") || filePath.endsWith(".tsx")) {
        fileList.push(filePath);
      }
    }
  } catch {
    // ignore if missing
  }
  return fileList;
}

describe("simulator Virtual CPU index & isolation (ADR-008)", () => {
  it("lists Virtual CPU in the home grid data with href /cpu", () => {
    const cpu = HOME_EXTERNAL_LABS.find((lab) => lab.name === "Virtual CPU");
    expect(cpu).toBeDefined();
    expect(cpu?.href).toBe("/cpu");
    expect(HOME_WORKSPACES.some((ws) => ws.name === "Virtual CPU")).toBe(false);
  });

  it("keeps the routed workspace catalog at 13 modes", () => {
    expect(workspaceMetadata).toHaveLength(13);
    expect(HOME_WORKSPACES).toHaveLength(13);
  });

  it.each(["cpu", "virtualcpu", "axiom-t9", "setun", "assembly", "von neumann", "ternary cpu"])(
    "searching %s returns Virtual CPU at /cpu",
    (query) => {
      const hits = searchMath(query);
      const cpu = hits.find((entry) => entry.title === "Virtual CPU");
      expect(cpu).toBeDefined();
      expect(cpu?.kind).toBe("lab");
      expect(cpu?.href).toBe("/cpu");
    },
  );

  it("workspace switcher and search navigation reference /cpu", () => {
    const app = readRepoFile("src/simulator/App.tsx");
    expect(app).toContain('href="/cpu"');
    expect(app).toContain('e.kind === "lab"');
  });

  it("publishes /cpu in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://axiom-simulator.vercel.app/cpu");
  });

  it("simulator metadata mentions Virtual CPU", () => {
    const page = readRepoFile("src/app/simulator/page.tsx");
    expect(page).toContain("Virtual CPU");
    expect(page).toContain("Axiom-T9");
  });

  it("ADR-008: src/lib/cpu and src/components/cpu have zero imports from ternary or qutrit", () => {
    const cpuDirs = [
      path.resolve(process.cwd(), "src/lib/cpu"),
      path.resolve(process.cwd(), "src/components/cpu"),
    ];
    const allFiles: string[] = [];
    for (const dir of cpuDirs) {
      walkDir(dir, allFiles);
    }
    for (const file of allFiles) {
      const content = readFileSync(file, "utf8");
      // Check for imports containing ternary or qutrit
      const importLines = content.split("\n").filter((line) => line.includes("import") || line.includes("require"));
      for (const line of importLines) {
        expect(line, `File ${file} contains illegal import from ternary/qutrit: ${line}`).not.toContain("ternary");
        expect(line, `File ${file} contains illegal import from ternary/qutrit: ${line}`).not.toContain("qutrit");
      }
    }
  });
});
