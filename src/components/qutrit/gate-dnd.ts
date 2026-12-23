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

export type QutritDragPayload =
  | { readonly kind: "single"; readonly gate: SingleGateName; readonly angle: number }
  | {
      readonly kind: "two";
      readonly gate: TwoQutritGateName;
      readonly control: 0 | 1;
      readonly target: 0 | 1;
    };

function isSingleGate(value: unknown): value is SingleGateName {
  return typeof value === "string" && SINGLE_GATES.some((gate) => gate.name === value);
}

function isTwoGate(value: unknown): value is TwoQutritGateName {
  return typeof value === "string" && TWO_QUTRIT_GATES.some((gate) => gate.name === value);
}

function isWire(value: unknown): value is 0 | 1 {
  return value === 0 || value === 1;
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

/**
 * Converts a dropped palette gate into a circuit step placed on `wire`.
 * Single-qutrit gates act on the wire they were dropped on; two-qutrit gates
 * use that wire as their target and the other wire as control.
 */
export function payloadToStep(
  payload: QutritDragPayload,
  wire: QutritIndex,
  mode: NumQutrits,
): QutritGateStep | null {
  if (payload.kind === "single") {
    const target: QutritIndex = mode === 1 ? 0 : wire;
    const gate = payload.gate;
    if (gate === "R01" || gate === "R12" || gate === "R02") {
      return { kind: "single", gate, target, theta: payload.angle };
    }
    if (gate === "P1" || gate === "P2") {
      return { kind: "single", gate, target, phi: payload.angle };
    }
    return { kind: "single", gate, target };
  }
  if (mode !== 2) return null;
  const control: 0 | 1 = wire === 0 ? 1 : 0;
  return { kind: "two", gate: payload.gate, control, target: wire };
}
