// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { buildShareUrl } from "@/lib/share-url";
import CpuLab from "./cpu-lab";

describe("CpuLab share links", () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
    window.location.hash = "";
  });

  it("loads a valid shared program on mount and shows notice", async () => {
    const built = buildShareUrl({
      baseUrl: "/cpu",
      lab: "cpu",
      data: { schemaVersion: 1, name: "Shared", source: "LDI R0, 7\nHALT\n" },
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const hash = built.url.slice(built.url.indexOf("#")); window.location.hash = hash;

    render(<CpuLab />);

    await waitFor(() => {
      expect((screen.getByTestId("cpu-source-editor") as HTMLTextAreaElement).value).toContain("LDI R0, 7");
    });
    expect(screen.getByTestId("cpu-share-notice").textContent).toContain("Shared program loaded");

    fireEvent.click(screen.getByTestId("cpu-run-btn"));
    expect(screen.getByTestId("cpu-status-badge").textContent).toContain("HALTED");
    expect(screen.getByTestId("cpu-reg-R0").textContent).toContain("7");
  });

  it("keeps current program and shows readable error for invalid share hash", async () => {
    window.location.hash = "#s=v1b.not-valid-base64!!!";
    render(<CpuLab />);

    const editor = screen.getByTestId("cpu-source-editor") as HTMLTextAreaElement;
    expect(editor.value).toContain("Fibonacci"); // default preset remains
    expect(screen.getByTestId("cpu-share-notice").textContent).toMatch(/unreadable/i);
  });

  it("copies share link for current source", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<CpuLab />);
    fireEvent.click(screen.getByTestId("cpu-share"));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalled();
    });
    const url = String(writeText.mock.calls[0][0]);
    expect(url).toContain("/cpu#s=v1b.");
    expect(screen.getByTestId("cpu-share-status").textContent).toMatch(/copied/i);
  });
});
