// Vitest only collects src/simulator/**/*.test.ts (see vitest.config.ts).
// This file checks the changelog data and the public README / CHANGELOG.md copies.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CHANGELOG_CATEGORIES,
  CHANGELOG_RELEASES,
  changelogCommitUrl,
  filterChangelog,
  type ChangelogCategory,
  type ChangelogItem,
  type ChangelogRelease,
} from "@/data/changelog.ts";

const SHORT_SHA = /^[0-9a-f]{7}$/;
const FULL_SHA = /^[0-9a-f]{40}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const ANCHORS: Record<string, { commit: string; date: string; committedAt: string }> = {
  "qutrit-lab-p4-2": { commit: "b2c213b", date: "2026-12-19", committedAt: "2026-12-19T08:38:05.000Z" },
  "qutrit-lab-p4-1": { commit: "f8304dd", date: "2026-12-13", committedAt: "2026-12-13T21:02:45.000Z" },
  "qutrit-lab-p4": { commit: "81cdfa0", date: "2026-12-12", committedAt: "2026-12-12T13:41:34.000Z" },
  "ternary-shortcuts-e2e": { commit: "1b6880b", date: "2026-12-12", committedAt: "2026-12-12T13:41:19.000Z" },
  "changelog-sync-p3-p4": { commit: "61e59d3", date: "2026-12-12", committedAt: "2026-12-12T13:40:39.000Z" },
  "grokbot-docs": { commit: "8dd7ade", date: "2026-12-11", committedAt: "2026-12-12T04:37:58.000Z" },
  "ternary-p3": { commit: "1656dbd", date: "2026-12-11", committedAt: "2026-12-12T04:25:23.000Z" },
  "ternary-quantum-ui": { commit: "e6d8a88", date: "2026-12-11", committedAt: "2026-12-12T03:24:09.000Z" },
  "ternary-p2": { commit: "fafcea2", date: "2026-12-11", committedAt: "2026-12-12T03:08:07.000Z" },
  "simulator-index-ternary": { commit: "afe62a8", date: "2026-12-11", committedAt: "2026-12-12T03:01:38.000Z" },
  "ternary-p1": { commit: "5beb5e5", date: "2026-12-11", committedAt: "2026-12-12T02:20:57.000Z" },
  "ternary-public-p0": { commit: "76ec76b", date: "2026-12-11", committedAt: "2026-12-12T01:31:53.000Z" },
  "thermal-p3-lanes": { commit: "9ceac56", date: "2026-12-11", committedAt: "2026-12-11T22:44:57.000Z" },
  "thermal-instrument": { commit: "42f79e7", date: "2026-12-11", committedAt: "2026-12-11T09:36:04.000Z" },
  "core-hardening-pr14": { commit: "1c83be0", date: "2026-12-11", committedAt: "2026-12-11T07:38:12.000Z" },
  "thermal-showcase-changelog": { commit: "644a6d5", date: "2026-12-11", committedAt: "2026-12-11T07:35:33.000Z" },
  "p1-complete": { commit: "cdb7cb0", date: "2026-12-11", committedAt: "2026-12-11T07:02:28.000Z" },
  "p1-wave-1": { commit: "62dd6fe", date: "2026-12-11", committedAt: "2026-12-11T05:43:55.000Z" },
  "p0-confirmation": { commit: "2d0eea9", date: "2026-12-11", committedAt: "2026-12-11T05:18:01.000Z" },
  "p0-recovery": { commit: "dfa2613", date: "2026-12-10", committedAt: "2026-12-11T01:58:05.000Z" },
};

function readRepoFile(relativePath: string): string {
  return readFileSync(new URL(`../../${relativePath}`, import.meta.url), "utf8");
}

function allItems(releases: readonly ChangelogRelease[]): ChangelogItem[] {
  return releases.flatMap((release) => [...release.items]);
}

describe("changelog milestones", () => {
  it("lists the twenty verified releases, newest commit first", () => {
    expect(CHANGELOG_RELEASES.map((release) => release.id)).toEqual([
      "qutrit-lab-p4-2",
      "qutrit-lab-p4-1",
      "qutrit-lab-p4",
      "ternary-shortcuts-e2e",
      "changelog-sync-p3-p4",
      "grokbot-docs",
      "ternary-p3",
      "ternary-quantum-ui",
      "ternary-p2",
      "simulator-index-ternary",
      "ternary-p1",
      "ternary-public-p0",
      "thermal-p3-lanes",
      "thermal-instrument",
      "core-hardening-pr14",
      "thermal-showcase-changelog",
      "p1-complete",
      "p1-wave-1",
      "p0-confirmation",
      "p0-recovery",
    ]);
    const times = CHANGELOG_RELEASES.map((release) => Date.parse(release.committedAt));
    const sorted = [...times].sort((a, b) => b - a);
    expect(times).toEqual(sorted);

    const commits = CHANGELOG_RELEASES.map((release) => release.commit);
    for (const anchor of ["b2c213b", "f8304dd", "81cdfa0", "1b6880b", "61e59d3", "8dd7ade", "1656dbd", "e6d8a88", "fafcea2", "afe62a8", "5beb5e5", "9ceac56", "42f79e7", "1c83be0", "644a6d5"]) {
      expect(commits).toContain(anchor);
    }
  });

  it("pins each anchor to the commit and author date recorded in git", () => {
    for (const release of CHANGELOG_RELEASES) {
      const expected = ANCHORS[release.id];
      if (!expected) throw new Error(`missing anchor for ${release.id}`);
      expect(release.commit).toBe(expected.commit);
      expect(release.date).toBe(expected.date);
      expect(release.committedAt).toBe(expected.committedAt);
      expect(release.commitFull.startsWith(release.commit)).toBe(true);
      expect(release.commit).toMatch(SHORT_SHA);
      expect(release.commitFull).toMatch(FULL_SHA);
      expect(release.date).toMatch(DAY);
      expect(release.packageVersion).toBe("0.2.1");
      expect(Number.isNaN(Date.parse(release.committedAt))).toBe(false);
    }
  });

  it("gives every entry both languages, a real category, and cited commits", () => {
    const ids = new Set<string>();
    const seen = new Set<ChangelogCategory>();
    for (const item of allItems(CHANGELOG_RELEASES)) {
      expect(ids.has(item.id), item.id).toBe(false);
      ids.add(item.id);
      expect(CHANGELOG_CATEGORIES).toContain(item.category);
      seen.add(item.category);
      expect(item.title.en.trim().length).toBeGreaterThan(0);
      expect(item.title.es.trim().length).toBeGreaterThan(0);
      expect(item.detail.en.trim().length).toBeGreaterThan(0);
      expect(item.detail.es.trim().length).toBeGreaterThan(0);
      expect(item.detail.en).not.toBe(item.detail.es);
      expect(item.commits.length).toBeGreaterThan(0);
      for (const sha of item.commits) {
        expect(sha).toMatch(SHORT_SHA);
        expect(item.detail.en).toContain(sha);
        expect(item.detail.es).toContain(sha);
      }
    }
    expect([...seen].sort()).toEqual([...CHANGELOG_CATEGORIES].sort());
  });

  it("names the P1 labs without inventing a later version", () => {
    const p1 = CHANGELOG_RELEASES.find((release) => release.id === "p1-complete");
    expect(p1).toBeDefined();
    const english = p1!.items.map((item) => `${item.title.en}\n${item.detail.en}`).join("\n");
    for (const phrase of [
      "ThermalField",
      "Copper",
      "Aluminum",
      "Water",
      "Air",
      "Glass",
      "marching-squares",
      "adiabatic",
      "Klein",
      "RP²",
      "pretzel",
      "MathResult",
      "Born",
      "cdb7cb0",
    ]) {
      expect(english).toContain(phrase);
    }
    const serialized = JSON.stringify(CHANGELOG_RELEASES);
    for (const banned of ["0.3.0", "1.0.0", "Unreleased", "TODO", "TBD"]) {
      expect(serialized.includes(banned), banned).toBe(false);
    }
  });

  it("filters by category and search without dropping the release order", () => {
    const fixed = filterChangelog(CHANGELOG_RELEASES, { category: "fixed" });
    expect(fixed.length).toBeGreaterThan(0);
    for (const release of fixed) {
      expect(release.items.every((item) => item.category === "fixed")).toBe(true);
    }

    const klein = filterChangelog(CHANGELOG_RELEASES, { query: "Klein" });
    expect(klein.map((release) => release.id)).toEqual(["p1-complete"]);
    expect(klein[0]?.items.some((item) => item.detail.en.includes("Klein"))).toBe(true);

    const anchor = filterChangelog(CHANGELOG_RELEASES, { query: "dfa2613" });
    expect(anchor.map((release) => release.id)).toContain("p0-recovery");

    expect(filterChangelog(CHANGELOG_RELEASES, { query: "not-a-real-milestone-xyz" })).toEqual([]);
    expect(filterChangelog(CHANGELOG_RELEASES).map((release) => release.id)).toEqual(
      CHANGELOG_RELEASES.map((release) => release.id),
    );
  });

  it("builds a commit URL on the repository", () => {
    expect(changelogCommitUrl("cdb7cb0efe29a770271c837f7e8b1948c8dba7fb")).toBe(
      "https://github.com/Max-arango/Axiom-Simulator/commit/cdb7cb0efe29a770271c837f7e8b1948c8dba7fb",
    );
  });

  it("keeps CHANGELOG.md and the README on the same anchors", () => {
    const changelog = readRepoFile("CHANGELOG.md");
    const readme = readRepoFile("README.md");
    for (const release of CHANGELOG_RELEASES) {
      expect(changelog).toContain(release.commit);
      expect(changelog).toContain(release.commitFull);
      expect(changelog).toContain(release.date);
    }
    for (const phrase of [
      "CHANGELOG.md",
      "/changelog",
      "a growing set of interactive workspaces",
      "ThermalField",
      "Klein",
      "Mathematical Core",
      "pnpm typecheck",
      "pnpm e2e",
      "cdb7cb0",
      "dfa2613",
      "2d0eea9",
    ]) {
      expect(readme).toContain(phrase);
    }
    expect(readme).toContain("Vitest 3");
    expect(changelog).not.toContain("Unreleased");
    expect(changelog).not.toContain("0.3.0");
  });
});
