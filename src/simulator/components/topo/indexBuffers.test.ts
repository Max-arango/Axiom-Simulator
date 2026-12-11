import { describe, it, expect } from "vitest";
import { selectIndexBuffer } from "./indexBuffers";

describe("FINDING-015: index buffer + draw type are selected together", () => {
  it("extension present: Uint32Array kept as-is with UNSIGNED_INT, whatever the values", () => {
    const big = new Uint32Array([0, 1, 65536, 4294967295]);
    const sel = selectIndexBuffer(big, true);
    expect(sel.type).toBe("UNSIGNED_INT");
    expect(sel.buffer).toBe(big); // same buffer, no copy, no downgrade
    expect(sel.buffer).toBeInstanceOf(Uint32Array);
  });
  it("extension absent, small indices: converted to Uint16Array with UNSIGNED_SHORT", () => {
    const src = new Uint32Array([0, 1, 2, 17]);
    const sel = selectIndexBuffer(src, false);
    expect(sel.type).toBe("UNSIGNED_SHORT");
    expect(sel.buffer).toBeInstanceOf(Uint16Array);
    expect(Array.from(sel.buffer)).toEqual([0, 1, 2, 17]);
  });
  it("extension absent: max index 65535 still fits UNSIGNED_SHORT", () => {
    const sel = selectIndexBuffer(new Uint32Array([0, 65535]), false);
    expect(sel.type).toBe("UNSIGNED_SHORT");
    expect(sel.buffer).toBeInstanceOf(Uint16Array);
    expect(sel.buffer[1]).toBe(65535);
  });
  it("extension absent: max index 65536 fails EXPLICITLY before any draw", () => {
    expect(() => selectIndexBuffer(new Uint32Array([0, 65536]), false)).toThrowError(/65536/);
    expect(() => selectIndexBuffer(new Uint32Array([0, 65536]), false)).toThrowError(/OES_element_index_uint/);
  });
  it("maxIndex is computed by VALUE, never by indices.length", () => {
    // Long array with small values → fine without the extension.
    const long = new Uint32Array(100000);
    long[99999] = 5;
    expect(selectIndexBuffer(long, false).type).toBe("UNSIGNED_SHORT");
    // Tiny array with a huge value → must fail (value-based, not length-based).
    expect(() => selectIndexBuffer(new Uint32Array([65536]), false)).toThrowError(/65536/);
  });
  it("boundary is exact: 65535 accepted, 65536 rejected", () => {
    expect(selectIndexBuffer(new Uint32Array([65535]), false).type).toBe("UNSIGNED_SHORT");
    expect(() => selectIndexBuffer(new Uint32Array([65536]), false)).toThrowError();
  });
  it("empty buffer without the extension: valid empty UNSIGNED_SHORT", () => {
    const sel = selectIndexBuffer(new Uint32Array([]), false);
    expect(sel.type).toBe("UNSIGNED_SHORT");
    expect(sel.buffer).toBeInstanceOf(Uint16Array);
    expect(sel.buffer.length).toBe(0);
  });
});
