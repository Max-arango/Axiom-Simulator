// Share-link (#s=) decoding for the Ternary Lab, kept free of React so the
// notice logic (readable errors, cycle warning) is unit-testable.
//
// Notices are returned as codes, not English sentences, so the UI can render
// them in the active language and never surfaces raw validator output such as
// the JSON issue array produced by the schema shim.

import { z } from "@/lib/schema";
import { readShareFragment, decodeSharePayload } from "@/lib/share-url";
import { validate } from "./circuit";
import { parseCircuit } from "./persist";
import type { Circuit } from "./circuit";
import type { System } from "./trit";

export type TernaryShareNotice =
  | { kind: "loaded" }
  | { kind: "loaded-with-cycle" }
  | { kind: "loaded-invalid" }
  | { kind: "invalid-link"; reason: "empty" | "unreadable" }
  | { kind: "invalid-circuit" };

export interface TernaryHashState {
  system: System;
  module: "circuits";
  initialCircuit: Circuit | undefined;
  notice: TernaryShareNotice | null;
  /** False when the URL carries no share fragment (plain /ternary). */
  hasFragment: boolean;
}

const shareSchema = z
  .object({ version: z.unknown().optional(), circuit: z.unknown().optional() })
  .passthrough();

export function decodeTernaryShareFragment(fragment: string): TernaryHashState {
  const fallback = (
    notice: TernaryShareNotice,
  ): TernaryHashState => ({
    system: "balanced",
    module: "circuits",
    initialCircuit: undefined,
    notice,
    hasFragment: true,
  });

  if (fragment.trim() === "") {
    return fallback({ kind: "invalid-link", reason: "empty" });
  }

  const decodeRes = decodeSharePayload(fragment, {
    lab: "ternary",
    schema: shareSchema,
  });
  if (!decodeRes.ok) {
    return fallback({ kind: "invalid-link", reason: "unreadable" });
  }

  const parseRes = parseCircuit(decodeRes.data);
  if (!parseRes.ok) {
    return fallback({ kind: "invalid-circuit" });
  }

  const circuit = parseRes.circuit;
  const validation = validate(circuit);
  const cyclic = validation.errors.some((error) => error.includes("cycle"));
  return {
    system: circuit.system,
    module: "circuits",
    initialCircuit: circuit,
    notice: cyclic
      ? { kind: "loaded-with-cycle" }
      : validation.ok
        ? { kind: "loaded" }
        : { kind: "loaded-invalid" },
    hasFragment: true,
  };
}

/** Decode the share fragment of a location hash; null when there is none. */
export function decodeTernaryHash(hash: string): TernaryHashState | null {
  const fragment = readShareFragment(hash);
  if (fragment === null) return null;
  return decodeTernaryShareFragment(fragment);
}
