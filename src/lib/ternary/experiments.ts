import { addTrace, mul, sub } from "./arith";
import {
  balancedToDecimal,
  decode,
  decimalToBalanced,
  decimalToUnbalanced,
  unbalancedToBalanced,
  unbalancedToDecimal,
} from "./convert";
import { GATE_ARITY, gatesFor, isGateName, type GateName } from "./gates";
import {
  SEQUENTIAL_PRESETS,
  createSequentialRunner,
  type SequentialPresetId,
} from "./sequential";
import {
  isSystem,
  tritValues,
  type System,
  type Trit,
  type TritVector,
} from "./trit";

export const EXPERIMENT_SCHEMA_VERSION = 1 as const;
export const ENGINE_VERSION = "axiom-ternary-engine/p3.0";

export const MAX_RADIX_WIDTH = 33;
export const MAX_ARITHMETIC_WIDTH = 16;
export const MAX_SAMPLE_COUNT = 100000;
export const MAX_SEQUENTIAL_CYCLES = 100000;

export type ExperimentKind =
  | "radix-sweep"
  | "arithmetic-sweep"
  | "sequential-benchmark"
  | "gate-distribution";

export interface RadixSweepParameters {
  readonly widths: readonly number[];
}

export interface ArithmeticSweepParameters {
  readonly widths: readonly number[];
  readonly sampleCount: number;
}

export interface SequentialBenchmarkParameters {
  readonly presetId: SequentialPresetId;
  readonly cycles: number;
}

export interface GateDistributionParameters {
  readonly gates: readonly GateName[];
  readonly sampleCount: number;
}

interface ExperimentConfigBase {
  readonly schemaVersion: typeof EXPERIMENT_SCHEMA_VERSION;
  readonly id: string;
  readonly name: string;
  readonly system: System;
  readonly seed: number;
}

export interface RadixSweepConfig extends ExperimentConfigBase {
  readonly kind: "radix-sweep";
  readonly parameters: RadixSweepParameters;
}

export interface ArithmeticSweepConfig extends ExperimentConfigBase {
  readonly kind: "arithmetic-sweep";
  readonly parameters: ArithmeticSweepParameters;
}

export interface SequentialBenchmarkConfig extends ExperimentConfigBase {
  readonly kind: "sequential-benchmark";
  readonly parameters: SequentialBenchmarkParameters;
}

export interface GateDistributionConfig extends ExperimentConfigBase {
  readonly kind: "gate-distribution";
  readonly parameters: GateDistributionParameters;
}

export type ExperimentConfig =
  | RadixSweepConfig
  | ArithmeticSweepConfig
  | SequentialBenchmarkConfig
  | GateDistributionConfig;

export interface RadixSweepRow {
  readonly kind: "radix-sweep";
  readonly width: number;
  readonly states: number;
  readonly equivalentBits: number;
  readonly ternaryCost: number;
  readonly binaryCost: number;
  readonly radixEconomyRatio: number;
  readonly minValue: number;
  readonly maxValue: number;
}

export interface ArithmeticSweepRow {
  readonly kind: "arithmetic-sweep";
  readonly width: number;
  readonly sample: number;
  readonly a: number;
  readonly b: number;
  readonly sum: number;
  readonly product: number;
  readonly carries: number;
  readonly overflow: number;
  readonly addMismatch: number;
  readonly subMismatch: number;
  readonly mulMismatch: number;
}

export interface SequentialBenchmarkRow {
  readonly kind: "sequential-benchmark";
  readonly cycle: number;
  readonly changedSignals: number;
  readonly cumulativeTransitions: number;
}

export interface GateDistributionCount {
  readonly trit: Trit;
  readonly count: number;
}

export interface GateDistributionRow {
  readonly kind: "gate-distribution";
  readonly gate: GateName;
  readonly arity: 1 | 2;
  readonly samples: number;
  readonly counts: readonly GateDistributionCount[];
}

export type ExperimentRow =
  | RadixSweepRow
  | ArithmeticSweepRow
  | SequentialBenchmarkRow
  | GateDistributionRow;

export interface RadixSweepSummary {
  readonly kind: "radix-sweep";
  readonly widthCount: number;
  readonly maxWidth: number;
  readonly maxStates: number;
}

export interface ArithmeticSweepSummary {
  readonly kind: "arithmetic-sweep";
  readonly totalSamples: number;
  readonly totalMismatches: number;
  readonly totalCarries: number;
  readonly totalOverflows: number;
}

export interface SequentialBenchmarkSummary {
  readonly kind: "sequential-benchmark";
  readonly cycles: number;
  readonly totalTransitions: number;
  readonly finalStateDigest: string;
}

export interface GateDistributionSummary {
  readonly kind: "gate-distribution";
  readonly gateCount: number;
  readonly totalSamples: number;
}

export type ExperimentSummary =
  | RadixSweepSummary
  | ArithmeticSweepSummary
  | SequentialBenchmarkSummary
  | GateDistributionSummary;

export interface ExperimentResult {
  readonly schemaVersion: typeof EXPERIMENT_SCHEMA_VERSION;
  readonly engineVersion: string;
  readonly config: ExperimentConfig;
  readonly rows: readonly ExperimentRow[];
  readonly summary: ExperimentSummary;
  readonly digest: string;
}

export interface SweepRun {
  readonly id: string;
  readonly kind: ExperimentKind;
  readonly system: System;
  readonly seed: number;
  readonly digest: string;
}

export interface SweepComparisonRow {
  readonly id: string;
  readonly kind: ExperimentKind;
  readonly system: System;
  readonly seed: number;
  readonly digest: string;
  readonly metrics: Readonly<Record<string, number>>;
}

export interface SweepReport {
  readonly schemaVersion: typeof EXPERIMENT_SCHEMA_VERSION;
  readonly engineVersion: string;
  readonly runs: readonly SweepRun[];
  readonly results: readonly ExperimentResult[];
  readonly comparison: readonly SweepComparisonRow[];
  readonly digest: string;
}

export interface ReproducibilityReport {
  readonly reproducible: boolean;
  readonly digestMatch: boolean;
  readonly diffs: readonly string[];
}

export interface SeededRng {
  readonly seed: number;
  nextUint32(): number;
  nextFloat(): number;
  nextInt(minInclusive: number, maxInclusive: number): number;
  nextTrit(system: System): Trit;
}

const EXPERIMENT_KINDS = [
  "radix-sweep",
  "arithmetic-sweep",
  "sequential-benchmark",
  "gate-distribution",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isExperimentKind(value: unknown): value is ExperimentKind {
  return (
    typeof value === "string" &&
    (EXPERIMENT_KINDS as readonly string[]).includes(value)
  );
}

function isSequentialPresetId(value: unknown): value is SequentialPresetId {
  return (
    typeof value === "string" &&
    SEQUENTIAL_PRESETS.some((preset) => preset.id === value)
  );
}

function validateSeed(value: unknown, path: string): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > 0xffffffff
  ) {
    throw new Error(
      `${path} must be an unsigned 32-bit integer; got ${String(value)}`,
    );
  }
  return value >>> 0;
}

function validateWidths(
  value: unknown,
  maxWidth: number,
  path: string,
): readonly number[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${path} must be a non-empty array of widths`);
  }
  return value.map((entry, index) => {
    if (
      typeof entry !== "number" ||
      !Number.isInteger(entry) ||
      entry < 1 ||
      entry > maxWidth
    ) {
      throw new Error(
        `${path}[${index}] must be an integer in [1..${maxWidth}]; got ${String(entry)}`,
      );
    }
    return entry;
  });
}

function validateCount(value: unknown, path: string, max: number): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > max
  ) {
    throw new Error(
      `${path} must be an integer in [1..${max}]; got ${String(value)}`,
    );
  }
  return value;
}

function validateGates(value: unknown, path: string): readonly GateName[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${path} must be a non-empty array of gate names`);
  }
  return value.map((entry, index) => {
    if (typeof entry !== "string" || !isGateName(entry)) {
      throw new Error(
        `${path}[${index}] must be a known gate name; got ${String(entry)}`,
      );
    }
    return entry;
  });
}

function readString(
  record: Record<string, unknown>,
  key: string,
  path: string,
): string {
  const value = record[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${path}.${key} must be a non-empty string`);
  }
  return value;
}

function readNumber(
  record: Record<string, unknown>,
  key: string,
  path: string,
): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${path}.${key} must be a finite number`);
  }
  return value;
}

function readInt(
  record: Record<string, unknown>,
  key: string,
  path: string,
): number {
  const value = readNumber(record, key, path);
  if (!Number.isInteger(value)) {
    throw new Error(`${path}.${key} must be an integer`);
  }
  return value;
}

function readTrit(
  record: Record<string, unknown>,
  key: string,
  path: string,
): Trit {
  const value = readInt(record, key, path);
  if (value !== -1 && value !== 0 && value !== 1 && value !== 2) {
    throw new Error(`${path}.${key} must be a trit in [-1..2]`);
  }
  return value;
}

export function validateExperimentConfig(value: unknown): ExperimentConfig {
  if (!isRecord(value)) {
    throw new Error("experiment config must be an object");
  }
  if (!Object.prototype.hasOwnProperty.call(value, "schemaVersion")) {
    throw new Error("experiment config is missing schemaVersion");
  }
  if (value.schemaVersion !== EXPERIMENT_SCHEMA_VERSION) {
    throw new Error(
      `unsupported experiment schemaVersion ${String(value.schemaVersion)}; expected ${EXPERIMENT_SCHEMA_VERSION}`,
    );
  }
  const id = readString(value, "id", "config");
  const name = readString(value, "name", "config");
  const kind = value.kind;
  if (!isExperimentKind(kind)) {
    throw new Error(`unknown experiment kind ${String(kind)}`);
  }
  const system = value.system;
  if (!isSystem(system)) {
    throw new Error(`invalid experiment system ${String(system)}`);
  }
  const seed = validateSeed(value.seed, "config.seed");
  const parameters = value.parameters;
  if (!isRecord(parameters)) {
    throw new Error("config.parameters must be an object");
  }

  switch (kind) {
    case "radix-sweep": {
      const widths = validateWidths(
        parameters.widths,
        MAX_RADIX_WIDTH,
        "config.parameters.widths",
      );
      return {
        schemaVersion: EXPERIMENT_SCHEMA_VERSION,
        id,
        name,
        kind,
        system,
        seed,
        parameters: { widths },
      };
    }
    case "arithmetic-sweep": {
      const widths = validateWidths(
        parameters.widths,
        MAX_ARITHMETIC_WIDTH,
        "config.parameters.widths",
      );
      const sampleCount = validateCount(
        parameters.sampleCount,
        "config.parameters.sampleCount",
        MAX_SAMPLE_COUNT,
      );
      return {
        schemaVersion: EXPERIMENT_SCHEMA_VERSION,
        id,
        name,
        kind,
        system,
        seed,
        parameters: { widths, sampleCount },
      };
    }
    case "sequential-benchmark": {
      const presetId = parameters.presetId;
      if (!isSequentialPresetId(presetId)) {
        throw new Error(
          `config.parameters.presetId must be a known sequential preset; got ${String(presetId)}`,
        );
      }
      const cycles = validateCount(
        parameters.cycles,
        "config.parameters.cycles",
        MAX_SEQUENTIAL_CYCLES,
      );
      return {
        schemaVersion: EXPERIMENT_SCHEMA_VERSION,
        id,
        name,
        kind,
        system,
        seed,
        parameters: { presetId, cycles },
      };
    }
    case "gate-distribution": {
      const gates = validateGates(parameters.gates, "config.parameters.gates");
      const sampleCount = validateCount(
        parameters.sampleCount,
        "config.parameters.sampleCount",
        MAX_SAMPLE_COUNT,
      );
      return {
        schemaVersion: EXPERIMENT_SCHEMA_VERSION,
        id,
        name,
        kind,
        system,
        seed,
        parameters: { gates, sampleCount },
      };
    }
    default:
      throw new Error(`unknown experiment kind ${String(kind)}`);
  }
}

export function createSeededRng(seed: number): SeededRng {
  let state = validateSeed(seed, "seed");
  const nextUint32 = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  const nextFloat = (): number => nextUint32() / 0x100000000;
  const nextInt = (minInclusive: number, maxInclusive: number): number => {
    if (!Number.isInteger(minInclusive) || !Number.isInteger(maxInclusive)) {
      throw new RangeError("nextInt bounds must be integers");
    }
    if (minInclusive > maxInclusive) {
      throw new RangeError(
        `nextInt requires min <= max; got ${minInclusive} > ${maxInclusive}`,
      );
    }
    const span = maxInclusive - minInclusive + 1;
    if (span > 0x100000000) {
      throw new RangeError("nextInt range must contain at most 2^32 values");
    }
    return minInclusive + (nextUint32() % span);
  };
  const nextTrit = (system: System): Trit => {
    if (!isSystem(system)) {
      throw new Error(`unknown ternary system: ${String(system)}`);
    }
    const values = tritValues(system);
    return values[nextInt(0, values.length - 1)];
  };
  return { seed: state, nextUint32, nextFloat, nextInt, nextTrit };
}

function canonicalize(value: unknown): unknown {
  if (value === null) return null;
  if (Array.isArray(value)) return value.map(canonicalize);
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const entry = record[key];
      if (entry === undefined) continue;
      out[key] = canonicalize(entry);
    }
    return out;
  }
  return value;
}

export function canonicalJson(value: unknown): string {
  const json = JSON.stringify(canonicalize(value));
  if (json === undefined) {
    throw new Error("cannot canonicalize an undefined value");
  }
  return json;
}

export function fnv1aHex(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      deepFreeze(record[key]);
    }
    Object.freeze(value);
  }
  return value;
}

function randomTrits(rng: SeededRng, width: number, system: System): TritVector {
  const out: Trit[] = [];
  for (let i = 0; i < width; i++) out.push(rng.nextTrit(system));
  return out;
}

function runRadixSweep(config: RadixSweepConfig): {
  rows: RadixSweepRow[];
  summary: RadixSweepSummary;
} {
  const rows = config.parameters.widths.map((width): RadixSweepRow => {
    const states = 3 ** width;
    const equivalentBits = Math.ceil(width * Math.log2(3));
    const ternaryCost = 3 * width;
    const binaryCost = 2 * equivalentBits;
    const radixEconomyRatio = binaryCost / ternaryCost;
    let minValue: number;
    let maxValue: number;
    if (config.system === "balanced") {
      const maxMagnitude = (states - 1) / 2;
      minValue = balancedToDecimal(decimalToBalanced(-maxMagnitude));
      maxValue = balancedToDecimal(decimalToBalanced(maxMagnitude));
    } else {
      minValue = unbalancedToDecimal(decimalToUnbalanced(0));
      maxValue = unbalancedToDecimal(decimalToUnbalanced(states - 1));
    }
    return {
      kind: "radix-sweep",
      width,
      states,
      equivalentBits,
      ternaryCost,
      binaryCost,
      radixEconomyRatio,
      minValue,
      maxValue,
    };
  });

  let maxWidth = 0;
  for (const width of config.parameters.widths) {
    if (width > maxWidth) maxWidth = width;
  }

  return {
    rows,
    summary: {
      kind: "radix-sweep",
      widthCount: rows.length,
      maxWidth,
      maxStates: 3 ** maxWidth,
    },
  };
}

function runArithmeticSweep(
  config: ArithmeticSweepConfig,
  rng: SeededRng,
): { rows: ArithmeticSweepRow[]; summary: ArithmeticSweepSummary } {
  const rows: ArithmeticSweepRow[] = [];
  let totalCarries = 0;
  let totalOverflows = 0;
  let totalMismatches = 0;

  for (const width of config.parameters.widths) {
    for (let sample = 0; sample < config.parameters.sampleCount; sample++) {
      const aTrits = randomTrits(rng, width, config.system);
      const bTrits = randomTrits(rng, width, config.system);
      const a = decode({ system: config.system, trits: aTrits });
      const b = decode({ system: config.system, trits: bTrits });
      const aBalanced =
        config.system === "balanced"
          ? aTrits
          : unbalancedToBalanced(aTrits);
      const bBalanced =
        config.system === "balanced"
          ? bTrits
          : unbalancedToBalanced(bTrits);
      const traced = addTrace(aBalanced, bBalanced);
      const sum = balancedToDecimal(traced.result);
      const difference = balancedToDecimal(sub(aBalanced, bBalanced));
      const product = balancedToDecimal(mul(aBalanced, bBalanced));
      const carries = traced.steps.reduce(
        (count, step) => count + (step.carryOut !== 0 ? 1 : 0),
        0,
      );
      const overflow = traced.result.length > width ? 1 : 0;
      const addMismatch = sum === a + b ? 0 : 1;
      const subMismatch = difference === a - b ? 0 : 1;
      const mulMismatch = product === a * b ? 0 : 1;

      totalCarries += carries;
      totalOverflows += overflow;
      totalMismatches += addMismatch + subMismatch + mulMismatch;

      rows.push({
        kind: "arithmetic-sweep",
        width,
        sample,
        a,
        b,
        sum,
        product,
        carries,
        overflow,
        addMismatch,
        subMismatch,
        mulMismatch,
      });
    }
  }

  return {
    rows,
    summary: {
      kind: "arithmetic-sweep",
      totalSamples: rows.length,
      totalMismatches,
      totalCarries,
      totalOverflows,
    },
  };
}

function runSequentialBenchmark(config: SequentialBenchmarkConfig): {
  rows: SequentialBenchmarkRow[];
  summary: SequentialBenchmarkSummary;
} {
  const preset = SEQUENTIAL_PRESETS.find(
    (candidate) => candidate.id === config.parameters.presetId,
  );
  if (!preset) {
    throw new Error(
      `unknown sequential preset "${config.parameters.presetId}"`,
    );
  }
  const runner = createSequentialRunner(preset.build(config.system));
  const trace = runner.run(config.parameters.cycles);
  const rows: SequentialBenchmarkRow[] = [];
  let totalTransitions = 0;
  for (const entry of trace.entries) {
    const changedSignals = entry.changes.length;
    totalTransitions += changedSignals;
    rows.push({
      kind: "sequential-benchmark",
      cycle: entry.cycle,
      changedSignals,
      cumulativeTransitions: totalTransitions,
    });
  }
  const finalState = runner.getState();
  const finalStateDigest = fnv1aHex(
    canonicalJson({
      system: config.system,
      cycle: finalState.cycle,
      signals: finalState.signals,
      registers: finalState.registers,
      memory: finalState.memory,
    }),
  );
  return {
    rows,
    summary: {
      kind: "sequential-benchmark",
      cycles: trace.cycleCount,
      totalTransitions,
      finalStateDigest,
    },
  };
}

function runGateDistribution(
  config: GateDistributionConfig,
  rng: SeededRng,
): { rows: GateDistributionRow[]; summary: GateDistributionSummary } {
  const table = gatesFor(config.system);
  const values = tritValues(config.system);
  const rows: GateDistributionRow[] = [];
  let totalSamples = 0;

  for (const gate of config.parameters.gates) {
    const arity = GATE_ARITY[gate];
    const counts = new Map<Trit, number>();
    for (const trit of values) counts.set(trit, 0);
    for (let index = 0; index < config.parameters.sampleCount; index++) {
      let output: Trit;
      if (arity === 1) {
        output = table[gate](rng.nextTrit(config.system), 0);
      } else {
        output = table[gate](
          rng.nextTrit(config.system),
          rng.nextTrit(config.system),
        );
      }
      if (!counts.has(output)) {
        throw new Error(
          `gate ${gate} produced ${output}, outside the ${config.system} trit domain`,
        );
      }
      counts.set(output, (counts.get(output) ?? 0) + 1);
    }
    totalSamples += config.parameters.sampleCount;
    rows.push({
      kind: "gate-distribution",
      gate,
      arity,
      samples: config.parameters.sampleCount,
      counts: values.map((trit) => ({ trit, count: counts.get(trit) ?? 0 })),
    });
  }

  return {
    rows,
    summary: {
      kind: "gate-distribution",
      gateCount: rows.length,
      totalSamples,
    },
  };
}

function assembleResult(
  config: ExperimentConfig,
  rows: readonly ExperimentRow[],
  summary: ExperimentSummary,
): ExperimentResult {
  const digest = fnv1aHex(
    canonicalJson({
      schemaVersion: EXPERIMENT_SCHEMA_VERSION,
      engineVersion: ENGINE_VERSION,
      config,
      rows,
      summary,
    }),
  );
  return deepFreeze({
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION,
    config,
    rows,
    summary,
    digest,
  });
}

export function runExperiment(config: ExperimentConfig): ExperimentResult {
  const validated = validateExperimentConfig(config);
  const rng = createSeededRng(validated.seed);

  switch (validated.kind) {
    case "radix-sweep": {
      const { rows, summary } = runRadixSweep(validated);
      return assembleResult(validated, rows, summary);
    }
    case "arithmetic-sweep": {
      const { rows, summary } = runArithmeticSweep(validated, rng);
      return assembleResult(validated, rows, summary);
    }
    case "sequential-benchmark": {
      const { rows, summary } = runSequentialBenchmark(validated);
      return assembleResult(validated, rows, summary);
    }
    case "gate-distribution": {
      const { rows, summary } = runGateDistribution(validated, rng);
      return assembleResult(validated, rows, summary);
    }
    default:
      throw new Error("unreachable experiment kind");
  }
}

function sweepMetrics(result: ExperimentResult): Record<string, number> {
  const summary = result.summary;
  switch (summary.kind) {
    case "radix-sweep":
      return {
        widthCount: summary.widthCount,
        maxWidth: summary.maxWidth,
        maxStates: summary.maxStates,
      };
    case "arithmetic-sweep":
      return {
        totalSamples: summary.totalSamples,
        totalMismatches: summary.totalMismatches,
        totalCarries: summary.totalCarries,
        totalOverflows: summary.totalOverflows,
      };
    case "sequential-benchmark":
      return {
        cycles: summary.cycles,
        totalTransitions: summary.totalTransitions,
      };
    case "gate-distribution":
      return {
        gateCount: summary.gateCount,
        totalSamples: summary.totalSamples,
      };
    default:
      throw new Error("unreachable experiment summary kind");
  }
}

export function runParameterSweep(
  configs: readonly ExperimentConfig[],
): SweepReport {
  if (!Array.isArray(configs) || configs.length === 0) {
    throw new Error("parameter sweep requires at least one experiment config");
  }
  const results = configs.map((config) => runExperiment(config));
  const runs: SweepRun[] = results.map((result) => ({
    id: result.config.id,
    kind: result.config.kind,
    system: result.config.system,
    seed: result.config.seed,
    digest: result.digest,
  }));
  const comparison: SweepComparisonRow[] = results.map((result) => ({
    id: result.config.id,
    kind: result.config.kind,
    system: result.config.system,
    seed: result.config.seed,
    digest: result.digest,
    metrics: sweepMetrics(result),
  }));
  const digest = fnv1aHex(
    canonicalJson({
      schemaVersion: EXPERIMENT_SCHEMA_VERSION,
      engineVersion: ENGINE_VERSION,
      runs,
      comparison,
    }),
  );
  return deepFreeze({
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION,
    runs,
    results,
    comparison,
    digest,
  });
}

export function serializeExperimentResult(result: ExperimentResult): string {
  return canonicalJson({
    schemaVersion: result.schemaVersion,
    engineVersion: result.engineVersion,
    config: result.config,
    rows: result.rows,
    summary: result.summary,
    digest: result.digest,
  });
}

function parseRadixRow(value: unknown, path: string): RadixSweepRow {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  if (value.kind !== "radix-sweep") {
    throw new Error(`${path}.kind must be "radix-sweep"`);
  }
  return {
    kind: "radix-sweep",
    width: readInt(value, "width", path),
    states: readInt(value, "states", path),
    equivalentBits: readInt(value, "equivalentBits", path),
    ternaryCost: readInt(value, "ternaryCost", path),
    binaryCost: readInt(value, "binaryCost", path),
    radixEconomyRatio: readNumber(value, "radixEconomyRatio", path),
    minValue: readInt(value, "minValue", path),
    maxValue: readInt(value, "maxValue", path),
  };
}

function parseArithmeticRow(value: unknown, path: string): ArithmeticSweepRow {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  if (value.kind !== "arithmetic-sweep") {
    throw new Error(`${path}.kind must be "arithmetic-sweep"`);
  }
  return {
    kind: "arithmetic-sweep",
    width: readInt(value, "width", path),
    sample: readInt(value, "sample", path),
    a: readInt(value, "a", path),
    b: readInt(value, "b", path),
    sum: readInt(value, "sum", path),
    product: readInt(value, "product", path),
    carries: readInt(value, "carries", path),
    overflow: readInt(value, "overflow", path),
    addMismatch: readInt(value, "addMismatch", path),
    subMismatch: readInt(value, "subMismatch", path),
    mulMismatch: readInt(value, "mulMismatch", path),
  };
}

function parseSequentialRow(
  value: unknown,
  path: string,
): SequentialBenchmarkRow {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  if (value.kind !== "sequential-benchmark") {
    throw new Error(`${path}.kind must be "sequential-benchmark"`);
  }
  return {
    kind: "sequential-benchmark",
    cycle: readInt(value, "cycle", path),
    changedSignals: readInt(value, "changedSignals", path),
    cumulativeTransitions: readInt(value, "cumulativeTransitions", path),
  };
}

function parseGateRow(value: unknown, path: string): GateDistributionRow {
  if (!isRecord(value)) throw new Error(`${path} must be an object`);
  if (value.kind !== "gate-distribution") {
    throw new Error(`${path}.kind must be "gate-distribution"`);
  }
  const gate = readString(value, "gate", path);
  if (!isGateName(gate)) {
    throw new Error(`${path}.gate must be a known gate; got ${gate}`);
  }
  const arity = readInt(value, "arity", path);
  if (arity !== 1 && arity !== 2) {
    throw new Error(`${path}.arity must be 1 or 2`);
  }
  if (arity !== GATE_ARITY[gate]) {
    throw new Error(`${path}.arity does not match gate ${gate}`);
  }
  const samples = readInt(value, "samples", path);
  if (samples < 0) throw new Error(`${path}.samples must be non-negative`);
  const rawCounts = value.counts;
  if (!Array.isArray(rawCounts)) {
    throw new Error(`${path}.counts must be an array`);
  }
  const counts = rawCounts.map((entry, index) => {
    const entryPath = `${path}.counts[${index}]`;
    if (!isRecord(entry)) throw new Error(`${entryPath} must be an object`);
    return {
      trit: readTrit(entry, "trit", entryPath),
      count: readInt(entry, "count", entryPath),
    };
  });
  return { kind: "gate-distribution", gate, arity, samples, counts };
}

function parseRadixSummary(
  value: Record<string, unknown>,
  path: string,
): RadixSweepSummary {
  if (value.kind !== "radix-sweep") {
    throw new Error(`${path}.kind must be "radix-sweep"`);
  }
  return {
    kind: "radix-sweep",
    widthCount: readInt(value, "widthCount", path),
    maxWidth: readInt(value, "maxWidth", path),
    maxStates: readInt(value, "maxStates", path),
  };
}

function parseArithmeticSummary(
  value: Record<string, unknown>,
  path: string,
): ArithmeticSweepSummary {
  if (value.kind !== "arithmetic-sweep") {
    throw new Error(`${path}.kind must be "arithmetic-sweep"`);
  }
  return {
    kind: "arithmetic-sweep",
    totalSamples: readInt(value, "totalSamples", path),
    totalMismatches: readInt(value, "totalMismatches", path),
    totalCarries: readInt(value, "totalCarries", path),
    totalOverflows: readInt(value, "totalOverflows", path),
  };
}

function parseSequentialSummary(
  value: Record<string, unknown>,
  path: string,
): SequentialBenchmarkSummary {
  if (value.kind !== "sequential-benchmark") {
    throw new Error(`${path}.kind must be "sequential-benchmark"`);
  }
  return {
    kind: "sequential-benchmark",
    cycles: readInt(value, "cycles", path),
    totalTransitions: readInt(value, "totalTransitions", path),
    finalStateDigest: readString(value, "finalStateDigest", path),
  };
}

function parseGateSummary(
  value: Record<string, unknown>,
  path: string,
): GateDistributionSummary {
  if (value.kind !== "gate-distribution") {
    throw new Error(`${path}.kind must be "gate-distribution"`);
  }
  return {
    kind: "gate-distribution",
    gateCount: readInt(value, "gateCount", path),
    totalSamples: readInt(value, "totalSamples", path),
  };
}

function validateRows(
  kind: ExperimentKind,
  raw: unknown,
): readonly ExperimentRow[] {
  if (!Array.isArray(raw)) {
    throw new Error("experiment JSON rows must be an array");
  }
  switch (kind) {
    case "radix-sweep":
      return raw.map((row, index) => parseRadixRow(row, `rows[${index}]`));
    case "arithmetic-sweep":
      return raw.map((row, index) =>
        parseArithmeticRow(row, `rows[${index}]`),
      );
    case "sequential-benchmark":
      return raw.map((row, index) =>
        parseSequentialRow(row, `rows[${index}]`),
      );
    case "gate-distribution":
      return raw.map((row, index) => parseGateRow(row, `rows[${index}]`));
    default:
      throw new Error(`unknown experiment kind ${String(kind)}`);
  }
}

function validateSummary(
  kind: ExperimentKind,
  raw: unknown,
): ExperimentSummary {
  if (!isRecord(raw)) {
    throw new Error("experiment JSON summary must be an object");
  }
  switch (kind) {
    case "radix-sweep":
      return parseRadixSummary(raw, "summary");
    case "arithmetic-sweep":
      return parseArithmeticSummary(raw, "summary");
    case "sequential-benchmark":
      return parseSequentialSummary(raw, "summary");
    case "gate-distribution":
      return parseGateSummary(raw, "summary");
    default:
      throw new Error(`unknown experiment kind ${String(kind)}`);
  }
}

export function deserializeExperimentResult(json: string): ExperimentResult {
  if (typeof json !== "string") {
    throw new TypeError("experiment JSON must be a string");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`invalid experiment JSON: ${detail}`);
  }
  if (!isRecord(parsed)) {
    throw new Error("experiment JSON must be an object");
  }
  if (!Object.prototype.hasOwnProperty.call(parsed, "schemaVersion")) {
    throw new Error("experiment JSON is missing schemaVersion");
  }
  if (parsed.schemaVersion !== EXPERIMENT_SCHEMA_VERSION) {
    throw new Error(
      `unsupported experiment schemaVersion ${String(parsed.schemaVersion)}; expected ${EXPERIMENT_SCHEMA_VERSION}`,
    );
  }
  const engineVersion = parsed.engineVersion;
  if (typeof engineVersion !== "string" || engineVersion.length === 0) {
    throw new Error("experiment JSON is missing a valid engineVersion");
  }
  const config = validateExperimentConfig(parsed.config);
  const rows = validateRows(config.kind, parsed.rows);
  const summary = validateSummary(config.kind, parsed.summary);
  const digest = parsed.digest;
  if (typeof digest !== "string" || digest.length === 0) {
    throw new Error("experiment JSON is missing a valid digest");
  }
  const expected = fnv1aHex(
    canonicalJson({
      schemaVersion: EXPERIMENT_SCHEMA_VERSION,
      engineVersion,
      config,
      rows,
      summary,
    }),
  );
  if (expected !== digest) {
    throw new Error(
      `experiment digest mismatch: expected ${expected}, got ${digest}`,
    );
  }
  return deepFreeze({
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    engineVersion,
    config,
    rows,
    summary,
    digest,
  });
}

function isExperimentConfig(value: unknown): value is ExperimentConfig {
  return (
    isRecord(value) &&
    typeof value.kind === "string" &&
    isExperimentKind(value.kind) &&
    isRecord(value.parameters) &&
    typeof value.seed === "number" &&
    !Object.prototype.hasOwnProperty.call(value, "digest")
  );
}

function pushDiff(out: string[], message: string): void {
  if (out.length < 100) out.push(message);
  else if (out.length === 100) out.push("... more differences truncated");
}

function describe(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) return `[array(${value.length})]`;
  if (isRecord(value)) return "[object]";
  return String(value);
}

function collectDiffs(
  a: unknown,
  b: unknown,
  path: string,
  out: string[],
): void {
  if (a === b) return;
  if (Array.isArray(a) && Array.isArray(b)) {
    const length = Math.max(a.length, b.length);
    for (let index = 0; index < length; index++) {
      const nextPath = `${path}[${index}]`;
      if (index >= a.length) {
        pushDiff(out, `${nextPath}: missing in first result`);
      } else if (index >= b.length) {
        pushDiff(out, `${nextPath}: missing in second result`);
      } else {
        collectDiffs(a[index], b[index], nextPath, out);
      }
    }
    return;
  }
  if (isRecord(a) && isRecord(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of [...keys].sort()) {
      const nextPath = path ? `${path}.${key}` : key;
      if (!Object.prototype.hasOwnProperty.call(a, key)) {
        pushDiff(out, `${nextPath}: missing in first result`);
      } else if (!Object.prototype.hasOwnProperty.call(b, key)) {
        pushDiff(out, `${nextPath}: missing in second result`);
      } else {
        collectDiffs(a[key], b[key], nextPath, out);
      }
    }
    return;
  }
  pushDiff(
    out,
    `${path || "<root>"}: ${describe(a)} !== ${describe(b)}`,
  );
}

export function verifyReproducibility(
  a: ExperimentResult,
  bOrConfig: ExperimentResult | ExperimentConfig,
): ReproducibilityReport {
  const b = isExperimentConfig(bOrConfig)
    ? runExperiment(bOrConfig)
    : bOrConfig;
  const diffs: string[] = [];
  collectDiffs(a, b, "", diffs);
  const digestMatch = a.digest === b.digest;
  return {
    reproducible: digestMatch && diffs.length === 0,
    digestMatch,
    diffs,
  };
}

const PRESETS: readonly ExperimentConfig[] = [
  {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "preset-radix-economy",
    name: "Radix Economy Sweep (1–8 trits)",
    kind: "radix-sweep",
    system: "balanced",
    seed: 0x1234abcd,
    parameters: { widths: [1, 2, 3, 4, 5, 6, 7, 8] },
  },
  {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "preset-arith-balanced",
    name: "Balanced vs Unbalanced Carry/Overflow Sweep (balanced)",
    kind: "arithmetic-sweep",
    system: "balanced",
    seed: 0x0badf00d,
    parameters: { widths: [4, 8, 12], sampleCount: 12 },
  },
  {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "preset-arith-unbalanced",
    name: "Balanced vs Unbalanced Carry/Overflow Sweep (unbalanced)",
    kind: "arithmetic-sweep",
    system: "unbalanced",
    seed: 0x0badf00d,
    parameters: { widths: [4, 8, 12], sampleCount: 12 },
  },
  {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "preset-sequential-activity",
    name: "Sequential Preset Activity Benchmark",
    kind: "sequential-benchmark",
    system: "balanced",
    seed: 0x5eed1234,
    parameters: { presetId: "mod3-counter", cycles: 12 },
  },
  {
    schemaVersion: EXPERIMENT_SCHEMA_VERSION,
    id: "preset-gate-distribution",
    name: "Gate Output Distribution",
    kind: "gate-distribution",
    system: "balanced",
    seed: 0xfeedface,
    parameters: {
      gates: ["NOT", "AND", "OR", "XOR", "XNOR", "SUM", "CARRY", "COMPARE"],
      sampleCount: 100,
    },
  },
];

export const RESEARCH_EXPERIMENT_PRESETS: readonly ExperimentConfig[] =
  deepFreeze(PRESETS);
