import type {
  NumQutrits,
  QutritGateStep,
  QutritIndex,
  SingleGateName,
  TwoQutritGateName,
} from "@/lib/qutrit";
import { SINGLE_GATES, TWO_QUTRIT_GATES } from "./qutrit-model";

/** Custom MIME type for gate drags that start in the Qutrit Lab palette. */
export const QUTRIT_GATE_MIME = "application/x-axiom-qutrit-gate";

/** Custom MIME type for drags that start from an already-placed circuit step. */
export const QUTRIT_STEP_MIME = "application/x-axiom-qutrit-step";

export type QutritDragPayload =
  | { readonly kind: "single"; readonly gate: SingleGateName; readonly angle: number }
  | {
      readonly kind: "two";
      readonly gate: TwoQutritGateName;
      readonly control: QutritIndex;
      readonly target: QutritIndex;
    };

export interface QutritStepDragPayload {
  readonly kind: "step";
  readonly index: number;
}

function isSingleGate(value: unknown): value is SingleGateName {
  return typeof value === "string" && SINGLE_GATES.some((gate) => gate.name === value);
}

function isTwoGate(value: unknown): value is TwoQutritGateName {
  return typeof value === "string" && TWO_QUTRIT_GATES.some((gate) => gate.name === value);
}

function isWire(value: unknown): value is QutritIndex {
  return value === 0 || value === 1 || value === 2;
}

/** Validates an untrusted drag payload (JSON text) into a typed gate payload. */
export function parseDragPayload(raw: string): QutritDragPayload | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (record.kind === "single" && isSingleGate(record.gate)) {
    const angle = typeof record.angle === "number" && Number.isFinite(record.angle) ? record.angle : 0;
    return { kind: "single", gate: record.gate, angle };
  }
  if (
    record.kind === "two" &&
    isTwoGate(record.gate) &&
    isWire(record.control) &&
    isWire(record.target) &&
    record.control !== record.target
  ) {
    return { kind: "two", gate: record.gate, control: record.control, target: record.target };
  }
  return null;
}

/** Validates a placed-step drag payload (JSON text). */
export function parseStepDragPayload(raw: string): QutritStepDragPayload | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (
    record.kind === "step" &&
    typeof record.index === "number" &&
    Number.isInteger(record.index) &&
    record.index >= 0
  ) {
    return { kind: "step", index: record.index };
  }
  return null;
}

/**
 * Converts a dropped palette gate into a circuit step placed on `wire`.
 * Single-qutrit gates act on the wire they were dropped on; two-qutrit gates
 * use that wire as their target and a valid other wire as control.
 */
export function payloadToStep(
  payload: QutritDragPayload,
  wire: QutritIndex,
  mode: NumQutrits,
): QutritGateStep | null {
  if (payload.kind === "single") {
    const target: QutritIndex = mode === 1 ? 0 : wire < mode ? wire : 0;
    const gate = payload.gate;
    if (gate === "R01" || gate === "R12" || gate === "R02") {
      return { kind: "single", gate, target, theta: payload.angle };
    }
    if (gate === "P1" || gate === "P2") {
      return { kind: "single", gate, target, phi: payload.angle };
    }
    return { kind: "single", gate, target };
  }
  if (mode < 2) return null;
  const target: QutritIndex = wire < mode ? wire : 0;
  let control: QutritIndex = payload.control;
  if (control === target || control >= mode) control = target === 0 ? 1 : 0;
  if (control === target || control >= mode) return null;
  return { kind: "two", gate: payload.gate, control, target };
}

/**
 * Moves step `from` to insertion slot `toIndex` (0..steps.length; `steps.length`
 * means the end). Out-of-range or no-op moves return the original array.
 */
export function moveStep(
  steps: readonly QutritGateStep[],
  from: number,
  toIndex: number,
): readonly QutritGateStep[] {
  if (!Number.isInteger(from) || from < 0 || from >= steps.length) return steps;
  if (!Number.isFinite(toIndex)) return steps;
  const insertion = Math.max(0, Math.min(steps.length, Math.trunc(toIndex)));
  if (insertion === from || insertion === from + 1) return steps;
  const next = [...steps];
  const [moved] = next.splice(from, 1);
  const adjusted = insertion > from ? insertion - 1 : insertion;
  next.splice(adjusted, 0, moved);
  return next;
}

/**
 * Moves a single-qutrit step to `wire` (0..mode-1). Two-qutrit steps keep both
 * endpoints and are returned unchanged when the wire is valid.
 */
export function moveStepToWire(
  step: QutritGateStep,
  wire: QutritIndex,
  mode: NumQutrits,
): QutritGateStep {
  if (mode === 1 || wire >= mode) return step;
  if (step.kind === "single") return step.target === wire ? step : { ...step, target: wire };
  return step;
}
