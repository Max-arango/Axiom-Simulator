// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CalcApp } from "./calc-app";
import { CalcPlotRenderer } from "./calc-plot";
import { evaluateQuery } from "@/lib/calc";

function submit(query: string): void {
  fireEvent.change(screen.getByTestId("calc-input"), { target: { value: query } });
  fireEvent.click(screen.getByTestId("calc-submit"));
}

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  document.documentElement.lang = "en";
});

afterEach(() => {
  cleanup();
});

describe("calc result deduplication", () => {
  it("shows only KaTeX for an exact definite integral result", () => {
    render(<CalcApp />);
    submit("integrate x^2 from 0 to 1");
    const pod = screen.getByTestId("calc-pod-result");
    expect(pod.querySelector(".katex")).toBeTruthy();
    const paragraphs = Array.from(pod.querySelectorAll("p")).map((node) => node.textContent);
    expect(paragraphs).not.toContain("1/3");
  });

  it("shows only KaTeX for the Taylor polynomial result", () => {
    render(<CalcApp />);
    submit("series sin(x) to order 7");
    const pod = screen.getByTestId("calc-pod-result");
    expect(pod.querySelector(".katex")).toBeTruthy();
    const paragraphs = Array.from(pod.querySelectorAll("p")).map((node) => node.textContent);
    expect(paragraphs).not.toContain("x -x^3/6 + x^5/120 -x^7/5040");
  });

  it("shows the general trig solution once in the solution pod", () => {
    render(<CalcApp />);
    submit("solve tan(x)=1");
    const pod = screen.getByTestId("calc-pod-exact");
    expect(pod.querySelector(".katex")).toBeTruthy();
    expect(pod.querySelector("pre")).toBeNull();
    expect(pod.querySelectorAll("annotation")).toHaveLength(1);
    expect(pod.querySelector("annotation")?.textContent).toBe(
      "x = \\frac{\\pi}{4} + \\pi \\cdot k,\\ k \\in \\mathbb{Z}",
    );
  });

  it("keeps descriptive plain text for the hyperbola result", () => {
    render(<CalcApp />);
    submit("x^2/9 - y^2/4 = 1");
    const pod = screen.getByTestId("calc-pod-result");
    expect(pod.textContent ?? "").toContain("Hyperbola");
  });

  it("renders the Taylor legend in Spanish and English", () => {
    const result = evaluateQuery("series sin(x) to order 7");
    if (!result.ok) throw new Error(`Expected success: ${result.error.en}`);
    const plot = result.pods?.find((item) => item.id === "plot")?.plot;
    if (!plot) throw new Error("Expected a plot pod");

    const es = render(<CalcPlotRenderer data={plot} lang="es" />);
    expect(es.container.textContent ?? "").toContain("T_n(x) alrededor de x=0");
    es.unmount();

    const en = render(<CalcPlotRenderer data={plot} lang="en" />);
    expect(en.container.textContent ?? "").toContain("T_n(x) around x=0");
  });
});
