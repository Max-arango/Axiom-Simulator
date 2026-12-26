import { describe, expect, it } from "vitest";
import { Infer, Schema, ZodError, z } from "../schema.ts";

function messages(schema: Schema<unknown>, input: unknown): string[] {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("zero-dependency schema helper", () => {
  it("validates enums, literals and literal unions with Zod-compatible messages", () => {
    const system = z.enum(["balanced", "unbalanced"]);
    expect(system.safeParse("balanced")).toEqual({ success: true, data: "balanced" });
    expect(messages(system, "x")).toEqual(['Invalid option: expected one of "balanced"|"unbalanced"']);
    expect(messages(z.literal(1), "1")).toEqual(["Invalid input: expected 1"]);
    const trit = z.union([z.literal(-1), z.literal(0), z.literal(1)]);
    expect(trit.safeParse(-0)).toMatchObject({ success: true });
    const bad = trit.safeParse(4);
    expect(bad.success).toBe(false);
    if (!bad.success) {
      expect(bad.error).toBeInstanceOf(ZodError);
      expect(bad.error.issues[0]?.message).toBe("Invalid input");
    }
  });

  it("checks string length in code points, regex and type failures", () => {
    const id = z
      .string()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z0-9._:-]+$/, "stable id may contain A-Z a-z 0-9 . _ : -");
    expect(id.safeParse("node:1").success).toBe(true);
    expect(messages(id, "")).toEqual([
      "Too small: expected string to have >=1 characters",
      "stable id may contain A-Z a-z 0-9 . _ : -",
    ]);
    expect(messages(id, "a b")).toEqual(["stable id may contain A-Z a-z 0-9 . _ : -"]);
    expect(messages(z.string().max(1), "\u{1F52C}")).toEqual([]);
    expect(messages(id, [])).toEqual([
      "Invalid input: expected string, received array",
      "Too small: expected array to have >=1 items",
    ]);
  });

  it("checks numbers, integers and bounds", () => {
    const width = z.number().int().min(1).max(33);
    expect(width.safeParse(6).success).toBe(true);
    expect(messages(width, 2.5)).toEqual(["Invalid input: expected int, received number"]);
    expect(messages(width, 0)).toEqual(["Too small: expected number to be >=1"]);
    expect(messages(width, 34)).toEqual(["Too big: expected number to be <=33"]);
    expect(messages(width, Number.NaN)).toEqual(["Invalid input: expected number, received NaN"]);
    expect(messages(z.number().int(), 2 ** 53)).toEqual([
      "Too big: expected int to be <=9007199254740991",
    ]);
  });

  it("strips unknown object keys, keeps schema key order and handles optional keys", () => {
    const schema = z.object({ b: z.number(), a: z.string().optional(), c: z.unknown() });
    const parsed = schema.safeParse({ a: undefined, c: undefined, b: 1, extra: true });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(Object.keys(parsed.data)).toEqual(["b", "a", "c"]);
      expect("extra" in parsed.data).toBe(false);
    }
    expect(messages(schema, { b: 1 })).toEqual([
      "Invalid input: expected nonoptional, received undefined",
    ]);
    expect(messages(schema, [])).toEqual(["Invalid input: expected object, received array"]);
    const open = z.object({ version: z.unknown().optional() }).passthrough();
    const kept = open.safeParse({ circuit: { x: 1 } });
    expect(kept.success && Object.keys(kept.data)).toEqual(["circuit"]);
  });

  it("validates arrays and records, dropping __proto__ keys", () => {
    expect(messages(z.array(z.string()).max(1), [1, 2])).toEqual([
      "Invalid input: expected string, received number",
      "Invalid input: expected string, received number",
      "Too big: expected array to have <=1 items",
    ]);
    const record = z.record(z.string().min(1).regex(/^a/), z.number());
    expect(messages(record, { b: 1 })).toEqual(["Invalid key in record"]);
    const proto = record.safeParse(JSON.parse('{"__proto__": {"polluted": true}, "a": 1}'));
    expect(proto.success && Object.getOwnPropertyNames(proto.data)).toEqual(["a"]);
    expect(messages(record, new Map())).toEqual(["Invalid input: expected record, received Map"]);
  });

  it("runs refinements only after the base schema succeeds", () => {
    const node = z
      .object({ kind: z.enum(["input", "gate"]), gate: z.string().optional() })
      .superRefine((value, ctx) => {
        if (value.kind === "gate" && value.gate === undefined) {
          ctx.addIssue({ code: "custom", message: "gate node requires a gate name", path: ["gate"] });
        }
      });
    expect(messages(node, { kind: "gate" })).toEqual(["gate node requires a gate name"]);
    expect(messages(node, { kind: 1 })).toEqual(['Invalid option: expected one of "input"|"gate"']);
    const label = z.string().refine((value) => value !== "x", { message: "no x" });
    expect(messages(label, "x")).toEqual(["no x"]);
  });

  it("resolves discriminated unions and extend overrides", () => {
    const field = z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("constant"), value: z.number() }),
      z.object({ kind: z.literal("expression"), source: z.string().max(3) }),
    ]);
    expect(field.safeParse({ kind: "constant", value: 2, extra: 1 })).toEqual({
      success: true,
      data: { kind: "constant", value: 2 },
    });
    expect(messages(field, { kind: "other" })).toEqual([
      "Invalid discriminator value. Expected 'constant' | 'expression'",
    ]);
    expect(messages(field, 3)).toEqual(["Invalid input: expected object, received number"]);
    const extended = z.object({ a: z.number() }).extend({ b: z.string(), a: z.string() });
    expect(messages(extended, { a: 1, b: "x" })).toEqual([
      "Invalid input: expected string, received number",
    ]);
  });

  it("throws a ZodError from parse with the formatted issue list", () => {
    const schema = z.object({ a: z.number() });
    let caught: unknown;
    try {
      schema.parse({ a: "x" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(ZodError);
    expect(caught instanceof Error && caught.name).toBe("ZodError");
    expect(caught instanceof Error && caught.message).toBe(
      JSON.stringify(
        [
          {
            expected: "number",
            code: "invalid_type",
            path: ["a"],
            message: "Invalid input: expected number, received string",
          },
        ],
        null,
        2,
      ),
    );
    type Parsed = Infer<typeof schema>;
    const value: Parsed = { a: 1 };
    expect(schema.parse(value)).toEqual({ a: 1 });
  });
});
