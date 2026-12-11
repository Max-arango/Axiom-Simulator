// Bilinear sample of a nodal field. Node k sits at k/(n−1), the same placement
// as the thermal plate and the probe. u = 0 is the first x node, v = 0 is the
// first y node (the top of the screen, since physical y increases downward).

import { InvalidInputError } from "@/simulator/mathlab/core/errors.ts";

export function bilinearTemperature(
  field: readonly (readonly number[])[],
  u: number,
  v: number,
): number {
  const nx = field.length;
  if (nx < 2) throw new InvalidInputError("bilinear sample needs at least 2 columns");
  const ny = field[0]?.length ?? 0;
  if (ny < 2) throw new InvalidInputError("bilinear sample needs at least 2 rows");
  if (!Number.isFinite(u) || !Number.isFinite(v)) {
    throw new InvalidInputError("bilinear sample coordinates must be finite");
  }
  const uu = Math.max(0, Math.min(1, u));
  const vv = Math.max(0, Math.min(1, v));
  const fx = uu * (nx - 1);
  const fy = vv * (ny - 1);
  const i0 = Math.floor(fx);
  const j0 = Math.floor(fy);
  const i1 = Math.min(nx - 1, i0 + 1);
  const j1 = Math.min(ny - 1, j0 + 1);
  const tx = fx - i0;
  const ty = fy - j0;
  const row0 = field[i0];
  const row1 = field[i1];
  if (!row0 || row0.length !== ny || !row1 || row1.length !== ny) {
    throw new InvalidInputError("bilinear sample field is ragged");
  }
  const t00 = row0[j0];
  const t10 = row1[j0];
  const t01 = row0[j1];
  const t11 = row1[j1];
  if (!Number.isFinite(t00) || !Number.isFinite(t10) || !Number.isFinite(t01) || !Number.isFinite(t11)) {
    throw new InvalidInputError("bilinear sample received a non-finite temperature");
  }
  return (1 - tx) * (1 - ty) * t00 + tx * (1 - ty) * t10 + (1 - tx) * ty * t01 + tx * ty * t11;
}
