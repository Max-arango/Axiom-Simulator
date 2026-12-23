import {
  ALL_QUTRIT_PRESETS,
  sampleQutritMeasurements,
  simulateQutritCircuit,
  type NumQutrits,
  type QutritCircuit,
  type QutritCircuitDocument,
  type QutritCircuitResult,
  type QutritCircuitSnapshot,
  type QutritGateStep,
  type QutritIndex,
  type QutritInitialState,
  type QutritMeasurementSample,
  type QutritPreset,
  type SingleGateName,
  type TwoQutritGateName,
  simulateNoisyCircuit,
  type NoiseChannel,
  type NoisyCircuitResult,
} from "@/lib/qutrit";

export type QutritMode = NumQutrits;

export interface QutritLabState {
  readonly mode: QutritMode;
  readonly initial: 0 | 1 | 2;
  readonly initialQutrits?: readonly QutritInitialState[];
  readonly steps: readonly QutritGateStep[];
  readonly noise: {
    readonly channel: NoiseChannel;
    readonly p: number;
  };
}

export interface SingleGateSpec {
  readonly name: SingleGateName;
  readonly label: string;
  readonly kind: "basic" | "swap" | "rotation" | "phase";
}

export interface TwoQutritGateSpec {
  readonly name: TwoQutritGateName;
  readonly label: string;
}

export const SINGLE_GATES: readonly SingleGateSpec[] = [
  { name: "X3", label: "X3", kind: "basic" },
  { name: "X3_DAG", label: "X3†", kind: "basic" },
  { name: "Z3", label: "Z3", kind: "basic" },
  { name: "Z3_DAG", label: "Z3†", kind: "basic" },
  { name: "H3", label: "H3", kind: "basic" },
  { name: "H3_DAG", label: "H3†", kind: "basic" },
  { name: "SWAP01", label: "SWAP01", kind: "swap" },
  { name: "SWAP12", label: "SWAP12", kind: "swap" },
  { name: "SWAP02", label: "SWAP02", kind: "swap" },
  { name: "R01", label: "R01(θ)", kind: "rotation" },
  { name: "R12", label: "R12(θ)", kind: "rotation" },
  { name: "R02", label: "R02(θ)", kind: "rotation" },
  { name: "P1", label: "P1(φ)", kind: "phase" },
  { name: "P2", label: "P2(φ)", kind: "phase" },
];

export const TWO_QUTRIT_GATES: readonly TwoQutritGateSpec[] = [
  { name: "CSUM", label: "CSUM" },
  { name: "CSUM_DAG", label: "CSUM†" },
  { name: "CZ3", label: "CZ3" },
  { name: "SWAP3", label: "SWAP3" },
];

export const QUTRIT_INITIAL_STATES: readonly QutritInitialState[] = [
  "0",
  "1",
  "2",
  "+",
  "w",
  "w2",
  "0+1",
];

export const QUTRIT_INITIAL_LABELS: Record<QutritInitialState, string> = {
  "0": "|0⟩",
  "1": "|1⟩",
  "2": "|2⟩",
  "+": "|+⟩",
  w: "|ω⟩",
  w2: "|ω²⟩",
  "0+1": "(|0⟩+|1⟩)/√2",
};

export function defaultInitialQutrits(
  initial: 0 | 1 | 2,
  mode: QutritMode,
): QutritInitialState[] {
  // Basis index `initial` is |0…0 initial⟩: the last (least significant) wire carries it.
  const last: QutritInitialState = initial === 1 ? "1" : initial === 2 ? "2" : "0";
  return Array.from({ length: mode }, (_, wire) => (wire === mode - 1 ? last : "0"));
}

/** Legacy `initial` field derived from per-wire states: only |0…0 v⟩ basis inputs map to v. */
export function deriveInitial(wires: readonly QutritInitialState[]): 0 | 1 | 2 {
  const last = wires[wires.length - 1];
  const othersZero = wires.slice(0, -1).every((w) => w === "0");
  if (!othersZero) return 0;
  return last === "1" ? 1 : last === "2" ? 2 : 0;
}

/**
 * Which quick basis button (|0…0 v⟩, v ∈ {0,1,2}) matches the current input,
 * or null when the per-wire states are anything else.
 */
export function matchBasisInitial(
  initial: 0 | 1 | 2,
  initialQutrits: readonly QutritInitialState[] | undefined,
  mode: QutritMode,
): 0 | 1 | 2 | null {
  if (initialQutrits === undefined || initialQutrits.length !== mode) return initial;
  const last = initialQutrits[mode - 1];
  const othersZero = initialQutrits.slice(0, -1).every((w) => w === "0");
  if (!othersZero) return null;
  return last === "0" ? 0 : last === "1" ? 1 : last === "2" ? 2 : null;
}

export const EMPTY_QUTRIT_STATE: QutritLabState = {
  mode: 1,
  initial: 0,
  steps: [],
  noise: { channel: "none", p: 0 },
};

export function emptyQutritState(mode: QutritMode): QutritLabState {
  return { mode, initial: 0, steps: [], noise: { channel: "none", p: 0 } };
}

export function findPreset(id: string): QutritPreset | undefined {
  return ALL_QUTRIT_PRESETS.find((preset) => preset.id === id);
}

export function inferQutritMode(doc: QutritCircuitDocument): QutritMode {
  if (doc.mode === 1 || doc.mode === 2 || doc.mode === 3) return doc.mode;
  let mode: QutritMode = 1;
  for (const step of doc.steps) {
    if (step.target === 2 || (step.kind === "two" && step.control === 2)) return 3;
    if (step.kind === "two" || step.target === 1) mode = mode < 2 ? 2 : mode;
  }
  if (doc.initialQutrits?.length === 3) return 3;
  if (doc.initialQutrits?.length === 2 && mode < 2) return 2;
  return mode;
}

export function loadPreset(id: string): QutritLabState {
  const preset = findPreset(id);
  if (!preset) throw new Error(`loadPreset: unknown preset "${id}"`);
  return {
    mode: preset.circuit.numQutrits,
    initial: toInitialBasis(preset.circuit.initial ?? 0),
    steps: [...preset.circuit.steps],
    noise: { channel: "none", p: 0 },
  };
}

export function toQutritCircuit(state: QutritLabState): QutritCircuit {
  const initialQutrits =
    state.initialQutrits !== undefined && state.initialQutrits.length === state.mode
      ? state.initialQutrits
      : undefined;
  return {
    id: "qutrit-lab",
    name: "Qutrit Lab circuit",
    numQutrits: state.mode,
    initial: state.initial,
    ...(initialQutrits !== undefined ? { initialQutrits } : {}),
    steps: state.steps,
  };
}

export function documentToLabState(doc: QutritCircuitDocument): QutritLabState {
  const mode = inferQutritMode(doc);
  const initialQutrits =
    doc.initialQutrits !== undefined && doc.initialQutrits.length === mode
      ? [...doc.initialQutrits]
      : undefined;
  return {
    mode,
    initial: doc.initial,
    ...(initialQutrits !== undefined ? { initialQutrits } : {}),
    steps: [...doc.steps],
    // Documents without a noise field (P4.1 or saved with channel "none") load noiseless.
    noise: doc.noise ?? { channel: "none", p: 0 },
  };
}

export function labStateToDocument(
  state: QutritLabState,
  name: string,
): QutritCircuitDocument {
  const initialQutrits =
    state.initialQutrits !== undefined && state.initialQutrits.length === state.mode
      ? [...state.initialQutrits]
      : undefined;
  return {
    schemaVersion: 1,
    name,
    initial: state.initial,
    mode: state.mode,
    ...(initialQutrits !== undefined ? { initialQutrits } : {}),
    steps: [...state.steps],
    noise: state.noise.channel !== "none" ? state.noise : undefined,
  };
}

export function runQutritState(state: QutritLabState): QutritCircuitResult {
  return simulateQutritCircuit(toQutritCircuit(state));
}

export function runNoisyQutritState(state: QutritLabState): NoisyCircuitResult {
  return simulateNoisyCircuit(toQutritCircuit(state), state.noise);
}

export function snapshotAt(
  result: QutritCircuitResult,
  index: number,
): QutritCircuitSnapshot {
  const clamped = Math.max(0, Math.min(index, result.snapshots.length - 1));
  return result.snapshots[clamped];
}

export function toInitialBasis(value: number): 0 | 1 | 2 {
  return value === 1 || value === 2 ? value : 0;
}

export function setInitialState(state: QutritLabState, initial: 0 | 1 | 2): QutritLabState {
  if (state.initialQutrits !== undefined && state.initialQutrits.length === state.mode) {
    return { ...state, initial, initialQutrits: defaultInitialQutrits(initial, state.mode) };
  }
  return { ...state, initial };
}

export function setInitialQutrit(
  state: QutritLabState,
  wire: QutritIndex,
  value: QutritInitialState,
): QutritLabState {
  if (wire >= state.mode) return state;
  const base =
    state.initialQutrits !== undefined && state.initialQutrits.length === state.mode
      ? [...state.initialQutrits]
      : defaultInitialQutrits(state.initial, state.mode);
  if (base[wire] === value) return state;
  base[wire] = value;
  return { ...state, initial: deriveInitial(base), initialQutrits: base };
}

export function changeQutritMode(state: QutritLabState, mode: QutritMode): QutritLabState {
  const current =
    state.initialQutrits !== undefined && state.initialQutrits.length === state.mode
      ? state.initialQutrits
      : defaultInitialQutrits(state.initial, state.mode);
  const initialQutrits = Array.from(
    { length: mode },
    (_, wire) => current[wire] ?? "0",
  );
  return {
    mode,
    initial: deriveInitial(initialQutrits),
    initialQutrits,
    steps: [],
    noise: { channel: "none", p: 0 },
  };
}

export function setNoiseChannel(state: QutritLabState, channel: NoiseChannel): QutritLabState {
  return { ...state, noise: { ...state.noise, channel } };
}

export function setNoiseP(state: QutritLabState, p: number): QutritLabState {
  // Non-finite input (e.g. a partially typed "-") keeps the previous strength.
  if (!Number.isFinite(p)) return state;
  return { ...state, noise: { ...state.noise, p: Math.max(0, Math.min(1, p)) } };
}

export function addSingleGate(
  state: QutritLabState,
  gate: SingleGateName,
  target: QutritIndex,
  angle: number,
): QutritLabState {
  if (target >= state.mode) {
    throw new Error("addSingleGate: target must be in range");
  }
  const step: QutritGateStep =
    gate === "R01" || gate === "R12" || gate === "R02"
      ? { kind: "single", gate, target, theta: angle }
      : gate === "P1" || gate === "P2"
        ? { kind: "single", gate, target, phi: angle }
        : { kind: "single", gate, target };
  return { ...state, steps: [...state.steps, step] };
}

export function addTwoQutritGate(
  state: QutritLabState,
  gate: TwoQutritGateName,
  control: QutritIndex,
  target: QutritIndex,
): QutritLabState {
  if (state.mode < 2) throw new Error("addTwoQutritGate: requires at least 2 qutrits");
  if (control >= state.mode || target >= state.mode) {
    throw new Error("addTwoQutritGate: control and target must be in range");
  }
  if (control === target) throw new Error("addTwoQutritGate: control and target must differ");
  const step: QutritGateStep = { kind: "two", gate, control, target };
  return { ...state, steps: [...state.steps, step] };
}

export function removeGate(state: QutritLabState, index: number): QutritLabState {
  return { ...state, steps: state.steps.filter((_, i) => i !== index) };
}

export function moveStep(
  state: QutritLabState,
  index: number,
  direction: "up" | "down",
): QutritLabState {
  const steps = [...state.steps];
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= steps.length) return state;
  [steps[index], steps[targetIndex]] = [steps[targetIndex], steps[index]];
  return { ...state, steps };
}

export function insertStep(
  state: QutritLabState,
  index: number,
  step: QutritGateStep,
): QutritLabState {
  const steps = [...state.steps];
  steps.splice(index, 0, step);
  return { ...state, steps };
}

export function clearGates(state: QutritLabState): QutritLabState {
  return { ...state, steps: [] };
}

export function sampleSnapshot(
  snapshot: QutritCircuitSnapshot,
  shots: number,
  seed: number,
): QutritMeasurementSample {
  return sampleQutritMeasurements(snapshot.probabilities, shots, seed);
}
