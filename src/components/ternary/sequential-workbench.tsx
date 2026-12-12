"use client";

import { useMemo, useState } from "react";
import {
  SEQUENTIAL_PRESETS,
  createSequentialRunner,
  gatesFor,
  tritValues,
  validateCircuitGraph,
  validateSequential,
  verifyCircuitAgainstTruthTable,
  type Circuit,
  type CircuitDiagnostic,
  type CircuitValidationResult,
  type CircuitVerificationResult,
  type ExpectedCircuitFunction,
  type SequentialCircuit,
  type SequentialPresetId,
  type SequentialRunner,
  type SequentialSignalValue,
  type System,
  type Trit,
} from "@/lib/ternary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TritCell, TritRow } from "./trit-cell";
import { CategoryChip } from "./workbench/gate-chip";

const DEFAULT_PRESET: SequentialPresetId = "mod3-counter";
const RUN_CYCLES = 4;

function presetFor(id: SequentialPresetId) {
  const preset = SEQUENTIAL_PRESETS.find((entry) => entry.id === id);
  if (!preset) throw new Error(`unknown sequential preset "${id}"`);
  return preset;
}

export interface SequentialWorkbenchState {
  readonly system: System;
  readonly preset: SequentialPresetId;
  readonly circuit: SequentialCircuit;
  readonly runner: SequentialRunner;
  readonly revision: number;
}

/** Build a clean runner for a preset. Callers can pre-run cycles for tests or
 *  deep links; normal UI use starts at cycle 0. */
export function createSequentialWorkbenchState(
  system: System,
  presetId: SequentialPresetId = DEFAULT_PRESET,
  initialCycles = 0,
): SequentialWorkbenchState {
  const circuit = presetFor(presetId).build(system);
  const runner = createSequentialRunner(circuit);
  if (initialCycles > 0) runner.run(initialCycles);
  return {
    system,
    preset: presetId,
    circuit,
    runner,
    revision: initialCycles,
  };
}

export function stepSequentialWorkbench(
  state: SequentialWorkbenchState,
): SequentialWorkbenchState {
  state.runner.step();
  return { ...state, revision: state.revision + 1 };
}

export function runSequentialWorkbench(
  state: SequentialWorkbenchState,
  cycles: number = RUN_CYCLES,
): SequentialWorkbenchState {
  state.runner.run(cycles);
  return { ...state, revision: state.revision + 1 };
}

export function resetSequentialWorkbench(
  state: SequentialWorkbenchState,
): SequentialWorkbenchState {
  state.runner.reset();
  return { ...state, revision: state.revision + 1 };
}

export interface CombinationalDemo {
  readonly circuit: Circuit;
  readonly validation: CircuitValidationResult;
  readonly verification: CircuitVerificationResult;
}

/** Small built-in combinational graph: a ternary half adder. The expected
 *  function calls the library gate table, never a second implementation. */
export function buildCombinationalDemo(system: System): CombinationalDemo {
  const gates = gatesFor(system);
  const levels = tritValues(system);
  const circuit: Circuit = {
    system,
    inputs: { A: levels[0], B: levels[0] },
    nodes: [
      { id: "A", kind: "input", label: "A" },
      { id: "B", kind: "input", label: "B" },
      { id: "sum", kind: "gate", gate: "SUM", label: "SUM" },
      { id: "carry", kind: "gate", gate: "CARRY", label: "CARRY" },
      { id: "S", kind: "output", label: "S" },
      { id: "C", kind: "output", label: "C" },
    ],
    edges: [
      { from: "A", to: "sum", port: 0 },
      { from: "B", to: "sum", port: 1 },
      { from: "A", to: "carry", port: 0 },
      { from: "B", to: "carry", port: 1 },
      { from: "sum", to: "S", port: 0 },
      { from: "carry", to: "C", port: 0 },
    ],
  };

  const expected: ExpectedCircuitFunction = (inputValues) => {
    const a = inputValues.A;
    const b = inputValues.B;
    const sum = gates.SUM(a, b);
    const carry = gates.CARRY(a, b);
    return { sum, carry, S: sum, C: carry };
  };

  return {
    circuit,
    validation: validateCircuitGraph(circuit),
    verification: verifyCircuitAgainstTruthTable(circuit, expected),
  };
}

/** Count distinct input rows that produced a verification diagnostic. The
 *  library only exposes per-node diagnostics, so this groups them per row. */
export function countMismatchRows(
  diagnostics: readonly CircuitDiagnostic[],
): number {
  const rows = new Set<string>();
  for (const diagnostic of diagnostics) {
    if (diagnostic.severity !== "error") continue;
    const match = /inputs (\{[^}]*\})/.exec(diagnostic.message);
    if (match) rows.add(match[1]);
  }
  return rows.size;
}

function tritText(value: Trit, system: System): string {
  return system === "balanced" && value === 1 ? "+1" : String(value);
}

function isTritVector(
  value: SequentialSignalValue,
): value is readonly Trit[] {
  return Array.isArray(value);
}

function valueText(
  value: SequentialSignalValue | null | undefined,
  system: System,
): string {
  if (value === null || value === undefined) return "—";
  if (isTritVector(value)) {
    return `[${value.map((trit) => tritText(trit, system)).join(", ")}]`;
  }
  return tritText(value, system);
}

function SnapshotText({
  record,
  system,
}: {
  record: Readonly<Record<string, SequentialSignalValue>>;
  system: System;
}) {
  const entries = Object.entries(record);
  if (entries.length === 0) {
    return <span className="text-muted-foreground text-xs">—</span>;
  }
  return (
    <span className="font-mono text-xs">
      {entries
        .map(
          ([id, value]) => `${id}=${valueText(value, system)}`,
        )
        .join(" · ")}
    </span>
  );
}

function StateValue({
  value,
  system,
}: {
  value: SequentialSignalValue | undefined;
  system: System;
}) {
  if (value === undefined) {
    return <span className="text-muted-foreground text-xs">—</span>;
  }
  if (isTritVector(value)) {
    return <TritRow trits={[...value]} system={system} />;
  }
  return <TritCell value={value} system={system} />;
}

export interface SequentialWorkbenchProps {
  readonly system: System;
  readonly initialPreset?: SequentialPresetId;
  readonly initialCycles?: number;
}

/** Keying the session by system rebuilds the runner cleanly when the lab-wide
 *  balanced/unbalanced switch changes, without mutating state in an effect. */
export function SequentialWorkbench({
  system,
  initialPreset = DEFAULT_PRESET,
  initialCycles = 0,
}: SequentialWorkbenchProps) {
  return (
    <SequentialWorkbenchSession
      key={system}
      system={system}
      initialPreset={initialPreset}
      initialCycles={initialCycles}
    />
  );
}

interface SequentialWorkbenchSessionProps {
  readonly system: System;
  readonly initialPreset: SequentialPresetId;
  readonly initialCycles: number;
}

function SequentialWorkbenchSession({
  system,
  initialPreset,
  initialCycles,
}: SequentialWorkbenchSessionProps) {
  const [state, setState] = useState<SequentialWorkbenchState>(() =>
    createSequentialWorkbenchState(system, initialPreset, initialCycles),
  );

  const current = state;

  const presetInfo = presetFor(current.preset);
  const snapshot = current.runner.getState();
  const trace = current.runner.getTrace();
  const validation = validateSequential(current.circuit);
  const demo = useMemo(
    () => buildCombinationalDemo(current.system),
    [current.system],
  );

  const mismatchRows = countMismatchRows(demo.verification.diagnostics);
  const matchedRows = Math.max(0, demo.verification.checked - mismatchRows);
  const registerNodes = current.circuit.nodes.filter(
    (node) => node.kind === "TRIT_REG" || node.kind === "TRYTE_REG",
  );
  const memoryNodes = current.circuit.nodes.filter(
    (node) => node.kind === "TRIT_MEM",
  );

  const selectPreset = (presetId: SequentialPresetId) => {
    setState(createSequentialWorkbenchState(system, presetId));
  };

  const step = () => {
    setState((previous) => stepSequentialWorkbench(previous));
  };

  const run = () => {
    setState((previous) => runSequentialWorkbench(previous, RUN_CYCLES));
  };

  const reset = () => {
    setState((previous) => resetSequentialWorkbench(previous));
  };

  return (
    <div className="space-y-6 text-ink">
      <div className="space-y-2 rounded-lg border border-line bg-void-soft/45 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg text-ink">Sequential workbench</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.14em] text-graphite/70">
              Sequential state
            </span>
            <CategoryChip label="TRIT_REG" category="sequential" />
            <CategoryChip label="TRYTE_REG" category="sequential" />
            <CategoryChip label="TRIT_MEM" category="sequential" />
          </div>
        </div>
        <p className="text-muted-foreground text-sm">
          Clocked trit registers and a small ternary memory bank. Values are
          strictly classical logical trits; no voltage, physical quantity or
          hardware state is modelled.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>Classical logical trits</Badge>
          <Badge variant="outline" data-testid="seq-validation">
            {validation.ok
              ? "valid"
              : `${validation.errors.length} diagnostics`}
          </Badge>
          <span
            className="text-muted-foreground font-mono text-xs"
            data-testid="seq-cycle"
          >
            {`Cycle ${snapshot.cycle}`}
          </span>
          <span className="text-muted-foreground font-mono text-xs">
            {`${current.system} domain`}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mono-label text-muted-foreground text-xs uppercase">
          Preset
        </span>
        {SEQUENTIAL_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            type="button"
            size="sm"
            variant={current.preset === preset.id ? "default" : "outline"}
            aria-pressed={current.preset === preset.id}
            data-testid={`seq-preset-${preset.id}`}
            onClick={() => selectPreset(preset.id)}
          >
            {preset.name}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          data-testid="seq-step"
          className="font-mono tracking-wide"
          onClick={step}
        >
          Step
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          data-testid="seq-run"
          className="font-mono tracking-wide"
          onClick={run}
        >
          Run (+4 cycles)
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          data-testid="seq-reset"
          className="font-mono tracking-wide"
          onClick={reset}
        >
          Reset
        </Button>
        <span className="text-muted-foreground font-mono text-xs">
          {`${validation.ok ? "graph valid" : "graph has diagnostics"} · ${snapshot.cycle} cycle${snapshot.cycle === 1 ? "" : "s"}`}
        </span>
      </div>

      <p className="text-muted-foreground text-xs">
        {`${presetInfo.name}: ${presetInfo.description} · ${current.system} system`}
      </p>

      <Separator />

      <section
        className="space-y-2 rounded-lg border border-line bg-void-soft/40 p-3"
        data-testid="seq-registers"
      >
        <div className="mono-label text-muted-foreground text-xs uppercase">
          Register state
        </div>
        {registerNodes.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            This preset has no register state.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {registerNodes.map((node) => (
              <div
                key={node.id}
                className="flex flex-col gap-1 rounded-md border border-sky-400/30 bg-sky-500/5 px-2 py-2"
              >
                <span className="font-mono text-xs">
                  {node.label ?? node.id}
                  <span className="text-muted-foreground ml-1 text-[10px]">
                    {node.kind}
                  </span>
                </span>
                <StateValue
                  value={snapshot.registers[node.id]}
                  system={current.system}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <section
        className="space-y-2 rounded-lg border border-line bg-void-soft/40 p-3"
        data-testid="seq-memory"
      >
        <div className="mono-label text-muted-foreground text-xs uppercase">
          Memory state
        </div>
        {memoryNodes.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            This preset has no ternary memory.
          </p>
        ) : (
          memoryNodes.map((node) => {
            const rows = snapshot.memory[node.id] ?? [];
            return (
              <div key={node.id} className="space-y-1">
                <span className="font-mono text-xs">
                  {node.label ?? node.id}
                  <span className="text-muted-foreground ml-1 text-[10px]">
                    {node.kind}
                  </span>
                </span>
                <div className="space-y-1">
                  {rows.map((word, address) => (
                    <div
                      key={address}
                      className="flex flex-wrap items-center gap-2"
                      data-testid={`seq-memory-row-${address}`}
                    >
                      <span className="text-muted-foreground font-mono text-xs">
                        {`addr ${address}`}
                      </span>
                      <TritRow trits={[...word]} system={current.system} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>

      <section className="space-y-2 rounded-lg border border-line bg-void-soft/40 p-3">
        <div className="mono-label text-muted-foreground text-xs uppercase">
          Execution trace
        </div>
        <Table data-testid="seq-trace" className="font-mono text-[11px]">
          <TableHeader>
            <TableRow>
              <TableHead className="font-mono">cycle</TableHead>
              <TableHead className="font-mono">signals</TableHead>
              <TableHead className="font-mono">registers</TableHead>
              <TableHead className="font-mono">changes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trace.entries.length === 0 ? (
              <TableRow>
                <TableCell className="text-muted-foreground" colSpan={4}>
                  No cycles executed yet. Press Step or Run.
                </TableCell>
              </TableRow>
            ) : (
              trace.entries.map((entry) => (
                <TableRow
                  key={entry.cycle}
                  data-testid={`seq-trace-cycle-${entry.cycle}`}
                >
                  <TableCell className="font-mono">{entry.cycle}</TableCell>
                  <TableCell>
                    <SnapshotText
                      record={entry.signals}
                      system={current.system}
                    />
                  </TableCell>
                  <TableCell>
                    <SnapshotText
                      record={entry.registers}
                      system={current.system}
                    />
                  </TableCell>
                  <TableCell>
                    {entry.changes.length === 0 ? (
                      <span className="text-muted-foreground text-xs">—</span>
                    ) : (
                      <span className="font-mono text-xs">
                        {entry.changes
                          .map(
                            (change) =>
                              `${change.signalId} ${valueText(change.previous, current.system)} → ${valueText(change.next, current.system)}`,
                          )
                          .join(" · ")}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </section>

      <Separator />

      <section
        className="space-y-3 rounded-lg border border-line bg-void-soft/40 p-3"
        data-testid="combinational-verification"
      >
        <div className="space-y-1">
          <h4 className="font-display text-base text-ink">
            Combinational Graph Verification
          </h4>
          <p className="text-muted-foreground text-xs">
            A built-in ternary half adder (A, B → SUM, CARRY) checked with the
            library graph validator and the 3^n reference evaluator. The expected
            function calls the same gate table as the simulator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={demo.validation.ok ? "default" : "destructive"}
            data-testid="combinational-validation"
          >
            {demo.validation.ok
              ? "valid"
              : `${demo.validation.diagnostics.length} diagnostics`}
          </Badge>
          <Badge variant="outline">
            {`${demo.verification.checked} / 3^${demo.verification.inputCount} rows checked`}
          </Badge>
          <Badge variant="outline" data-testid="combinational-match">
            {`match ${matchedRows} · mismatch ${mismatchRows}`}
          </Badge>
          <Badge variant="outline" data-testid="combinational-diagnostics">
            {`diagnostics ${demo.verification.diagnostics.length}`}
          </Badge>
        </div>

        <p className="text-muted-foreground font-mono text-xs">
          {`reference evaluator: ${demo.verification.ok ? "all rows match" : "mismatch detected"} · ${current.system} system`}
        </p>
      </section>
    </div>
  );
}
