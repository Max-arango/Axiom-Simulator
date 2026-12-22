// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { serializeCpuProgram } from "@/lib/cpu";
import CpuLab from "./cpu-lab";

describe("CpuLab interactive workbench", () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("renders title, presets, and pre-assembles Fibonacci on mount", () => {
    render(<CpuLab />);
    expect(screen.getByText(/Axiom-T9 Virtual CPU/)).toBeTruthy();
    expect(screen.getByTestId("cpu-preset-fibonacci")).toBeTruthy();
    expect(screen.getByTestId("cpu-preset-array-sum")).toBeTruthy();
    expect(screen.getByTestId("cpu-preset-ternary-sign-classifier")).toBeTruthy();
    expect(screen.getByTestId("cpu-preset-recursive-factorial")).toBeTruthy();
    expect(screen.getByTestId("cpu-status-badge").textContent).toContain("READY");
    expect(screen.getByTestId("cpu-cycle-count").textContent).toBe("0");
  });

  it("runs Fibonacci preset to HALT and yields F(10) = 55 in R0", () => {
    render(<CpuLab />);
    fireEvent.click(screen.getByTestId("cpu-run-btn"));
    expect(screen.getByTestId("cpu-status-badge").textContent).toContain("HALTED");
    expect(screen.getByTestId("cpu-reg-R0").textContent).toContain("55");
  });

  it("switches to ternary-sign-classifier, runs to HALT, and verifies RAM[200..202] and R0=2", () => {
    render(<CpuLab />);
    fireEvent.click(screen.getByTestId("cpu-preset-ternary-sign-classifier"));
    fireEvent.click(screen.getByTestId("cpu-run-btn"));
    expect(screen.getByTestId("cpu-status-badge").textContent).toContain("HALTED");
    expect(screen.getByTestId("cpu-reg-R0").textContent).toContain("2");
    // The RAM table is virtualized, so rows 200..202 are mounted only after jumping there.
    expect(screen.queryByTestId("ram-row-200")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "200" }));
    expect(screen.getByTestId("ram-row-200").textContent).toContain("2");
    expect(screen.getByTestId("ram-row-201").textContent).toContain("3");
    expect(screen.getByTestId("ram-row-202").textContent).toContain("2");
  });

  it("steps 1 cycle at a time and resets cleanly", () => {
    render(<CpuLab />);
    fireEvent.click(screen.getByTestId("cpu-step-btn"));
    expect(screen.getByTestId("cpu-cycle-count").textContent).toBe("1");
    expect(screen.getByTestId("cpu-status-badge").textContent).toContain("RUNNING");

    fireEvent.click(screen.getByTestId("cpu-reset-btn"));
    expect(screen.getByTestId("cpu-cycle-count").textContent).toBe("0");
    expect(screen.getByTestId("cpu-status-badge").textContent).toContain("READY");
  });

  it("displays inline assembly errors with line number and message on invalid source", () => {
    render(<CpuLab />);
    const editor = screen.getByTestId("cpu-source-editor") as HTMLTextAreaElement;
    fireEvent.change(editor, { target: { value: "LDI R0, 1\nBADOP R1, R2\nHALT" } });
    fireEvent.click(screen.getByTestId("cpu-assemble-btn"));

    const errorBox = screen.getByTestId("cpu-assembly-errors");
    expect(errorBox.textContent).toContain("Line 2:");
  });

  it("saves, loads, and deletes programs via localStorage (axiom.cpu. prefix)", () => {
    const promptSpy = vi.spyOn(window, "prompt").mockReturnValue("CustomProg");
    render(<CpuLab />);

    const editor = screen.getByTestId("cpu-source-editor") as HTMLTextAreaElement;
    fireEvent.change(editor, { target: { value: "LDI R0, 77\nHALT" } });
    fireEvent.click(screen.getByTestId("cpu-save"));

    expect(window.localStorage.getItem("axiom.cpu.CustomProg")).toContain("LDI R0, 77");
    expect(screen.getByTestId("cpu-load-CustomProg")).toBeTruthy();

    fireEvent.click(screen.getByTestId("cpu-preset-array-sum"));
    expect(editor.value).not.toContain("LDI R0, 77");

    fireEvent.click(screen.getByTestId("cpu-load-CustomProg"));
    expect(editor.value).toBe("LDI R0, 77\nHALT");

    fireEvent.click(screen.getByTestId("cpu-delete-CustomProg"));
    expect(window.localStorage.getItem("axiom.cpu.CustomProg")).toBeNull();
    promptSpy.mockRestore();
  });

  it("imports valid JSON programs and shows inline error on malformed JSON", async () => {
    render(<CpuLab />);
    const input = screen.getByTestId("cpu-import-input") as HTMLInputElement;
    const editor = screen.getByTestId("cpu-source-editor") as HTMLTextAreaElement;

    const badFile = new File(["{not-json"], "bad.json", { type: "application/json" });
    fireEvent.change(input, { target: { files: [badFile] } });
    await waitFor(() => {
      expect(screen.getByTestId("cpu-error").textContent).toContain("Invalid JSON");
    });

    const validJson = serializeCpuProgram({
      schemaVersion: 1,
      name: "ImportedProg",
      source: "LDI R0, 99\nHALT",
    });
    const goodFile = new File([validJson], "good.json", { type: "application/json" });
    fireEvent.change(input, { target: { files: [goodFile] } });
    await waitFor(() => {
      expect(editor.value).toBe("LDI R0, 99\nHALT");
    });
    expect(screen.queryByTestId("cpu-error")).toBeNull();
  });
});
