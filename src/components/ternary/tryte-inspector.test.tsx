// Render + integration tests for the Tryte Inspector.
//
// Mirrors ./render.test.tsx: renderToString (no jsdom / testing-library) proves
// the component mounts and is wired to the engine. Interactivity is exercised
// through the exported pure cycle helper, since renderToString only captures
// initial state.
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { TryteInspector, cycleTrit } from "./tryte-inspector";

function tritCellCount(html: string): number {
  return Array.from(html.matchAll(/aria-label="Trit at index \d+/g)).length;
}

describe("TryteInspector renders the default tryte and engine values", () => {
  it("defaults to 6 trits in balanced mode with 729 states", () => {
    const html = renderToString(<TryteInspector system="balanced" />);
    expect(tritCellCount(html)).toBe(6);
    expect(html).toContain("6 trits · 3^6 = 729 states");
    expect(html).toContain("Exact decimal value");
  });

  it("shows LSB-first indices and exact 3^i positional weights", () => {
    const html = renderToString(<TryteInspector system="balanced" />);
    expect(html).toContain("i=5 · 3^5 = 243");
    expect(html).toContain("i=0 · 3^0 = 1");
  });

  it("shows the balanced 6-trit range and cross-system representation", () => {
    const html = renderToString(<TryteInspector system="balanced" />);
    expect(html).toContain("-364");
    expect(html).toContain("364");
    expect(html).toContain("balanced → unbalanced");
    expect(html).toContain("Zero");
    expect(html).toContain("Max");
    expect(html).toContain("Min");
  });

  it("renders unbalanced with its unsigned range and cross-system view", () => {
    const html = renderToString(<TryteInspector system="unbalanced" />);
    expect(tritCellCount(html)).toBe(6);
    expect(html).toContain("728");
    expect(html).toContain("unbalanced → balanced");
  });

  it("exposes a width selector covering 1..12 trits", () => {
    const html = renderToString(<TryteInspector system="balanced" />);
    const options = Array.from(html.matchAll(/<option/g));
    expect(options.length).toBe(12);
    expect(html).toContain("12 trits");
  });
});

describe("TryteInspector trit cycling follows each system's alphabet", () => {
  it("cycles balanced -1 → 0 → +1 → -1", () => {
    expect(cycleTrit(-1, "balanced")).toBe(0);
    expect(cycleTrit(0, "balanced")).toBe(1);
    expect(cycleTrit(1, "balanced")).toBe(-1);
  });

  it("cycles unbalanced 0 → 1 → 2 → 0", () => {
    expect(cycleTrit(0, "unbalanced")).toBe(1);
    expect(cycleTrit(1, "unbalanced")).toBe(2);
    expect(cycleTrit(2, "unbalanced")).toBe(0);
  });
});
