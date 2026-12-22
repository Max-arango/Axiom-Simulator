const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: { message: string } };

/**
 * Structural validator interface satisfied by both Zod schemas and lightweight
 * zero-dependency validators, avoiding an eager Zod runtime import in client
 * bundles.
 */
export interface SafeParseSchema<T> {
  safeParse(input: unknown): SafeParseResult<T>;
}

function hasForbiddenKeys(obj: unknown): boolean {
  if (obj === null || typeof obj !== "object") return false;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      if (hasForbiddenKeys(item)) return true;
    }
    return false;
  }
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (hasForbiddenKeys((obj as Record<string, unknown>)[key])) return true;
  }
  return false;
}

export interface ShareEnvelope {
  v: 1;
  lab: string;
  data: unknown;
}

export const ShareEnvelopeSchema: SafeParseSchema<ShareEnvelope> = {
  safeParse(input: unknown): SafeParseResult<ShareEnvelope> {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return { success: false, error: { message: "Share envelope must be an object" } };
    }
    const rec = input as Record<string, unknown>;
    if (rec.v !== 1) {
      return { success: false, error: { message: "Invalid envelope version: expected 1" } };
    }
    if (typeof rec.lab !== "string") {
      return { success: false, error: { message: "Invalid envelope lab: expected string" } };
    }
    return {
      success: true,
      data: { v: 1, lab: rec.lab, data: rec.data },
    };
  },
};

function stringToUtf8Bytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function utf8BytesToString(bytes: Uint8Array): string {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  return decoder.decode(bytes);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const len = bytes.byteLength;
  const chunk = 0x8000;
  for (let i = 0; i < len; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(base64url: string): Uint8Array {
  if (!/^[A-Za-z0-9\-_]+$/.test(base64url)) {
    throw new Error("Invalid base64url characters");
  }
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = base64.length % 4;
  const padded = pad === 0 ? base64 : base64 + "=".repeat(4 - pad);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface BuildShareUrlOptions<T> {
  baseUrl: string;
  lab: string;
  data: T;
  schema?: SafeParseSchema<unknown>;
  maxLength?: number;
}

export type BuildShareUrlResult =
  | { ok: true; url: string; length: number }
  | { ok: false; reason: "too-large" | "encode-failed"; fallbackJson: string };

export function buildShareUrl<T>(options: BuildShareUrlOptions<T>): BuildShareUrlResult {
  const { baseUrl, lab, data, schema, maxLength = 8000 } = options;
  if (schema) {
    const parseRes = schema.safeParse(data);
    if (!parseRes.success) {
      return { ok: false, reason: "encode-failed", fallbackJson: JSON.stringify(data, null, 2) };
    }
  }
  const envelope: ShareEnvelope = {
    v: 1,
    lab,
    data,
  };
  let json: string;
  try {
    json = JSON.stringify(envelope);
  } catch {
    return { ok: false, reason: "encode-failed", fallbackJson: JSON.stringify(data, null, 2) };
  }

  let encoded: string;
  try {
    const bytes = stringToUtf8Bytes(json);
    encoded = "v1b." + bytesToBase64Url(bytes);
  } catch {
    return { ok: false, reason: "encode-failed", fallbackJson: JSON.stringify(data, null, 2) };
  }

  if (encoded.length > maxLength) {
    return { ok: false, reason: "too-large", fallbackJson: JSON.stringify(data, null, 2) };
  }

  const cleanBase = baseUrl.split("#")[0];
  const url = `${cleanBase}#s=${encoded}`;
  return { ok: true, url, length: encoded.length };
}

export function readShareFragment(hash: string): string | null {
  if (!hash) return null;
  const cleanHash = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!cleanHash) return null;

  const pairs = cleanHash.split("&");
  for (const pair of pairs) {
    const eq = pair.indexOf("=");
    let val: string;
    if (eq !== -1) {
      const key = pair.slice(0, eq).trim();
      if (key === "s") {
        val = pair.slice(eq + 1).trim();
      } else {
        continue;
      }
    } else {
      if (pair.startsWith("s=")) {
        val = pair.slice(2).trim();
      } else {
        continue;
      }
    }
    try {
      return decodeURIComponent(val);
    } catch {
      return val;
    }
  }
  return null;
}

export type DecodeResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "malformed" | "unsupported-version" | "lab-mismatch" | "schema" | "too-large"; error: string };

export function decodeSharePayload<T>(
  encoded: string,
  options: { lab: string; schema: SafeParseSchema<T>; maxLength?: number },
): DecodeResult<T> {
  const { lab, schema, maxLength = 10000 } = options;
  if (typeof encoded !== "string") {
    return { ok: false, reason: "malformed", error: "Encoded payload must be a string" };
  }
  if (encoded.length > maxLength) {
    return { ok: false, reason: "too-large", error: `Encoded payload exceeds maximum length (${encoded.length} > ${maxLength})` };
  }
  if (!encoded.startsWith("v1b.")) {
    return { ok: false, reason: "unsupported-version", error: "Unsupported or missing format prefix" };
  }

  const parts = encoded.split(".");
  if (parts.length < 2 || parts[0] !== "v1b") {
    return { ok: false, reason: "unsupported-version", error: "Invalid format prefix structure" };
  }
  const base64Part = parts.slice(1).join(".");

  let bytes: Uint8Array;
  try {
    bytes = base64UrlToBytes(base64Part);
  } catch (err) {
    return { ok: false, reason: "malformed", error: err instanceof Error ? err.message : "Base64 decoding failed" };
  }

  let jsonStr: string;
  try {
    jsonStr = utf8BytesToString(bytes);
  } catch (err) {
    return { ok: false, reason: "malformed", error: err instanceof Error ? err.message : "UTF-8 decoding failed" };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(jsonStr);
  } catch (err) {
    return { ok: false, reason: "malformed", error: err instanceof Error ? err.message : "JSON parsing failed" };
  }

  if (hasForbiddenKeys(raw)) {
    return { ok: false, reason: "malformed", error: "Forbidden prototype pollution keys detected" };
  }

  const envelopeRes = ShareEnvelopeSchema.safeParse(raw);
  if (!envelopeRes.success) {
    return { ok: false, reason: "malformed", error: envelopeRes.error.message };
  }

  const envelope = envelopeRes.data;
  if (envelope.v !== 1) {
    return { ok: false, reason: "unsupported-version", error: `Unsupported envelope version: ${envelope.v}` };
  }

  if (envelope.lab !== lab) {
    return { ok: false, reason: "lab-mismatch", error: `Lab mismatch: expected '${lab}', got '${envelope.lab}'` };
  }

  const dataRes = schema.safeParse(envelope.data);
  if (!dataRes.success) {
    return { ok: false, reason: "schema", error: dataRes.error.message };
  }

  return { ok: true, data: dataRes.data };
}
