import { describe, expect, it } from "vitest";
import { FIELD_SNAPSHOT_FORMAT } from "@/simulator/mathlab/pde/fieldSnapshot.ts";
import { thermalFrameCsv, thermalFrameJson } from "@/thermal/frameExport.ts";

describe("thermal frame export", () => {
  const frame = {
    x: [0, 1],
    y: [2, 3],
    t: [0, 0.5],
    u: [
      [
        [1, 2],
        [3, 4],
      ],
      [
        [5, 6],
        [7, 8],
      ],
    ],
    method: "FTCS",
  };

  it("writes the canonical JSON snapshot for the requested time", () => {
    const json = thermalFrameJson(frame, 1);
    const doc = JSON.parse(json) as { format: string; method: string; t: number; u: number[][] };
    expect(doc.format).toBe(FIELD_SNAPSHOT_FORMAT);
    expect(doc.method).toBe("FTCS");
    expect(doc.t).toBe(0.5);
    expect(doc.u).toEqual([
      [5, 6],
      [7, 8],
    ]);
  });

  it("writes the same nodes as CSV", () => {
    const csv = thermalFrameCsv(frame, 0);
    expect(csv.startsWith("# method,FTCS")).toBe(true);
    expect(csv).toContain("x,y,u");
    expect(csv).toContain("0,2,1");
    expect(csv).toContain("1,3,4");
  });
});