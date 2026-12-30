import { describe, expect, it } from "vitest";
import { buildShareUrl, decodeSharePayload, readShareFragment } from "@/lib/share-url";
import {
  CPU_SHARE_MAX_FRAGMENT,
  buildCpuShareUrl,
  decodeCpuHash,
  decodeCpuShareFragment,
} from "./share-state";
import { CpuProgramDocumentSchema } from "./serialization";

const SAMPLE = { schemaVersion: 1 as const, name: "Hello", source: "LDI R1, 1\nHALT\n" };

function hashOf(url: string): string {
  const i = url.indexOf("#");
  return i >= 0 ? url.slice(i) : "";
}

function goodFragment(): string {
  const built = buildShareUrl({ baseUrl: "/cpu", lab: "cpu", data: SAMPLE });
  expect(built.ok).toBe(true);
  if (!built.ok) throw new Error("expected ok");
  const frag = readShareFragment(hashOf(built.url));
  expect(frag).not.toBeNull();
  return frag ?? "";
}

describe("cpu share-state", () => {
  it("round-trips a valid cpu program share fragment", () => {
    const frag = goodFragment();
    const decoded = decodeCpuShareFragment(frag);
    expect(decoded).toEqual({ ok: true, name: "Hello", source: "LDI R1, 1\nHALT\n" });

    const envelope = decodeSharePayload<typeof SAMPLE>(frag, {
      lab: "cpu",
      schema: CpuProgramDocumentSchema,
    });
    expect(envelope.ok).toBe(true);
    if (envelope.ok) {
      expect(envelope.data.name).toBe("Hello");
      expect(envelope.data.source).toBe("LDI R1, 1\nHALT\n");
    }
  });

  it("returns null when hash has no #s fragment", () => {
    expect(decodeCpuHash("")).toBeNull();
    expect(decodeCpuHash("#foo=1")).toBeNull();
  });

  it("rejects empty fragment", () => {
    expect(decodeCpuShareFragment("")).toEqual({ ok: false, reason: "empty" });
    expect(decodeCpuShareFragment("   ")).toEqual({ ok: false, reason: "empty" });
  });

  it("rejects unreadable fragment", () => {
    expect(decodeCpuShareFragment("v1b.!!!not-base64!!!")).toEqual({
      ok: false,
      reason: "unreadable",
    });
    expect(decodeCpuShareFragment("garbage")).toEqual({ ok: false, reason: "unreadable" });
  });

  it("rejects wrong-lab envelope", () => {
    const built = buildShareUrl({
      baseUrl: "/ternary",
      lab: "ternary",
      data: { version: 1, circuit: { system: "balanced", nodes: [], edges: [], inputs: {} } },
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const frag = readShareFragment(hashOf(built.url)) ?? "";
    expect(decodeCpuShareFragment(frag)).toEqual({ ok: false, reason: "invalid-program" });
  });

  it("rejects schema-invalid cpu payload", () => {
    const built = buildShareUrl({
      baseUrl: "/cpu",
      lab: "cpu",
      data: { schemaVersion: 1, name: "x" }, // missing source
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const frag = readShareFragment(hashOf(built.url)) ?? "";
    expect(decodeCpuShareFragment(frag)).toEqual({ ok: false, reason: "invalid-program" });
  });

  it("rejects source that exceeds cpu limits via schema", () => {
    const huge = "a".repeat(70_000);
    const built = buildShareUrl({
      baseUrl: "/cpu",
      lab: "cpu",
      data: { schemaVersion: 1, name: "big", source: huge },
    });
    // build may fail or produce a fragment; decoder must reject in either case
    if (built.ok) {
      const frag = readShareFragment(hashOf(built.url)) ?? "";
      const res = decodeCpuShareFragment(frag);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(["too-large", "invalid-program"]).toContain(res.reason);
    } else {
      expect(built.reason).toBe("too-large");
    }
  });

  it("caps fragment length (too-large)", () => {
    const long = "x".repeat(CPU_SHARE_MAX_FRAGMENT + 10);
    expect(decodeCpuShareFragment(long)).toEqual({ ok: false, reason: "too-large" });
  });

  it("buildCpuShareUrl builds /cpu link with schema", () => {
    const res = buildCpuShareUrl({ name: "N", source: "HALT\n" });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.url).toContain("/cpu#s=v1b.");
    const frag = readShareFragment(hashOf(res.url)) ?? "";
    const decoded = decodeCpuShareFragment(frag);
    expect(decoded).toEqual({ ok: true, name: "N", source: "HALT\n" });
  });

  it("buildCpuShareUrl rejects oversized payload", () => {
    const res = buildCpuShareUrl({ name: "N", source: "A".repeat(9000) });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("too-large");
  });
});
