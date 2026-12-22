"use client";

import { useEffect, useState, type ComponentType } from "react";
import type { AppMode } from "@/simulator/store";
import { SimulatorShell } from "./simulator-shell";

type SimAppComponent = ComponentType<{ initialMode?: AppMode }>;

interface SimulatorClientProps {
  initialMode?: AppMode;
}

/**
 * Renders the SSR shell immediately (both on server and initial client hydration,
 * guaranteeing instant FCP and zero hydration mismatch), then dynamically loads
 * the full interactive client workspace bundle.
 */
export function SimulatorClient({ initialMode }: SimulatorClientProps) {
  const [SimApp, setSimApp] = useState<SimAppComponent | null>(null);

  useEffect(() => {
    let active = true;
    void import("@/simulator/App").then((mod) => {
      if (active) setSimApp(() => mod.App);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="dark sim-shell">
      {SimApp ? <SimApp initialMode={initialMode} /> : <SimulatorShell initialMode={initialMode} />}
    </div>
  );
}
