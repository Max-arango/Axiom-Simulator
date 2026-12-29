import { describe, it, expect } from "vitest";
import {
  parseCircuitDocument,
  serializeCircuit,
  type QutritCircuitDocument,
  serializeResearch,
  MAX_QUTRIT_CIRCUIT_STEPS,
  MAX_QUTRIT_IMPORT_BYTES,
  QutritCircuitDocumentSchema,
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

describe("qutrit import limits (QA P2)", () => {
  const doc = (steps: number): QutritCircuitDocument => ({
    schemaVersion: 1,
    name: "Big",
    initial: 0,
    steps: Array.from({ length: steps }, () => ({ kind: "single" as const, gate: "H3" as const, target: 0 as const })),
  });

  it("accepts exactly the step cap and rejects one more", () => {
    const ok = parseCircuitDocument(JSON.stringify(doc(MAX_QUTRIT_CIRCUIT_STEPS)));
    expect(ok.ok).toBe(true);
    const bad = parseCircuitDocument(JSON.stringify(doc(MAX_QUTRIT_CIRCUIT_STEPS + 1)));
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.code).toBe("too-many-steps");
      expect(bad.error).toContain(String(MAX_QUTRIT_CIRCUIT_STEPS));
    }
  });

  it("rejects oversized step lists in share links through the same schema", () => {
    const res = QutritCircuitDocumentSchema.safeParse(doc(20000));
    expect(res.success).toBe(false);
    if (!res.success) expect(res.error.message).toContain("maximum");
  });

  it("reports invalid JSON with a stable code instead of the raw parser message", () => {
    const res = parseCircuitDocument("{ invalid json }");
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("invalid-json");
      expect(res.error).toBe("Invalid JSON");
    }
  });

  it("marks schema failures as invalid-document", () => {
    const res = parseCircuitDocument(JSON.stringify({ ...doc(1), schemaVersion: 2 }));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("invalid-document");
  });

  it("caps import files at 256 KB", () => {
    expect(MAX_QUTRIT_IMPORT_BYTES).toBe(256 * 1024);
  });
});
