import { describe, it, expect } from "vitest";
// Pure picking logic exported by the component module (no WebGL, no DOM).
import { selectVertex, PICK_THRESHOLD_PX, type PickCandidate } from "./TopoSurface";

const cand = (index: number, x: number, y: number, z: number): PickCandidate => ({ index, x, y, z });

describe("FINDING-014: picking threshold (empty clicks select nothing)", () => {
  it("no candidates at all ⇒ -1", () => {
    expect(selectVertex([], 0, 0, PICK_THRESHOLD_PX)).toBe(-1);
  });
  it("a lone candidate outside the threshold ⇒ -1, never a far vertex", () => {
    expect(selectVertex([cand(7, 50, 0, 0)], 0, 0, PICK_THRESHOLD_PX)).toBe(-1);
  });
  it("a candidate exactly ON the threshold circle is accepted (inclusive)", () => {
    const d = PICK_THRESHOLD_PX;
    expect(selectVertex([cand(3, d, 0, 0)], 0, 0, PICK_THRESHOLD_PX)).toBe(3);
    expect(selectVertex([cand(3, d + 0.001, 0, 0)], 0, 0, PICK_THRESHOLD_PX)).toBe(-1);
  });
  it("among passing candidates the closest in 2D wins when z is equal", () => {
    const cs = [cand(0, 4, 0, 0), cand(1, 2, 0, 0)];
    expect(selectVertex(cs, 0, 0, PICK_THRESHOLD_PX)).toBe(1);
  });
});

describe("FINDING-014: clip-space z filtering", () => {
  it("candidate outside the clip range (z > 1) is rejected even at distance 0", () => {
    expect(selectVertex([cand(5, 0, 0, 1.0001)], 0, 0, PICK_THRESHOLD_PX)).toBe(-1);
  });
  it("candidate outside the clip range (z < -1) is rejected too", () => {
    expect(selectVertex([cand(5, 0, 0, -1.0001)], 0, 0, PICK_THRESHOLD_PX)).toBe(-1);
  });
  it("clip boundaries z = -1 and z = 1 are valid", () => {
    expect(selectVertex([cand(1, 0, 0, -1)], 0, 0, PICK_THRESHOLD_PX)).toBe(1);
    expect(selectVertex([cand(2, 0, 0, 1)], 0, 0, PICK_THRESHOLD_PX)).toBe(2);
  });
  it("non-finite screen coords or z are rejected, not propagated", () => {
    expect(selectVertex([cand(1, Number.NaN, 0, 0)], 0, 0, PICK_THRESHOLD_PX)).toBe(-1);
    expect(selectVertex([cand(1, 0, Number.POSITIVE_INFINITY, 0)], 0, 0, PICK_THRESHOLD_PX)).toBe(-1);
    expect(selectVertex([cand(1, 0, 0, Number.NaN)], 0, 0, PICK_THRESHOLD_PX)).toBe(-1);
  });
});

describe("FINDING-014: depth wins over 2D distance", () => {
  it("a nearer-to-camera vertex is chosen even if another is closer to the cursor", () => {
    // Back vertex exactly under the cursor (z=0.5, far); front vertex 3px away
    // (z=-0.5, near). 2D-only picking would take the back one — depth must win.
    const cs = [cand(11, 0, 0, 0.5), cand(4, 3, 0, -0.5)];
    expect(selectVertex(cs, 0, 0, PICK_THRESHOLD_PX)).toBe(4);
  });
  it("z dominates across the whole threshold area, with distance only as tiebreak", () => {
    const cs = [cand(9, 1, 1, 0.4), cand(2, 9, 0, -0.2)];
    expect(selectVertex(cs, 0, 0, PICK_THRESHOLD_PX)).toBe(2);
  });
  it("equal z ⇒ smaller 2D distance wins", () => {
    const cs = [cand(0, 5, 0, 0.1), cand(1, 2, 0, 0.1)];
    expect(selectVertex(cs, 0, 0, PICK_THRESHOLD_PX)).toBe(1);
  });
  it("full tie (same z, same distance) ⇒ deterministic lower index", () => {
    const cs = [cand(6, 2, 0, 0.1), cand(3, 2, 0, 0.1)];
    expect(selectVertex(cs, 0, 0, PICK_THRESHOLD_PX)).toBe(3);
  });
});

describe("FINDING-014: coordinate/DPR consistency", () => {
  it("the threshold lives in the SAME unit as the supplied coordinates (CSS px): scaling everything by the DPR factor preserves the verdict", () => {
    // dpr = 1 backing store
    const r1 = selectVertex([cand(0, 5, 0, 0), cand(1, 30, 0, 0)], 0, 0, 10);
    // dpr = 2 backing store: every coordinate and the threshold scale together
    const r2 = selectVertex([cand(0, 10, 0, 0), cand(1, 60, 0, 0)], 0, 0, 20);
    expect(r1).toBe(0);
    expect(r2).toBe(0);
    // and a click in empty space stays empty in both spaces
    expect(selectVertex([cand(0, 5, 0, 0)], 40, 0, 10)).toBe(-1);
    expect(selectVertex([cand(0, 10, 0, 0)], 80, 0, 20)).toBe(-1);
  });
});
