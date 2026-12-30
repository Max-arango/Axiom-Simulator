// Share-link (#s=) decoding for the CPU Lab. Pure (no React) so tests stay
// deterministic and UI can map reasons to bilingual notices.

import { buildShareUrl, decodeSharePayload, readShareFragment } from "@/lib/share-url";
import { CpuProgramDocumentSchema, type CpuProgramDocument } from "./serialization";

export type CpuShareDecodeResult =
  | { ok: true; name: string; source: string }
  | { ok: false; reason: "empty" | "unreadable" | "invalid-program" | "too-large" };

export const CPU_SHARE_MAX_FRAGMENT = 8000;

const CPU_SHARE_DOC_SCHEMA = CpuProgramDocumentSchema;

export function buildCpuShareUrl(options: {
  name: string;
  source: string;
  baseUrl?: string;
  maxLength?: number;
}): ReturnType<typeof buildShareUrl<CpuProgramDocument>> {
  const { name, source, baseUrl = "/cpu", maxLength = CPU_SHARE_MAX_FRAGMENT } = options;
  const data: CpuProgramDocument = { schemaVersion: 1, name, source };
  return buildShareUrl({
    baseUrl,
    lab: "cpu",
    data,
    schema: CPU_SHARE_DOC_SCHEMA,
    maxLength,
  });
}

export function decodeCpuShareFragment(fragment: string): CpuShareDecodeResult {
  if (fragment.trim() === "") {
    return { ok: false, reason: "empty" };
  }
  if (fragment.length > CPU_SHARE_MAX_FRAGMENT) {
    return { ok: false, reason: "too-large" };
  }

  const decoded = decodeSharePayload<CpuProgramDocument>(fragment, {
    lab: "cpu",
    schema: CPU_SHARE_DOC_SCHEMA,
    maxLength: CPU_SHARE_MAX_FRAGMENT,
  });
  if (!decoded.ok) {
    if (decoded.reason === "too-large") return { ok: false, reason: "too-large" };
    if (decoded.reason === "schema" || decoded.reason === "lab-mismatch") {
      return { ok: false, reason: "invalid-program" };
    }
    return { ok: false, reason: "unreadable" };
  }

  return { ok: true, name: decoded.data.name, source: decoded.data.source };
}

/** Decode the CPU share fragment from a location hash; null when absent. */
export function decodeCpuHash(hash: string): CpuShareDecodeResult | null {
  const fragment = readShareFragment(hash);
  if (fragment === null) return null;
  return decodeCpuShareFragment(fragment);
}
