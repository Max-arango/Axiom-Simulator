// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { CalcFailure, CalcFunctionDef, CalcResult, CalcSuccess } from "@/lib/calc/types";
import { CALC_LIMITS } from "@/lib/calc/types";
import { buildShareUrl, decodeSharePayload, readShareFragment } from "@/lib/share-url";
import { z } from "@/lib/schema";
import { parseCircuit } from "@/lib/ternary/persist";
import { QutritCircuitDocumentSchema } from "@/lib/qutrit/serialization";
import { CpuProgramDocumentSchema, parseCpuProgramDocument } from "@/lib/cpu/serialization";
import { CalcApp } from "./calc-app";
import { CalcTex } from "./calc-katex";
import { CalcPlotRenderer } from "./calc-plot";
import { CALC_PROOF_EXAMPLES } from "./calc-proof-examples";
import {
  CALC_EXAMPLES,
  decodeCalcHash,
  encodeCalcQuery,
  loadCalcHistory,
} from "@/lib/calc";

const engine = vi.hoisted(() => ({
  evaluateQuery:
    vi.fn<(raw: string, opts?: { definitions?: readonly CalcFunctionDef[] }) => CalcResult>(),
}));

vi.mock("@/lib/calc", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/calc")>();
  return { ...actual, evaluateQuery: engine.evaluateQuery };
});

function success(overrides: Partial<CalcSuccess> = {}): CalcSuccess {
  const query = overrides.query ?? "2 + 3 * 4";
  return {
    ok: true,
    domain: "arithmetic",
    query,
    interpretation: { en: `Interpreted as: ${query}`, es: `Interpretado como: ${query}` },
    result: { en: "14", es: "14" },
    steps: [
      {
        title: { en: "Multiply first", es: "Multiplicar primero" },
        detail: { en: "3 * 4 = 12", es: "3 * 4 = 12" },
      },
      {
        title: { en: "Add", es: "Sumar" },
        detail: { en: "2 + 12 = 14", es: "2 + 12 = 14" },
      },
    ],
    copyText: `${query} = 14`,
    ...overrides,
  };
}

function failure(overrides: Partial<CalcFailure> = {}): CalcFailure {
  return {
    ok: false,
    query: overrides.query ?? "???",
    code: "unknown",
    error: { en: "Unknown expression", es: "Expresión desconocida" },
    hint: { en: "Try 2 + 3 * 4.", es: "Prueba 2 + 3 * 4." },
    ...overrides,
  };
}

const LAB_NAMES_EN: Record<"ternary" | "qutrit" | "cpu", string> = {
  ternary: "Ternary Lab",
  qutrit: "Qutrit Lab",
  cpu: "Virtual CPU (Axiom-T9)",
};

describe("CalcApp", () => {
  beforeEach(() => {
    cleanup();
    engine.evaluateQuery.mockReset();
    engine.evaluateQuery.mockImplementation((raw: string) => success({ query: raw }));
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    document.documentElement.lang = "en";
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
  });

  afterEach(() => {
    const en = document.querySelector<HTMLElement>('[data-testid="lang-en"]');
    if (en) fireEvent.click(en);
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders header, controls, accessible input, examples by domain, empty result and history", () => {
    render(<CalcApp />);

    expect(screen.getByRole("heading", { level: 1, name: "Calculator" })).toBeTruthy();
    expect(screen.getByLabelText("Expression")).toBeTruthy();
    expect(screen.getByTestId("calc-input").getAttribute("aria-describedby")).toBe("calc-input-hint");
    expect(screen.getByTestId("calc-submit").textContent).toContain("Calculate");
    expect(screen.getByTestId("calc-clear").textContent).toContain("Clear");
    expect(screen.getByTestId("lang-en").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByLabelText("Toggle light or dark theme")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Simulator/ }).getAttribute("href")).toBe("/simulator");

    expect(screen.getByTestId("calc-examples")).toBeTruthy();
    for (const domain of ["arithmetic", "algebra", "ternary", "qutrit", "cpu"]) {
      expect(screen.getByTestId(`calc-examples-${domain}`)).toBeTruthy();
    }
    CALC_EXAMPLES.forEach((example, index) => {
      const chip = screen.getByTestId(`calc-example-${index}`);
      expect(chip.getAttribute("data-domain")).toBe(example.domain);
      expect(chip.textContent).toBe(example.label.en);
    });

    expect(screen.getByTestId("calc-empty-result").textContent).toContain(
      "Enter an expression or pick an example.",
    );
    expect(screen.getByTestId("calc-history-empty").textContent).toContain("No calculations yet.");
    expect(
      document.querySelector('[aria-live="polite"][aria-label="Calculation results"]'),
    ).toBeTruthy();
    expect(engine.evaluateQuery).not.toHaveBeenCalled();
    expect(document.documentElement.lang).toBe("en");
  });

  it("submits with Enter, ignores Shift+Enter, and renders the full result card", () => {
    const lab = { lab: "ternary" as const, href: "/ternary#s=abc" };
    engine.evaluateQuery.mockImplementation((raw: string) =>
      success({
        query: raw,
        domain: "ternary",
        interpretation: {
          en: "Interpreted as: ternary gate",
          es: "Interpretado como: compuerta ternaria",
        },
        result: { en: "T01", es: "T01" },
        latex: "\\mathrm{T01}",
        table: {
          caption: { en: "Truth table", es: "Tabla de verdad" },
          headers: [
            { en: "A", es: "A" },
            { en: "MIN", es: "MIN" },
          ],
          rows: [
            ["-1", "-1"],
            ["0", "0"],
          ],
        },
        steps: [
          { title: { en: "Parse", es: "Analizar" } },
          {
            title: { en: "Evaluate", es: "Evaluar" },
            detail: { en: "Column trace", es: "Traza por columnas" },
            mono: "A  B  Y\n-1 0 -1",
          },
        ],
        lab,
      }),
    );

    render(<CalcApp />);
    const input = screen.getByTestId("calc-input") as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: "MIN(1, T)" } });

    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(engine.evaluateQuery).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(engine.evaluateQuery).toHaveBeenCalledWith("MIN(1, T)");

    expect(screen.getByTestId("calc-interpretation").textContent).toContain("Interpreted as");
    const answer = screen.getByTestId("calc-answer");
    expect(screen.getAllByTestId("calc-answer")).toHaveLength(1);
    expect(answer.querySelector(".katex")).toBeTruthy();
    expect(answer.querySelector("annotation")?.textContent).toBe("\\mathrm{T01}");
    expect(Array.from(answer.querySelectorAll("p"))).toHaveLength(0);
    expect(document.querySelector("[data-calc-tex]")).toBeTruthy();

    const table = screen.getByRole("table");
    expect(screen.getByText("Truth table")).toBeTruthy();
    expect(table.querySelectorAll("thead th")).toHaveLength(2);
    expect(table.querySelectorAll("tbody tr")).toHaveLength(2);

    const steps = screen.getByTestId("calc-steps") as HTMLDetailsElement;
    expect(steps.open).toBe(true);
    expect(steps.querySelectorAll("ol > li")).toHaveLength(2);
    expect(steps.textContent).toContain("Column trace");
    expect(steps.textContent).toContain("A  B  Y");

    const labLink = screen.getByTestId("calc-lab-link");
    expect(labLink.getAttribute("href")).toBe("/ternary#s=abc");
    expect(labLink.textContent).toContain("Open in lab");
    expect(labLink.textContent).toContain("Ternary Lab");
    expect(screen.getByTestId("calc-copy-result").textContent).toContain("Copy result");
    expect(screen.getByTestId("calc-share").textContent).toContain("Share");
  });

  it("renders proof verdict badge, method and ordered steps", () => {
    engine.evaluateQuery.mockReturnValue(
      success({
        domain: "proof",
        interpretation: {
          en: "Interpreted as: prove (x+1)^2 = x^2+2x+1",
          es: "Interpretado como: demuestra (x+1)^2 = x^2+2x+1",
        },
        proof: {
          verdict: "proved",
          method: { en: "Polynomial identity", es: "Identidad polinómica" },
        },
        steps: [
          {
            title: { en: "Expand left side", es: "Expandir lado izquierdo" },
            detail: { en: "(x+1)^2 = x^2+2x+1", es: "(x+1)^2 = x^2+2x+1" },
            latex: "(x+1)^2 = x^2+2x+1",
          },
          {
            title: { en: "Compare coefficients", es: "Comparar coeficientes" },
            detail: { en: "Both sides are equal", es: "Ambos lados coinciden" },
          },
        ],
      }),
    );
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), {
      target: { value: "prove (x+1)^2 = x^2+2x+1" },
    });
    fireEvent.click(screen.getByTestId("calc-submit"));

    const badge = screen.getByTestId("calc-proof-verdict");
    expect(badge.getAttribute("data-verdict")).toBe("proved");
    expect(badge.textContent).toBe("Proved");
    const method = screen.getByTestId("calc-proof-method");
    expect(method.textContent).toContain("Method");
    expect(method.textContent).toContain("Polynomial identity");
    expect(screen.queryByTestId("calc-proof-counterexample")).toBeNull();

    const steps = screen.getByTestId("calc-steps");
    expect(steps.querySelectorAll("ol > li")).toHaveLength(2);
    expect(steps.querySelectorAll("ol > li")[0].textContent).toContain("Expand left side");
    expect(steps.querySelectorAll("ol > li")[1].textContent).toContain("Compare coefficients");

    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByTestId("calc-proof-verdict").textContent).toBe("Demostrado");
    expect(screen.getByTestId("calc-proof-method").textContent).toContain("Método");
    expect(screen.getByTestId("calc-proof-method").textContent).toContain(
      "Identidad polinómica",
    );
  });

  it("renders false verdict labels and counterexample in both languages", () => {
    engine.evaluateQuery.mockReturnValue(
      success({
        domain: "proof",
        proof: {
          verdict: "false",
          method: { en: "Polynomial identity", es: "Identidad polinómica" },
          counterexample: {
            en: "x = 1: left side is 4, right side is 2",
            es: "x = 1: el lado izquierdo es 4, el derecho es 2",
          },
        },
      }),
    );
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), {
      target: { value: "prove (x+1)^2 = x^2+1" },
    });
    fireEvent.click(screen.getByTestId("calc-submit"));

    const badge = screen.getByTestId("calc-proof-verdict");
    expect(badge.getAttribute("data-verdict")).toBe("false");
    expect(badge.textContent).toBe("False");
    const counterexample = screen.getByTestId("calc-proof-counterexample");
    expect(counterexample.textContent).toContain("Counterexample");
    expect(counterexample.textContent).toContain("x = 1: left side is 4, right side is 2");

    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByTestId("calc-proof-verdict").textContent).toBe("Falso");
    expect(screen.getByTestId("calc-proof-counterexample").textContent).toContain(
      "Contraejemplo",
    );
    expect(screen.getByTestId("calc-proof-counterexample").textContent).toContain(
      "el lado izquierdo es 4, el derecho es 2",
    );
  });

  it("renders unproved verdict labels in both languages", () => {
    engine.evaluateQuery.mockReturnValue(
      success({
        domain: "proof",
        proof: {
          verdict: "unproved",
          method: { en: "Numeric check (tolerance 1e-9)", es: "Verificación numérica (tolerancia 1e-9)" },
        },
      }),
    );
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), {
      target: { value: "prove something hard" },
    });
    fireEvent.click(screen.getByTestId("calc-submit"));

    const badge = screen.getByTestId("calc-proof-verdict");
    expect(badge.getAttribute("data-verdict")).toBe("unproved");
    expect(badge.textContent).toBe("Not proved within limits");

    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByTestId("calc-proof-verdict").textContent).toBe(
      "No demostrado dentro de los límites",
    );
    expect(screen.getByTestId("calc-proof-method").textContent).toContain(
      "Verificación numérica (tolerancia 1e-9)",
    );
  });

  it("renders the Proofs example chips group in EN and ES", () => {
    render(<CalcApp />);
    const group = screen.getByTestId("calc-examples-proof");
    expect(group.textContent).toContain("Proofs");
    expect(CALC_PROOF_EXAMPLES).toHaveLength(6);
    const chips = group.querySelectorAll<HTMLButtonElement>('button[data-domain="proof"]');
    expect(chips).toHaveLength(CALC_PROOF_EXAMPLES.length);
    CALC_PROOF_EXAMPLES.forEach((example, index) => {
      const chip = screen.getByTestId(`calc-example-${CALC_EXAMPLES.length + index}`);
      expect(chip.getAttribute("title")).toBe(example.query);
      expect(chip.textContent).toBe(example.label.en);
    });

    fireEvent.click(chips[0]);
    expect(engine.evaluateQuery).toHaveBeenCalledWith(CALC_PROOF_EXAMPLES[0].query);

    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByTestId("calc-examples-proof").textContent).toContain("Demostraciones");
    expect(screen.getByTestId(`calc-example-${CALC_EXAMPLES.length}`).textContent).toBe(
      CALC_PROOF_EXAMPLES[0].label.es,
    );
  });

  it("computes on Calculate click and clears input and result with Clear", () => {
    render(<CalcApp />);
    const input = screen.getByTestId("calc-input") as HTMLTextAreaElement;

    fireEvent.change(input, { target: { value: "2 + 2" } });
    fireEvent.click(screen.getByTestId("calc-submit"));
    expect(engine.evaluateQuery).toHaveBeenCalledWith("2 + 2");
    expect(screen.getByTestId("calc-result")).toBeTruthy();
    expect(screen.getByTestId("calc-answer").textContent).toBe("14");

    fireEvent.click(screen.getByTestId("calc-clear"));
    expect(input.value).toBe("");
    expect(screen.queryByTestId("calc-result")).toBeNull();
    expect(screen.getByTestId("calc-empty-result")).toBeTruthy();
  });

  it("fills input and computes when an example chip is clicked", () => {
    render(<CalcApp />);
    const example = CALC_EXAMPLES[0];
    fireEvent.click(screen.getByTestId("calc-example-0"));
    expect((screen.getByTestId("calc-input") as HTMLTextAreaElement).value).toBe(example.query);
    expect(engine.evaluateQuery).toHaveBeenCalledWith(example.query);
    expect(screen.getByTestId("calc-result")).toBeTruthy();
  });

  it("shows translated error and hint in role=alert for both languages", () => {
    engine.evaluateQuery.mockReturnValue(failure());
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), { target: { value: "???" } });
    fireEvent.click(screen.getByTestId("calc-submit"));

    expect(screen.getByRole("alert").getAttribute("data-testid")).toBe("calc-error");
    expect(screen.getByTestId("calc-error-message").textContent).toBe("Unknown expression");
    expect(screen.getByTestId("calc-error-hint").textContent).toBe("Try 2 + 3 * 4.");

    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByRole("heading", { level: 1, name: "Calculadora" })).toBeTruthy();
    expect(screen.getByTestId("calc-error-message").textContent).toBe("Expresión desconocida");
    expect(screen.getByTestId("calc-error-hint").textContent).toBe("Prueba 2 + 3 * 4.");
    expect(screen.getByTestId("calc-clear").textContent).toBe("Limpiar");
    expect(document.documentElement.lang).toBe("es");

    fireEvent.click(screen.getByTestId("lang-en"));
    expect(document.documentElement.lang).toBe("en");
  });

  it("never crashes when the engine throws and shows a translated fallback error", () => {
    engine.evaluateQuery.mockImplementation(() => {
      throw new Error("boom");
    });
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), { target: { value: "1/0?" } });
    fireEvent.click(screen.getByTestId("calc-submit"));

    expect(screen.getByRole("alert").textContent).toContain(
      "The calculation could not be completed.",
    );
    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByRole("alert").textContent).toContain("No se pudo completar el cálculo.");
  });

  it("passes over-limit input to the engine and shows translated too-long text", () => {
    const longInput = "1+".repeat(CALC_LIMITS.maxInputChars);
    engine.evaluateQuery.mockReturnValue(
      failure({
        query: longInput,
        code: "too-long",
        error: { en: "Input is too long", es: "La entrada es demasiado larga" },
        hint: { en: "Maximum 2000 characters.", es: "Máximo 2000 caracteres." },
      }),
    );
    render(<CalcApp />);
    const input = screen.getByTestId("calc-input") as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: longInput } });
    expect(input.value).toHaveLength(longInput.length);
    expect(screen.getByText(`${longInput.length}/${CALC_LIMITS.maxInputChars}`)).toBeTruthy();

    fireEvent.click(screen.getByTestId("calc-submit"));
    expect(engine.evaluateQuery).toHaveBeenCalledWith(longInput);
    expect(screen.getByTestId("calc-error-message").textContent).toBe("Input is too long");

    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByTestId("calc-error-message").textContent).toBe(
      "La entrada es demasiado larga",
    );
    expect(screen.getByTestId("calc-error-hint").textContent).toBe("Máximo 2000 caracteres.");
  });

  it("shows an empty-input error without writing an empty hash or history item", () => {
    engine.evaluateQuery.mockReturnValue(
      failure({
        query: "",
        code: "empty",
        error: { en: "Enter an expression.", es: "Escribe una expresión." },
        hint: { en: "Example: 2 + 3", es: "Ejemplo: 2 + 3" },
      }),
    );
    render(<CalcApp />);
    fireEvent.click(screen.getByTestId("calc-submit"));

    expect(engine.evaluateQuery).toHaveBeenCalledWith("");
    expect(screen.getByRole("alert").textContent).toContain("Enter an expression.");
    expect(window.location.hash).toBe("");
    expect(screen.queryAllByTestId("calc-history-item")).toHaveLength(0);
  });

  it("renders a minimal result without optional fields", () => {
    engine.evaluateQuery.mockReturnValue(
      success({
        interpretation: { en: "Interpreted as: 1 + 1", es: "Interpretado como: 1 + 1" },
        result: { en: "2", es: "2" },
        steps: [],
        copyText: "1 + 1 = 2",
      }),
    );
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), { target: { value: "1 + 1" } });
    fireEvent.click(screen.getByTestId("calc-submit"));

    expect(screen.getByTestId("calc-answer").textContent).toBe("2");
    expect(screen.queryByTestId("calc-steps")).toBeNull();
    expect(screen.queryByTestId("calc-table")).toBeNull();
    expect(screen.queryByTestId("calc-lab-link")).toBeNull();
    expect(screen.queryByTestId("calc-copy-fallback")).toBeNull();
  });

  it("switches all UI copy EN/ES and document lang without recomputing", () => {
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), { target: { value: "2 + 2" } });
    fireEvent.click(screen.getByTestId("calc-submit"));
    expect(engine.evaluateQuery).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByRole("heading", { level: 1, name: "Calculadora" })).toBeTruthy();
    expect(screen.getByTestId("calc-interpretation").textContent).toContain("Interpretado como");
    expect(screen.getByTestId("calc-steps").textContent).toContain("Pasos");
    expect(screen.getByTestId("calc-submit").textContent).toContain("Calcular");
    expect(screen.getByTestId("calc-copy-result").textContent).toContain("Copiar resultado");
    expect(screen.getByTestId("calc-share").textContent).toContain("Compartir");
    expect(screen.getByTestId("calc-examples").textContent).toContain("Ejemplos");
    expect(screen.getByTestId("calc-history").textContent).toContain("Historial");
    expect(document.documentElement.lang).toBe("es");
    expect(engine.evaluateQuery).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("lang-en"));
    expect(screen.getByRole("heading", { level: 1, name: "Calculator" })).toBeTruthy();
    expect(document.documentElement.lang).toBe("en");
  });

  it("tracks deduplicated history up to the limit, persists, recomputes, and clears", () => {
    render(<CalcApp />);
    const input = screen.getByTestId("calc-input") as HTMLTextAreaElement;
    const submit = (query: string) => {
      fireEvent.change(input, { target: { value: query } });
      fireEvent.click(screen.getByTestId("calc-submit"));
    };

    submit("2+2");
    submit("3+3");
    submit("2+2");
    expect(screen.getAllByTestId("calc-history-item").map((item) => item.textContent)).toEqual([
      "2+2",
      "3+3",
    ]);
    expect(loadCalcHistory()).toEqual(["2+2", "3+3"]);
    expect(window.localStorage.getItem("axiom-calc-history")).toContain("2+2");

    for (let i = 0; i < CALC_LIMITS.maxHistory + 4; i++) submit(`q${i}`);
    const items = screen.getAllByTestId("calc-history-item");
    expect(items).toHaveLength(CALC_LIMITS.maxHistory);
    expect(items[0].textContent).toBe(`q${CALC_LIMITS.maxHistory + 3}`);
    expect(items[items.length - 1].textContent).toBe("q4");

    engine.evaluateQuery.mockClear();
    const historyList = screen.getByTestId("calc-history");
    fireEvent.click(within(historyList).getByText("q4"));
    expect(engine.evaluateQuery).toHaveBeenCalledWith("q4");
    expect(input.value).toBe("q4");

    fireEvent.click(screen.getByTestId("calc-history-clear"));
    expect(screen.queryAllByTestId("calc-history-item")).toHaveLength(0);
    expect(screen.getByTestId("calc-history-empty")).toBeTruthy();
    expect(loadCalcHistory()).toEqual([]);
  });

  it("loads saved history on mount and tolerates corrupt storage", async () => {
    window.localStorage.setItem("axiom-calc-history", JSON.stringify(["a+b", "c+d", "a+b"]));
    const first = render(<CalcApp />);
    await waitFor(() => {
      expect(screen.getAllByTestId("calc-history-item").map((item) => item.textContent)).toEqual([
        "a+b",
        "c+d",
      ]);
    });
    expect(engine.evaluateQuery).not.toHaveBeenCalled();
    first.unmount();

    window.localStorage.setItem("axiom-calc-history", "{not json");
    render(<CalcApp />);
    await waitFor(() => {
      expect(screen.queryAllByTestId("calc-history-item")).toHaveLength(0);
      expect(screen.getByTestId("calc-history-empty")).toBeTruthy();
    });
  });

  it("loads #q= on mount, computes, and keeps the hash without adding a history entry", () => {
    const query = "2 + 3 * 4";
    window.history.replaceState(null, "", `/calc${encodeCalcQuery(query)}`);
    const replaceSpy = vi.spyOn(window.history, "replaceState");
    const pushSpy = vi.spyOn(window.history, "pushState");

    render(<CalcApp />);

    expect(engine.evaluateQuery).toHaveBeenCalledWith(query);
    expect((screen.getByTestId("calc-input") as HTMLTextAreaElement).value).toBe(query);
    expect(screen.getByTestId("calc-answer").textContent).toBe("14");
    expect(decodeCalcHash(window.location.hash)).toBe(query);
    expect(replaceSpy).not.toHaveBeenCalled();
    expect(pushSpy).not.toHaveBeenCalled();
    expect(window.scrollY).toBe(0);
    expect(loadCalcHistory()).toEqual([query]);
  });

  it("loads a same-tab hashchange and ignores unrelated hashes", () => {
    render(<CalcApp />);
    expect(engine.evaluateQuery).not.toHaveBeenCalled();

    act(() => {
      window.history.replaceState(null, "", "/calc#other=1");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(engine.evaluateQuery).not.toHaveBeenCalled();

    const query = "solve 2x + 3 = 7";
    act(() => {
      window.history.replaceState(null, "", `/calc${encodeCalcQuery(query)}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(engine.evaluateQuery).toHaveBeenCalledWith(query);
    expect((screen.getByTestId("calc-input") as HTMLTextAreaElement).value).toBe(query);
    expect(screen.getByTestId("calc-result")).toBeTruthy();
  });

  it("copies the result and absolute share URL, with a read-only fallback on failure", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    engine.evaluateQuery.mockImplementation((raw: string) =>
      success({ query: raw, copyText: "2 + 3 * 4 = 14" }),
    );

    render(<CalcApp />);
    const query = "2 + 3 * 4";
    fireEvent.change(screen.getByTestId("calc-input"), { target: { value: query } });
    fireEvent.click(screen.getByTestId("calc-submit"));

    fireEvent.click(screen.getByTestId("calc-copy-result"));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("2 + 3 * 4 = 14"));
    expect(screen.getByText("Copied")).toBeTruthy();

    const origin =
      window.location.origin && window.location.origin !== "null"
        ? window.location.origin
        : "https://axiom-simulator.vercel.app";
    const expectedUrl = `${origin}/calc${encodeCalcQuery(query)}`;
    expect(expectedUrl.startsWith("http")).toBe(true);
    expect(expectedUrl).toContain("/calc#q=");

    fireEvent.click(screen.getByTestId("calc-share"));
    await waitFor(() => expect(writeText).toHaveBeenLastCalledWith(expectedUrl));
    expect(screen.getByText("Link copied")).toBeTruthy();

    writeText.mockRejectedValueOnce(new Error("denied"));
    fireEvent.click(screen.getByTestId("calc-share"));
    await waitFor(() => {
      const fallback = screen.getByTestId("calc-copy-fallback") as HTMLInputElement;
      expect(fallback.readOnly).toBe(true);
      expect(fallback.value).toBe(expectedUrl);
    });
    expect(screen.queryByText("Link copied")).toBeNull();

    writeText.mockRejectedValueOnce(new Error("denied"));
    fireEvent.click(screen.getByTestId("calc-copy-result"));
    await waitFor(() => {
      expect((screen.getByTestId("calc-copy-fallback") as HTMLInputElement).value).toBe(
        "2 + 3 * 4 = 14",
      );
    });
  });

  it("round-trips lab links through share-url and each lab's own parser", () => {
    const ternaryEnvelope = z
      .object({ version: z.unknown().optional(), circuit: z.unknown().optional() })
      .passthrough();
    const ternaryBuilt = buildShareUrl({
      baseUrl: "/ternary",
      lab: "ternary",
      data: {
        version: 1,
        circuit: {
          system: "balanced",
          nodes: [
            { id: "a", kind: "input", label: "A" },
            { id: "b", kind: "input", label: "B" },
            { id: "g", kind: "gate", gate: "MIN", label: "MIN" },
            { id: "o", kind: "output", label: "Y" },
          ],
          edges: [
            { from: "a", to: "g", port: 0 },
            { from: "b", to: "g", port: 1 },
            { from: "g", to: "o", port: 0 },
          ],
          inputs: { a: 1, b: -1 },
        },
      },
    });
    const qutritBuilt = buildShareUrl({
      baseUrl: "/qutrit",
      lab: "qutrit",
      data: {
        schemaVersion: 1,
        name: "H3 on |0>",
        initial: 0,
        steps: [{ kind: "single", gate: "H3", target: 0 }],
      },
    });
    const cpuBuilt = buildShareUrl({
      baseUrl: "/cpu",
      lab: "cpu",
      data: {
        schemaVersion: 1,
        name: "calc",
        source: "LDI R0, 1\nHALT",
      },
    });
    if (!ternaryBuilt.ok || !qutritBuilt.ok || !cpuBuilt.ok) {
      throw new Error("share URL fixture failed to build");
    }

    const cases = [
      {
        query: "MIN(1, T)",
        domain: "ternary" as const,
        lab: { lab: "ternary" as const, href: ternaryBuilt.url },
        answer: "T0",
      },
      {
        query: "H3|0>",
        domain: "qutrit" as const,
        lab: { lab: "qutrit" as const, href: qutritBuilt.url },
        answer: "(1/√3)(|0>+|1>+|2>)",
      },
      {
        query: "run 1+1",
        domain: "cpu" as const,
        lab: { lab: "cpu" as const, href: cpuBuilt.url },
        answer: "HALTED",
      },
    ];

    engine.evaluateQuery.mockImplementation((raw: string) => {
      const found = cases.find((entry) => entry.query === raw);
      if (!found) return success({ query: raw });
      return success({
        query: raw,
        domain: found.domain,
        lab: found.lab,
        result: { en: found.answer, es: found.answer },
      });
    });

    render(<CalcApp />);
    const input = screen.getByTestId("calc-input") as HTMLTextAreaElement;

    for (const entry of cases) {
      fireEvent.change(input, { target: { value: entry.query } });
      fireEvent.click(screen.getByTestId("calc-submit"));

      const link = screen.getByTestId("calc-lab-link");
      expect(link.getAttribute("href")).toBe(entry.lab.href);
      expect(link.textContent).toContain("Open in lab");
      expect(link.textContent).toContain(LAB_NAMES_EN[entry.lab.lab]);

      const href = link.getAttribute("href") ?? "";
      const fragment = readShareFragment(href.slice(href.indexOf("#")));
      expect(fragment).not.toBeNull();
      if (!fragment) continue;

      if (entry.lab.lab === "ternary") {
        const decoded = decodeSharePayload(fragment, {
          lab: "ternary",
          schema: ternaryEnvelope,
        });
        expect(decoded.ok).toBe(true);
        if (decoded.ok) {
          const parsed = parseCircuit(decoded.data);
          expect(parsed.ok).toBe(true);
          if (parsed.ok) {
            expect(parsed.circuit.system).toBe("balanced");
            expect(parsed.circuit.inputs).toEqual({ a: 1, b: -1 });
          }
        }
      } else if (entry.lab.lab === "qutrit") {
        const decoded = decodeSharePayload(fragment, {
          lab: "qutrit",
          schema: QutritCircuitDocumentSchema,
        });
        expect(decoded.ok).toBe(true);
        if (decoded.ok) {
          expect(decoded.data.name).toBe("H3 on |0>");
          expect(decoded.data.steps).toHaveLength(1);
        }
      } else {
        const decoded = decodeSharePayload(fragment, {
          lab: "cpu",
          schema: CpuProgramDocumentSchema,
        });
        expect(decoded.ok).toBe(true);
        if (decoded.ok) {
          const parsed = parseCpuProgramDocument(decoded.data);
          expect(parsed.ok).toBe(true);
          if (parsed.ok) {
            expect(parsed.data.source).toContain("LDI R0, 1");
          }
        }
      }
    }

    fireEvent.click(screen.getByTestId("lang-es"));
    const labLink = screen.getByTestId("calc-lab-link");
    expect(labLink.textContent).toContain("Abrir en el laboratorio");
    expect(labLink.textContent).toContain("CPU Virtual (Axiom-T9)");
  });

  it("renders KaTeX safely and does not throw on invalid TeX", () => {
    const { container, rerender } = render(<CalcTex tex="x^2 + 1" display />);
    expect(container.querySelector(".katex")).toBeTruthy();
    expect(container.querySelector("[data-calc-tex]")).toBeTruthy();

    rerender(<CalcTex tex="\\frac{" display />);
    expect(container.textContent).toContain("\\frac{");

    rerender(<CalcTex tex="\\href{javascript:alert(1)}{x}" />);
    expect(container.querySelector('a[href^="javascript"]')).toBeNull();
  });

  it("renders pods in order with text, latex, mono, table, plot and alternatives", () => {
    engine.evaluateQuery.mockReturnValue(
      success({
        domain: "trig",
        pods: [
          {
            id: "input",
            title: { en: "Input interpretation", es: "Interpretación de la entrada" },
            latex: "\\sin\\left(\\frac{\\pi}{6}\\right)",
          },
          {
            id: "exact",
            title: { en: "Exact result", es: "Resultado exacto" },
            text: { en: "1/2", es: "1/2" },
            latex: "\\frac{1}{2}",
            mono: "1/2",
          },
          {
            id: "properties",
            title: { en: "Properties", es: "Propiedades" },
            table: {
              headers: [
                { en: "Property", es: "Propiedad" },
                { en: "Value", es: "Valor" },
              ],
              rows: [["Value", "1/2"]],
            },
          },
          {
            id: "plot",
            title: { en: "Plot", es: "Gráfica" },
            plot: {
              xRange: [-1, 1],
              yRange: [-1, 1],
              curves: [
                {
                  label: "sin(x)",
                  segments: [
                    [
                      { x: -1, y: -0.84 },
                      { x: 0, y: 0 },
                      { x: 1, y: 0.84 },
                    ],
                  ],
                },
              ],
              ariaLabel: { en: "Plot of sin(x)", es: "Gráfica de sin(x)" },
            },
          },
        ],
        alternatives: [
          { label: { en: "Use degrees instead", es: "Usar grados" }, query: "sin(30 deg)" },
        ],
      }),
    );
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), { target: { value: "sin(pi/6)" } });
    fireEvent.click(screen.getByTestId("calc-submit"));

    const pods = screen.getAllByTestId(/^calc-pod-/);
    expect(pods.map((pod) => pod.getAttribute("data-testid"))).toEqual([
      "calc-pod-input",
      "calc-pod-exact",
      "calc-pod-properties",
      "calc-pod-plot",
    ]);
    expect(pods[0].textContent).toContain("Input interpretation");
    expect(pods[1].querySelector("annotation")?.textContent).toBe("\\frac{1}{2}");
    expect(pods[1].querySelector("pre")).toBeNull();
    expect(pods[1].querySelector("[data-calc-tex]")).toBeTruthy();
    expect(pods[2].querySelector("table")).toBeTruthy();
    expect(pods[3].querySelector('[data-testid="calc-plot"] svg')).toBeTruthy();
    expect(screen.queryByTestId("calc-answer")).toBeNull();
    expect(screen.getByTestId("calc-steps")).toBeTruthy();

    const alternative = screen.getByTestId("calc-alternative-0");
    expect(alternative.textContent).toContain("Assuming");
    expect(alternative.textContent).toContain("Use degrees instead");
    fireEvent.click(alternative);
    expect(engine.evaluateQuery).toHaveBeenCalledWith("sin(30 deg)");
    expect((screen.getByTestId("calc-input") as HTMLTextAreaElement).value).toBe("sin(30 deg)");

    fireEvent.click(screen.getByTestId("lang-es"));
    expect(screen.getByTestId("calc-alternative-0").textContent).toContain("Asumiendo");
    expect(screen.getByTestId("calc-alternative-0").textContent).toContain("Usar grados");
  });

  it("renders clickable failure suggestions", () => {
    engine.evaluateQuery.mockReturnValue(
      failure({
        suggestions: [
          { label: { en: "Plot sin(x)", es: "Graficar sin(x)" }, query: "plot sin(x)" },
        ],
      }),
    );
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), { target: { value: "plot sin" } });
    fireEvent.click(screen.getByTestId("calc-submit"));

    const suggestion = screen.getByTestId("calc-suggestion-0");
    expect(suggestion.textContent).toContain("Plot sin(x)");
    fireEvent.click(suggestion);
    expect(engine.evaluateQuery).toHaveBeenCalledWith("plot sin(x)");
    expect((screen.getByTestId("calc-input") as HTMLTextAreaElement).value).toBe("plot sin(x)");
  });

  it("defines, evaluates, edits, deletes and persists definitions", async () => {
    const defs: readonly CalcFunctionDef[] = [{ name: "f", params: ["x"], body: "x^2 + 1" }];
    engine.evaluateQuery.mockImplementation((raw, opts) => {
      if (raw === "f(x) = x^2 + 1") {
        return success({
          query: raw,
          domain: "functions",
          result: { en: "Function f defined", es: "Función f definida" },
          pods: [
            {
              id: "definition",
              title: { en: "Definition", es: "Definición" },
              text: { en: "f(x) = x^2 + 1", es: "f(x) = x^2 + 1" },
            },
          ],
          definitions: defs,
          definitionsChanged: true,
        });
      }
      if (raw === "f(3)" && opts?.definitions && opts.definitions.length > 0) {
        return success({
          query: raw,
          domain: "functions",
          result: { en: "10", es: "10" },
          pods: [
            {
              id: "exact",
              title: { en: "Exact result", es: "Resultado exacto" },
              text: { en: "10", es: "10" },
            },
          ],
        });
      }
      if (raw === "delete f") {
        return success({
          query: raw,
          domain: "functions",
          result: { en: "Function f deleted", es: "Función f eliminada" },
          definitions: [],
          definitionsChanged: true,
        });
      }
      return success({ query: raw });
    });

    render(<CalcApp />);
    const input = screen.getByTestId("calc-input") as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: "f(x) = x^2 + 1" } });
    fireEvent.click(screen.getByTestId("calc-submit"));

    await waitFor(() => expect(screen.getByTestId("calc-definition-f")).toBeTruthy());
    expect(screen.getByTestId("calc-definition-f").textContent).toContain("f(x) = x^2 + 1");
    expect(JSON.parse(window.localStorage.getItem("axiom-calc-definitions") ?? "null")).toEqual([
      { name: "f", params: ["x"], body: "x^2 + 1" },
    ]);

    fireEvent.change(input, { target: { value: "f(3)" } });
    fireEvent.click(screen.getByTestId("calc-submit"));
    expect(engine.evaluateQuery).toHaveBeenLastCalledWith("f(3)", { definitions: defs });
    expect(screen.getByTestId("calc-result").textContent).toContain("10");

    fireEvent.click(screen.getByTestId("calc-definition-edit-f"));
    expect(input.value).toBe("f(x) = x^2 + 1");

    fireEvent.click(screen.getByTestId("calc-definition-delete-f"));
    await waitFor(() => expect(screen.queryByTestId("calc-definition-f")).toBeNull());
    expect(engine.evaluateQuery).toHaveBeenLastCalledWith("delete f", { definitions: defs });
    expect(screen.getByTestId("calc-definitions-empty")).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem("axiom-calc-definitions") ?? "null")).toEqual([]);
  });

  it("loads persisted definitions SSR-safely and tolerates corrupt storage", async () => {
    window.localStorage.setItem(
      "axiom-calc-definitions",
      JSON.stringify([{ name: "g", params: ["x"], body: "x + 1" }]),
    );
    const first = render(<CalcApp />);
    await waitFor(() => expect(screen.getByTestId("calc-definition-g")).toBeTruthy());
    expect(screen.getByTestId("calc-definition-g").textContent).toContain("g(x) = x + 1");
    first.unmount();

    window.localStorage.setItem("axiom-calc-definitions", "{not json");
    render(<CalcApp />);
    await waitFor(() => expect(screen.getByTestId("calc-definitions-empty")).toBeTruthy());
  });

  it("renders table headers, captions and cells in the active language only", () => {
    engine.evaluateQuery.mockReturnValue(
      success({
        domain: "conics",
        pods: [
          {
            id: "properties",
            title: { en: "Properties", es: "Propiedades" },
            table: {
              caption: { en: "Conic properties", es: "Propiedades de la cónica" },
              headers: [
                { en: "Property", es: "Propiedad" },
                { en: "Value", es: "Valor" },
              ],
              rows: [
                ["Type / Tipo", "hyperbola / hipérbola"],
                ["Foci / Focos", "(-sqrt(13), 0) and (sqrt(13), 0)"],
              ],
              localizedRows: [
                [
                  { en: "Type", es: "Tipo" },
                  { en: "hyperbola", es: "hipérbola" },
                ],
                [
                  { en: "Foci", es: "Focos" },
                  {
                    en: "(-sqrt(13), 0) and (sqrt(13), 0)",
                    es: "(-sqrt(13), 0) y (sqrt(13), 0)",
                  },
                ],
              ],
            },
          },
        ],
      }),
    );
    render(<CalcApp />);
    fireEvent.change(screen.getByTestId("calc-input"), { target: { value: "x^2/9 - y^2/4 = 1" } });
    fireEvent.click(screen.getByTestId("calc-submit"));

    let table = screen.getByRole("table");
    expect(table.textContent).toContain("Conic properties");
    expect(table.textContent).toContain("Property");
    expect(table.textContent).toContain("hyperbola");
    expect(table.textContent).toContain(" and ");
    expect(table.textContent).not.toContain("hipérbola");
    expect(table.textContent).not.toContain(" / ");

    fireEvent.click(screen.getByTestId("lang-es"));
    table = screen.getByRole("table");
    expect(table.textContent).toContain("Propiedades de la cónica");
    expect(table.textContent).toContain("Propiedad");
    expect(table.textContent).toContain("Tipo");
    expect(table.textContent).toContain("hipérbola");
    expect(table.textContent).toContain(" y ");
    expect(table.textContent).not.toContain("Property");
    expect(table.textContent).not.toContain("hyperbola");
    expect(table.textContent).not.toContain(" and ");
    expect(table.textContent).not.toContain(" / ");
  });

  it("renders plot curves, implicit paths, points, asymptotes, legend, ticks and localized label", () => {
    render(
      <CalcPlotRenderer
        lang="es"
        data={{
          xRange: [-6, 6],
          yRange: [-2, 2],
          curves: [
            {
              label: "sin(x)",
              segments: [
                [
                  { x: -6, y: 0.28 },
                  { x: 0, y: 0 },
                  { x: 6, y: -0.28 },
                ],
              ],
            },
          ],
          implicit: [
            {
              label: "x^2 + y^2 = 1",
              paths: [
                [
                  { x: -1, y: 0 },
                  { x: 0, y: 1 },
                  { x: 1, y: 0 },
                ],
              ],
            },
          ],
          points: [{ x: 0, y: 0, label: "origin" }],
          vAsymptotes: [1],
          hAsymptotes: [1],
          ariaLabel: { en: "Plot", es: "Gráfica" },
        }}
      />,
    );

    const plot = screen.getByTestId("calc-plot");
    const svg = plot.querySelector("svg");
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute("aria-label")).toBe("Gráfica");
    expect(screen.getByRole("img", { name: "Gráfica" })).toBeTruthy();
    expect(plot.textContent).toContain("sin(x)");
    expect(plot.textContent).toContain("x^2 + y^2 = 1");
    expect(plot.querySelectorAll("path").length).toBeGreaterThanOrEqual(2);
    expect(plot.querySelectorAll("circle").length).toBeGreaterThanOrEqual(1);
    expect(plot.querySelectorAll("line[stroke-dasharray]").length).toBeGreaterThanOrEqual(2);
    expect(plot.querySelectorAll("text").length).toBeGreaterThan(0);
  });
});
