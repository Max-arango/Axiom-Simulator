"use client";

import { useState } from "react";
import {
  addTrace,
  balancedToUnbalanced,
  decode,
  encode,
  mul,
  neg,
  sub,
  unbalancedToBalanced,
  type AddStep,
  type System,
  type Trit,
} from "@/lib/ternary";
import { DEFAULT_ARITHMETIC_POLICY } from "@/lib/ternary/contracts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TritCell } from "./trit-cell";

const MIN_WIDTH = 2;
const MAX_WIDTH = 8;
const DEFAULT_WIDTH = 6;
const WIDTHS = Array.from(
  { length: MAX_WIDTH - MIN_WIDTH + 1 },
  (_, i) => MIN_WIDTH + i,
);

type Operation = "add" | "sub" | "neg" | "mul";

const OPERATIONS: { id: Operation; label: string; symbol: string }[] = [
  { id: "add", label: "Add", symbol: "+" },
  { id: "sub", label: "Subtract", symbol: "-" },
  { id: "neg", label: "Negate", symbol: "−A" },
  { id: "mul", label: "Multiply", symbol: "×" },
];

interface ArithForm {
  system: System;
  width: number;
  a: string;
  b: string;
}

interface Operand {
  trits?: Trit[];
  error?: string;
}

interface Computation {
  ok: boolean;
  resultBal?: Trit[];
  resultTrits?: Trit[];
  resultDecimal?: number;
  steps?: AddStep[];
  traceA?: Trit[];
  traceB?: Trit[];
  error?: string;
}

function defaultB(system: System): string {
  return system === "balanced" ? "-3" : "3";
}

function makeForm(system: System): ArithForm {
  return { system, width: DEFAULT_WIDTH, a: "5", b: defaultB(system) };
}

function parseSafeInteger(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed === "") return undefined;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : undefined;
}

function encodeOperand(raw: string, system: System): Operand {
  const value = parseSafeInteger(raw);
  if (value === undefined) return { error: "Enter a whole integer." };
  try {
    return { trits: encode(value, system).trits };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function toBalanced(trits: Trit[], system: System): Trit[] {
  return system === "balanced" ? trits : unbalancedToBalanced(trits);
}

function computeOperation(
  operation: Operation,
  system: System,
  aTrits: Trit[],
  bTrits: Trit[] | undefined,
): Computation {
  try {
    const aBal = toBalanced(aTrits, system);

    if (operation === "neg") {
      const resultBal = neg(aBal);
      const resultTrits =
        system === "balanced"
          ? resultBal
          : balancedToUnbalanced(resultBal);
      return {
        ok: true,
        resultBal,
        resultTrits,
        resultDecimal: decode({ system, trits: resultTrits }),
      };
    }

    if (!bTrits) return { ok: false, error: "Operand B is required." };
    const bBal = toBalanced(bTrits, system);

    let resultBal: Trit[];
    let steps: AddStep[] | undefined;
    let traceB: Trit[] | undefined;

    if (operation === "add") {
      const trace = addTrace(aBal, bBal);
      resultBal = trace.result;
      steps = trace.steps;
      traceB = bBal;
    } else if (operation === "sub") {
      const negB = neg(bBal);
      resultBal = sub(aBal, bBal);
      steps = addTrace(aBal, negB).steps;
      traceB = negB;
    } else {
      resultBal = mul(aBal, bBal);
    }

    const resultTrits =
      system === "balanced" ? resultBal : balancedToUnbalanced(resultBal);
    return {
      ok: true,
      resultBal,
      resultTrits,
      resultDecimal: decode({ system, trits: resultTrits }),
      steps,
      traceA: aBal,
      traceB,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error:
        system === "unbalanced"
          ? `Result is not representable in unbalanced ternary (unsigned): ${message}`
          : message,
    };
  }
}

function padHigh(trits: readonly Trit[], width: number): Trit[] {
  const out = [...trits];
  while (out.length < width) out.push(0);
  return out;
}

function opLabel(operation: Operation): string {
  return OPERATIONS.find((entry) => entry.id === operation)?.label ?? operation;
}

export function MultiTritArith({ system }: { system: System }) {
  const [form, setForm] = useState<ArithForm>(() => makeForm(system));
  const [operation, setOperation] = useState<Operation>("add");

  const current: ArithForm =
    form.system === system ? form : { ...form, system, a: "5", b: defaultB(system) };

  const a = encodeOperand(current.a, current.system);
  const b =
    operation === "neg"
      ? { trits: undefined, error: undefined }
      : encodeOperand(current.b, current.system);

  const aNumber = parseSafeInteger(current.a);
  const bNumber = parseSafeInteger(current.b);

  const ready = a.trits !== undefined && (operation === "neg" || b.trits !== undefined);
  const computation: Computation | undefined = ready
    ? computeOperation(operation, current.system, a.trits!, b.trits)
    : undefined;

  const update = (patch: Partial<ArithForm>) => {
    setForm({ ...current, ...patch });
  };

  const symbol =
    operation === "neg"
      ? OPERATIONS.find((entry) => entry.id === "neg")!.symbol
      : OPERATIONS.find((entry) => entry.id === operation)!.symbol;

  const result = computation?.ok ? computation : undefined;
  const resultLength = result?.resultTrits?.length ?? 0;
  const columns = Math.max(
    current.width,
    a.trits?.length ?? 0,
    operation === "neg" ? 0 : (b.trits?.length ?? 0),
    resultLength,
  );
  const places = Array.from({ length: columns }, (_, i) => columns - 1 - i);
  const resultOverflowsWidth = resultLength > current.width;

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-lg border border-line bg-void-soft/45 p-3">
        <h3 className="font-display text-lg text-ink">Multi-trit arithmetic</h3>
        <p className="text-muted-foreground text-sm">
          Fixed-width ternary operands with column alignment, carry/borrow
          propagation and decimal equivalence. All arithmetic is delegated to
          the ternary engine; this view only displays its trace.
        </p>
      </div>

      <div className="space-y-3 rounded-lg border border-line bg-void/40 p-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-1">
          <Label htmlFor="mta-width" className="text-xs">
            Width (trits)
          </Label>
          <Select
            value={String(current.width)}
            onValueChange={(value) => update({ width: Number(value) })}
          >
            <SelectTrigger id="mta-width" className="w-28 font-mono">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WIDTHS.map((width) => (
                <SelectItem key={width} value={String(width)} className="font-mono">
                  {width}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="mta-a" className="text-xs">
            A (decimal)
          </Label>
          <Input
            id="mta-a"
            type="number"
            value={current.a}
            onChange={(event) => update({ a: event.target.value })}
            className="w-32 font-mono"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="mta-b" className="text-xs">
            B (decimal)
          </Label>
          <Input
            id="mta-b"
            type="number"
            value={current.b}
            onChange={(event) => update({ b: event.target.value })}
            className="w-32 font-mono"
            disabled={operation === "neg"}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mono-label text-muted-foreground text-xs uppercase">
          Operation
        </span>
        {OPERATIONS.map((entry) => {
          const disabled = entry.id === "neg" && current.system === "unbalanced";
          return (
            <Button
              key={entry.id}
              type="button"
              size="sm"
              variant={operation === entry.id ? "default" : "outline"}
              aria-pressed={operation === entry.id}
              disabled={disabled}
              onClick={() => setOperation(entry.id)}
            >
              {entry.label}
            </Button>
          );
        })}
      </div>

      {current.system === "unbalanced" && (
        <p className="text-muted-foreground text-xs">
          {"Negate is disabled: unbalanced digits {0,1,2} are unsigned. Negative results are reported as errors rather than wrapped."}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">
          {`Overflow policy: ${DEFAULT_ARITHMETIC_POLICY.overflow}`}
        </Badge>
        <span className="text-muted-foreground text-xs">
          ADR-004: results widen by at most one trit; values never wrap silently.
        </span>
      </div>

      </div>

      {a.error && (
        <p role="status" className="text-destructive text-sm">
          A: {a.error}
        </p>
      )}
      {bindingError(operation, b.error) && (
        <p role="status" className="text-destructive text-sm">
          B: {b.error}
        </p>
      )}
      {computation && !computation.ok && (
        <p role="status" className="text-destructive text-sm">
          {opLabel(operation)} error: {computation.error}
        </p>
      )}

      {result && (
        <>
          <section className="space-y-2 rounded-lg border border-line bg-void/40 p-4">
            <div className="mono-label text-muted-foreground text-xs uppercase">
              {`Column alignment · ${current.system}`}
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-mono">row</TableHead>
                    {places.map((place) => (
                      <TableHead key={place} className="font-mono">
                        3^{place}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <AlignmentRow
                    label="A"
                    trits={padHigh(a.trits!, columns)}
                    places={places}
                    system={current.system}
                  />
                  {operation !== "neg" && (
                    <AlignmentRow
                      label="B"
                      trits={padHigh(b.trits!, columns)}
                      places={places}
                      system={current.system}
                    />
                  )}
                  <AlignmentRow
                    label="R"
                    trits={padHigh(result.resultTrits!, columns)}
                    places={places}
                    system={current.system}
                  />
                </TableBody>
              </Table>
            </div>
            {resultOverflowsWidth && (
              <p className="text-primary text-xs">
                Result needs {resultLength} trits, wider than the {current.width}-trit
                word. Policy <span className="font-mono">extend</span> keeps the
                full value instead of wrapping.
              </p>
            )}
          </section>

          <section className="space-y-1 rounded-lg border border-vermilion-400/30 bg-void-soft/60 p-4 shadow-sm ring-1 ring-vermilion-400/10">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
              Decimal equivalence
            </div>
            <p className="font-mono text-sm">
              {operation === "neg"
                ? `${symbol} = ${result.resultDecimal}`
                : `${current.a} ${symbol} ${current.b} = ${result.resultDecimal}`}
            </p>
            {operation !== "neg" && aNumber !== undefined && bNumber !== undefined && (
              <p className="text-muted-foreground text-xs">
                {`A = ${aNumber} · B = ${bNumber} · R = ${result.resultDecimal} · ${current.system} domain`}
              </p>
            )}
          </section>

          {result.steps && result.steps.length > 0 && (
            <section className="space-y-2 rounded-lg border border-line bg-void/40 p-4">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
                {operation === "sub"
                  ? "Borrow propagation (adding −B)"
                  : "Carry propagation"}
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="font-mono">place</TableHead>
                      <TableHead className="font-mono">a</TableHead>
                      <TableHead className="font-mono">
                        {operation === "sub" ? "−b" : "b"}
                      </TableHead>
                      <TableHead className="font-mono">carryIn</TableHead>
                      <TableHead className="font-mono">sum</TableHead>
                      <TableHead className="font-mono">digit</TableHead>
                      <TableHead className="font-mono">carryOut</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.steps.map((entry) => (
                      <TableRow key={entry.index}>
                        <TableCell className="font-mono">3^{entry.index}</TableCell>
                        <TableCell>
                          <TritCell value={entry.a} system="balanced" />
                        </TableCell>
                        <TableCell>
                          <TritCell value={entry.b} system="balanced" />
                        </TableCell>
                        <TableCell className="font-mono tabular-nums">
                          {entry.carryIn}
                        </TableCell>
                        <TableCell className="font-mono tabular-nums">
                          {entry.sum}
                        </TableCell>
                        <TableCell>
                          <TritCell value={entry.digit} system="balanced" />
                        </TableCell>
                        <TableCell className="font-mono tabular-nums">
                          {entry.carryOut}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {current.system === "unbalanced" && (
                <p className="text-muted-foreground text-xs">
                  The carry trace is evaluated by the balanced-ternary core; the
                  integer result is then converted back to unbalanced digits.
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function bindingError(
  operation: Operation,
  error: string | undefined,
): boolean {
  return operation !== "neg" && Boolean(error);
}

function AlignmentRow({
  label,
  trits,
  places,
  system,
}: {
  label: string;
  trits: Trit[];
  places: number[];
  system: System;
}) {
  return (
    <TableRow>
      <TableCell className="font-mono">{label}</TableCell>
      {places.map((place) => (
        <TableCell key={place}>
          <TritCell value={trits[place]} system={system} />
        </TableCell>
      ))}
    </TableRow>
  );
}
