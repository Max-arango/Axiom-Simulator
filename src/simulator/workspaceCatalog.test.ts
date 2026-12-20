// FINDING-018: public catalog, home grid, and routes stay on the same 13 workspaces.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { workspaceMetadata, stackChips } from "../data/workspaces.ts";
import sitemap from "../app/sitemap.ts";
import { SECTIONS } from "./components/docs/content.ts";
import { HOME_WORKSPACES } from "./components/HomeView.tsx";
import { MODE_TO_SEGMENT, SEGMENT_TO_MODE } from "./routes.ts";
import { SEARCH_INDEX, searchMath } from "./search/mathSearch.ts";
import { APP_MODES, type AppMode } from "./store.ts";

const workspaceModes = APP_MODES.filter((mode): mode is Exclude<AppMode, "home"> => mode !== "home");

function readRepoFile(relativePath: string): string {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

describe("workspace catalog sync", () => {
  it("routes every non-home AppMode and nothing else", () => {
    expect(workspaceModes).toHaveLength(13);
    expect(Object.keys(MODE_TO_SEGMENT)).toEqual(workspaceModes);
    expect(Object.values(SEGMENT_TO_MODE)).toEqual(workspaceModes);
    for (const mode of workspaceModes) {
      const segment = MODE_TO_SEGMENT[mode];
      expect(segment, mode).toBeTruthy();
      expect(SEGMENT_TO_MODE[segment!]).toBe(mode);
    }
    expect("home" in MODE_TO_SEGMENT).toBe(false);
  });

  it("HomeView and ModeNav list each routed workspace once, in the same order", () => {
    expect(HOME_WORKSPACES.map((ws) => ws.id)).toEqual(workspaceModes);
    expect(new Set(HOME_WORKSPACES.map((ws) => ws.name)).size).toBe(workspaceModes.length);

    const tabs = [...readRepoFile("src/simulator/App.tsx").matchAll(/\{ id: "([^"]+)", label: "([^"]+)" \}/g)];
    expect(tabs.map((match) => match[1])).toEqual(workspaceModes);
    expect(tabs.map((match) => match[2])).toEqual(workspaceMetadata.map((ws) => ws.name));
  });

  it("public metadata routes and names match the routed workspaces", () => {
    expect(workspaceMetadata.map((ws) => ws.sortOrder)).toEqual(workspaceModes.map((_, i) => i + 1));
    const modes = workspaceMetadata.map((ws) => {
      expect(ws.enabled).toBe(true);
      expect(ws.route.startsWith("/")).toBe(true);
      const mode = SEGMENT_TO_MODE[ws.route.slice(1)];
      expect(mode, ws.route).toBeDefined();
      return mode;
    });
    expect(modes).toEqual(workspaceModes);
    expect(new Set(workspaceMetadata.map((ws) => ws.id)).size).toBe(workspaceModes.length);

    for (const ws of workspaceMetadata) {
      const mode = SEGMENT_TO_MODE[ws.route.slice(1)];
      expect(HOME_WORKSPACES.find((card) => card.id === mode)?.name).toBe(ws.name);
    }
  });

  it("sitemap publishes every workspace segment", () => {
    const urls = new Set(sitemap().map((entry) => entry.url));
    for (const segment of Object.values(MODE_TO_SEGMENT)) {
      expect(urls.has(`https://axiom-simulator.vercel.app/simulator/${segment}`)).toBe(true);
    }
  });

  it("stack chips name the Next.js app", () => {
    expect(stackChips).toContain("Next.js");
    expect(stackChips).not.toContain("Vite");
  });

  it("Docs overview names every workspace", () => {
    const overview = SECTIONS.find((section) => section.id === "overview");
    expect(overview).toBeDefined();
    const english = overview!.blocks
      .filter((block): block is { t: "p"; en: string; es: string } => block.t === "p")
      .map((block) => block.en)
      .join("\n");
    const spanish = overview!.blocks
      .filter((block): block is { t: "p"; en: string; es: string } => block.t === "p")
      .map((block) => block.es)
      .join("\n");
    for (const name of workspaceMetadata.map((ws) => ws.name)) {
      expect(english).toContain(name);
      expect(spanish).toContain(name);
    }
    expect(english).not.toContain("four workspaces");
    expect(spanish).not.toContain("cuatro espacios");
  });

  it("public copy does not revive the old catalog counts", () => {
    const files = [
      "README.md",
      "src/data/workspaces.ts",
      "src/app/layout.tsx",
      "src/app/simulator/page.tsx",
      "src/app/opengraph-image.tsx",
      "src/app/sitemap.ts",
      "src/components/landing/engine-section.tsx",
      "src/components/landing/workspaces-section.tsx",
      "src/simulator/components/HomeView.tsx",
      "src/simulator/components/docs/content.ts",
    ];
    const stale = [
      "ten live workspaces",
      "nine isolated",
      "Ten workspaces",
      "10 interactive workspaces",
      "10 live workspaces",
      "the nine workspaces",
      "four workspaces",
      "cuatro espacios",
      "bun run sim",
      "bun dev",
      "bun test",
      "1627 tests",
      "Vite + React simulator",
    ];
    for (const file of files) {
      const text = readRepoFile(file);
      for (const phrase of stale) {
        expect(text.includes(phrase), `${file} contains "${phrase}"`).toBe(false);
      }
    }
  });

  it("README lists the 13 workspaces and the scripts that exist", () => {
    const readme = readRepoFile("README.md");
    for (const name of workspaceMetadata.map((ws) => ws.name)) {
      expect(readme).toContain(`**${name}**`);
    }
    for (const script of ["pnpm dev", "pnpm test", "pnpm lint", "pnpm build", "pnpm e2e"]) {
      expect(readme).toContain(script);
    }
    expect(readme).toContain("Vitest 3");
    expect(readme).toContain("a growing set of interactive workspaces");
  });

  it("every routed workspace is searchable by its catalog name", () => {
    const workspaceEntries = SEARCH_INDEX.filter((entry) => entry.kind === "workspace");
    expect(workspaceEntries.map((entry) => entry.route).sort()).toEqual([...workspaceModes].sort());

    for (const ws of workspaceMetadata) {
      const mode = SEGMENT_TO_MODE[ws.route.slice(1)];
      expect(mode, ws.route).toBeDefined();
      const hits = searchMath(ws.name).filter((entry) => entry.kind === "workspace" && entry.route === mode);
      expect(hits, ws.name).toHaveLength(1);
      expect(hits[0]?.title).toBe(ws.name);
    }
  });

  it("landing and Open Graph copy take the count from the catalog", () => {
    for (const file of [
      "src/app/layout.tsx",
      "src/app/simulator/page.tsx",
      "src/app/opengraph-image.tsx",
      "src/components/landing/engine-section.tsx",
      "src/components/landing/workspaces-section.tsx",
    ]) {
      expect(readRepoFile(file)).toContain("workspaceMetadata");
    }
  });
});
