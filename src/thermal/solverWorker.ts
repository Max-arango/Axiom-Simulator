// Web Worker entry: answer each solver request with one response. The protocol and
// all validation live in solverProtocol.ts; this file only wires the message port.

import { respondToSolverMessage, type SolverResponse } from "@/thermal/solverProtocol.ts";

export interface SolverWorkerScope {
  onmessage: ((event: { data: unknown }) => void) | null;
  postMessage(message: SolverResponse): void;
}

export function installSolverWorker(scope: SolverWorkerScope): void {
  scope.onmessage = (event) => {
    scope.postMessage(respondToSolverMessage(event.data));
  };
}

// Only a worker global has WorkerGlobalScope; importing this module elsewhere stays inert.
if ("WorkerGlobalScope" in globalThis) {
  installSolverWorker(globalThis as unknown as SolverWorkerScope);
}
