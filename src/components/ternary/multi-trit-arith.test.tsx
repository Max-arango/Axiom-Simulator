import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { MultiTritArith } from "./multi-trit-arith";

/** Rendered TritCell labels are the inline-flex tabular-nums spans. */
function tritLabels(html: string): string[] {
  return Array.from(
    html.matchAll(/inline-flex[^"]*tabular-nums[^"]*"[^>]*>([^<]+)</g),
    (match) => match[1],
  );
}

describe("MultiTritArith renders and integrates the arithmetic engine", () => {
  it("renders balanced addition with alignment, carry trace and decimal result", () => {
    const html = renderToString(<MultiTritArith system="balanced" />);
    expect(html).toContain("Multi-trit arithmetic");
    expect(html).toContain("Add");
    expect(html).toContain("Subtract");
    expect(html).toContain("Negate");
    expect(html).toContain("Multiply");
    expect(html).toContain("Overflow policy: extend");
    expect(html).toContain("Column alignment");
    expect(html).toContain("Carry propagation");
    expect(html).toContain("Decimal equivalence");
    expect(html).toContain("5 + -3 = 2");
    expect(html).toContain("A = 5");
    expect(html).toContain("B = -3");
  });

  it("balanced trit cells stay inside {-1, 0, +1}", () => {
    const html = renderToString(<MultiTritArith system="balanced" />);
    const labels = tritLabels(html);
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(["-1", "0", "+1"]).toContain(label);
    }
    expect(labels).toContain("+1");
  });

  it("renders unbalanced operands and the unsigned decimal result", () => {
    const html = renderToString(<MultiTritArith system="unbalanced" />);
    expect(html).toContain("Column alignment · unbalanced");
    expect(html).toContain("5 + 3 = 8");
    expect(html).toContain("A = 5");
    expect(html).toContain("B = 3");
    expect(html).toContain("are unsigned");
    expect(html).toContain("Negate is disabled");
  });

  it("shows the ADR-004 extend policy instead of silent wrapping", () => {
    const html = renderToString(<MultiTritArith system="balanced" />);
    expect(html).toContain("results widen by at most one trit");
    expect(html).toContain("never wrap silently");
  });
});
