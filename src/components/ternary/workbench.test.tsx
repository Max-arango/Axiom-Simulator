// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { TernaryLab } from "./ternary-lab";

const TAB_NAMES = [
  "Circuits",
  "Sequential",
  "Waveform",
  "Gates",
  "Truth Table",
  "Converter",
  "Tryte",
  "Arithmetic",
  "Multi-Trit",
  "Research",
] as const;

afterEach(() => {
  cleanup();
});

describe("Ternary lab workbench shell", () => {
  it("renders the header with a back link to the simulator", () => {
    render(<TernaryLab />);
    expect(screen.getByRole("heading", { name: "Ternary Lab" })).toBeTruthy();
    const back = screen.getByRole("link", { name: /simulator/i });
    expect(back.getAttribute("href")).toBe("/simulator");
    expect(screen.getByTestId("workbench-status")).toBeTruthy();
  });

  it("renders the metrics strip with system, alphabet, tryte radix and mode", () => {
    render(<TernaryLab />);
    const metrics = screen.getByTestId("ternary-metrics");
    expect(within(metrics).getByTestId("metric-active-system").textContent).toBe(
      "Balanced",
    );
    expect(
      within(metrics).getByTestId("metric-trit-alphabet").textContent,
    ).toBe("-1 · 0 · +1");
    expect(within(metrics).getByTestId("metric-tryte-radix").textContent).toBe(
      "3^6 = 729",
    );
    expect(within(metrics).getByTestId("metric-active-module").textContent).toBe(
      "Converter",
    );
    expect(within(metrics).getByText("Classical logic")).toBeTruthy();
  });

  it("groups all ten modules under the navigation headings", () => {
    render(<TernaryLab />);
    for (const heading of [
      "Circuits & Execution",
      "Logic & Tables",
      "Representation & Arithmetic",
    ]) {
      expect(screen.getByText(heading)).toBeTruthy();
    }
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(TAB_NAMES.length);
    for (const name of TAB_NAMES) {
      expect(screen.getByRole("tab", { name })).toBeTruthy();
    }
    expect(
      screen.getByRole("tab", { name: "Converter" }).getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("updates the Active Module metric when a tab is selected", () => {
    render(<TernaryLab />);
    fireEvent.click(screen.getByRole("tab", { name: "Tryte" }));
    expect(
      screen.getByTestId("metric-active-module").textContent,
    ).toBe("Tryte");
    expect(
      screen.getByRole("tabpanel").getAttribute("aria-labelledby"),
    ).toBe("ternary-tab-tryte");
  });

  it("moves the active tab with arrow-key navigation", () => {
    render(<TernaryLab />);
    const circuits = screen.getByRole("tab", { name: "Circuits" });
    fireEvent.click(circuits);
    fireEvent.keyDown(circuits, { key: "ArrowRight" });
    const sequential = screen.getByRole("tab", { name: "Sequential" });
    expect(sequential.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("metric-active-module").textContent).toBe(
      "Sequential",
    );
  });

  it("renders all ten tabs in both balanced and unbalanced modes", () => {
    for (const system of ["balanced", "unbalanced"] as const) {
      cleanup();
      render(<TernaryLab />);
      if (system === "unbalanced") {
        fireEvent.click(screen.getByRole("button", { name: /unbalanced/i }));
        expect(screen.getByTestId("metric-active-system").textContent).toBe(
          "Unbalanced",
        );
      }
      for (const name of TAB_NAMES) {
        const tab = screen.getByRole("tab", { name });
        fireEvent.click(tab);
        expect(tab.getAttribute("aria-selected")).toBe("true");
        expect(screen.getByRole("tabpanel")).toBeTruthy();
        expect(screen.getByTestId("metric-active-module").textContent).toBe(
          name,
        );
      }
    }
  });

  it("updates metrics and the trit legend when the system switches", () => {
    render(<TernaryLab />);
    const balancedLegend = screen.getByTestId("trit-legend");
    expect(balancedLegend.getAttribute("data-system")).toBe("balanced");
    expect(balancedLegend.textContent).toContain("-1");
    expect(balancedLegend.textContent).toContain("+1");

    fireEvent.click(screen.getByRole("button", { name: /unbalanced/i }));

    expect(screen.getByTestId("metric-active-system").textContent).toBe(
      "Unbalanced",
    );
    expect(screen.getByTestId("metric-trit-alphabet").textContent).toBe(
      "0 · 1 · 2",
    );
    const unbalancedLegend = screen.getByTestId("trit-legend");
    expect(unbalancedLegend.getAttribute("data-system")).toBe("unbalanced");
    expect(unbalancedLegend.textContent).toContain("0");
    expect(unbalancedLegend.textContent).toContain("2");
    expect(unbalancedLegend.textContent).not.toContain("-1");
    expect(unbalancedLegend.textContent).not.toContain("+1");
  });
});
