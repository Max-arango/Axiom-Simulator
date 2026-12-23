// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QutritCircuitDocumentSchema, type QutritGateStep } from "@/lib/qutrit";
import { decodeSharePayload, readShareFragment } from "@/lib/share-url";
import { QutritLab } from "./qutrit-lab";
import {
  moveStep,
  moveStepToWire,
  parseDragPayload,
  parseStepDragPayload,
  payloadToStep,
} from "./gate-dnd";
import { getQutritGateDoc } from "./gate-docs";

const STEPS: readonly QutritGateStep[] = [
  { kind: "single", gate: "X3", target: 0 },
  { kind: "single", gate: "Z3", target: 0 },
  { kind: "single", gate: "H3", target: 0 },
];

describe("qutrit 2A drag helpers", () => {
  it("reorders steps to any insertion slot and ignores no-ops", () => {
    const toEnd = moveStep(STEPS, 0, 3);
    expect(toEnd.map((step) => step.gate)).toEqual(["Z3", "H3", "X3"]);
    const toStart = moveStep(STEPS, 2, 0);
    expect(toStart.map((step) => step.gate)).toEqual(["H3", "X3", "Z3"]);
    const between = moveStep(STEPS, 0, 2);
    expect(between.map((step) => step.gate)).toEqual(["Z3", "X3", "H3"]);
    expect(moveStep(STEPS, 1, 1)).toBe(STEPS);
    expect(moveStep(STEPS, 1, 2)).toBe(STEPS);
    expect(moveStep(STEPS, 9, 0)).toBe(STEPS);
  });

  it("moves single-qutrit steps across wires and keeps two-qutrit steps intact", () => {
    const moved = moveStepToWire(STEPS[0], 2, 3);
    expect(moved).toEqual({ kind: "single", gate: "X3", target: 2 });
    expect(moveStepToWire(STEPS[0], 2, 2)).toBe(STEPS[0]);
    const two: QutritGateStep = { kind: "two", gate: "CSUM", control: 0, target: 2 };
    expect(moveStepToWire(two, 1, 3)).toBe(two);
  });

  it("parses step payloads and supports 3-qutrit palette drags", () => {
    expect(parseStepDragPayload(JSON.stringify({ kind: "step", index: 2 }))).toEqual({
      kind: "step",
      index: 2,
    });
    expect(parseStepDragPayload("{bad")).toBeNull();
    const payload = parseDragPayload(
      JSON.stringify({ kind: "two", gate: "CSUM", control: 1, target: 2 }),
    );
    expect(payload).not.toBeNull();
    if (!payload) return;
    expect(payloadToStep(payload, 2, 3)).toEqual({
      kind: "two",
      gate: "CSUM",
      control: 1,
      target: 2,
    });
    expect(payloadToStep(payload, 0, 3)).toEqual({
      kind: "two",
      gate: "CSUM",
      control: 1,
      target: 0,
    });
    expect(payloadToStep(payload, 0, 1)).toBeNull();
  });
});

describe("qutrit 2A circuit UX", () => {
  afterEach(() => {
    cleanup();
    window.location.hash = "";
  });

  it("deletes placed gates via the button, Delete and Backspace, but not while typing", () => {
    render(<QutritLab />);
    fireEvent.click(screen.getByTestId("qutrit-gate-X3"));
    fireEvent.click(screen.getByTestId("qutrit-gate-Z3"));
    expect(screen.getAllByTestId("qutrit-step")).toHaveLength(2);

    fireEvent.click(screen.getAllByTestId("qutrit-step")[0]);
    expect(screen.getByTestId("qutrit-remove-0").getAttribute("aria-label")).toBe("Remove step");
    fireEvent.click(screen.getByTestId("qutrit-remove-0"));
    expect(screen.getAllByTestId("qutrit-step")).toHaveLength(1);
    expect(screen.getByTestId("qutrit-step").textContent).toContain("Z3");

    fireEvent.click(screen.getByTestId("qutrit-step"));
    fireEvent.keyDown(window, { key: "Delete" });
    expect(screen.queryAllByTestId("qutrit-step")).toHaveLength(0);

    fireEvent.click(screen.getByTestId("qutrit-gate-X3"));
    fireEvent.click(screen.getByTestId("qutrit-step"));
    const input = screen.getByTestId("qutrit-noise-p");
    input.focus();
    fireEvent.keyDown(input, { key: "Backspace" });
    expect(screen.getAllByTestId("qutrit-step")).toHaveLength(1);
    input.blur();
    fireEvent.keyDown(window, { key: "Backspace" });
    expect(screen.queryAllByTestId("qutrit-step")).toHaveLength(0);
  });

  it("always offers the 1 | 2 | 3 mode switcher and enables three-qutrit controls", () => {
    render(<QutritLab />);
    const group = screen.getByRole("group", { name: "Qutrit count" });
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: /three qutrits/i }));
    expect(
      screen.getByRole("button", { name: /three qutrits/i }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getByTestId("qutrit-wire-initial-0")).toBeTruthy();
    expect(screen.getByTestId("qutrit-wire-initial-1")).toBeTruthy();
    expect(screen.getByTestId("qutrit-wire-initial-2")).toBeTruthy();
    expect(screen.getByTestId("qutrit-two-control")).toBeTruthy();
    expect(screen.getByTestId("qutrit-two-target")).toBeTruthy();

    fireEvent.change(screen.getByTestId("qutrit-two-control"), { target: { value: "0" } });
    fireEvent.change(screen.getByTestId("qutrit-two-target"), { target: { value: "2" } });
    fireEvent.click(screen.getByTestId("qutrit-gate-CSUM"));
    expect(screen.getByTestId("qutrit-step").textContent).toContain("CSUM q0→q2");
    expect(screen.getByTestId("qutrit-connector-0-2")).toBeTruthy();
  });

  it("shows 3Q presets and loads a mode-3 circuit with connectors", () => {
    render(<QutritLab />);
    expect(screen.getByTestId("qutrit-group-3q").textContent).toBe("3Q");
    fireEvent.click(screen.getByTestId("qutrit-preset-ghz3"));
    expect(screen.getAllByTestId("qutrit-step")).toHaveLength(3);
    expect(
      screen.getByRole("button", { name: /three qutrits/i }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getAllByTestId("qutrit-connector-0-1")).toHaveLength(1);
    expect(screen.getAllByTestId("qutrit-connector-1-2")).toHaveLength(1);
    expect(screen.getByText("q₂")).toBeTruthy();

    fireEvent.click(screen.getByTestId("qutrit-preset-sum-chain-3"));
    expect(screen.getAllByTestId("qutrit-step")).toHaveLength(4);
    expect(screen.getByTestId("qutrit-connector-0-2")).toBeTruthy();
  });

  it("persists per-wire initial state into the share URL and keeps the mode prefix", async () => {
    render(<QutritLab />);
    fireEvent.click(screen.getByRole("button", { name: "2-Qutrit" }));
    fireEvent.change(screen.getByTestId("qutrit-wire-initial-0"), { target: { value: "+" } });
    fireEvent.change(screen.getByTestId("qutrit-wire-initial-1"), { target: { value: "w" } });
    fireEvent.click(screen.getByRole("button", { name: /three qutrits/i }));
    expect((screen.getByTestId("qutrit-wire-initial-0") as HTMLSelectElement).value).toBe("+");
    expect((screen.getByTestId("qutrit-wire-initial-1") as HTMLSelectElement).value).toBe("w");
    expect((screen.getByTestId("qutrit-wire-initial-2") as HTMLSelectElement).value).toBe("0");

    fireEvent.click(screen.getByTestId("qutrit-share"));
    const input = await waitFor(
      () => screen.getByTestId("qutrit-share-url") as HTMLInputElement,
    );
    const fragment = readShareFragment(new URL(input.value).hash);
    expect(fragment).not.toBeNull();
    const decoded = decodeSharePayload(fragment ?? "", {
      lab: "qutrit",
      schema: QutritCircuitDocumentSchema,
    });
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.data.mode).toBe(3);
      expect(decoded.data.initialQutrits).toEqual(["+", "w", "0"]);
    }

    fireEvent.click(screen.getByRole("button", { name: "2-Qutrit" }));
    expect((screen.getByTestId("qutrit-wire-initial-0") as HTMLSelectElement).value).toBe("+");
    expect((screen.getByTestId("qutrit-wire-initial-1") as HTMLSelectElement).value).toBe("w");
    expect(screen.queryByTestId("qutrit-wire-initial-2")).toBeNull();
  });

  it("shows accessible tooltips on palette focus and placed-gate focus", () => {
    render(<QutritLab />);
    const gateButton = screen.getByTestId("qutrit-gate-H3");
    fireEvent.focus(gateButton);
    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.textContent).toContain(getQutritGateDoc("H3").shortTooltip.en);
    expect(tooltip.textContent).toContain(getQutritGateDoc("H3").name.en);
    expect(gateButton.getAttribute("aria-describedby")).toBe(tooltip.id);
    fireEvent.blur(gateButton);
    expect(screen.queryByRole("tooltip")).toBeNull();

    fireEvent.click(gateButton);
    const step = screen.getByTestId("qutrit-step");
    fireEvent.focus(step);
    const placedTip = screen.getByRole("tooltip");
    expect(placedTip.textContent).toContain(getQutritGateDoc("H3").shortTooltip.en);
    expect(step.getAttribute("aria-describedby")).toBe(placedTip.id);
    fireEvent.blur(step);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
