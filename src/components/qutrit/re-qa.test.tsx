// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QutritCircuitDocumentSchema, type QutritCircuitDocument } from "@/lib/qutrit";
import { buildShareUrl } from "@/lib/share-url";
import { QutritLab } from "./qutrit-lab";

function shareHash(doc: QutritCircuitDocument): string {
  const res = buildShareUrl({
    baseUrl: "http://localhost/qutrit",
    lab: "qutrit",
    data: doc,
    schema: QutritCircuitDocumentSchema,
  });
  if (!res.ok) throw new Error("share url build failed");
  return new URL(res.url).hash;
}

const threeQ: QutritCircuitDocument = {
  schemaVersion: 1,
  name: "Three qutrit",
  initial: 0,
  mode: 3,
  initialQutrits: ["1", "0", "2"],
  steps: [
    { kind: "single", gate: "X3", target: 2 },
    { kind: "single", gate: "I3", target: 0 },
  ],
};

async function changeHash(hash: string) {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

describe("Qutrit re-QA fixes", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    window.location.hash = "";
  });

  it("keeps the shared circuit when a same-tab #s= link is invalid", async () => {
    window.location.hash = shareHash(threeQ);
    render(<QutritLab />);
    expect(screen.getAllByTestId("qutrit-step")).toHaveLength(2);
    await changeHash("#s=v1b.@@@");
    await waitFor(() =>
      expect(screen.getByTestId("qutrit-share-notice").getAttribute("data-status")).toBe("error"),
    );
    expect(screen.getAllByTestId("qutrit-step")).toHaveLength(2);
    expect(screen.getAllByText("3-Qutrit").length).toBeGreaterThan(0);
  });

  it("shows the rejection notice with the default circuit on an invalid initial hash", () => {
    window.location.hash = "#s=v1b.@@@";
    render(<QutritLab />);
    expect(screen.getByTestId("qutrit-share-notice").getAttribute("data-status")).toBe("error");
    expect(screen.queryAllByTestId("qutrit-step")).toHaveLength(0);
  });

  it("translates the error for a saved circuit over the step limit", async () => {
    const steps = Array.from({ length: 513 }, () => ({ kind: "single", gate: "H3", target: 0 }));
    window.localStorage.setItem(
      "axiom.qutrit.big",
      JSON.stringify({ schemaVersion: 1, name: "big", initial: 0, steps }),
    );
    render(<QutritLab />);
    fireEvent.click(screen.getByTestId("qutrit-lang-toggle"));
    const load = await screen.findByTestId("qutrit-load-big").catch(() => null);
    if (load) fireEvent.click(load);
    else {
      const button = screen.getAllByRole("button").find((b) => b.textContent?.trim() === "big");
      expect(button).toBeTruthy();
      if (button) fireEvent.click(button);
    }
    const error = await screen.findByTestId("qutrit-error");
    expect(error.textContent).toContain("513 pasos");
    expect(error.textContent).toContain("Se conservó el circuito actual.");
    expect(error.textContent).not.toContain("entries");
  });
});
