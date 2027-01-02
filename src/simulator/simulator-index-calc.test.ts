// The local Axiom Calculator lives at /calc outside /simulator; the simulator
// indexer must surface it (home card, search, header nav, quick calc) without
// changing the 13 routed workspace modes or importing the calculator engine.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { workspaceMetadata } from "../data/workspaces.ts";
import sitemap from "../app/sitemap.ts";
import { HOME_EXTERNAL_LABS, HOME_WORKSPACES } from "./components/HomeView.tsx";
import { searchMath } from "./search/mathSearch.ts";
import { CALC_LAB_COPY, QUICK_CALC_COPY, quickCalcHref } from "./calcEntry.ts";

function readRepoFile(relativePath: string): string {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

function walkDir(dir: string, fileList: string[] = []): string[] {
  try {
    for (const file of readdirSync(dir)) {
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

function importLines(file: string): string[] {
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.includes("import") || line.includes("require"));
}

describe("simulator Axiom Calculator index & isolation (ADR-008/ADR-010)", () => {
  it("lists Axiom Calculator in the home grid data with href /calc", () => {
    const calc = HOME_EXTERNAL_LABS.find((lab) => lab.name === "Axiom Calculator");
    expect(calc).toBeDefined();
    expect(calc?.href).toBe("/calc");
    expect(calc?.wrap).toBe(true);
    expect(calc?.tags?.length).toBeGreaterThanOrEqual(6);
    expect(HOME_WORKSPACES.some((ws) => ws.name === "Axiom Calculator")).toBe(false);
    expect(HOME_WORKSPACES.some((ws) => ws.name === "Calculator")).toBe(true);
  });

  it("keeps the routed workspace catalog at 13 modes", () => {
    expect(workspaceMetadata).toHaveLength(13);
    expect(HOME_WORKSPACES).toHaveLength(13);
  });

  it("mentions arithmetic, algebra, proofs, ternary, qutrits and T9 on card and tags", () => {
    const calc = HOME_EXTERNAL_LABS.find((lab) => lab.name === "Axiom Calculator");
    const en = `${calc?.name} ${calc?.blurb} ${calc?.tags?.join(" ")}`.toLowerCase();
    for (const term of ["arithmetic", "algebra", "proofs", "ternary", "qutrits", "t9"]) {
      expect(en).toContain(term);
    }
    const es = `${CALC_LAB_COPY.es.name} ${CALC_LAB_COPY.es.blurb} ${CALC_LAB_COPY.es.tags.join(" ")}`.toLowerCase();
    for (const term of ["aritmética", "álgebra", "demostraciones", "ternario", "qutrits", "t9"]) {
      expect(es).toContain(term);
    }
  });

  it("provides EN/ES copy through the shared SSR-safe language hook", () => {
    expect(CALC_LAB_COPY.en.name).toBe("Axiom Calculator");
    expect(CALC_LAB_COPY.es.name).toBe("Calculadora Axiom");
    expect(QUICK_CALC_COPY.en.label).toBe("Quick calculation");
    expect(QUICK_CALC_COPY.es.label).toBe("Cálculo rápido");

    const home = readRepoFile("src/simulator/components/HomeView.tsx");
    expect(home).toContain('from "@/components/landing/use-lang"');
    expect(home).toContain("useLang()");
    expect(home).toContain("CALC_LAB_COPY[lang]");
    expect(home).toContain("QUICK_CALC_COPY[lang]");

    const shell = readRepoFile("src/app/simulator/simulator-shell.tsx");
    expect(shell).toContain('from "@/components/landing/use-lang"');
    expect(shell).toContain("CALC_LAB_COPY[lang]");

    const langHook = readRepoFile("src/components/landing/use-lang.ts");
    expect(langHook).toContain('return "en"');
  });

  it.each([
    "axiom calculator",
    "arithmetic",
    "algebra",
    "proofs",
    "demostraciones",
    "ternary",
    "qutrits",
    "t9",
  ])("searching %s returns Axiom Calculator at /calc", (query) => {
    const hits = searchMath(query);
    const calc = hits.find((entry) => entry.title === "Axiom Calculator");
    expect(calc).toBeDefined();
    expect(calc?.kind).toBe("lab");
    expect(calc?.href).toBe("/calc");
  });

  it("header nav, home card and SSR shell reference /calc", () => {
    const app = readRepoFile("src/simulator/App.tsx");
    expect(app).toContain('href="/calc"');
    expect(app).toContain('e.kind === "lab"');
    expect(app).toContain("CALC_LAB_COPY[lang]");

    const home = readRepoFile("src/simulator/components/HomeView.tsx");
    expect(home).toContain('href: "/calc"');
    expect(home).toContain("lab.wrap");

    const shell = readRepoFile("src/app/simulator/simulator-shell.tsx");
    expect(shell).toContain('href: "/calc"');
    expect(shell).toContain("lab.wrap");
  });

  it("publishes /calc in the sitemap", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toContain("https://axiom-simulator.vercel.app/calc");
  });

  it("builds encoded /calc#q= links and ignores blank queries", () => {
    expect(quickCalcHref("")).toBeNull();
    expect(quickCalcHref("   ")).toBeNull();
    expect(quickCalcHref("  2 + 3 * 4  ")).toBe(
      `/calc#q=${encodeURIComponent("2 + 3 * 4")}`,
    );
    expect(quickCalcHref("  2 + 3 * 4  ")).toBe("/calc#q=2%20%2B%203%20*%204");
    const encoded = quickCalcHref("x^2 & y#z");
    expect(encoded).toBe(`/calc#q=${encodeURIComponent("x^2 & y#z")}`);
    expect(encoded).not.toContain(" ");
    expect(encoded).toContain("%23");
  });

  it("quick calc form is labelled and submits only via the URL helper", () => {
    const home = readRepoFile("src/simulator/components/HomeView.tsx");
    expect(home).toContain('data-testid="sim-quick-calc"');
    expect(home).toContain('htmlFor="sim-quick-calc-input"');
    expect(home).toContain('type="submit"');
    expect(home).toContain("quickCalcHref(quickQuery)");
    expect(home).toContain("window.location.assign(href)");
    expect(home).toContain("quickComposing");
  });

  it("ADR-010: simulator code never imports the /calc engine or components", () => {
    const files = [
      ...walkDir(path.resolve(process.cwd(), "src/simulator")),
      ...walkDir(path.resolve(process.cwd(), "src/app/simulator")),
    ];
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      for (const line of importLines(file)) {
        expect(
          line,
          `File ${file} imports the calculator engine: ${line}`,
        ).not.toMatch(/(?:lib|components)\/calc(?:["'/]|$)/);
      }
    }
  });

  it("ADR-008: qutrit/ternary/cpu labs stay isolated from each other and the simulator", () => {
    const labDirs = [
      { name: "cpu", dirs: ["src/lib/cpu", "src/components/cpu"] },
      { name: "qutrit", dirs: ["src/lib/qutrit", "src/components/qutrit"] },
      { name: "ternary", dirs: ["src/lib/ternary", "src/components/ternary"] },
    ] as const;
    for (const lab of labDirs) {
      const files = lab.dirs.flatMap((dir) => walkDir(path.resolve(process.cwd(), dir)));
      expect(files.length, lab.name).toBeGreaterThan(0);
      for (const file of files) {
        for (const line of importLines(file)) {
          expect(line, `${file} imports calc`).not.toMatch(/(?:lib|components)\/calc(?:["'/]|$)/);
          if (lab.name === "qutrit" || lab.name === "ternary") {
            expect(line, `${file} imports simulator`).not.toMatch(/simulator/);
          }
          for (const other of labDirs) {
            if (other.name === lab.name) continue;
            expect(
              line,
              `${file} imports ${other.name}: ${line}`,
            ).not.toMatch(new RegExp(`(?:lib|components)/${other.name}(?:["'/]|$)`));
          }
        }
      }
    }
  });
});
