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
import { TritCell, TritRow, tritLabel } from "./trit-cell";
import { useTernaryLang } from "./workbench/preferences";
import { TERNARY_MODULE_STRINGS } from "./workbench/module-strings";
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
  /** Input values applied on the next clock edge (driven by the input controls). */
  readonly inputs: Readonly<Record<string, Trit>>;
}

/** External inputs of a sequential circuit, in declaration order. */
export function sequentialInputNodes(
  circuit: SequentialCircuit,
): readonly { id: string; label: string }[] {
  return circuit.nodes
    .filter((node) => node.kind === "input")
    .map((node) => ({ id: node.id, label: node.label ?? node.id }));
}

/** Next trit when cycling an input control through the system's alphabet. */
export function nextSequentialInput(value: Trit, system: System): Trit {
  const options = tritValues(system);
  const index = options.indexOf(value);
  return options[(Math.max(0, index) + 1) % options.length];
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
    inputs: { ...circuit.inputs },
  };
}

export function stepSequentialWorkbench(
  state: SequentialWorkbenchState,
): SequentialWorkbenchState {
  state.runner.step({ ...state.inputs });
  return { ...state, revision: state.revision + 1 };
}

export function runSequentialWorkbench(
  state: SequentialWorkbenchState,
  cycles: number = RUN_CYCLES,
): SequentialWorkbenchState {
  state.runner.run(
    cycles,
    Array.from({ length: Math.max(0, cycles) }, () => ({ ...state.inputs })),
  );
  return { ...state, revision: state.revision + 1 };
}

export function setSequentialInput(
  state: SequentialWorkbenchState,
  id: string,
  value: Trit,
): SequentialWorkbenchState {
  return { ...state, inputs: { ...state.inputs, [id]: value } };
}

export function resetSequentialWorkbench(
  state: SequentialWorkbenchState,
): SequentialWorkbenchState {
  state.runner.reset();
  return { ...state, revision: state.revision + 1, inputs: { ...state.circuit.inputs } };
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
  const { lang } = useTernaryLang();
  const s = TERNARY_MODULE_STRINGS[lang].sequential;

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

  const inputNodes = sequentialInputNodes(current.circuit);
  const cycleDriveInput = (id: string) => {
    setState((previous) =>
      setSequentialInput(
        previous,
        id,
        nextSequentialInput(previous.inputs[id] ?? 0, previous.system),
      ),
    );
  };

  return (
    <div className="space-y-6 text-ink">
      <div className="space-y-2 rounded-lg border border-line bg-void-soft/45 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg text-ink">{s.title}</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.14em] text-graphite/70">
              {s.stateLabel}
            </span>
            <CategoryChip label="TRIT_REG" category="sequential" />
            <CategoryChip label="TRYTE_REG" category="sequential" />
            <CategoryChip label="TRIT_MEM" category="sequential" />
          </div>
        </div>
        <p className="text-muted-foreground text-sm">{s.intro}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{s.classicalBadge}</Badge>
          <Badge variant="outline" data-testid="seq-validation">
            {validation.ok
              ? s.valid
              : s.diagnostics(validation.errors.length)}
          </Badge>
          <span
            className="text-muted-foreground font-mono text-xs"
            data-testid="seq-cycle"
          >
            {s.cycle(snapshot.cycle)}
          </span>
          <span className="text-muted-foreground font-mono text-xs">
            {s.domain(current.system)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mono-label text-muted-foreground text-xs uppercase">
          {s.preset}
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
            {s.presetNames[preset.id] ?? preset.name}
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
          {s.step}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          data-testid="seq-run"
          className="font-mono tracking-wide"
          onClick={run}
        >
          {s.run}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          data-testid="seq-reset"
          className="font-mono tracking-wide"
          onClick={reset}
        >
          {s.reset}
        </Button>
        <span className="text-muted-foreground font-mono text-xs">
          {`${validation.ok ? s.graphValid : s.graphDiagnostics} · ${s.cycles(snapshot.cycle)}`}
        </span>
      </div>

      <p className="text-muted-foreground text-xs">
        {`${s.presetNames[presetInfo.id] ?? presetInfo.name}: ${s.presetDescriptions[presetInfo.id] ?? presetInfo.description} · ${s.domain(current.system)}`}
      </p>

      {inputNodes.length > 0 ? (
        <section
          className="space-y-2 rounded-lg border border-line bg-void-soft/40 p-3"
          data-testid="seq-inputs"
        >
          <div className="mono-label text-muted-foreground text-xs uppercase">
            {s.inputsTitle}
          </div>
          <p className="text-muted-foreground text-xs">{s.inputsHint}</p>
          <div className="flex flex-wrap items-center gap-2">
            {inputNodes.map((input) => {
              const value = current.inputs[input.id] ?? 0;
              return (
                <button
                  key={input.id}
                  type="button"
                  data-testid={`seq-input-${input.id}`}
                  data-value={String(value)}
                  aria-label={`${s.cycleInput(input.label)}: ${tritLabel(value, current.system)}`}
                  onClick={() => cycleDriveInput(input.id)}
                  className="focusable flex items-center gap-2 rounded-md border border-line bg-void/60 px-2 py-1 transition hover:border-vermilion-400/50"
                >
                  <span className="font-mono text-xs">{input.label}</span>
                  <TritCell value={value} system={current.system} />
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <Separator />

      <section
        className="space-y-2 rounded-lg border border-line bg-void-soft/40 p-3"
        data-testid="seq-registers"
      >
        <div className="mono-label text-muted-foreground text-xs uppercase">
          {s.registerState}
        </div>
        {registerNodes.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {s.noRegisters}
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
          {s.memoryState}
        </div>
        {memoryNodes.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {s.noMemory}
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
                        {s.addr(address)}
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
          {s.traceTitle}
        </div>
        <Table data-testid="seq-trace" className="font-mono text-[11px]">
          <TableHeader>
            <TableRow>
              <TableHead className="font-mono">{s.colCycle}</TableHead>
              <TableHead className="font-mono">{s.colSignals}</TableHead>
              <TableHead className="font-mono">{s.colRegisters}</TableHead>
              <TableHead className="font-mono">{s.colChanges}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trace.entries.length === 0 ? (
              <TableRow>
                <TableCell className="text-muted-foreground" colSpan={4}>
                  {s.noCycles}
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
            {s.verificationTitle}
          </h4>
          <p className="text-muted-foreground text-xs">{s.verificationIntro}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={demo.validation.ok ? "default" : "destructive"}
            data-testid="combinational-validation"
          >
            {demo.validation.ok
              ? s.valid
              : s.diagnostics(demo.validation.diagnostics.length)}
          </Badge>
          <Badge variant="outline">
            {s.rowsChecked(demo.verification.checked, demo.verification.inputCount)}
          </Badge>
          <Badge variant="outline" data-testid="combinational-match">
            {s.match(matchedRows, mismatchRows)}
          </Badge>
          <Badge variant="outline" data-testid="combinational-diagnostics">
            {s.diagnosticsLabel(demo.verification.diagnostics.length)}
          </Badge>
        </div>

        <p className="text-muted-foreground font-mono text-xs">
          {s.reference(demo.verification.ok, current.system)}
        </p>
      </section>
    </div>
  );
}
