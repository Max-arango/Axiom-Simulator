// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import CpuLab from "./cpu-lab";
import { cpuAssemblerMessage, cpuPresetText, cpuText } from "./cpu-i18n";
import { cpuSchemaDetail } from "./editor-panel";
import { CPU_PRESETS } from "@/lib/cpu";

const editor = () => screen.getByTestId("cpu-source-editor") as HTMLTextAreaElement;
const status = () => screen.getByTestId("cpu-assembly-status");

describe("CPU P2 lab behaviour", () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("blocks Run/Step/Play after editing until the source is assembled again", () => {
    render(<CpuLab />);
    fireEvent.change(editor(), { target: { value: "LDI R0, 7\nHALT" } });
    expect(status().getAttribute("data-sync")).toBe("modified");
    expect(status().textContent).toContain("Modified");
    expect((screen.getByTestId("cpu-run-btn") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId("cpu-step-btn") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId("cpu-play-btn") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId("cpu-run-btn"));
    expect(screen.getByTestId("cpu-cycle-count").textContent).toBe("0");
    fireEvent.click(screen.getByTestId("cpu-assemble-btn"));
    expect(status().getAttribute("data-sync")).toBe("ready");
    fireEvent.click(screen.getByTestId("cpu-run-btn"));
    expect(screen.getByTestId("cpu-reg-R0").textContent).toContain("7");
  });

  it("blocks execution after a failed assemble and reports an empty program", () => {
    render(<CpuLab />);
    fireEvent.change(editor(), { target: { value: "   " } });
    fireEvent.click(screen.getByTestId("cpu-assemble-btn"));
    expect(status().getAttribute("data-sync")).toBe("error");
    expect(screen.getByTestId("cpu-assembly-errors").textContent).toMatch(/empty/);
    expect((screen.getByTestId("cpu-run-btn") as HTMLButtonElement).disabled).toBe(true);
  });

  it("assembles with Ctrl+Enter while focus is inside the editor", () => {
    render(<CpuLab />);
    fireEvent.change(editor(), { target: { value: "LDI R0, 9\nHALT" } });
    editor().focus();
    fireEvent.keyDown(editor(), { key: "Enter", ctrlKey: true });
    expect(status().getAttribute("data-sync")).toBe("ready");
    // Single-key shortcuts stay ignored while typing.
    fireEvent.keyDown(editor(), { key: "s" });
    expect(screen.getByTestId("cpu-cycle-count").textContent).toBe("0");
  });

  it("stops playback with MAX_CYCLES at the cycle limit", async () => {
    render(<CpuLab />);
    fireEvent.change(editor(), { target: { value: "loop: JMP loop" } });
    fireEvent.click(screen.getByTestId("cpu-assemble-btn"));
    fireEvent.change(screen.getByTestId("cpu-max-cycles-input"), { target: { value: "5" } });
    const speed = screen.getByLabelText("Playback speed");
    fireEvent.change(speed, { target: { value: "30" } });
    fireEvent.click(screen.getByTestId("cpu-play-btn"));
    await waitFor(
      () => {
        expect(screen.getByTestId("cpu-status-badge").textContent).toContain("MAX_CYCLES");
      },
      { timeout: 5000 },
    );
    expect(screen.getByTestId("cpu-cycle-count").textContent).toBe("5");
  });

  it("rejects an oversized import file and leaves the editor unchanged", async () => {
    render(<CpuLab />);
    const before = editor().value;
    const input = screen.getByTestId("cpu-import-input") as HTMLInputElement;
    const big = new File([JSON.stringify({ schemaVersion: 1, name: "big", source: "NOP\n".repeat(300000) })], "big.json", {
      type: "application/json",
    });
    expect(big.size).toBeGreaterThan(64 * 1024);
    fireEvent.change(input, { target: { files: [big] } });
    await waitFor(() => {
      expect(screen.getByTestId("cpu-error").textContent).toContain("too large");
    });
    expect(editor().value).toBe(before);
  });

  it("has Spanish strings for presets, editor heading and assembler errors", () => {
    for (const preset of CPU_PRESETS) {
      expect(cpuPresetText("es", preset).name).not.toBe(preset.name);
    }
    expect(cpuText("es").editorHeading).toContain("ensamblador");
    expect(cpuAssemblerMessage("es", "Unknown mnemonic: FOO")).toBe("Mnemónico desconocido: FOO");
    expect(cpuAssemblerMessage("es", "LDI requires 2 operands (register, imm4)")).toContain("requiere 2 operandos");
    expect(cpuAssemblerMessage("en", "Unknown mnemonic: FOO")).toBe("Unknown mnemonic: FOO");
  });

  it("disables Play once the CPU is HALTED and keeps it showing Play", () => {
    render(<CpuLab />);
    fireEvent.change(editor(), { target: { value: "LDI R0, 7\nHALT" } });
    fireEvent.click(screen.getByTestId("cpu-assemble-btn"));
    fireEvent.click(screen.getByTestId("cpu-run-btn"));
    expect(screen.getByTestId("cpu-status-badge").textContent).toContain("HALTED");
    const play = screen.getByTestId("cpu-play-btn") as HTMLButtonElement;
    expect(play.disabled).toBe(true);
    fireEvent.click(play);
    expect(play.textContent).toContain("Play");
    fireEvent.keyDown(window, { code: "Space", key: " " });
    expect(play.textContent).toContain("Play");
    fireEvent.click(screen.getByTestId("cpu-reset-btn"));
    expect((screen.getByTestId("cpu-play-btn") as HTMLButtonElement).disabled).toBe(false);
  });

  it("lets the import error banner be dismissed and clears it on edit, preset, assemble and reset", async () => {
    const bad = () =>
      new File([JSON.stringify({ schemaVersion: 2, name: "x", source: "HALT" })], "bad.json", {
        type: "application/json",
      });
    const importBad = async () => {
      fireEvent.change(screen.getByTestId("cpu-import-input"), { target: { files: [bad()] } });
      await waitFor(() => expect(screen.getByTestId("cpu-error")).toBeTruthy());
    };
    render(<CpuLab />);
    await importBad();
    expect(screen.getByTestId("cpu-error").textContent).toContain("schemaVersion must be 1");
    fireEvent.click(screen.getByTestId("cpu-error-dismiss"));
    expect(screen.queryByTestId("cpu-error")).toBeNull();

    await importBad();
    fireEvent.change(editor(), { target: { value: "NOP\nHALT" } });
    expect(screen.queryByTestId("cpu-error")).toBeNull();

    await importBad();
    fireEvent.click(screen.getByTestId("cpu-assemble-btn"));
    expect(screen.queryByTestId("cpu-error")).toBeNull();

    await importBad();
    fireEvent.click(screen.getByTestId("cpu-reset-btn"));
    expect(screen.queryByTestId("cpu-error")).toBeNull();

    await importBad();
    fireEvent.click(screen.getByTestId("cpu-preset-fibonacci"));
    expect(screen.queryByTestId("cpu-error")).toBeNull();
  });

  it("translates schema validation details into Spanish", async () => {
    render(<CpuLab />);
    fireEvent.click(screen.getByTestId("cpu-lang-toggle"));
    const input = screen.getByTestId("cpu-import-input");
    fireEvent.change(input, {
      target: {
        files: [
          new File([JSON.stringify({ schemaVersion: 2, name: "x", source: "HALT" })], "bad.json", {
            type: "application/json",
          }),
        ],
      },
    });
    await waitFor(() => expect(screen.getByTestId("cpu-error")).toBeTruthy());
    const text = screen.getByTestId("cpu-error").textContent ?? "";
    expect(text).toContain("schemaVersion debe ser 1");
    expect(text).not.toContain("must be");
    expect(cpuSchemaDetail("name must be a string", "es")).toBe("name debe ser texto");
    expect(cpuSchemaDetail("name must be a string", "en")).toBe("name must be a string");
    fireEvent.click(screen.getByTestId("cpu-lang-toggle"));
    expect(screen.queryByTestId("cpu-error")).toBeNull();
  });
});
