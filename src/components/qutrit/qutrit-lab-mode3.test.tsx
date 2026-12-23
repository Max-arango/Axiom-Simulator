// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QutritCircuitDocumentSchema, type QutritCircuitDocument } from "@/lib/qutrit";
import { buildShareUrl, decodeSharePayload, readShareFragment } from "@/lib/share-url";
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

describe("QutritLab mode-3 document loading", () => {
  afterEach(() => {
    cleanup();
    window.location.hash = "";
  });

  it("loads a mode-3 document with initialQutrits and renders the expected state", async () => {
    const doc: QutritCircuitDocument = {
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
    window.location.hash = shareHash(doc);
    render(<QutritLab />);

    expect(screen.getAllByText(/ℂ²⁷/).length).toBeGreaterThan(0);
    expect(screen.getAllByTestId("qutrit-step")).toHaveLength(2);
    expect(screen.getByText("q₂")).toBeTruthy();
    expect(screen.getAllByText("three qutrits").length).toBeGreaterThan(0);

    const row = screen.getByText("|100⟩").parentElement;
    expect(row?.textContent).toContain("1.000 + 0.000i");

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
      expect(decoded.data.initialQutrits).toEqual(["1", "0", "2"]);
    }
  });
});
