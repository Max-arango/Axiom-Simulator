import { describe, expect, it } from "vitest";
import { decodeSharePayload, readShareFragment } from "@/lib/share-url";
import {
  assemble,
  CpuProgramDocumentSchema,
  formatTrits9,
  parseCpuProgramDocument,
  trits9ToInt,
} from "@/lib/cpu";
import { CALC_LIMITS, type CalcResult, type CalcSuccess } from "./types";
import { solveCpu } from "./cpu";

function ok(res: CalcResult | null): CalcSuccess {
  expect(res).not.toBeNull();
  expect(res!.ok).toBe(true);
  return res as CalcSuccess;
}

function expectBilingual(res: CalcResult | null): void {
  expect(res).not.toBeNull();
  if (res!.ok) {
    expect(res!.interpretation.en.length).toBeGreaterThan(0);
    expect(res!.interpretation.es.length).toBeGreaterThan(0);
    expect(res!.result.en.length).toBeGreaterThan(0);
    expect(res!.result.es.length).toBeGreaterThan(0);
    expect(res!.steps.length).toBeLessThanOrEqual(CALC_LIMITS.maxSteps);
    for (const step of res!.steps) {
      expect(step.title.en.length).toBeGreaterThan(0);
      expect(step.title.es.length).toBeGreaterThan(0);
    }
  } else {
    expect(res!.error.en.length).toBeGreaterThan(0);
    expect(res!.error.es.length).toBeGreaterThan(0);
    expect(res!.error.en).not.toBe(res!.error.es);
  }
}

function roundTripCpuLink(href: string, expectedSource: string): void {
  expect(href).toMatch(/^\/cpu#s=v1b\./);
  const fragment = readShareFragment(href.slice(href.indexOf("#")));
  expect(fragment).not.toBeNull();
  const decoded = decodeSharePayload(fragment!, { lab: "cpu", schema: CpuProgramDocumentSchema });
  expect(decoded.ok).toBe(true);
  if (!decoded.ok) return;
  const doc = parseCpuProgramDocument(decoded.data);
  expect(doc.ok).toBe(true);
  if (!doc.ok) return;
  expect(doc.data.schemaVersion).toBe(1);
  expect(doc.data.source).toBe(expectedSource);
  expect(assemble(doc.data.source).ok).toBe(true);
}

describe("solveCpu: 9-trit words", () => {
  it("encodes decimals in T01 and -0+ notation", () => {
    for (const q of ["55 to t9", "55 a t9", "encode 55 t9", "codifica 55 como t9", "t9 55"]) {
      const res = ok(solveCpu(q));
      expectBilingual(res);
      expect(res.domain).toBe("cpu");
      expect(res.result.en).toContain("55");
      expect(res.result.en).toContain(formatTrits9(55, "T01"));
      expect(res.result.en).toContain(formatTrits9(55, "-0+"));
      expect(res.lab?.href).toBe("/cpu");
    }
    const neg = ok(solveCpu("-5 as 9-trit word"));
    expect(neg.result.en).toContain(formatTrits9(-5, "T01"));
    expect(ok(solveCpu("9841 to t9")).result.en).toContain("111111111");
    expect(ok(solveCpu("-9841 to t9")).result.en).toContain("TTTTTTTTT");
  });

  it("rejects out-of-range words with EN/ES error", () => {
    for (const q of ["9842 to t9", "-9842 as 9-trit word", "t9 1000000"]) {
      const res = solveCpu(q);
      expect(res?.ok).toBe(false);
      expectBilingual(res);
      if (!res!.ok) {
        expect(res!.code).toBe("domain");
        expect(res!.error.en).toContain("9841");
        expect(res!.error.es).toContain("9841");
      }
    }
  });

  it("decodes 9-trit words", () => {
    for (const q of [
      "decode t9 000000+0-",
      "t9 00000010T",
      "decode 9-trit 000000+0-",
      "000000+0- to decimal",
    ]) {
      const res = ok(solveCpu(q));
      expectBilingual(res);
      expect(res.result.en).toMatch(/= 8$/);
      expect(res.result.es).toBe(res.result.en);
      expect(trits9ToInt([0, 0, 0, 0, 0, 0, 1, 0, -1])).toBe(8);
    }
    expect(ok(solveCpu("decode t9 TTTTTTTTT")).result.en).toBe("TTTTTTTTT = -9841");
    const bad = solveCpu("decode t9 55");
    expect(bad?.ok).toBe(false);
    expectBilingual(bad);
  });
});

describe("solveCpu: instruction explanation", () => {
  it("explains mnemonics with opcode metadata in EN/ES", () => {
    for (const q of ["explain LDI", "explica ADD", "HALT"]) {
      const res = ok(solveCpu(q));
      expectBilingual(res);
      expect(res.steps.some((s) => s.detail?.en.includes("Opcode"))).toBe(true);
    }
    const ldi = ok(solveCpu("explain LDI"));
    expect(ldi.result.en).toContain("opcode -11");
    expect(ldi.result.en).toContain("Ext2");
    expect(ldi.steps.some((s) => s.detail?.es.includes("rd = imm9"))).toBe(true);
  });

  it("encodes a single instruction without executing it", () => {
    const res = ok(solveCpu("LDI R1, 10"));
    expectBilingual(res);
    expect(res.result.en).toContain("Encoded words:");
    expect(res.result.en).toContain("10");
    expect(res.steps.filter((s) => s.title.en.startsWith("Encoded word")).length).toBe(2);
    roundTripCpuLink(res.lab!.href, "LDI R1, 10");

    const add = ok(solveCpu("ADD R1, R2, R3"));
    expect(add.result.en).toContain("Encoded words:");
    expect(add.steps.filter((s) => s.title.en.startsWith("Encoded word")).length).toBe(1);
  });

  it("reports assembly errors for invalid single instructions", () => {
    const res = solveCpu("LDI R1, 99999");
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (!res!.ok) {
      expect(res!.error.en).toContain("Line 1");
      expect(res!.error.es).toContain("Línea 1");
    }
  });

  it("translates assembler errors to Spanish", () => {
    const cases: Array<[string, string]> = [
      ["run MOV R9, R1", "Registro no válido: R9"],
      ["run FOO", "Mnemónico desconocido: FOO"],
      ["run LDI R1", "LDI requiere 2 operandos"],
      ["run start: NOP\nstart: HALT", "Etiqueta duplicada: start"],
      ["run .bogus 1", "Directiva desconocida: .bogus"],
    ];
    for (const [q, esFragment] of cases) {
      const res = solveCpu(q);
      expect(res?.ok).toBe(false);
      expectBilingual(res);
      if (!res!.ok) {
        expect(res!.error.es).toContain(esFragment);
      }
    }
  });
});

describe("solveCpu: program execution", () => {
  it("runs a multiline assembly program", () => {
    const source = "LDI R1, 5\nADDI R1, 2\nHALT";
    const res = ok(solveCpu(source));
    expectBilingual(res);
    expect(res.table?.rows).toHaveLength(9);
    expect(res.table?.rows[1]).toEqual(["R1", "7", formatTrits9(7, "T01")]);
    expect(res.result.en).toContain("cycles=3");
    expect(res.result.en).toContain("Halted normally");
    expect(res.result.es).toContain("ciclos=3");
    expect(res.steps.some((s) => s.mono?.includes("LDI R1, 5"))).toBe(true);
    roundTripCpuLink(res.lab!.href, source);
  });

  it("runs semicolon-separated and prefixed programs", () => {
    const res1 = ok(solveCpu("run LDI R1, 5; ADDI R1, 2; HALT"));
    expect(res1.result.en).toContain("cycles=3");
    expect(res1.table?.rows[1][1]).toBe("7");
    roundTripCpuLink(res1.lab!.href, "LDI R1, 5\nADDI R1, 2\nHALT");

    const res2 = ok(solveCpu("ejecuta LDI R1, 5 ; set R1\nHALT"));
    expect(res2.result.en).toContain("cycles=2");
    expect(res2.table?.rows[1][1]).toBe("5");
  });

  it("runs single-line prefixed programs", () => {
    const jmp = ok(solveCpu("run JMP 0"));
    expect(jmp.domain).toBe("cpu");
    expect(jmp.result.en).toContain("cycles=");
    expect(jmp.steps.some((s) => s.title.en.includes("Final machine state"))).toBe(true);

    const add = ok(solveCpu("run ADD R0, R1, R2"));
    expect(add.domain).toBe("cpu");
    expect(add.result.en).toContain("cycles=");
    expect(add.table?.rows[0][1]).toBe("0");

    const es = ok(solveCpu("ejecuta LDI R0, 5"));
    expect(es.domain).toBe("cpu");
    expect(es.table?.rows[0][1]).toBe("5");

    const asm = ok(solveCpu("asm NOP"));
    expect(asm.domain).toBe("cpu");
    expect(asm.result.en).toContain("cycles=");

    const nl = ok(solveCpu("ejecuta\nNOP"));
    expect(nl.domain).toBe("cpu");
    expect(nl.result.en).toContain("cycles=");

    const halt = ok(solveCpu("run HALT"));
    expect(halt.result.en).toContain("Halted normally");
    expect(halt.result.en).toContain("cycles=1");
  });

  it("caps the trace at 30 rows", () => {
    const res = ok(solveCpu("run LDI R1, 0\nloop: ADDI R1, 1\nJMP loop"));
    expectBilingual(res);
    expect(res.result.en).toContain("MAX_CYCLES");
    expect(res.result.es).toContain("MAX_CYCLES");
    expect(res.result.en).toContain(`cycles=${CALC_LIMITS.maxCpuCycles}`);
    const traceStep = res.steps.find((s) => s.mono);
    expect(traceStep?.mono?.split("\n")).toHaveLength(30);
  });

  it("reports traps with translated text", () => {
    const res = ok(solveCpu("run POP R1\nHALT"));
    expectBilingual(res);
    expect(res.result.en).toContain("STACK_UNDERFLOW");
    expect(res.result.es).toContain("STACK_UNDERFLOW");
  });

  it("reports assembly errors with line numbers", () => {
    const res = solveCpu("run LDI R1, 5\nFOO R2\nHALT");
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (!res!.ok) {
      expect(res!.code).toBe("syntax");
      expect(res!.error.en).toContain("Line 2");
      expect(res!.error.es).toContain("Línea 2");
    }
  });

  it("enforces the source character cap with EN/ES error", () => {
    const res = solveCpu("run " + "NOP\n".repeat(600));
    expect(res?.ok).toBe(false);
    expectBilingual(res);
    if (!res!.ok) {
      expect(res!.code).toBe("limit");
      expect(res!.error.en).toContain("2000");
      expect(res!.error.es).toContain("2000");
    }
  });
});

describe("solveCpu: classifier boundaries", () => {
  it("returns null for non-CPU queries", () => {
    for (const q of [
      "",
      "   ",
      "2 + 2",
      "MIN(1, T)",
      "NOT T",
      "H3|0>",
      "hello",
      "@@@",
      "2 + 3 * 4\n+ 1",
      "(1/3)\n+ 1/6",
      "solve 2x + 3\n= 7",
      "LDI R0, 5\n+ 1",
    ]) {
      expect(solveCpu(q)).toBeNull();
    }
  });

  it("accepts multiline assembly with comments, labels, and directives", () => {
    const withComments = ok(solveCpu("; add\nstart: LDI R0, 5\nloop: ADDI R0, 2 ; inc\nHALT"));
    expect(withComments.table?.rows[0][1]).toBe("7");
    expect(withComments.result.en).toContain("cycles=3");

    const labelOnly = ok(solveCpu("start:\nLDI R0, 5\nHALT"));
    expect(labelOnly.table?.rows[0][1]).toBe("5");

    const directive = ok(solveCpu(".org 10\nLDI R0, 5\nHALT"));
    expect(directive.table?.rows[0][1]).toBe("5");
    expect(directive.result.en).toContain("Halted normally");
  });

  it("never throws on arbitrary strings", () => {
    for (const q of [
      "run",
      "asm ;;;;",
      "decode t9 " + "T".repeat(50),
      ".org 999999",
      "BR3 1, 2",
      "run " + "HALT\n".repeat(500),
    ]) {
      expect(() => solveCpu(q)).not.toThrow();
      const res = solveCpu(q);
      expect(res).not.toBeNull();
      expectBilingual(res);
    }
  });
});
