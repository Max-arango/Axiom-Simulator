"use client";

import { useState } from "react";
import { addTrace, decode, encode, type Trit } from "@/lib/ternary";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TritCell, TritRow } from "./trit-cell";
import { useTernaryLang } from "./workbench/preferences";
import { TERNARY_MODULE_STRINGS } from "./workbench/module-strings";

// addTrace is balanced-only (it asserts balanced inputs), so this tab always
// works in the balanced system regardless of the lab's system toggle.
function toBalanced(raw: string): { trits?: Trit[]; n?: number } {
  const n = Number(raw);
  // isSafeInteger: reject out-of-precision "integers" (e.g. 1e21) that break encode.
  if (raw.trim() === "" || !Number.isSafeInteger(n)) return {};
  return { trits: encode(n, "balanced").trits, n };
}

export function ArithmeticTrace() {
  const { lang } = useTernaryLang();
  const a_ = TERNARY_MODULE_STRINGS[lang].arithmetic;
  const [aRaw, setARaw] = useState("5");
  const [bRaw, setBRaw] = useState("-3");
  const a = toBalanced(aRaw);
  const b = toBalanced(bRaw);
  const trace = a.trits && b.trits ? addTrace(a.trits, b.trits) : undefined;
  const sum = trace ? decode({ system: "balanced", trits: trace.result }) : undefined;

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">{a_.intro}</p>

      <div className="flex flex-wrap gap-4 rounded-lg border border-line bg-void/40 p-4">
        <div className="space-y-2">
          <Label
            htmlFor="add-a"
            className="text-[10px] font-semibold uppercase tracking-widest text-graphite"
          >
            A
          </Label>
          <Input
            id="add-a"
            type="number"
            value={aRaw}
            onChange={(e) => setARaw(e.target.value)}
            className="w-28 font-mono"
          />
        </div>
        <div className="space-y-2">
          <Label
            htmlFor="add-b"
            className="text-[10px] font-semibold uppercase tracking-widest text-graphite"
          >
            B
          </Label>
          <Input
            id="add-b"
            type="number"
            value={bRaw}
            onChange={(e) => setBRaw(e.target.value)}
            className="w-28 font-mono"
          />
        </div>
      </div>

      {trace && (
        <>
          <section className="space-y-2 rounded-lg border border-line bg-void/40 p-4">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
              {a_.traceTitle}
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="font-mono">{a_.place}</TableHead>
                    <TableHead className="font-mono">a</TableHead>
                    <TableHead className="font-mono">b</TableHead>
                    <TableHead className="font-mono">{a_.carryIn}</TableHead>
                    <TableHead className="font-mono">{a_.digit}</TableHead>
                    <TableHead className="font-mono">{a_.carryOut}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {trace.steps.map((s) => (
                    <TableRow key={s.index} className="hover:bg-white/[0.03]">
                      <TableCell className="font-mono">3^{s.index}</TableCell>
                      <TableCell>
                        <TritCell value={s.a} system="balanced" />
                      </TableCell>
                      <TableCell>
                        <TritCell value={s.b} system="balanced" />
                      </TableCell>
                      <TableCell className="font-mono tabular-nums">
                        {s.carryIn}
                      </TableCell>
                      <TableCell>
                        <TritCell value={s.digit} system="balanced" />
                      </TableCell>
                      <TableCell className="font-mono tabular-nums">
                        {s.carryOut}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>

          <section className="space-y-2 rounded-lg border border-vermilion-400/30 bg-void-soft/60 p-4 shadow-sm ring-1 ring-vermilion-400/10">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
              {a_.result}
            </div>
            <TritRow trits={trace.result} system="balanced" />
            <p className="font-mono text-sm">
              {a.n} + {b.n} ={" "}
              <span className="text-primary font-bold">{sum}</span>{" "}
              <span
                className={
                  sum === (a.n ?? 0) + (b.n ?? 0)
                    ? "text-teal-300 font-bold"
                    : "text-destructive font-bold"
                }
              >
                {sum === (a.n ?? 0) + (b.n ?? 0) ? "✓" : "✗"}
              </span>
            </p>
          </section>
        </>
      )}
    </div>
  );
}
