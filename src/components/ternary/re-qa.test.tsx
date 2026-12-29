// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TernaryLab } from "./ternary-lab";
import { CircuitEditor, halfAdderSeed } from "./circuit/circuit-editor";
import { serializeCircuit } from "@/lib/ternary";
import { TERNARY_MODULE_STRINGS } from "./workbench/module-strings";

function encodeShare(data: unknown): string {
  const json = JSON.stringify({ v: 1, lab: "ternary", data });
  return "#s=v1b." + Buffer.from(json, "utf8").toString("base64url");
}

const notCircuit = {
  system: "balanced",
  inputs: { n1: 1 },
  nodes: [
    { id: "n1", kind: "input", label: "A" },
    { id: "g1", kind: "gate", gate: "NOT" },
    { id: "o1", kind: "output", label: "Y" },
  ],
  edges: [
    { from: "n1", to: "g1", port: 0 },
    { from: "g1", to: "o1", port: 0 },
  ],
};

async function changeHash(hash: string) {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

describe("ternary re-QA fixes", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    window.location.hash = "";
  });

  it("loads a same-tab share link on hashchange and keeps the circuit on an invalid link", async () => {
    window.location.hash = "";
    render(<TernaryLab />);
    expect(screen.queryByTestId("ternary-share-notice")).toBeNull();
    await changeHash(encodeShare({ version: 1, circuit: notCircuit }));
    const notice = await screen.findByTestId("ternary-share-notice");
    expect(notice.getAttribute("data-status")).toBe("ok");
    expect(screen.getByTestId("ternary-node-g1")).toBeTruthy();
    expect(screen.queryByTestId("ternary-node-n5")).toBeNull();

    await changeHash("#s=v1b.@@@");
    expect(screen.getByTestId("ternary-share-notice").getAttribute("data-status")).toBe("error");
    expect(screen.getByTestId("ternary-node-g1")).toBeTruthy();
  });

  it("asks for confirmation before resetting an edited circuit", () => {
    render(<CircuitEditor system="balanced" />);
    fireEvent.click(screen.getByTestId("ternary-reset-circuit"));
    expect(screen.queryByTestId("ternary-reset-confirm")).toBeNull();

    fireEvent.click(screen.getByTestId("ternary-input-trit-n1"));
    fireEvent.click(screen.getByTestId("ternary-reset-circuit"));
    expect(screen.getByTestId("ternary-reset-confirm")).toBeTruthy();
    fireEvent.click(screen.getByTestId("ternary-reset-confirm-no"));
    expect(screen.queryByTestId("ternary-reset-confirm")).toBeNull();
    fireEvent.click(screen.getByTestId("ternary-reset-circuit"));
    fireEvent.click(screen.getByTestId("ternary-reset-confirm-yes"));
    expect(screen.queryByTestId("ternary-reset-confirm")).toBeNull();
  });

  it("uses distinct scroll labels and singular trit counts", () => {
    expect(TERNARY_MODULE_STRINGS.en.nav.scrollLeft).toBe("Scroll modules left");
    expect(TERNARY_MODULE_STRINGS.es.nav.scrollRight).toBe("Desplazar módulos a la derecha");
    expect(TERNARY_MODULE_STRINGS.en.research.trits(1)).toBe("1 trit");
    expect(TERNARY_MODULE_STRINGS.es.research.trits(1)).toBe("1 trit");
    expect(TERNARY_MODULE_STRINGS.en.research.trits(3)).toBe("3 trits");
    expect(halfAdderSeed("balanced").nodes.length).toBeGreaterThan(0);
  });
});
