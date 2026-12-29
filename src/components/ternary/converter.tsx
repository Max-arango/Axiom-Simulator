"use client";

import { useState } from "react";
import { decode, encode, tritValues, type System, type Trit } from "@/lib/ternary";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { TritRow } from "./trit-cell";
import { useTernaryLang } from "./workbench/preferences";
import { TERNARY_MODULE_STRINGS } from "./workbench/module-strings";

// encode() throws for values a system can't represent (negative unbalanced);
// catch it so both systems can be surfaced independently.
function encodeSafe(n: number, system: System): { trits?: Trit[]; error?: string } {
  try {
    return { trits: encode(n, system).trits };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const other = (s: System): System => (s === "balanced" ? "unbalanced" : "balanced");

export function Converter({ system }: { system: System }) {
  const { lang } = useTernaryLang();
  const c = TERNARY_MODULE_STRINGS[lang].converter;
  const [raw, setRaw] = useState("5");
  const n = Number(raw);
  // isSafeInteger (not isInteger): rejects values like 1e21 that are "integers"
  // but exceed float precision, which would make encode() loop on bad math.
  const valid = raw.trim() !== "" && Number.isSafeInteger(n);

  const cur = valid ? encodeSafe(n, system) : undefined;
  const oth = valid ? encodeSafe(n, other(system)) : undefined;
  const readback =
    cur?.trits !== undefined ? decode({ system, trits: cur.trits }) : undefined;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-void/40 p-4 space-y-2">
        <Label htmlFor="decimal-in">{c.decimalInteger}</Label>
        <Input
          id="decimal-in"
          type="number"
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          className="max-w-xs font-mono text-lg h-10"
        />
        <p className="text-xs text-graphite font-mono">
          {system === "balanced"
            ? c.hintBalanced
            : c.hintUnbalanced}
        </p>
        {!valid && raw.trim() !== "" && (
          <p className="text-destructive text-sm">{c.enterWhole}</p>
        )}
      </div>

      {valid && (
        <div className="space-y-4">
          <section className="rounded-lg border border-vermilion-400/30 bg-void-soft/60 p-4 space-y-2 shadow-sm ring-1 ring-vermilion-400/10">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-vermilion-500/20 text-vermilion-200 text-[10px] font-bold">
                1
              </span>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
                {c.systemName(system)} · {c.digits} {tritValues(system).join(" ")}
              </div>
            </div>
            {cur?.error ? (
              <p className="text-destructive text-sm">{c.engineError(cur.error)}</p>
            ) : (
              <TritRow trits={cur!.trits!} system={system} />
            )}
          </section>

          <section className="rounded-lg border border-line bg-void/40 p-4 space-y-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-void-soft text-graphite text-[10px] font-bold border border-line">
                2
              </span>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
                {c.systemName(other(system))} ({c.forComparison})
              </div>
            </div>
            {oth?.error ? (
              <p className="text-muted-foreground text-sm">{c.engineError(oth.error)}</p>
            ) : (
              <TritRow trits={oth!.trits!} system={other(system)} />
            )}
          </section>

          <section className="rounded-lg border border-line bg-void/40 p-4 space-y-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-void-soft text-graphite text-[10px] font-bold border border-line">
                3
              </span>
              <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
                {c.decodeRoundTrip}
              </div>
            </div>
            {readback !== undefined ? (
              <div className="flex items-center justify-between rounded-md bg-void-soft/40 px-3 py-2 font-mono text-sm border border-line">
                <span>
                  decode(encode({n})) ={" "}
                  <span className="text-primary font-bold">{readback}</span>
                </span>
                <span className="text-teal-300 font-bold">
                  {readback === n ? "✓" : "✗"}
                </span>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">
                {c.notRepresentable(system)}
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
