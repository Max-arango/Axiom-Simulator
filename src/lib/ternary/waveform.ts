// Logical waveform trace engine for the AXIOM Ternary Lab.
//
// This module is PURE and UI-free. A "waveform" here is a sequence of LOGICAL
// trit levels ({-1,0,+1} balanced or {0,1,2} unbalanced) sampled from a circuit
// as its inputs move through an ordered stimulus. It is never a voltage,
// current or any other physical signal (ADR-007).
//
// Evaluation is delegated to the existing DAG engine (circuit.simulate); this
// module only drives inputs, records per-signal histories and validates that
// every sampled value belongs to the active system's domain.

import { simulate, type Circuit, type CircuitNode } from "./circuit";
import {
  isBalancedTrit,
  isSystem,
  isUnbalancedTrit,
  tritValues,
  type System,
  type Trit,
} from "./trit";

export type LogicalSignalKind = "input" | "gate" | "output";

/** One stimulus frame: input-node id → logical trit for that input. */
export type StimulusFrame = Record<string, Trit>;

export interface LogicalWaveformSignal {
  readonly signalId: string;
  readonly label: string;
  readonly kind: LogicalSignalKind;
  /** One logical level per stimulus frame, in step order. */
  readonly values: readonly Trit[];
}

export interface LogicalWaveformSummary {
  readonly inputCount: number;
  readonly gateCount: number;
  readonly outputCount: number;
  readonly signalCount: number;
  /** The legal logical levels of the trace's system. */
  readonly levels: readonly Trit[];
}

export interface LogicalWaveformTrace {
  readonly system: System;
  readonly stepCount: number;
  readonly signals: readonly LogicalWaveformSignal[];
  readonly summary: LogicalWaveformSummary;
}

/** Default cap for exhaustive enumeration (3^4 = 81 frames). */
export const DEFAULT_MAX_EXHAUSTIVE_STEPS = 81;

/** Default length of the ramp/sweep/hold presets. */
export const DEFAULT_PRESET_STEPS = 9;

function assertCircuitSystem(circuit: Circuit): System {
  if (!isSystem(circuit.system)) {
    throw new RangeError(`unknown ternary system: ${String(circuit.system)}`);
  }
  return circuit.system;
}

function isLegalLevel(value: unknown, system: System): value is Trit {
  if (typeof value !== "number" || !Number.isInteger(value)) return false;
  return system === "balanced"
    ? isBalancedTrit(value)
    : isUnbalancedTrit(value);
}

function assertLegalLevel(value: unknown, system: System, where: string): Trit {
  if (!isLegalLevel(value, system)) {
    throw new RangeError(
      `${where}: ${String(value)} is not a legal ${system} trit`,
    );
  }
  return value;
}

function inputNodes(circuit: Circuit): CircuitNode[] {
  return circuit.nodes.filter((node) => node.kind === "input");
}

function labelOf(node: CircuitNode): string {
  return node.label ?? node.gate ?? node.id;
}

function normalizeSteps(steps: number): number {
  if (!Number.isFinite(steps)) {
    throw new RangeError(`step count must be finite; got ${String(steps)}`);
  }
  return Math.max(0, Math.floor(steps));
}

/** Build a full input record for one frame. Missing inputs fall back to the
 *  circuit's current input (or 0), which mirrors the circuit engine. */
function frameInputs(
  circuit: Circuit,
  frame: StimulusFrame,
  step: number,
): Record<string, Trit> {
  const nodes = inputNodes(circuit);
  const inputs: Record<string, Trit> = {};
  for (const node of nodes) {
    const raw =
      frame[node.id] !== undefined
        ? frame[node.id]
        : (circuit.inputs[node.id] ?? 0);
    inputs[node.id] = assertLegalLevel(
      raw,
      circuit.system,
      `stimulus[${step}].${node.id}`,
    );
  }
  return inputs;
}

/**
 * Evaluate `circuit` over an ordered list of input stimulus frames.
 *
 * Returns one history per circuit signal (inputs, gates, outputs), in the
 * circuit's node order. Every recorded value is checked against the active
 * system's domain; illegal frames or non-closed outputs throw instead of being
 * silently mixed (ADR-001). An empty stimulus is rejected because a waveform
 * with no steps has no meaning.
 */
export function evaluateLogicalWaveform(
  circuit: Circuit,
  stimulus: readonly StimulusFrame[],
): LogicalWaveformTrace {
  const system = assertCircuitSystem(circuit);
  if (!Array.isArray(stimulus)) {
    throw new TypeError("stimulus must be an array of frames");
  }
  if (stimulus.length === 0) {
    throw new RangeError("stimulus must contain at least one frame");
  }

  const inputs = inputNodes(circuit);
  const inputIds = new Set(inputs.map((node) => node.id));
  const histories = new Map<string, Trit[]>(
    circuit.nodes.map((node) => [node.id, []] as const),
  );

  for (let step = 0; step < stimulus.length; step++) {
    const frame = stimulus[step];
    if (frame === null || typeof frame !== "object" || Array.isArray(frame)) {
      throw new TypeError(`stimulus[${step}] must be an object`);
    }
    for (const [id, value] of Object.entries(frame)) {
      if (!inputIds.has(id)) {
        throw new RangeError(
          `stimulus[${step}] references unknown input "${id}"`,
        );
      }
      assertLegalLevel(value, system, `stimulus[${step}].${id}`);
    }

    const inputsForStep = frameInputs(circuit, frame, step);
    let values: Record<string, Trit>;
    try {
      values = simulate({ ...circuit, inputs: inputsForStep }).values;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`stimulus[${step}] evaluation failed: ${message}`);
    }

    for (const node of circuit.nodes) {
      const value = assertLegalLevel(
        values[node.id],
        system,
        `step ${step} signal "${node.id}"`,
      );
      histories.get(node.id)!.push(value);
    }
  }

  const signals: LogicalWaveformSignal[] = circuit.nodes.map((node) => ({
    signalId: node.id,
    label: labelOf(node),
    kind: node.kind,
    values: histories.get(node.id)!,
  }));

  const summary: LogicalWaveformSummary = {
    inputCount: signals.filter((s) => s.kind === "input").length,
    gateCount: signals.filter((s) => s.kind === "gate").length,
    outputCount: signals.filter((s) => s.kind === "output").length,
    signalCount: signals.length,
    levels: tritValues(system),
  };

  return {
    system,
    stepCount: stimulus.length,
    signals,
    summary,
  };
}

/** True when every recorded level belongs to the trace's system and every
 *  signal history has exactly `stepCount` entries. */
export function traceIsDomainClosed(trace: LogicalWaveformTrace): boolean {
  if (!isSystem(trace.system)) return false;
  return trace.signals.every(
    (signal) =>
      signal.values.length === trace.stepCount &&
      signal.values.every((value) => isLegalLevel(value, trace.system)),
  );
}

/** Throwing form of traceIsDomainClosed, useful at trace boundaries. */
export function assertTraceDomainClosure(trace: LogicalWaveformTrace): void {
  if (!isSystem(trace.system)) {
    throw new RangeError(`unknown ternary system: ${String(trace.system)}`);
  }
  for (const signal of trace.signals) {
    if (signal.values.length !== trace.stepCount) {
      throw new RangeError(
        `signal "${signal.signalId}" has ${signal.values.length} values, expected ${trace.stepCount}`,
      );
    }
    for (let step = 0; step < signal.values.length; step++) {
      assertLegalLevel(
        signal.values[step],
        trace.system,
        `signal "${signal.signalId}" at step ${step}`,
      );
    }
  }
}

/** Snapshot of all signal levels at one step. */
export function getStepValues(
  trace: LogicalWaveformTrace,
  step: number,
): Record<string, Trit> {
  if (!Number.isInteger(step) || step < 0 || step >= trace.stepCount) {
    throw new RangeError(
      `step ${String(step)} is outside [0..${trace.stepCount - 1}]`,
    );
  }
  const values: Record<string, Trit> = {};
  for (const signal of trace.signals) {
    values[signal.signalId] = signal.values[step];
  }
  return values;
}

/** All 3^n input combinations for a circuit, capped by `maxSteps`.
 *
 *  The first input node is the least-significant digit of the odometer (it
 *  changes fastest) so callers get a deterministic, reproducible order. A
 *  circuit with no inputs yields a single empty frame. */
export function generateExhaustiveStimulus(
  circuit: Circuit,
  maxSteps: number = DEFAULT_MAX_EXHAUSTIVE_STEPS,
): StimulusFrame[] {
  const system = assertCircuitSystem(circuit);
  const nodes = inputNodes(circuit);
  const levels = tritValues(system);
  const limit = normalizeSteps(maxSteps);
  if (limit === 0) return [];

  const total = 3 ** nodes.length;
  const count = Math.min(total, limit);
  const frames: StimulusFrame[] = [];

  for (let index = 0; index < count; index++) {
    let remaining = index;
    const frame: StimulusFrame = {};
    for (const node of nodes) {
      const digit = remaining % levels.length;
      remaining = Math.floor(remaining / levels.length);
      frame[node.id] = levels[digit];
    }
    frames.push(frame);
  }
  return frames;
}

function baseFrame(circuit: Circuit): StimulusFrame {
  const frame: StimulusFrame = {};
  for (const node of inputNodes(circuit)) {
    frame[node.id] = assertLegalLevel(
      circuit.inputs[node.id] ?? 0,
      circuit.system,
      `circuit.inputs.${node.id}`,
    );
  }
  return frame;
}

/** Hold every input at its circuit default for `steps` frames. */
export function holdStimulus(
  circuit: Circuit,
  steps: number = DEFAULT_PRESET_STEPS,
): StimulusFrame[] {
  assertCircuitSystem(circuit);
  const base = baseFrame(circuit);
  return Array.from({ length: normalizeSteps(steps) }, () => ({ ...base }));
}

/** Walk every input through the system's levels in lockstep (0 → 1 → 2 or
 *  -1 → 0 → +1, repeating), giving a readable logical ramp. */
export function rampStimulus(
  circuit: Circuit,
  steps: number = DEFAULT_PRESET_STEPS,
): StimulusFrame[] {
  const system = assertCircuitSystem(circuit);
  const levels = tritValues(system);
  const nodes = inputNodes(circuit);
  const count = normalizeSteps(steps);
  const frames: StimulusFrame[] = [];

  for (let step = 0; step < count; step++) {
    const frame: StimulusFrame = {};
    for (const node of nodes) {
      frame[node.id] = levels[step % levels.length];
    }
    frames.push(frame);
  }
  return frames;
}

/** Sweep one input through the system's levels while every other input holds
 *  its circuit default. `signalId` defaults to the circuit's first input. */
export function sweepStimulus(
  circuit: Circuit,
  signalId?: string,
  steps: number = DEFAULT_PRESET_STEPS,
): StimulusFrame[] {
  const system = assertCircuitSystem(circuit);
  const nodes = inputNodes(circuit);
  if (nodes.length === 0) {
    throw new RangeError("sweep stimulus requires at least one input node");
  }
  const target = signalId ?? nodes[0].id;
  if (!nodes.some((node) => node.id === target)) {
    throw new RangeError(`sweep target "${target}" is not an input node`);
  }

  const levels = tritValues(system);
  const base = baseFrame(circuit);
  const count = normalizeSteps(steps);
  const frames: StimulusFrame[] = [];

  for (let step = 0; step < count; step++) {
    frames.push({ ...base, [target]: levels[step % levels.length] });
  }
  return frames;
}
