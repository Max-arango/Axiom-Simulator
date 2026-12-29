"use client";

import { useState } from "react";
import {
  decode,
  encode,
  toSystem,
  tritValues,
  type System,
  type Trit,
} from "@/lib/ternary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { TritCell, TritRow } from "./trit-cell";
import { useTernaryLang } from "./workbench/preferences";
import { TERNARY_MODULE_STRINGS } from "./workbench/module-strings";

const MIN_WIDTH = 1;
const MAX_WIDTH = 12;
const DEFAULT_WIDTH = 6;
const WIDTHS = Array.from(
  { length: MAX_WIDTH - MIN_WIDTH + 1 },
  (_, i) => MIN_WIDTH + i,
);

const otherSystem = (system: System): System =>
  system === "balanced" ? "unbalanced" : "balanced";

/** Cycle a trit within its system: -1→0→+1→-1 or 0→1→2→0. */
export function cycleTrit(value: Trit, system: System): Trit {
  const values = tritValues(system);
  const index = values.indexOf(value);
  return values[(index + 1) % values.length];
}

function zeroTrits(width: number): Trit[] {
  return Array<Trit>(width).fill(0);
}

function fitToWidth(trits: Trit[], width: number): Trit[] {
  const out = zeroTrits(width);
  const count = Math.min(width, trits.length);
  for (let i = 0; i < count; i++) out[i] = trits[i];
  return out;
}

function rangeTrits(width: number, system: System, high: boolean): Trit[] {
  // The extremes are the all-+1 / all--1 balanced words, or all-2 / all-0
  // unbalanced words. Their decimal values come from convert.ts below.
  const fill: Trit =
    system === "balanced" ? (high ? 1 : -1) : high ? 2 : 0;
  return Array<Trit>(width).fill(fill);
}

function tritLabel(value: Trit, system: System): string {
  return system === "balanced" && value === 1 ? "+1" : String(value);
}

export function TryteInspector({ system }: { system: System }) {
  const { lang } = useTernaryLang();
  const ty = TERNARY_MODULE_STRINGS[lang].tryte;
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [state, setState] = useState<{ system: System; trits: Trit[] }>(() => ({
    system,
    trits: zeroTrits(DEFAULT_WIDTH),
  }));

  // The parent owns the active system. If it changes while mounted, re-express
  // the current value through convert.ts. A negative balanced value has no
  // unbalanced form, so fall back to zero instead of keeping illegal digits.
  let trits = state.trits;
  if (state.system !== system) {
    try {
      trits = toSystem(
        { system: state.system, trits: state.trits },
        system,
      ).trits;
    } catch {
      trits = [];
    }
  }
  trits = fitToWidth(trits, width);

  const value = decode({ system, trits });
  const other = otherSystem(system);
  let cross: { trits?: Trit[]; error?: string };
  try {
    cross = { trits: toSystem({ system, trits }, other).trits };
  } catch (e) {
    cross = { error: e instanceof Error ? e.message : String(e) };
  }

  const minValue = decode({ system, trits: rangeTrits(width, system, false) });
  const maxValue = decode({ system, trits: rangeTrits(width, system, true) });

  const update = (next: Trit[]) =>
    setState({ system, trits: fitToWidth(next, width) });

  const handleWidthChange = (nextWidth: number) => {
    setWidth(nextWidth);
    setState({ system, trits: fitToWidth(trits, nextWidth) });
  };

  let minusOneAvailable = true;
  try {
    encode(-1, system);
  } catch {
    minusOneAvailable = false;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-void/40 p-4 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="tryte-width"
              className="text-[10px] font-semibold uppercase tracking-widest text-graphite"
            >
              {ty.width}
            </label>
            <select
              id="tryte-width"
              aria-label={ty.widthLabel}
              value={width}
              onChange={(e) => handleWidthChange(Number(e.target.value))}
              className="border-input bg-transparent focus-visible:border-ring focus-visible:ring-ring/50 h-9 rounded-md border px-3 font-mono text-sm shadow-xs outline-none focus-visible:ring-[3px]"
            >
              {WIDTHS.map((w) => (
                <option key={w} value={w}>
                  {ty.trits(w)}
                </option>
              ))}
            </select>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            {ty.states(width, 3 ** width)}
          </Badge>
        </div>
      </div>

      <section aria-labelledby="tryte-trits-heading" className="rounded-lg border border-line bg-void/40 p-4 space-y-3">
        <h3 id="tryte-trits-heading" className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
          {ty.tritsHeading}{" "}
          <span className="text-muted-foreground font-normal lowercase">
            {ty.msbLsb}
          </span>
        </h3>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: width }, (_, i) => width - 1 - i).map(
            (exp) => {
              const t = trits[exp];
              return (
                <div key={exp} className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      update(
                        trits.map((current, index) =>
                          index === exp ? cycleTrit(current, system) : current,
                        ),
                      )
                    }
                    aria-label={ty.tritAt(exp, tritLabel(t, system))}
                    className="focus-visible:ring-ring focus-visible:ring-offset-background rounded-md outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                  >
                    <TritCell value={t} system={system} />
                  </button>
                  <span className="font-mono text-[10px] font-medium text-graphite">
                    {`i=${exp} · 3^${exp} = ${3 ** exp}`}
                  </span>
                </div>
              );
            },
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-void/40 p-4 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
            {ty.exactValue}
          </div>
          <div className="font-mono text-xl font-bold tabular-nums text-primary">{value}</div>
        </div>
        <div className="rounded-lg border border-line bg-void/40 p-4 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
            {ty.range(width)}
          </div>
          <div className="font-mono text-sm font-semibold tabular-nums">
            {minValue} … {maxValue}
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-void/40 p-4 space-y-3">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
          {ty.cross(system, other)}
        </div>
        {cross.trits ? (
          <TritRow trits={cross.trits} system={other} />
        ) : (
          <p className="text-destructive text-sm">{cross.error ? ty.engineError(cross.error) : null}</p>
        )}
      </section>

      <section aria-label={ty.presets} className="rounded-lg border border-line bg-void/40 p-4 space-y-3">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-graphite">
          {ty.presets}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => update(zeroTrits(width))}>
            {ty.zero}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => update(rangeTrits(width, system, true))}
          >
            {ty.max}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => update(rangeTrits(width, system, false))}
          >
            {ty.min}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => update(encode(1, system).trits)}
          >
            +1
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!minusOneAvailable}
            title={
              minusOneAvailable
                ? undefined
                : ty.minusOneUnavailable
            }
            onClick={() => update(encode(-1, system).trits)}
          >
            -1
          </Button>
        </div>
      </section>
    </div>
  );
}
