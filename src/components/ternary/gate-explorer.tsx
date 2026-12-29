"use client";

import { useState } from "react";
import {
  GATE_ARITY,
  GATE_DOC,
  truthTableFor,
  type GateName,
  type System,
} from "@/lib/ternary";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TritCell } from "./trit-cell";
import { useTernaryLang } from "./workbench/preferences";
import { TERNARY_MODULE_STRINGS } from "./workbench/module-strings";

// Names come straight from the engine's arity record — no separate list to
// drift out of sync.
const GATE_NAMES = Object.keys(GATE_ARITY) as GateName[];

export function GateExplorer({ system }: { system: System }) {
  const { lang } = useTernaryLang();
  const g = TERNARY_MODULE_STRINGS[lang].gates;
  const docs = TERNARY_MODULE_STRINGS[lang].gateDocs;
  const [name, setName] = useState<GateName>("AND");
  const arity = GATE_ARITY[name];
  const rows = truthTableFor(system, name);
  // The engine marks XOR/XNOR as AXIOM-defined in their doc string; read that
  // marking rather than hardcoding which gates are non-standard.
  const axiomDefined = GATE_DOC[name].includes("AXIOM-defined");
  // COMPARE always yields a balanced trit regardless of the input system.
  const outSystem: System = name === "COMPARE" ? "balanced" : system;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-void/40 p-4 space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="gate-explorer-select"
              className="text-[10px] font-semibold uppercase tracking-widest text-graphite block"
            >
              {g.gate}
            </label>
            <Select value={name} onValueChange={(v) => setName(v as GateName)}>
              <SelectTrigger id="gate-explorer-select" aria-label={g.gate} className="w-40 font-mono">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GATE_NAMES.map((g) => (
                  <SelectItem key={g} value={g} className="font-mono">
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2 pb-1">
            {axiomDefined ? (
              <Badge variant="secondary">{g.axiomDefined}</Badge>
            ) : (
              <Badge variant="outline">{g.standard}</Badge>
            )}
          </div>
        </div>

        <p className="text-muted-foreground text-sm">{docs[name] ?? GATE_DOC[name]}</p>
      </div>

      <div className="rounded-lg border border-line bg-void/40 overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-b border-line">
              <TableHead className="font-mono text-center text-xs text-graphite">a</TableHead>
              {arity === 2 && (
                <TableHead className="font-mono text-center text-xs text-graphite">b</TableHead>
              )}
              <TableHead className="font-mono text-center text-xs text-graphite border-l border-line bg-void-soft/30">
                {name}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i} className="hover:bg-white/[0.03] transition-colors border-b border-line/40">
                <TableCell className="text-center py-2">
                  <div className="flex justify-center">
                    <TritCell value={r.inputs[0]} system={system} />
                  </div>
                </TableCell>
                {arity === 2 && (
                  <TableCell className="text-center py-2">
                    <div className="flex justify-center">
                      <TritCell value={r.inputs[1]} system={system} />
                    </div>
                  </TableCell>
                )}
                <TableCell className="text-center py-2 border-l border-line bg-void-soft/25">
                  <div className="flex justify-center">
                    <TritCell value={r.output} system={outSystem} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
