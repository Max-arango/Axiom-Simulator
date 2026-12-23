// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QutritLab } from "./qutrit-lab";
import {
  QUTRIT_TEXT,
} from "./qutrit-prefs";
import {
  deriveInitial,
  emptyQutritState,
  matchBasisInitial,
  runQutritState,
  setInitialQutrit,
  setInitialState,
} from "./qutrit-model";

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

function setMode3() {
  fireEvent.click(screen.getByRole("button", { name: /^3-Qutrit$/ }));
}

function wireValues(): string[] {
  return [0, 1, 2].map(
    (wire) => (screen.getByTestId(`qutrit-wire-initial-${wire}`) as HTMLSelectElement).value,
  );
}

describe("qutrit 2C labels", () => {
  it("uses 3-Qutrit / 3 Qutrits consistently with 1-Qutrit / 2-Qutrit", () => {
    expect(QUTRIT_TEXT.en.oneQutrit).toBe("1-Qutrit");
    expect(QUTRIT_TEXT.en.twoQutrit).toBe("2-Qutrit");
    expect(QUTRIT_TEXT.en.threeQutrit).toBe("3-Qutrit");
    expect(QUTRIT_TEXT.es.threeQutrit).toBe("3 Qutrits");
    expect(QUTRIT_TEXT.en.tabPhases).toBe("Phases");
    expect(QUTRIT_TEXT.es.tabPhases).toBe("Fases");
    expect(QUTRIT_TEXT.es.tabMath).toBe("Matemática");
    expect(QUTRIT_TEXT.es.tabDocs).toBe("Docs");
  });

  it("shows 3-Qutrit on the mode toggle and the live pill", () => {
    render(<QutritLab />);
    setMode3();
    expect(screen.getByRole("button", { name: /^3-Qutrit$/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("qutrit-workbench-status").textContent).toContain("3-Qutrit");
    expect(document.body.textContent ?? "").not.toContain("three qutrits");
  });
});

describe("qutrit 2C initial-state model", () => {
  it("basis buttons set |0…0 v⟩ on the last wire", () => {
    const base = setInitialQutrit(emptyQutritState(3), 0, "+");
    const next = setInitialState(base, 1);
    expect(next.initialQutrits).toEqual(["0", "0", "1"]);
    expect(next.initial).toBe(1);
    const probs = runQutritState(next).snapshots[0].probabilities;
    expect(probs[1]).toBeCloseTo(1, 10); // |001⟩
  });

  it("derives the legacy initial field and the matching quick button", () => {
    expect(deriveInitial(["0", "0", "2"])).toBe(2);
    expect(deriveInitial(["1", "0", "0"])).toBe(0);
    expect(deriveInitial(["0", "0", "+"])).toBe(0);
    expect(matchBasisInitial(0, ["0", "0", "2"], 3)).toBe(2);
    expect(matchBasisInitial(0, ["+", "0", "0"], 3)).toBeNull();
    expect(matchBasisInitial(2, undefined, 2)).toBe(2);
  });
});

describe("qutrit 2C panel tabs", () => {
  it("renders seven tabs and switches to Phases, Math and Docs by click", async () => {
    render(<QutritLab />);
    expect(screen.getAllByRole("tab")).toHaveLength(7);
    fireEvent.click(screen.getByRole("tab", { name: "Phases" }));
    expect(await screen.findByTestId("qutrit-phase-panel")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Math" }));
    expect(await screen.findByTestId("qutrit-math-panel")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Docs" }));
    expect(await screen.findByTestId("gate-docs-panel")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Docs" }).getAttribute("aria-selected")).toBe("true");
  });

  it("switches tabs with keys 5, 6 and 7 and back with 1", async () => {
    render(<QutritLab />);
    fireEvent.keyDown(window, { key: "5" });
    expect(await screen.findByTestId("qutrit-phase-panel")).toBeTruthy();
    fireEvent.keyDown(window, { key: "6" });
    expect(await screen.findByTestId("qutrit-math-panel")).toBeTruthy();
    fireEvent.keyDown(window, { key: "7" });
    expect(await screen.findByTestId("gate-docs-panel")).toBeTruthy();
    fireEvent.keyDown(window, { key: "1" });
    expect(screen.getByRole("tab", { name: "Statevector" }).getAttribute("aria-selected")).toBe("true");
  });

  it("lists keys 1 – 7 in the shortcuts dialog", async () => {
    render(<QutritLab />);
    fireEvent.keyDown(window, { key: "?" });
    const dialog = await screen.findByTestId("qutrit-shortcuts-dialog");
    expect(dialog.textContent).toContain("1 – 7");
  });

  it("renders the 3-qutrit GHZ derivation and phase views", async () => {
    render(<QutritLab />);
    setMode3();
    fireEvent.click(screen.getByTestId("qutrit-preset-ghz3"));
    fireEvent.keyDown(window, { key: "5" });
    expect(await screen.findByTestId("qutrit-phase-panel")).toBeTruthy();
    expect(screen.getByTestId("phase-simplex-section")).toBeTruthy();
    expect(screen.getByTestId("phase-subspheres-section")).toBeTruthy();
    expect(screen.getByTestId("phase-wheel")).toBeTruthy();
    fireEvent.keyDown(window, { key: "6" });
    expect(await screen.findByTestId("qutrit-math-panel")).toBeTruthy();
    expect(screen.getByTestId("math-operator-chain")).toBeTruthy();
    expect(screen.getByTestId("math-final-state")).toBeTruthy();
  });
});

describe("qutrit 2C gate docs links", () => {
  it("opens the Docs tab pre-selected from a placed gate's ? button", async () => {
    render(<QutritLab />);
    fireEvent.click(screen.getByTestId("qutrit-gate-H3"));
    fireEvent.click(screen.getByTestId("qutrit-step-docs-0"));
    expect(await screen.findByTestId("gate-docs-panel")).toBeTruthy();
    expect((await screen.findByTestId("gate-docs-item-H3")).getAttribute("aria-pressed")).toBe("true");
  });

  it("opens Docs from the palette docs button after focusing a gate", async () => {
    render(<QutritLab />);
    expect(screen.queryByTestId("qutrit-open-gate-docs")).toBeNull();
    fireEvent.focus(screen.getByTestId("qutrit-gate-Z3"));
    fireEvent.click(screen.getByTestId("qutrit-open-gate-docs"));
    expect(await screen.findByTestId("gate-docs-panel")).toBeTruthy();
    expect(screen.getByTestId("gate-docs-detail").textContent).toContain("Z");
  });
});

describe("qutrit 2C initial state sync", () => {
  it("clicking |001⟩ sets the wires to |0⟩, |0⟩, |1⟩ and highlights the button", () => {
    render(<QutritLab />);
    setMode3();
    fireEvent.change(screen.getByTestId("qutrit-wire-initial-0"), { target: { value: "+" } });
    expect(screen.getByTestId("qutrit-initial-0").className).not.toContain("border-vermilion");
    expect(screen.getByTestId("qutrit-initial-hint")).toBeTruthy();
    expect(screen.getByTestId("qutrit-initial-summary").textContent).toContain("|+⟩");

    fireEvent.click(screen.getByTestId("qutrit-initial-1"));
    expect(screen.getByTestId("qutrit-initial-1").textContent).toBe("|001⟩");
    expect(wireValues()).toEqual(["0", "0", "1"]);
    expect(screen.getByTestId("qutrit-initial-1").className).toContain("border-vermilion");
    expect(screen.getByTestId("qutrit-initial-0").className).not.toContain("border-vermilion");
  });

  it("per-wire edits are reflected back in the sidebar", () => {
    render(<QutritLab />);
    setMode3();
    fireEvent.change(screen.getByTestId("qutrit-wire-initial-2"), { target: { value: "2" } });
    expect(screen.getByTestId("qutrit-initial-2").className).toContain("border-vermilion");
    fireEvent.change(screen.getByTestId("qutrit-wire-initial-1"), { target: { value: "w" } });
    expect(screen.getByTestId("qutrit-initial-2").className).not.toContain("border-vermilion");
    expect(screen.getByTestId("qutrit-initial-summary").textContent).toContain("|ω⟩");
  });
});

describe("qutrit 2C hover tooltips", () => {
  it("suppresses the floating tooltip on narrow or touch viewports", () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    try {
      render(<QutritLab />);
      fireEvent.mouseEnter(screen.getByTestId("qutrit-gate-Z3"));
      expect(screen.queryByTestId("qutrit-gate-tooltip")).toBeNull();
    } finally {
      window.matchMedia = original;
    }
  });

  it("still shows the tooltip when hover is available", () => {
    render(<QutritLab />);
    fireEvent.mouseEnter(screen.getByTestId("qutrit-gate-Z3"));
    expect(screen.getByTestId("qutrit-gate-tooltip")).toBeTruthy();
  });
});
