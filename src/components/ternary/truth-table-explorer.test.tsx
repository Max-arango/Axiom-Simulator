// Render + engine-integration tests for the Truth Table Explorer.
//
// Mirrors ../render.test.tsx: renderToString (no jsdom / testing-library)
// captures the selected table on first paint. Row counts, COMPARE's unbalanced
// alphabet, custom operators and export formatting are asserted against the
// same engine the component consumes.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { truthTableFor } from "@/lib/ternary";
import {
  TruthTableExplorer,
  tableToCsv,
  tableToJson,
} from "./truth-table-explorer";

function bodyRowCount(html: string): number {
  const body = html.split("<tbody")[1]?.split("</tbody>")[0] ?? "";
  return Array.from(body.matchAll(/<tr/g)).length;
}

describe("TruthTableExplorer renders engine truth tables", () => {
  it("defaults to a binary gate with 9 rows and its definition", () => {
    const html = renderToString(<TruthTableExplorer system="balanced" />);
    expect(bodyRowCount(html)).toBe(9);
    expect(html).toContain("MIN(a,b)");
  });

  it("renders a unary gate with 3 rows", () => {
    const html = renderToString(
      <TruthTableExplorer system="balanced" initialGate="NOT" />,
    );
    expect(bodyRowCount(html)).toBe(3);
    expect(truthTableFor("balanced", "NOT")).toHaveLength(3);
  });

  it("binary gates have 9 rows in the engine", () => {
    expect(truthTableFor("balanced", "AND")).toHaveLength(9);
    expect(truthTableFor("unbalanced", "AND")).toHaveLength(9);
  });

  it("renders COMPARE in the unbalanced alphabet {0,1,2}", () => {
    const rows = truthTableFor("unbalanced", "COMPARE");
    expect(rows.map((row) => row.output)).toEqual([1, 0, 0, 2, 1, 0, 2, 2, 1]);
    for (const row of rows) expect([0, 1, 2]).toContain(row.output);

    const html = renderToString(
      <TruthTableExplorer system="unbalanced" initialGate="COMPARE" />,
    );
    expect(html).toContain("COMPARE");
    expect(html).toContain("Domain-closed: { 0, 1, 2 }");
    const body = html.split("<tbody")[1]?.split("</tbody>")[0] ?? "";
    expect(body).not.toContain("+1");
  });

  it("highlights domain closure for the active system", () => {
    const balanced = renderToString(<TruthTableExplorer system="balanced" />);
    expect(balanced).toContain("Domain-closed: { -1, 0, 1 }");

    const unbalanced = renderToString(
      <TruthTableExplorer system="unbalanced" />,
    );
    expect(unbalanced).toContain("Domain-closed: { 0, 1, 2 }");
  });
});

describe("TruthTableExplorer custom operators", () => {
  it("builds a 1-trit table with 3 clickable output rows", () => {
    const html = renderToString(
      <TruthTableExplorer
        system="balanced"
        initialMode="custom"
        initialCustomArity={1}
      />,
    );
    expect(bodyRowCount(html)).toBe(3);
    expect(html).toContain("Output for a=");
  });

  it("builds a 2-trit table with 9 clickable output rows", () => {
    const html = renderToString(
      <TruthTableExplorer
        system="unbalanced"
        initialMode="custom"
        initialCustomArity={2}
      />,
    );
    expect(bodyRowCount(html)).toBe(9);
    expect(html).toContain("Output for a=");
    expect(html).toContain("b=");
  });

  it("offers guarded copy/export controls and a visible JSON preview", () => {
    const html = renderToString(<TruthTableExplorer system="balanced" />);
    expect(html).toContain("Copy JSON");
    expect(html).toContain("Copy CSV");
    expect(html).toContain("Download CSV");
    expect(html).toContain("Active table JSON preview");
    expect(html).toContain('&quot;system&quot;: &quot;balanced&quot;');
  });
});

describe("TruthTableExplorer export formatting", () => {
  it("writes CSV with an input header and one line per row", () => {
    const csv = tableToCsv(
      [{ inputs: [-1, 0], outputs: [1] }],
      2,
    );
    expect(csv.split("\n")).toEqual(["a,b,out", "-1,0,1"]);
  });

  it("serializes the active table as versionable JSON", () => {
    const json = tableToJson({
      system: "unbalanced",
      source: "gate:COMPARE",
      arity: 2,
      rows: [{ inputs: [0, 0], outputs: [1] }],
    });
    const parsed = JSON.parse(json) as {
      system: string;
      source: string;
      arity: number;
      rows: { inputs: number[]; outputs: number[] }[];
    };
    expect(parsed.system).toBe("unbalanced");
    expect(parsed.source).toBe("gate:COMPARE");
    expect(parsed.arity).toBe(2);
    expect(parsed.rows[0].outputs).toEqual([1]);
  });
});
