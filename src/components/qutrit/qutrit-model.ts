import {
  QUTRIT_PRESETS,
  sampleQutritMeasurements,
  simulateQutritCircuit,
  type QutritCircuit,
  type QutritCircuitResult,
  type QutritCircuitSnapshot,
  type QutritGateStep,
  type QutritMeasurementSample,
  type QutritPreset,
  type SingleGateName,
  type TwoQutritGateName,
  simulateNoisyCircuit,
  type NoiseChannel,
  type NoisyCircuitResult,
} from "@/lib/qutrit";

export type QutritMode = 1 | 2;

export interface QutritLabState {
  readonly mode: QutritMode;
  readonly initial: 0 | 1 | 2;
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
  return QUTRIT_PRESETS.find((preset) => preset.id === id);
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
  return {
    id: "qutrit-lab",
    name: "Qutrit Lab circuit",
    numQutrits: state.mode,
    initial: state.initial,
    steps: state.steps,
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
  return { ...state, initial };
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
  target: 0 | 1,
  angle: number,
): QutritLabState {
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
  control: 0 | 1,
  target: 0 | 1,
): QutritLabState {
  if (state.mode !== 2) throw new Error("addTwoQutritGate: requires 2-qutrit mode");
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
