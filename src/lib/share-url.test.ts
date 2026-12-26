import { describe, expect, it } from "vitest";
import { z } from "@/lib/schema";
import {
  buildShareUrl,
  decodeSharePayload,
  readShareFragment,
} from "./share-url";

const testSchema = z.object({
  message: z.string(),
  value: z.number(),
});

describe("share-url codec and utility", () => {
  it("roundtrips simple data including unicode", () => {
    const data = { message: "Hello, 🔬 Qutrit & Ternary! 🚀", value: 42 };
    const buildRes = buildShareUrl({
      baseUrl: "https://example.com/lab",
      lab: "testlab",
      data,
      schema: testSchema,
    });
    expect(buildRes.ok).toBe(true);
    if (!buildRes.ok) return;

    expect(buildRes.url).toContain("https://example.com/lab#s=v1b.");
    const fragment = readShareFragment(buildRes.url);
    expect(fragment).not.toBeNull();
    if (!fragment) return;

    const decodeRes = decodeSharePayload(fragment, {
      lab: "testlab",
      schema: testSchema,
    });
    expect(decodeRes.ok).toBe(true);
    if (!decodeRes.ok) return;
    expect(decodeRes.data).toEqual(data);
  });

  it("handles size limit fallback (too-large)", () => {
    const largeMessage = "a".repeat(10000);
    const data = { message: largeMessage, value: 1 };
    const buildRes = buildShareUrl({
      baseUrl: "https://example.com/lab",
      lab: "testlab",
      data,
      schema: testSchema,
      maxLength: 100,
    });
    expect(buildRes.ok).toBe(false);
    if (buildRes.ok) return;
    expect(buildRes.reason).toBe("too-large");
    expect(typeof buildRes.fallbackJson).toBe("string");
  });

  it("rejects unknown prefixes", () => {
    const decodeRes = decodeSharePayload("v2b.abc123xyz", {
      lab: "testlab",
      schema: testSchema,
    });
    expect(decodeRes.ok).toBe(false);
    if (decodeRes.ok) return;
    expect(decodeRes.reason).toBe("unsupported-version");
  });

  it("rejects corrupt or malformed payloads", () => {
    const badPayloads = [
      "v1b.not-valid-base64!!!",
      "v1b.eyJpbnZhbGlkX2pzb24=", // base64 for invalid json or bad structure
    ];
    for (const p of badPayloads) {
      const res = decodeSharePayload(p, { lab: "testlab", schema: testSchema });
      expect(res.ok).toBe(false);
    }
  });

  it("rejects oversized encoded strings before decoding", () => {
    const hugeEncoded = "v1b." + "a".repeat(20000);
    const res = decodeSharePayload(hugeEncoded, {
      lab: "testlab",
      schema: testSchema,
      maxLength: 1000,
    });
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.reason).toBe("too-large");
  });

  it("rejects lab mismatch", () => {
    const data = { message: "hi", value: 1 };
    const buildRes = buildShareUrl({
      baseUrl: "https://example.com",
      lab: "lab-a",
      data,
      schema: testSchema,
    });
    expect(buildRes.ok).toBe(true);
    if (!buildRes.ok) return;

    const fragment = readShareFragment(buildRes.url);
    expect(fragment).not.toBeNull();
    if (!fragment) return;

    const decodeRes = decodeSharePayload(fragment, {
      lab: "lab-b",
      schema: testSchema,
    });
    expect(decodeRes.ok).toBe(false);
    if (decodeRes.ok) return;
    expect(decodeRes.reason).toBe("lab-mismatch");
  });

  it("rejects zod schema validation failures", () => {
    const data = { message: "hi", value: "not-a-number" as unknown as number };
    const buildRes = buildShareUrl({
      baseUrl: "https://example.com",
      lab: "testlab",
      data: { message: "hi", value: 123 },
      schema: testSchema,
    });
    expect(buildRes.ok).toBe(true);
    if (!buildRes.ok) return;

    // Tamper payload or test with schema mismatch
    const fragment = readShareFragment(buildRes.url);
    if (!fragment) return;

    const strictSchema = z.object({ message: z.string(), value: z.number().min(1000) });
    const decodeRes = decodeSharePayload(fragment, {
      lab: "testlab",
      schema: strictSchema,
    });
    expect(decodeRes.ok).toBe(false);
    if (decodeRes.ok) return;
    expect(decodeRes.reason).toBe("schema");
  });

  it("parses various hash fragment formats correctly", () => {
    expect(readShareFragment("#s=abc123xyz")).toBe("abc123xyz");
    expect(readShareFragment("s=abc123xyz")).toBe("abc123xyz");
    expect(readShareFragment("#tab=statevector&s=abc123xyz")).toBe("abc123xyz");
    expect(readShareFragment("#x&s=foo%2Fbar")).toBe("foo/bar");
    expect(readShareFragment("#other=1")).toBeNull();
    expect(readShareFragment("")).toBeNull();
  });

  it("never throws on malformed inputs", () => {
    expect(() => decodeSharePayload("", { lab: "a", schema: testSchema })).not.toThrow();
    expect(() => decodeSharePayload("v1b.@@@", { lab: "a", schema: testSchema })).not.toThrow();
    expect(() => readShareFragment("")).not.toThrow();
  });

  it("accepts zod schema whose output differs from T", () => {
    const data = { message: "test", value: 123 };
    const schema = z.object({ message: z.string(), value: z.unknown() });
    const buildRes = buildShareUrl({
      baseUrl: "https://example.com",
      lab: "testlab",
      data,
      schema,
    });
    expect(buildRes.ok).toBe(true);
  });

  it("readShareFragment returns raw value on invalid percent encoding", () => {
    expect(readShareFragment("#s=v1b.%ZZ")).toBe("v1b.%ZZ");
  });
});
