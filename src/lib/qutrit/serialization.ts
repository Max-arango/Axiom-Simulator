import type { SafeParseResult, SafeParseSchema } from "../share-url";
import type { NumQutrits, QutritIndex, QutritInitialState } from "./state.ts";

const SINGLE_GATE_NAMES = new Set<string>([
  "I3",
  "X3",
  "X3_DAG",
  "Z3",
  "Z3_DAG",
  "H3",
  "H3_DAG",
  "SWAP01",
  "SWAP12",
  "SWAP02",
  "R01",
  "R12",
  "R02",
  "P1",
  "P2",
]);

const TWO_QUTRIT_GATE_NAMES = new Set<string>([
  "CSUM",
  "CSUM_DAG",
  "CZ3",
  "SWAP3",
]);

const NOISE_CHANNELS = new Set<string>([
  "none",
  "depolarizing",
  "dephasing",
  "amplitude-damping",
]);

const INITIAL_QUTRIT_STATES = new Set<string>([
  "0",
  "1",
  "2",
  "+",
  "w",
  "w2",
  "0+1",
]);

/**
 * Hard cap on circuit steps accepted from untrusted input (JSON import, saved
 * circuits and share links). Rendering and simulation stay responsive well past
 * this size; the cap bounds worst-case memory for hostile documents.
 */
export const MAX_QUTRIT_CIRCUIT_STEPS = 512;

/** Maximum size (bytes) of a circuit JSON file accepted by the import button. */
export const MAX_QUTRIT_IMPORT_BYTES = 256 * 1024;

const ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

type SingleGateName =
  | "I3"
  | "X3"
  | "X3_DAG"
  | "Z3"
  | "Z3_DAG"
  | "H3"
  | "H3_DAG"
  | "SWAP01"
  | "SWAP12"
  | "SWAP02"
  | "R01"
  | "R12"
  | "R02"
  | "P1"
  | "P2";

type TwoQutritGateName = "CSUM" | "CSUM_DAG" | "CZ3" | "SWAP3";

type QutritStep =
  | {
      kind: "single";
      gate: SingleGateName;
      target: QutritIndex;
      theta?: number;
      phi?: number;
    }
  | {
      kind: "two";
      gate: TwoQutritGateName;
      control: QutritIndex;
      target: QutritIndex;
    };

type NoiseChannel =
  | "none"
  | "depolarizing"
  | "dephasing"
  | "amplitude-damping";

export interface QutritCircuitDocument {
  schemaVersion: 1;
  name: string;
  initial: 0 | 1 | 2;
  /** Optional per-qutrit initial states; length must match the effective mode. */
  initialQutrits?: QutritInitialState[];
  /** Optional qutrit count; older documents without it are inferred from their steps. */
  mode?: NumQutrits;
  steps: QutritStep[];
  noise?: {
    channel: NoiseChannel;
    p: number;
  };
  createdAt?: string;
}

export interface ResearchExperimentDocument {
  kind: "qutrit-research";
  schemaVersion: 1;
  circuit: QutritCircuitDocument;
  channel: NoiseChannel;
  sweepParams: {
    pMin: number;
    pMax: number;
    points: number;
    shots: number;
    seed: number;
  };
  results: {
    points: {
      p: number;
      fidelity: number;
      purity: number;
      counts: number[];
    }[];
    digest: string;
  };
  digest: string;
  createdAt?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function isProb(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0 && value <= 1;
}

function isIsoDatetime(value: unknown): value is string {
  return typeof value === "string" && ISO_DATETIME_RE.test(value) && !Number.isNaN(Date.parse(value));
}

function fail<T>(message: string): SafeParseResult<T> {
  return { success: false, error: { message } };
}

export const NoiseChannelSchema: SafeParseSchema<NoiseChannel> = {
  safeParse(input: unknown): SafeParseResult<NoiseChannel> {
    if (typeof input === "string" && NOISE_CHANNELS.has(input)) {
      return { success: true, data: input as NoiseChannel };
    }
    return fail("Invalid noise channel");
  },
};

function parseStep(input: unknown): SafeParseResult<QutritStep> {
  if (!isRecord(input)) return fail("Step must be an object");
  if (input.kind === "single") {
    if (typeof input.gate !== "string" || !SINGLE_GATE_NAMES.has(input.gate)) {
      return fail("Invalid single-qutrit gate");
    }
    if (input.target !== 0 && input.target !== 1 && input.target !== 2) {
      return fail("Step target must be 0, 1, or 2");
    }
    if (input.theta !== undefined && !isFiniteNumber(input.theta)) {
      return fail("Step theta must be a number");
    }
    if (input.phi !== undefined && !isFiniteNumber(input.phi)) {
      return fail("Step phi must be a number");
    }
    const step: QutritStep = {
      kind: "single",
      gate: input.gate as SingleGateName,
      target: input.target,
    };
    if (input.theta !== undefined) step.theta = input.theta;
    if (input.phi !== undefined) step.phi = input.phi;
    return { success: true, data: step };
  }
  if (input.kind === "two") {
    if (typeof input.gate !== "string" || !TWO_QUTRIT_GATE_NAMES.has(input.gate)) {
      return fail("Invalid two-qutrit gate");
    }
    if (input.control !== 0 && input.control !== 1 && input.control !== 2) {
      return fail("Step control must be 0, 1, or 2");
    }
    if (input.target !== 0 && input.target !== 1 && input.target !== 2) {
      return fail("Step target must be 0, 1, or 2");
    }
    return {
      success: true,
      data: {
        kind: "two",
        gate: input.gate as TwoQutritGateName,
        control: input.control,
        target: input.target,
      },
    };
  }
  return fail("Step kind must be 'single' or 'two'");
}

export const QutritCircuitDocumentSchema: SafeParseSchema<QutritCircuitDocument> = {
  safeParse(input: unknown): SafeParseResult<QutritCircuitDocument> {
    if (!isRecord(input)) return fail("Circuit document must be an object");
    if (input.schemaVersion !== 1) return fail("schemaVersion must be 1");
    if (typeof input.name !== "string") return fail("name must be a string");
    if (input.initial !== 0 && input.initial !== 1 && input.initial !== 2) {
      return fail("initial must be 0, 1, or 2");
    }
    if (
      input.mode !== undefined &&
      input.mode !== 1 &&
      input.mode !== 2 &&
      input.mode !== 3
    ) {
      return fail("mode must be 1, 2, or 3");
    }
    if (!Array.isArray(input.steps)) return fail("steps must be an array");
    if (input.steps.length > MAX_QUTRIT_CIRCUIT_STEPS) {
      return fail(
        `steps has ${input.steps.length} entries; maximum is ${MAX_QUTRIT_CIRCUIT_STEPS}`,
      );
    }
    const steps: QutritStep[] = [];
    for (let i = 0; i < input.steps.length; i++) {
      const stepRes = parseStep(input.steps[i]);
      if (!stepRes.success) return fail(`steps[${i}]: ${stepRes.error.message}`);
      steps.push(stepRes.data);
    }

    let effectiveMode: NumQutrits;
    if (input.mode === 1 || input.mode === 2 || input.mode === 3) {
      effectiveMode = input.mode;
    } else {
      let inferred: NumQutrits = 1;
      for (const step of steps) {
        if (step.kind === "single") {
          if (step.target === 2) inferred = 3;
          else if (step.target === 1 && inferred < 2) inferred = 2;
        } else {
          if (step.control === 2 || step.target === 2) inferred = 3;
          else if (inferred < 2) inferred = 2;
        }
      }
      effectiveMode = inferred;
    }

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (step.kind === "single") {
        if (step.target >= effectiveMode) {
          return fail(
            `steps[${i}]: target ${step.target} out of range for ${effectiveMode} qutrit(s)`,
          );
        }
      } else {
        if (step.control >= effectiveMode || step.target >= effectiveMode) {
          return fail(
            `steps[${i}]: control/target out of range for ${effectiveMode} qutrit(s)`,
          );
        }
        if (step.control === step.target) {
          return fail(`steps[${i}]: control and target must be distinct`);
        }
      }
    }

    let initialQutrits: QutritInitialState[] | undefined;
    if (input.initialQutrits !== undefined) {
      if (!Array.isArray(input.initialQutrits)) {
        return fail("initialQutrits must be an array");
      }
      const parsed: QutritInitialState[] = [];
      for (let i = 0; i < input.initialQutrits.length; i++) {
        const value = input.initialQutrits[i];
        if (typeof value !== "string" || !INITIAL_QUTRIT_STATES.has(value)) {
          return fail(`initialQutrits[${i}] is invalid`);
        }
        parsed.push(value as QutritInitialState);
      }
      if (parsed.length !== effectiveMode) {
        return fail(
          `initialQutrits must have length ${effectiveMode}, got ${parsed.length}`,
        );
      }
      initialQutrits = parsed;
    }

    let noise: QutritCircuitDocument["noise"];
    if (input.noise !== undefined) {
      if (!isRecord(input.noise)) return fail("noise must be an object");
      const chRes = NoiseChannelSchema.safeParse(input.noise.channel);
      if (!chRes.success) return fail("noise.channel is invalid");
      if (!isProb(input.noise.p)) return fail("noise.p must be in [0, 1]");
      noise = { channel: chRes.data, p: input.noise.p };
    }

    if (input.createdAt !== undefined && !isIsoDatetime(input.createdAt)) {
      return fail("createdAt must be an ISO-8601 datetime string");
    }

    const doc: QutritCircuitDocument = {
      schemaVersion: 1,
      name: input.name,
      initial: input.initial,
      steps,
    };
    if (initialQutrits !== undefined) doc.initialQutrits = initialQutrits;
    if (input.mode !== undefined) doc.mode = input.mode as NumQutrits;
    if (noise !== undefined) doc.noise = noise;
    if (input.createdAt !== undefined) doc.createdAt = input.createdAt;
    return { success: true, data: doc };
  },
};

export const ResearchExperimentDocumentSchema: SafeParseSchema<ResearchExperimentDocument> = {
  safeParse(input: unknown): SafeParseResult<ResearchExperimentDocument> {
    if (!isRecord(input)) return fail("Research document must be an object");
    if (input.kind !== "qutrit-research") return fail("kind must be 'qutrit-research'");
    if (input.schemaVersion !== 1) return fail("schemaVersion must be 1");

    const circuitRes = QutritCircuitDocumentSchema.safeParse(input.circuit);
    if (!circuitRes.success) return fail(`circuit: ${circuitRes.error.message}`);

    const channelRes = NoiseChannelSchema.safeParse(input.channel);
    if (!channelRes.success) return fail("channel is invalid");

    if (!isRecord(input.sweepParams)) return fail("sweepParams must be an object");
    const sp = input.sweepParams;
    if (!isProb(sp.pMin) || !isProb(sp.pMax)) return fail("sweepParams pMin/pMax must be in [0, 1]");
    if (!isInt(sp.points) || sp.points < 2 || sp.points > 101) {
      return fail("sweepParams.points must be an integer in [2, 101]");
    }
    if (!isInt(sp.shots) || sp.shots < 0) return fail("sweepParams.shots must be an integer >= 0");
    if (!isInt(sp.seed)) return fail("sweepParams.seed must be an integer");

    if (!isRecord(input.results)) return fail("results must be an object");
    if (!Array.isArray(input.results.points)) return fail("results.points must be an array");
    if (typeof input.results.digest !== "string") return fail("results.digest must be a string");

    const points: ResearchExperimentDocument["results"]["points"] = [];
    for (let i = 0; i < input.results.points.length; i++) {
      const pt = input.results.points[i];
      if (!isRecord(pt)) return fail(`results.points[${i}] must be an object`);
      if (!isFiniteNumber(pt.p) || !isFiniteNumber(pt.fidelity) || !isFiniteNumber(pt.purity)) {
        return fail(`results.points[${i}] must have numeric p, fidelity, purity`);
      }
      if (!Array.isArray(pt.counts) || !pt.counts.every(isFiniteNumber)) {
        return fail(`results.points[${i}].counts must be a number array`);
      }
      points.push({
        p: pt.p,
        fidelity: pt.fidelity,
        purity: pt.purity,
        counts: pt.counts,
      });
    }

    if (typeof input.digest !== "string") return fail("digest must be a string");
    if (input.createdAt !== undefined && !isIsoDatetime(input.createdAt)) {
      return fail("createdAt must be an ISO-8601 datetime string");
    }

    const doc: ResearchExperimentDocument = {
      kind: "qutrit-research",
      schemaVersion: 1,
      circuit: circuitRes.data,
      channel: channelRes.data,
      sweepParams: {
        pMin: sp.pMin,
        pMax: sp.pMax,
        points: sp.points,
        shots: sp.shots,
        seed: sp.seed,
      },
      results: {
        points,
        digest: input.results.digest,
      },
      digest: input.digest,
    };
    if (input.createdAt !== undefined) doc.createdAt = input.createdAt;
    return { success: true, data: doc };
  },
};

export function serializeCircuit(doc: QutritCircuitDocument): string {
  return JSON.stringify(doc, null, 2);
}

export type CircuitParseErrorCode = "invalid-json" | "too-many-steps" | "invalid-document";

export type ParseResult =
  | { ok: true; document: QutritCircuitDocument }
  | { ok: false; error: string; code: CircuitParseErrorCode };

export function parseCircuitDocument(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    // Never surface the engine's raw JSON.parse message to users.
    return { ok: false, error: "Invalid JSON", code: "invalid-json" };
  }
  const result = QutritCircuitDocumentSchema.safeParse(raw);
  if (!result.success) {
    const tooMany =
      isRecord(raw) &&
      Array.isArray(raw.steps) &&
      raw.steps.length > MAX_QUTRIT_CIRCUIT_STEPS;
    return {
      ok: false,
      error: result.error.message,
      code: tooMany ? "too-many-steps" : "invalid-document",
    };
  }
  return { ok: true, document: result.data };
}

export function serializeResearch(doc: ResearchExperimentDocument): string {
  return JSON.stringify(doc, null, 2);
}

export type ParseResearchResult =
  | { ok: true; document: ResearchExperimentDocument }
  | { ok: false; error: string };

export function parseResearchDocument(text: string): ParseResearchResult {
  try {
    const raw = JSON.parse(text);
    const result = ResearchExperimentDocumentSchema.safeParse(raw);
    if (!result.success) {
      return { ok: false, error: result.error.message };
    }
    return { ok: true, document: result.data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid JSON" };
  }
}
