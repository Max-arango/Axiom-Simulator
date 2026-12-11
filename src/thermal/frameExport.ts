// One time slice of a thermal march, as the canonical JSON snapshot and the
// matching CSV. The workspace download buttons call this and do not format
// the field themselves.

import {
  fieldSnapshotCsv,
  fieldSnapshotFromVolume,
  fieldSnapshotJson,
  type FieldSnapshot,
} from "@/simulator/mathlab/pde/fieldSnapshot.ts";

export interface ThermalFrame {
  x: readonly number[];
  y: readonly number[];
  t: readonly number[];
  u: readonly (readonly (readonly number[])[])[];
  method: string;
}

export function thermalFrameSnapshot(frame: ThermalFrame, timeIndex: number): FieldSnapshot {
  const time = frame.t[timeIndex];
  return fieldSnapshotFromVolume(frame.x, frame.y, frame.u, timeIndex, {
    t: time,
    method: frame.method,
  });
}

export function thermalFrameJson(frame: ThermalFrame, timeIndex: number): string {
  return fieldSnapshotJson(thermalFrameSnapshot(frame, timeIndex));
}

export function thermalFrameCsv(frame: ThermalFrame, timeIndex: number): string {
  return fieldSnapshotCsv(thermalFrameSnapshot(frame, timeIndex));
}
