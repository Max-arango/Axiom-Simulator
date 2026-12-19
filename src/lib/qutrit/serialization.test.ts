import { describe, it, expect } from "vitest";
import {
  parseCircuitDocument,
  serializeCircuit,
  type QutritCircuitDocument,
  serializeResearch,
  parseResearchDocument,
  type ResearchExperimentDocument,
} from "./serialization";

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

  it("handles optional noise field in circuit document", () => {
    const docWithNoise: QutritCircuitDocument = {
      ...validDoc,
      noise: { channel: "depolarizing", p: 0.1 }
    };
    const json = serializeCircuit(docWithNoise);
    const result = parseCircuitDocument(json);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.noise).toEqual(docWithNoise.noise);
    }
  });

  it("round-trips research experiment document", () => {
    const researchDoc: ResearchExperimentDocument = {
      kind: "qutrit-research",
      schemaVersion: 1,
      circuit: validDoc,
      channel: "dephasing",
      sweepParams: {
        pMin: 0,
        pMax: 0.5,
        points: 10,
        shots: 1000,
        seed: 123
      },
      results: {
        points: [
          { p: 0, fidelity: 1, purity: 1, counts: [1000, 0, 0] }
        ],
        digest: "abc"
      },
      digest: "def",
      createdAt: "2023-01-01T00:00:00Z"
    };
    const json = serializeResearch(researchDoc);
    const result = parseResearchDocument(json);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document).toEqual(researchDoc);
    }
  });
});
