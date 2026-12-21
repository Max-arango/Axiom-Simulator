"use client";

import { useState } from "react";
import {
  GATE_ARITY,
  GATE_DOC,
  allInputRows,
  enumerate,
  fromTable,
  tritValues,
  truthTableFor,
  type GateName,
  type System,
  type Trit,
} from "@/lib/ternary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TritCell } from "./trit-cell";

type Mode = "gates" | "custom";

export interface TableRowData {
  inputs: Trit[];
  outputs: Trit[];
}

export interface TableExport {
  system: System;
  source: string;
  arity: number;
  rows: TableRowData[];
}

const GATE_NAMES = Object.keys(GATE_ARITY) as GateName[];

const inputKey = (inputs: Trit[]): string => inputs.join(",");

const tritLabel = (value: Trit, system: System): string =>
  system === "balanced" && value === 1 ? "+1" : String(value);

/** Cycle a trit within its system: -1→0→+1→-1 or 0→1→2→0. */
function cycleTrit(value: Trit, system: System): Trit {
  const values = tritValues(system);
  const index = values.indexOf(value);
  return values[(index + 1) % values.length];
}

function inDomain(value: Trit, system: System): boolean {
  return tritValues(system).includes(value);
}

export function tableToCsv(rows: TableRowData[], arity: number): string {
  const inputHeaders = ["a", "b"].slice(0, arity);
  const header = [...inputHeaders, "out"].join(",");
  const lines = rows.map((row) =>
    [...row.inputs, ...row.outputs].join(","),
  );
  return [header, ...lines].join("\n");
}

export function tableToJson(data: TableExport): string {
  return JSON.stringify(data, null, 2);
}

export function TruthTableExplorer({
  system,
  initialGate = "AND",
  initialMode = "gates",
  initialCustomArity = 1,
}: {
  system: System;
  initialGate?: GateName;
  initialMode?: Mode;
  initialCustomArity?: 1 | 2;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [gate, setGate] = useState<GateName>(initialGate);
  const [customArity, setCustomArity] = useState<1 | 2>(initialCustomArity);
  const [customOutputs, setCustomOutputs] = useState<Record<string, Trit>>({});
  const [outputFilter, setOutputFilter] = useState<string>("all");
  const [copyStatus, setCopyStatus] = useState<string | null>(null);

  const outputValues = tritValues(system);

  const storedOutput = (inputs: Trit[]): Trit => {
    const stored = customOutputs[inputKey(inputs)];
    return stored !== undefined && inDomain(stored, system) ? stored : 0;
  };

  let customRows: TableRowData[] = [];
  if (mode === "custom") {
    const inputRows = allInputRows(system, customArity);
    const fn = fromTable(
      system,
      customArity,
      1,
      inputRows.map((inputs) => ({
        inputs,
        outputs: [storedOutput(inputs)],
      })),
    );
    customRows = enumerate(fn);
  }

  const gateRows: TableRowData[] =
    mode === "gates"
      ? truthTableFor(system, gate).map((row) => ({
          inputs: row.inputs,
          outputs: [row.output],
        }))
      : [];

  const arity = mode === "gates" ? GATE_ARITY[gate] : customArity;
  const rows = mode === "gates" ? gateRows : customRows;
  const source = mode === "gates" ? `gate:${gate}` : `custom:${customArity}-trit`;

  const activeFilter =
    outputFilter !== "all" &&
    !outputValues.includes(Number(outputFilter) as Trit)
      ? "all"
      : outputFilter;
  const filterValue =
    activeFilter === "all" ? null : (Number(activeFilter) as Trit);
  const visibleRows =
    filterValue === null
      ? rows
      : rows.filter((row) => row.outputs[0] === filterValue);

  const closed = rows.every((row) =>
    row.outputs.every((output) => inDomain(output, system)),
  );

  const exportData: TableExport = { system, source, arity, rows };
  const json = tableToJson(exportData);
  const csv = tableToCsv(rows, arity);

  const cycleCustomOutput = (inputs: Trit[]) => {
    setCustomOutputs((prev) => {
      const key = inputKey(inputs);
      const stored = prev[key];
      const current =
        stored !== undefined && inDomain(stored, system) ? stored : 0;
      return { ...prev, [key]: cycleTrit(current, system) };
    });
  };

  const copyText = async (text: string, what: string) => {
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard) {
        setCopyStatus("Clipboard unavailable; copy from the preview below.");
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopyStatus(`${what} copied to the clipboard.`);
    } catch {
      setCopyStatus(`Could not copy ${what}; use the preview below.`);
    }
  };

  const downloadCsv = () => {
    try {
      if (
        typeof document === "undefined" ||
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        setCopyStatus("Download unavailable; copy from the preview below.");
        return;
      }
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `axiom-${system}-${source.replace(/[^a-z0-9-]+/gi, "-")}.csv`;
      link.click();
      URL.revokeObjectURL(href);
      setCopyStatus("CSV download started.");
    } catch {
      setCopyStatus("Download failed; copy from the preview below.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-void/40 p-4 space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-graphite block">
              Mode
            </span>
            <ToggleGroup
              type="single"
              variant="outline"
              value={mode}
              onValueChange={(value) => {
                if (value === "gates" || value === "custom") {
                  setMode(value);
                  setOutputFilter("all");
                }
              }}
            >
              <ToggleGroupItem value="gates" className="px-4 font-mono text-xs">
                Gate library
              </ToggleGroupItem>
              <ToggleGroupItem value="custom" className="px-4 font-mono text-xs">
                Custom operator
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          {mode === "gates" ? (
            <div className="space-y-1.5">
              <label
                htmlFor="gate-select"
                className="text-[10px] font-semibold uppercase tracking-widest text-graphite block"
              >
                Gate
              </label>
              <select
                id="gate-select"
                aria-label="Gate"
                value={gate}
                onChange={(e) => setGate(e.target.value as GateName)}
                className="border-input bg-transparent focus-visible:border-ring focus-visible:ring-ring/50 h-9 rounded-md border px-3 font-mono text-sm shadow-xs outline-none focus-visible:ring-[3px]"
              >
                {GATE_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-graphite block">
                Inputs
              </span>
              <ToggleGroup
                type="single"
                variant="outline"
                value={String(customArity)}
                onValueChange={(value) => {
                  if (value === "1" || value === "2") {
                    setCustomArity(value === "1" ? 1 : 2);
                    setOutputFilter("all");
                  }
                }}
              >
                <ToggleGroupItem value="1" className="px-3 font-mono text-xs">
                  1 trit
                </ToggleGroupItem>
                <ToggleGroupItem value="2" className="px-3 font-mono text-xs">
                  2 trits
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
          )}

          <div className="space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-graphite block">
              Output filter
            </span>
            <ToggleGroup
              type="single"
              variant="outline"
              value={activeFilter}
              onValueChange={(value) => {
                if (value) setOutputFilter(value);
              }}
            >
              <ToggleGroupItem value="all" className="px-3 font-mono text-xs">
                all
              </ToggleGroupItem>
              {outputValues.map((value) => (
                <ToggleGroupItem
                  key={value}
                  value={String(value)}
                  className="px-3 font-mono text-xs"
                >
                  {tritLabel(value, system)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/50">
          <Badge variant={closed ? "secondary" : "destructive"}>
            {closed
              ? `Domain-closed: { ${outputValues.join(", ")} }`
              : `Out of domain: outputs must lie in { ${outputValues.join(", ")} }`}
          </Badge>
          <Badge variant="outline" className="font-mono text-xs">
            {`${rows.length} rows · arity ${arity}`}
          </Badge>
          {mode === "gates" && (
            <span className="text-muted-foreground text-sm font-mono">{GATE_DOC[gate]}</span>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-line bg-void/40 overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-b border-line">
              {Array.from({ length: arity }, (_, i) => (
                <TableHead key={i} className="font-mono text-center text-xs text-graphite">
                  {i === 0 ? "a" : "b"}
                </TableHead>
              ))}
              <TableHead className="font-mono text-center text-xs text-graphite border-l border-line bg-void-soft/30">
                out
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleRows.map((row) => {
              const output = row.outputs[0];
              return (
                <TableRow
                  key={row.inputs.join(",")}
                  className="hover:bg-white/[0.03] transition-colors border-b border-line/40"
                >
                  {row.inputs.map((value, i) => (
                    <TableCell key={i} className="text-center py-2">
                      <div className="flex justify-center">
                        <TritCell value={value} system={system} />
                      </div>
                    </TableCell>
                  ))}
                  <TableCell
                    className={`text-center py-2 border-l border-line bg-void-soft/25 ${
                      inDomain(output, system) ? "" : "bg-destructive/10"
                    }`}
                  >
                    <div className="flex justify-center">
                      {mode === "custom" ? (
                        <button
                          type="button"
                          onClick={() => cycleCustomOutput(row.inputs)}
                          aria-label={`Output for ${row.inputs
                            .map(
                              (value, i) =>
                                `${i === 0 ? "a" : "b"}=${tritLabel(value, system)}`,
                            )
                            .join(", ")}: ${tritLabel(output, system)}; click to cycle`}
                          className="focus-visible:ring-ring focus-visible:ring-offset-background rounded-md outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                        >
                          <TritCell value={output} system={system} />
                        </button>
                      ) : (
                        <TritCell value={output} system={system} />
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {visibleRows.length === 0 && (
        <p className="text-muted-foreground text-sm p-4 text-center">
          No rows match this output filter.
        </p>
      )}

      <details className="rounded-lg border border-line bg-void/40 p-4 space-y-3">
        <summary className="cursor-pointer text-[10px] font-semibold uppercase tracking-widest text-graphite select-none hover:text-foreground transition-colors">
          Export & data
        </summary>
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void copyText(json, "JSON");
              }}
            >
              Copy JSON
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void copyText(csv, "CSV");
              }}
            >
              Copy CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={downloadCsv}
            >
              Download CSV
            </Button>
          </div>
          {copyStatus && (
            <p role="status" className="text-muted-foreground text-sm">
              {copyStatus}
            </p>
          )}
          <pre
            aria-label="Active table JSON preview"
            className="bg-muted/50 max-h-48 overflow-auto rounded-md border border-line p-3 font-mono text-xs text-foreground/80"
          >
            {json}
          </pre>
        </div>
      </details>
    </div>
  );
}
