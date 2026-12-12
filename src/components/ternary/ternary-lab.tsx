"use client";

import { useState } from "react";
import { tritValues, type System } from "@/lib/ternary";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Converter } from "./converter";
import { GateExplorer } from "./gate-explorer";
import { ArithmeticTrace } from "./arithmetic-trace";
import { CircuitEditor } from "./circuit/circuit-editor";
import { TryteInspector } from "./tryte-inspector";
import { TruthTableExplorer } from "./truth-table-explorer";
import { MultiTritArith } from "./multi-trit-arith";
import { LogicalWaveform } from "./logical-waveform";
import { SequentialWorkbench } from "./sequential-workbench";

export function TernaryLab() {
  // Shared across tabs. Switching system keeps the conceptual value; the
  // converter re-encodes the same decimal in the new system.
  const [system, setSystem] = useState<System>("balanced");

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Ternary Lab</h1>
        <p className="text-muted-foreground text-sm">
          Explore balanced and unbalanced base-3: conversion, tryte inspection,
          single-trit gates, truth tables, multi-trit arithmetic, logical
          waveforms, and sequential circuits.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <span className="mono-label text-muted-foreground text-xs uppercase">
          System
        </span>
        <ToggleGroup
          type="single"
          variant="outline"
          value={system}
          onValueChange={(v) => v && setSystem(v as System)}
        >
          <ToggleGroupItem value="balanced" className="px-4">
            Balanced
          </ToggleGroupItem>
          <ToggleGroupItem value="unbalanced" className="px-4">
            Unbalanced
          </ToggleGroupItem>
        </ToggleGroup>
        <span className="text-muted-foreground font-mono text-xs">
          {"{ "}
          {tritValues(system).join(", ")}
          {" }"}
        </span>
      </div>

      <Tabs defaultValue="converter" className="gap-6">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="converter">Converter</TabsTrigger>
          <TabsTrigger value="tryte">Tryte</TabsTrigger>
          <TabsTrigger value="gates">Gates</TabsTrigger>
          <TabsTrigger value="truth-table">Truth Table</TabsTrigger>
          <TabsTrigger value="arithmetic">Arithmetic</TabsTrigger>
          <TabsTrigger value="multi-trit">Multi-Trit</TabsTrigger>
          <TabsTrigger value="circuits">Circuits</TabsTrigger>
          <TabsTrigger value="waveform">Waveform</TabsTrigger>
          <TabsTrigger value="sequential">Sequential</TabsTrigger>
        </TabsList>
        <TabsContent value="converter">
          <Converter system={system} />
        </TabsContent>
        <TabsContent value="tryte">
          <TryteInspector system={system} />
        </TabsContent>
        <TabsContent value="gates">
          <GateExplorer system={system} />
        </TabsContent>
        <TabsContent value="truth-table">
          <TruthTableExplorer system={system} />
        </TabsContent>
        <TabsContent value="arithmetic">
          <ArithmeticTrace />
        </TabsContent>
        <TabsContent value="multi-trit">
          <MultiTritArith system={system} />
        </TabsContent>
        <TabsContent value="circuits">
          <CircuitEditor system={system} />
        </TabsContent>
        <TabsContent value="waveform">
          <LogicalWaveform system={system} />
        </TabsContent>
        <TabsContent value="sequential">
          <SequentialWorkbench system={system} />
        </TabsContent>
      </Tabs>
    </main>
  );
}
