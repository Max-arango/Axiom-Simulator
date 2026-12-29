"use client";

import {
  tritValues,
  type Circuit,
  type CircuitNode,
  type System,
  type Trit,
} from "@/lib/ternary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TritBadge, tritLabel } from "../trit-cell";
import { GATE_DESCRIPTIONS } from "../workbench/gate-chip";
import type { TernaryStrings } from "../workbench/preferences";
import type { TernaryModuleStrings } from "../workbench/module-strings";
import { nodeName, portsOf } from "./circuit-layout";

const NONE = "__none__";

export interface CircuitInspectorProps {
  circuit: Circuit;
  selected: CircuitNode | null;
  values: Record<string, Trit> | null;
  system: System;
  t: TernaryStrings;
  m: TernaryModuleStrings["circuits"];
  gateDescriptions: Record<string, string>;
  onSetWire: (to: string, port: number, from: string | null) => void;
  onSetLabel: (id: string, label: string) => void;
  onSetInputValue: (id: string, value: Trit) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function CircuitInspector({
  circuit,
  selected,
  values,
  system,
  t,
  m,
  gateDescriptions,
  onSetWire,
  onSetLabel,
  onSetInputValue,
  onDelete,
  onClose,
}: CircuitInspectorProps) {
  if (!selected) {
    return (
      <div
        data-testid="ternary-circuit-inspector"
        className="rounded-xl border border-line bg-void-soft/50 p-3.5 shadow-sm"
      >
        <p className="font-mono text-xs text-graphite">{t.selectNodeHint}</p>
      </div>
    );
  }

  const downstream = circuit.edges.filter((e) => e.from === selected.id);
  const ports = portsOf(selected);

  return (
    <div
      data-testid="ternary-circuit-inspector"
      className="space-y-3 rounded-xl border border-line bg-void-soft/50 p-3.5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mono-label text-[10px] uppercase tracking-widest text-graphite">
              {t.inspectorTitle}
            </span>
            <span className="font-mono text-xs font-semibold text-ink">
              {nodeName(selected)}{" "}
              <span className="font-normal text-graphite">
                ({selected.id})
              </span>
            </span>
          </div>
          {selected.kind === "gate" && selected.gate ? (
            <p className="font-mono text-[11px] text-graphite">
              {gateDescriptions[selected.gate] ?? GATE_DESCRIPTIONS[selected.gate] ?? selected.gate}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onDelete(selected.id)}
            className="h-8 font-mono text-xs text-muted-foreground hover:text-destructive"
          >
            {t.deleteNode}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onClose}
            className="h-8 font-mono text-xs"
          >
            {t.closeInspector}
          </Button>
        </div>
      </div>

      {selected.kind === "input" ? (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label
              htmlFor={`inspector-label-${selected.id}`}
              className="mono-label text-[10px] uppercase tracking-widest text-graphite"
            >
              {t.inputLabel}
            </label>
            <Input
              id={`inspector-label-${selected.id}`}
              value={selected.label ?? ""}
              onChange={(event) => onSetLabel(selected.id, event.target.value)}
              className="h-8 w-36 font-mono text-xs"
              aria-label={m.labelFor(selected.id)}
            />
          </div>
          <div className="space-y-1">
            <span className="mono-label text-[10px] uppercase tracking-widest text-graphite">
              {t.tritValue}
            </span>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={String(circuit.inputs[selected.id] ?? 0)}
              onValueChange={(value) =>
                value && onSetInputValue(selected.id, Number(value) as Trit)
              }
              className="justify-start gap-1"
            >
              {tritValues(system).map((value) => (
                <ToggleGroupItem
                  key={value}
                  value={String(value)}
                  className="h-8 px-2 font-mono text-xs"
                >
                  {tritLabel(value, system)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
      ) : null}

      {ports > 0 ? (
        <div className="space-y-2">
          {Array.from({ length: ports }, (_, port) => {
            const wired = circuit.edges.find(
              (edge) => edge.to === selected.id && edge.port === port,
            );
            const sourceNode = wired
              ? circuit.nodes.find((n) => n.id === wired.from)
              : undefined;
            const sourceVal =
              wired && values ? values[wired.from] : undefined;
            return (
              <div
                key={port}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-line/60 bg-void-soft/40 p-2"
              >
                <span className="flex w-16 items-center gap-1.5 font-mono text-[10px] text-graphite">
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-graphite/70"
                    aria-hidden="true"
                  />
                  {t.port} {port}
                </span>
                <Select
                  value={wired?.from ?? NONE}
                  onValueChange={(value) =>
                    onSetWire(
                      selected.id,
                      port,
                      value === NONE ? null : value,
                    )
                  }
                >
                  <SelectTrigger
                    data-testid={`ternary-port-select-${selected.id}-${port}`}
                    className="h-8 min-w-40 flex-1 font-mono text-[11px]"
                  >
                    <SelectValue placeholder={m.selectSource} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>—</SelectItem>
                    {circuit.nodes
                      .filter((source) => source.id !== selected.id)
                      .map((source) => (
                        <SelectItem
                          key={source.id}
                          value={source.id}
                          className="font-mono"
                        >
                          {nodeName(source)} · {source.id}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <span className="flex items-center gap-1 font-mono text-[10px] text-graphite">
                  {wired ? (
                    <>
                      <span className="text-ink">
                        {sourceNode ? nodeName(sourceNode) : wired.from}
                      </span>
                      {sourceVal !== undefined ? (
                        <TritBadge
                          value={sourceVal}
                          system={system}
                          className="h-4 min-w-4 px-1 text-[9px]"
                        />
                      ) : null}
                    </>
                  ) : (
                    <span>{t.unwired}</span>
                  )}
                </span>
              </div>
            );
          })}

          {selected.kind === "gate" ? (
            <div className="font-mono text-[10px] text-graphite">
              <span className="uppercase tracking-widest">{t.feeds}: </span>
              {downstream.length ? (
                downstream.map((edge, index) => {
                  const target = circuit.nodes.find(
                    (n) => n.id === edge.to,
                  );
                  return (
                    <span key={`${edge.to}-${edge.port}-${index}`}>
                      {index ? ", " : ""}
                      {target ? nodeName(target) : edge.to}({edge.to}){" "}
                      {t.port} {edge.port}
                    </span>
                  );
                })
              ) : (
                <span>{t.noDownstream}</span>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
