// UI-side solver handle. Runs each solve in a Web Worker so typing and hovering never
// wait on the numerics. Without Worker support (SSR, tests, old browsers) it runs the
// same protocol function synchronously. Only the latest solve survives: a new request
// terminates the worker still computing the old one and rejects that promise.

import {
  respondToSolverMessage,
  SOLVER_PROTOCOL_VERSION,
  type SolverResponse,
  type ThermalSolution,
  type ThermalSolveParamsData,
} from "@/thermal/solverProtocol.ts";

export class SolverCancelledError extends Error {
  constructor() {
    super("solve superseded or cancelled");
    this.name = "SolverCancelledError";
  }
}

export interface SolverClient {
  solve(params: ThermalSolveParamsData): Promise<ThermalSolution>;
  /** Cancel the running solve (if any) and release the worker. The client stays usable. */
  terminate(): void;
}

export type WorkerFactory = () => Worker;

const defaultWorkerFactory: WorkerFactory = () =>
  new Worker(new URL("./solverWorker.ts", import.meta.url), { type: "module" });

function toError(response: Extract<SolverResponse, { ok: false }>): Error {
  const error = new Error(response.error.message);
  error.name = response.error.name;
  return error;
}

function isResponse(data: unknown): data is SolverResponse {
  return typeof data === "object" && data !== null && (data as { v?: unknown }).v === SOLVER_PROTOCOL_VERSION;
}

export function createSolverClient(
  factory: WorkerFactory | null = typeof Worker === "undefined" ? null : defaultWorkerFactory,
): SolverClient {
  let worker: Worker | null = null;
  let nextId = 0;
  let pending: { id: number; resolve: (s: ThermalSolution) => void; reject: (e: Error) => void } | null = null;

  function release(reason: Error | null): void {
    worker?.terminate();
    worker = null;
    const waiting = pending;
    pending = null;
    if (waiting && reason) waiting.reject(reason);
  }

  function spawn(): Worker | null {
    if (!factory) return null;
    try {
      const created = factory();
      created.onmessage = (event: MessageEvent) => {
        const response: unknown = event.data;
        if (!isResponse(response) || !pending || response.id !== pending.id) return;
        const waiting = pending;
        pending = null;
        if (response.ok) waiting.resolve(response.solution);
        else waiting.reject(toError(response));
      };
      created.onerror = (event: ErrorEvent) => {
        release(new Error(event.message || "solver worker failed"));
      };
      return created;
    } catch {
      factory = null; // Worker construction is blocked: stay synchronous from now on.
      return null;
    }
  }

  return {
    solve(params) {
      release(new SolverCancelledError());
      const message = { v: SOLVER_PROTOCOL_VERSION, id: nextId++, ...params };
      worker = spawn();
      if (!worker) {
        const response = respondToSolverMessage(message);
        return response.ok ? Promise.resolve(response.solution) : Promise.reject(toError(response));
      }
      const active = worker;
      return new Promise<ThermalSolution>((resolve, reject) => {
        pending = { id: message.id, resolve, reject };
        active.postMessage(message);
      });
    },
    terminate() {
      release(new SolverCancelledError());
    },
  };
}
