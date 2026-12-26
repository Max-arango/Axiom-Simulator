// Minimal, zero-dependency runtime validators.
//
// This module implements the small subset of the Zod API that Axiom used at
// runtime (object/array/record/string/number/literal/enum/union/discriminated
// union/unknown, plus optional, refine, superRefine, extend and passthrough).
// Validation outcomes, parsed output (including key order and stripped keys),
// issue objects and `ZodError.message` formatting mirror Zod 4.6 so existing
// error messages and serialized documents stay byte-identical.

export type IssuePath = ReadonlyArray<string | number>;

export interface ValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly path: IssuePath;
  readonly [key: string]: unknown;
}

export type SafeParseOutcome<T> =
  | { success: true; data: T }
  | { success: false; error: ZodError };

/** Error thrown by `parse` on invalid input; `message` is the formatted issue list. */
export class ZodError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: readonly ValidationIssue[]) {
    super(JSON.stringify(issues, null, 2));
    this.name = "ZodError";
    this.issues = [...issues];
  }
}

type InternalResult<T> =
  | { ok: true; value: T }
  | { ok: false; issues: ValidationIssue[] };

interface ParseContext {
  /** True when validating an object property or record value that is absent or undefined. */
  readonly property: boolean;
}

const ROOT: ParseContext = { property: false };
const PROPERTY: ParseContext = { property: true };

export interface RefinementCtx {
  addIssue(issue: { code: "custom"; message: string; path?: IssuePath }): void;
}

function prefixIssues(issues: readonly ValidationIssue[], key: string | number): ValidationIssue[] {
  return issues.map((issue) => ({ ...issue, path: [key, ...issue.path] }));
}

function receivedName(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") {
    if (Number.isNaN(value)) return "NaN";
    if (value === Number.POSITIVE_INFINITY) return "Infinity";
    if (value === Number.NEGATIVE_INFINITY) return "-Infinity";
    return "number";
  }
  if (typeof value === "object") {
    const proto: unknown = Object.getPrototypeOf(value);
    if (proto === null || proto === Object.prototype) return "object";
    const ctor: unknown = (value as { constructor?: unknown }).constructor;
    if (typeof ctor === "function" && typeof ctor.name === "string" && ctor.name.length > 0) {
      return ctor.name;
    }
    return "object";
  }
  return typeof value;
}

function invalidType(expected: string, input: unknown): ValidationIssue {
  const received = receivedName(input);
  const issue: Record<string, unknown> = { expected, code: "invalid_type", path: [] };
  if (expected === "number" && (received === "NaN" || received === "Infinity" || received === "-Infinity")) {
    // Zod places `received` before `path` for non-finite numbers.
    const reordered: Record<string, unknown> = {
      expected,
      code: "invalid_type",
      received,
      path: [],
      message: `Invalid input: expected ${expected}, received ${received}`,
    };
    return reordered as unknown as ValidationIssue;
  }
  issue.message = `Invalid input: expected ${expected}, received ${received}`;
  return issue as unknown as ValidationIssue;
}

function isObjectLike(input: unknown): input is Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input);
}

function isPlainRecord(input: unknown): input is Record<string, unknown> {
  if (!isObjectLike(input)) return false;
  const proto: unknown = Object.getPrototypeOf(input);
  return proto === null || proto === Object.prototype;
}

function defineValue(target: Record<string, unknown>, key: string, value: unknown): void {
  Object.defineProperty(target, key, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });
}

function codePointLength(value: string): number {
  let count = 0;
  for (const _ of value) count++;
  return count;
}

/** Base class shared by every validator. */
export abstract class Schema<T> {
  abstract readonly optionalInput: boolean;
  /** True for schemas that reject an absent object key even though they accept `undefined`. */
  readonly rejectsAbsentKey: boolean = false;

  abstract run(input: unknown, ctx: ParseContext): InternalResult<T>;

  safeParse(input: unknown): SafeParseOutcome<T> {
    const result = this.run(input, ROOT);
    if (result.ok) return { success: true, data: result.value };
    return { success: false, error: new ZodError(result.issues) };
  }

  parse(input: unknown): T {
    const result = this.run(input, ROOT);
    if (result.ok) return result.value;
    throw new ZodError(result.issues);
  }

  optional(): OptionalSchema<T> {
    return new OptionalSchema<T>(this);
  }

  refine(check: (value: T) => boolean, params?: { message?: string }): Schema<T> {
    return new RefineSchema<T>(this, check, params?.message ?? "Invalid input");
  }

  superRefine(check: (value: T, ctx: RefinementCtx) => void): Schema<T> {
    return new SuperRefineSchema<T>(this, check);
  }
}

class UnknownSchema extends Schema<unknown> {
  readonly optionalInput = false;
  override readonly rejectsAbsentKey = true;

  run(input: unknown): InternalResult<unknown> {
    return { ok: true, value: input };
  }
}

class OptionalSchema<T> extends Schema<T | undefined> {
  readonly optionalInput = true;
  private readonly inner: Schema<T>;

  constructor(inner: Schema<T>) {
    super();
    this.inner = inner;
  }

  run(input: unknown, ctx: ParseContext): InternalResult<T | undefined> {
    if (input === undefined) return { ok: true, value: undefined };
    return this.inner.run(input, ctx);
  }
}

class StringSchema extends Schema<string> {
  readonly optionalInput = false;
  private readonly checks: ReadonlyArray<
    | { kind: "min"; value: number }
    | { kind: "max"; value: number }
    | { kind: "regex"; value: RegExp; message?: string }
  >;

  constructor(checks: StringSchema["checks"] = []) {
    super();
    this.checks = checks;
  }

  private with(check: StringSchema["checks"][number]): StringSchema {
    return new StringSchema([...this.checks, check]);
  }

  min(value: number): StringSchema {
    return this.with({ kind: "min", value });
  }

  max(value: number): StringSchema {
    return this.with({ kind: "max", value });
  }

  regex(value: RegExp, message?: string): StringSchema {
    return this.with({ kind: "regex", value, message });
  }

  run(input: unknown): InternalResult<string> {
    if (typeof input !== "string") {
      const issues: ValidationIssue[] = [invalidType("string", input)];
      // Zod still applies length checks to arrays (and array-like objects) after a type failure.
      if (input !== null && typeof input === "object" && "length" in input) {
        const length: unknown = (input as { length: unknown }).length;
        if (typeof length === "number") {
          const origin = Array.isArray(input) ? "array" : "unknown";
          const unit = Array.isArray(input) ? " items" : "";
          for (const check of this.checks) {
            if (check.kind === "min" && length < check.value) {
              issues.push({
                origin,
                code: "too_small",
                minimum: check.value,
                inclusive: true,
                path: [],
                message: `Too small: expected ${origin} to have >=${check.value}${unit}`,
              });
            } else if (check.kind === "max" && length > check.value) {
              issues.push({
                origin,
                code: "too_big",
                maximum: check.value,
                inclusive: true,
                path: [],
                message: `Too big: expected ${origin} to have <=${check.value}${unit}`,
              });
            }
          }
        }
      }
      return { ok: false, issues };
    }
    const issues: ValidationIssue[] = [];
    const length = codePointLength(input);
    for (const check of this.checks) {
      if (check.kind === "min" && length < check.value) {
        issues.push({
          origin: "string",
          code: "too_small",
          minimum: check.value,
          inclusive: true,
          path: [],
          message: `Too small: expected string to have >=${check.value} characters`,
        });
      } else if (check.kind === "max" && length > check.value) {
        issues.push({
          origin: "string",
          code: "too_big",
          maximum: check.value,
          inclusive: true,
          path: [],
          message: `Too big: expected string to have <=${check.value} characters`,
        });
      } else if (check.kind === "regex") {
        const re = check.value;
        re.lastIndex = 0;
        if (!re.test(input)) {
          issues.push({
            origin: "string",
            code: "invalid_format",
            format: "regex",
            pattern: re.toString(),
            path: [],
            message: check.message ?? `Invalid string: must match pattern ${re.toString()}`,
          });
        }
      }
    }
    if (issues.length > 0) return { ok: false, issues };
    return { ok: true, value: input };
  }
}

class NumberSchema extends Schema<number> {
  readonly optionalInput = false;
  private readonly integer: boolean;
  private readonly bounds: ReadonlyArray<{ kind: "min" | "max"; value: number }>;

  constructor(integer = false, bounds: NumberSchema["bounds"] = []) {
    super();
    this.integer = integer;
    this.bounds = bounds;
  }

  int(): NumberSchema {
    return new NumberSchema(true, this.bounds);
  }

  min(value: number): NumberSchema {
    return new NumberSchema(this.integer, [...this.bounds, { kind: "min", value }]);
  }

  max(value: number): NumberSchema {
    return new NumberSchema(this.integer, [...this.bounds, { kind: "max", value }]);
  }

  run(input: unknown): InternalResult<number> {
    if (typeof input !== "number" || !Number.isFinite(input)) {
      return { ok: false, issues: [invalidType("number", input)] };
    }
    if (this.integer) {
      if (!Number.isInteger(input)) {
        return {
          ok: false,
          issues: [
            {
              expected: "int",
              format: "safeint",
              code: "invalid_type",
              path: [],
              message: "Invalid input: expected int, received number",
            },
          ],
        };
      }
      if (input > Number.MAX_SAFE_INTEGER) {
        return {
          ok: false,
          issues: [
            {
              code: "too_big",
              maximum: Number.MAX_SAFE_INTEGER,
              note: "Integers must be within the safe integer range.",
              origin: "int",
              inclusive: true,
              path: [],
              message: `Too big: expected int to be <=${Number.MAX_SAFE_INTEGER}`,
            },
          ],
        };
      }
      if (input < Number.MIN_SAFE_INTEGER) {
        return {
          ok: false,
          issues: [
            {
              code: "too_small",
              minimum: Number.MIN_SAFE_INTEGER,
              note: "Integers must be within the safe integer range.",
              origin: "int",
              inclusive: true,
              path: [],
              message: `Too small: expected int to be >=${Number.MIN_SAFE_INTEGER}`,
            },
          ],
        };
      }
    }
    const issues: ValidationIssue[] = [];
    for (const bound of this.bounds) {
      if (bound.kind === "min" && input < bound.value) {
        issues.push({
          origin: "number",
          code: "too_small",
          minimum: bound.value,
          inclusive: true,
          path: [],
          message: `Too small: expected number to be >=${bound.value}`,
        });
      } else if (bound.kind === "max" && input > bound.value) {
        issues.push({
          origin: "number",
          code: "too_big",
          maximum: bound.value,
          inclusive: true,
          path: [],
          message: `Too big: expected number to be <=${bound.value}`,
        });
      }
    }
    if (issues.length > 0) return { ok: false, issues };
    return { ok: true, value: input };
  }
}

function literalMessage(value: string | number | boolean): string {
  return `Invalid input: expected ${typeof value === "string" ? JSON.stringify(value) : String(value)}`;
}

class LiteralSchema<V extends string | number | boolean> extends Schema<V> {
  readonly optionalInput = false;
  private readonly expected: V;

  constructor(expected: V) {
    super();
    this.expected = expected;
  }

  get literalValue(): V {
    return this.expected;
  }

  run(input: unknown): InternalResult<V> {
    if (input === this.expected) return { ok: true, value: input as V };
    return {
      ok: false,
      issues: [
        {
          code: "invalid_value",
          values: [this.expected],
          path: [],
          message: literalMessage(this.expected),
        },
      ],
    };
  }
}

class EnumSchema<V extends string> extends Schema<V> {
  readonly optionalInput = false;
  private readonly values: readonly V[];

  constructor(values: readonly V[]) {
    super();
    this.values = values;
  }

  run(input: unknown): InternalResult<V> {
    for (const value of this.values) {
      if (input === value) return { ok: true, value };
    }
    const message =
      this.values.length === 1
        ? literalMessage(this.values[0])
        : `Invalid option: expected one of ${this.values.map((v) => JSON.stringify(v)).join("|")}`;
    return {
      ok: false,
      issues: [{ code: "invalid_value", values: [...this.values], path: [], message }],
    };
  }
}

class UnionSchema<T> extends Schema<T> {
  readonly optionalInput: boolean;
  private readonly options: ReadonlyArray<Schema<unknown>>;

  constructor(options: ReadonlyArray<Schema<unknown>>) {
    super();
    this.options = options;
    this.optionalInput = options.some((option) => option.optionalInput);
  }

  run(input: unknown, ctx: ParseContext): InternalResult<T> {
    const errors: ValidationIssue[][] = [];
    for (const option of this.options) {
      const result = option.run(input, ctx);
      if (result.ok) return { ok: true, value: result.value as T };
      errors.push(result.issues);
    }
    return {
      ok: false,
      issues: [{ code: "invalid_union", errors, path: [], message: "Invalid input" }],
    };
  }
}

type Shape = Readonly<Record<string, Schema<unknown>>>;

type OptionalKeys<S extends Shape> = {
  [K in keyof S]: undefined extends OutputOf<S[K]> ? K : never;
}[keyof S];

type OutputOf<S> = S extends Schema<infer T> ? T : never;

export type ObjectOutput<S extends Shape> = { [K in Exclude<keyof S, OptionalKeys<S>>]: OutputOf<S[K]> } & {
  [K in OptionalKeys<S>]?: OutputOf<S[K]>;
};

class ObjectSchema<S extends Shape, Out = ObjectOutput<S>> extends Schema<Out> {
  readonly optionalInput = false;
  private readonly shape: S;
  private readonly mode: "strip" | "passthrough";

  constructor(shape: S, mode: "strip" | "passthrough" = "strip") {
    super();
    this.shape = shape;
    this.mode = mode;
  }

  passthrough(): ObjectSchema<S, Out> {
    return new ObjectSchema<S, Out>(this.shape, "passthrough");
  }

  extend<E extends Shape>(extra: E): ObjectSchema<Omit<S, keyof E> & E, ObjectOutput<Omit<S, keyof E> & E>> {
    const merged: Record<string, Schema<unknown>> = {};
    for (const key of Object.keys(this.shape)) merged[key] = this.shape[key];
    for (const key of Object.keys(extra)) merged[key] = extra[key];
    return new ObjectSchema<Omit<S, keyof E> & E, ObjectOutput<Omit<S, keyof E> & E>>(
      merged as Omit<S, keyof E> & E,
      this.mode,
    );
  }

  /** Literal value of `key` when that property is a literal schema, else undefined. */
  discriminatorValue(key: string): unknown {
    const schema = this.shape[key];
    return schema instanceof LiteralSchema ? schema.literalValue : undefined;
  }

  run(input: unknown): InternalResult<Out> {
    if (!isObjectLike(input)) return { ok: false, issues: [invalidType("object", input)] };
    const issues: ValidationIssue[] = [];
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(this.shape)) {
      const schema = this.shape[key];
      const present = Object.prototype.hasOwnProperty.call(input, key) || key in input;
      const value: unknown = input[key];
      if (!present && !schema.optionalInput) {
        if (schema.rejectsAbsentKey) {
          issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            path: [key],
            message: "Invalid input: expected nonoptional, received undefined",
          });
        } else {
          const result = schema.run(undefined, PROPERTY);
          if (result.ok) {
            defineValue(out, key, result.value);
          } else {
            issues.push(...prefixIssues(result.issues, key));
          }
        }
        continue;
      }
      const result = schema.run(value, PROPERTY);
      if (!result.ok) {
        issues.push(...prefixIssues(result.issues, key));
        continue;
      }
      if (!present && result.value === undefined) continue;
      defineValue(out, key, result.value);
    }
    if (this.mode === "passthrough") {
      for (const key of Object.keys(input)) {
        if (key === "__proto__") continue;
        if (Object.prototype.hasOwnProperty.call(this.shape, key)) continue;
        defineValue(out, key, input[key]);
      }
    }
    if (issues.length > 0) return { ok: false, issues };
    return { ok: true, value: out as Out };
  }
}

class ArraySchema<T> extends Schema<T[]> {
  readonly optionalInput = false;
  private readonly element: Schema<T>;
  private readonly bounds: ReadonlyArray<{ kind: "min" | "max"; value: number }>;

  constructor(element: Schema<T>, bounds: ArraySchema<T>["bounds"] = []) {
    super();
    this.element = element;
    this.bounds = bounds;
  }

  min(value: number): ArraySchema<T> {
    return new ArraySchema<T>(this.element, [...this.bounds, { kind: "min", value }]);
  }

  max(value: number): ArraySchema<T> {
    return new ArraySchema<T>(this.element, [...this.bounds, { kind: "max", value }]);
  }

  run(input: unknown, ctx: ParseContext): InternalResult<T[]> {
    if (!Array.isArray(input)) return { ok: false, issues: [invalidType("array", input)] };
    const issues: ValidationIssue[] = [];
    const out: T[] = [];
    for (let i = 0; i < input.length; i++) {
      const result = this.element.run(input[i], PROPERTY);
      if (result.ok) out.push(result.value);
      else issues.push(...prefixIssues(result.issues, i));
    }
    for (const bound of this.bounds) {
      if (bound.kind === "min" && input.length < bound.value) {
        issues.push({
          origin: "array",
          code: "too_small",
          minimum: bound.value,
          inclusive: true,
          path: [],
          message: `Too small: expected array to have >=${bound.value} items`,
        });
      } else if (bound.kind === "max" && input.length > bound.value) {
        issues.push({
          origin: "array",
          code: "too_big",
          maximum: bound.value,
          inclusive: true,
          path: [],
          message: `Too big: expected array to have <=${bound.value} items`,
        });
      }
    }

    if (issues.length > 0) return { ok: false, issues };
    return { ok: true, value: out };
  }
}

class RecordSchema<V> extends Schema<Record<string, V>> {
  readonly optionalInput = false;
  private readonly keySchema: Schema<string>;
  private readonly valueSchema: Schema<V>;

  constructor(keySchema: Schema<string>, valueSchema: Schema<V>) {
    super();
    this.keySchema = keySchema;
    this.valueSchema = valueSchema;
  }

  run(input: unknown): InternalResult<Record<string, V>> {
    if (!isPlainRecord(input)) return { ok: false, issues: [invalidType("record", input)] };
    const issues: ValidationIssue[] = [];
    const out: Record<string, V> = {};
    for (const key of Object.keys(input)) {
      if (key === "__proto__") continue;
      const keyResult = this.keySchema.run(key, ROOT);
      if (!keyResult.ok) {
        issues.push({
          code: "invalid_key",
          origin: "record",
          issues: keyResult.issues,
          path: [key],
          message: "Invalid key in record",
        });
        continue;
      }
      const valueResult = this.valueSchema.run(input[key], PROPERTY);
      if (!valueResult.ok) {
        issues.push(...prefixIssues(valueResult.issues, key));
        continue;
      }
      defineValue(out, key, valueResult.value);
    }
    if (issues.length > 0) return { ok: false, issues };
    return { ok: true, value: out };
  }
}

class DiscriminatedUnionSchema<T> extends Schema<T> {
  readonly optionalInput = false;
  private readonly discriminator: string;
  private readonly options: ReadonlyArray<ObjectSchema<Shape, unknown>>;

  constructor(discriminator: string, options: ReadonlyArray<ObjectSchema<Shape, unknown>>) {
    super();
    this.discriminator = discriminator;
    this.options = options;
  }

  run(input: unknown): InternalResult<T> {
    if (!isObjectLike(input)) {
      return {
        ok: false,
        issues: [
          {
            code: "invalid_type",
            expected: "object",
            path: [],
            message: `Invalid input: expected object, received ${receivedName(input)}`,
          },
        ],
      };
    }
    const tag: unknown = input[this.discriminator];
    const labels: unknown[] = [];
    let matched: ObjectSchema<Shape, unknown> | undefined;
    for (const option of this.options) {
      const literal = option.discriminatorValue(this.discriminator);
      labels.push(literal);
      if (matched === undefined && tag === literal) matched = option;
    }
    if (matched === undefined) {
      return {
        ok: false,
        issues: [
          {
            code: "invalid_union",
            errors: [],
            note: "No matching discriminator",
            discriminator: this.discriminator,
            options: labels,
            path: [this.discriminator],
            message: `Invalid discriminator value. Expected ${labels.map((l) => `'${String(l)}'`).join(" | ")}`,
          },
        ],
      };
    }
    const result = matched.run(input);
    if (result.ok) return { ok: true, value: result.value as T };
    return result as InternalResult<T>;
  }
}

class RefineSchema<T> extends Schema<T> {
  readonly optionalInput: boolean;
  private readonly inner: Schema<T>;
  private readonly check: (value: T) => boolean;
  private readonly message: string;

  constructor(inner: Schema<T>, check: (value: T) => boolean, message: string) {
    super();
    this.inner = inner;
    this.check = check;
    this.message = message;
    this.optionalInput = inner.optionalInput;
    this.rejectsAbsentKey = inner.rejectsAbsentKey;
  }

  override readonly rejectsAbsentKey: boolean;

  run(input: unknown, ctx: ParseContext): InternalResult<T> {
    const result = this.inner.run(input, ctx);
    if (!result.ok) return result;
    if (!this.check(result.value)) {
      return { ok: false, issues: [{ code: "custom", path: [], message: this.message }] };
    }
    return result;
  }
}

class SuperRefineSchema<T> extends Schema<T> {
  readonly optionalInput: boolean;
  private readonly inner: Schema<T>;
  private readonly check: (value: T, ctx: RefinementCtx) => void;

  constructor(inner: Schema<T>, check: (value: T, ctx: RefinementCtx) => void) {
    super();
    this.inner = inner;
    this.check = check;
    this.optionalInput = inner.optionalInput;
    this.rejectsAbsentKey = inner.rejectsAbsentKey;
  }

  override readonly rejectsAbsentKey: boolean;

  run(input: unknown, ctx: ParseContext): InternalResult<T> {
    const result = this.inner.run(input, ctx);
    if (!result.ok) return result;
    const issues: ValidationIssue[] = [];
    this.check(result.value, {
      addIssue(issue) {
        if (issue.path) issues.push({ code: "custom", message: issue.message, path: [...issue.path] });
        else issues.push({ code: "custom", path: [], message: issue.message });
      },
    });
    if (issues.length > 0) return { ok: false, issues };
    return result;
  }
}

/** Output type of a schema (replacement for `z.infer`). */
export type Infer<S extends Schema<unknown>> = OutputOf<S>;

export const z = {
  unknown(): Schema<unknown> {
    return new UnknownSchema();
  },
  string(): StringSchema {
    return new StringSchema();
  },
  number(): NumberSchema {
    return new NumberSchema();
  },
  literal<V extends string | number | boolean>(value: V): LiteralSchema<V> {
    return new LiteralSchema(value);
  },
  enum<const V extends readonly [string, ...string[]]>(values: V): EnumSchema<V[number]> {
    return new EnumSchema<V[number]>(values);
  },
  union<O extends ReadonlyArray<Schema<unknown>>>(options: O): UnionSchema<OutputOf<O[number]>> {
    return new UnionSchema<OutputOf<O[number]>>(options);
  },
  object<S extends Shape>(shape: S): ObjectSchema<S> {
    return new ObjectSchema<S>(shape);
  },
  array<T>(element: Schema<T>): ArraySchema<T> {
    return new ArraySchema<T>(element);
  },
  record<V>(keySchema: Schema<string>, valueSchema: Schema<V>): RecordSchema<V> {
    return new RecordSchema<V>(keySchema, valueSchema);
  },
  discriminatedUnion<O extends ReadonlyArray<ObjectSchema<Shape, unknown>>>(
    discriminator: string,
    options: O,
  ): DiscriminatedUnionSchema<OutputOf<O[number]>> {
    return new DiscriminatedUnionSchema<OutputOf<O[number]>>(discriminator, options);
  },
};

export { ObjectSchema };
