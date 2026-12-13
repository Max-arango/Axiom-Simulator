import { describe, it, expect } from "vitest";
import { parseCircuitDocument, serializeCircuit, type QutritCircuitDocument } from "./serialization";

describe("serialization", () => {
  const validDoc: QutritCircuitDocument = {
    schemaVersion: 1,
    name: "Test Circuit",
    initial: 1,
    steps: [
      { kind: "single", gate: "H3", target: 0 },
      { kind: "two", gate: "CSUM", control: 0, target: 1 }
    ],
    createdAt: "2023-01-01T00:00:00Z"
  };

  it("round-trips valid document", () => {
    const json = serializeCircuit(validDoc);
    const result = parseCircuitDocument(json);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document).toEqual(validDoc);
    }
  });

  it("rejects invalid JSON", () => {
    const result = parseCircuitDocument("not json");
    expect(result.ok).toBe(false);
  });

  it("rejects wrong schemaVersion", () => {
    const invalid = { ...validDoc, schemaVersion: 2 };
    const result = parseCircuitDocument(JSON.stringify(invalid));
    expect(result.ok).toBe(false);
  });

  it("rejects unknown gates", () => {
    const invalid = {
      ...validDoc,
      steps: [{ kind: "single", gate: "UNKNOWN", target: 0 }]
    };
    const result = parseCircuitDocument(JSON.stringify(invalid));
    expect(result.ok).toBe(false);
  });
});
