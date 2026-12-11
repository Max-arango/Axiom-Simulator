/**
 * FINDING-015: element-index buffer + draw type selected TOGETHER.
 *
 * WebGL1 only accepts UNSIGNED_SHORT element arrays unless the
 * OES_element_index_uint extension is present — and the buffer object handed
 * to bufferData must MATCH the type passed to drawElements. Uploading a
 * Uint32Array and drawing with UNSIGNED_SHORT silently renders garbage.
 *
 * This pure helper decides both at once:
 *   - extension present            ⇒ keep Uint32Array + UNSIGNED_INT;
 *   - extension absent             ⇒ convert to Uint16Array + UNSIGNED_SHORT,
 *     but ONLY if the largest index VALUE fits 16 bits (≤ 65535). Otherwise it
 *     throws an explicit error BEFORE any draw happens — never a silent
 *     downgrade. maxIndex is computed by VALUE of the indices, never by the
 *     array length.
 */

export type IndexType = "UNSIGNED_INT" | "UNSIGNED_SHORT";

export interface IndexSelection {
  /** Buffer whose element type MATCHES `type` (converted when downgrading). */
  buffer: Uint32Array | Uint16Array;
  /** Symbolic GL type; the caller maps it to gl.UNSIGNED_INT / gl.UNSIGNED_SHORT. */
  type: IndexType;
}

/** GL enum values (for callers/tests that want the raw numbers). */
export const GL_UNSIGNED_INT = 0x1405;
export const GL_UNSIGNED_SHORT = 0x1403;

export function selectIndexBuffer(indices: Uint32Array, hasUintExtension: boolean): IndexSelection {
  if (hasUintExtension) return { buffer: indices, type: "UNSIGNED_INT" };

  // No extension: every index VALUE must fit in 16 bits.
  let maxIndex = 0;
  for (let i = 0; i < indices.length; i++) {
    if (indices[i] > maxIndex) maxIndex = indices[i];
  }
  if (maxIndex > 65535)
    throw new Error(
      `cannot render this mesh without the OES_element_index_uint extension: max index value ${maxIndex} exceeds the UNSIGNED_SHORT limit 65535`,
    );
  return { buffer: new Uint16Array(indices), type: "UNSIGNED_SHORT" };
}
