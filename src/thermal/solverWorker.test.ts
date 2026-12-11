import { describe, expect, it } from "vitest";
import { createSolverClient, SolverCancelledError } from "@/thermal/solverClient.ts";
import {
  respondToSolverMessage,
  SOLVER_PROTOCOL_VERSION,
  type SolverResponse,
  type ThermalSolveParamsData,
} from "@/thermal/solverProtocol.ts";
import { installSolverWorker, type SolverWorkerScope } from "@/thermal/solverWorker.ts";

const side = { kind: "dirichlet", value: 0 } as const;
const params: ThermalSolveParamsData = {
  solver: "ftcs",
  gridX: { xMin: 0, xMax: 1, nx: 9 },
  gridY: { xMin: 0, xMax: 1, nx: 9 },
  alpha: 1,
  dt: 0.001,
  steps: 10,
  initial: { kind: "expression", source: "sin(pi*x)*sin(pi*y)" },
  boundary: { left: side, right: side, bottom: side, top: side },
};
const request = { v: SOLVER_PROTOCOL_VERSION, id: 7, ...params };

function expectOk(response: SolverResponse) {
  if (!response.ok) throw new Error(`expected ok, got ${response.error.message}`);
  return response.solution;
}

describe("solver protocol", () => {
  it("solves a data-only request and echoes its id", () => {
    const response = respondToSolverMessage(request);
    expect(response.id).toBe(7);
    const solution = expectOk(response);
    expect(solution.u).toHaveLength(11);
    expect(solution.globalMax).toBeCloseTo(1, 12);
    expect(solution.globalMin).toBeGreaterThanOrEqual(0);
  });

  it("returns only structured-cloneable data", () => {
    const solution = expectOk(respondToSolverMessage(request));
    expect(structuredClone(solution)).toEqual(solution);
  });

  it("runs Crank–Nicolson and flags a non-monotone step", () => {
    const solution = expectOk(
      respondToSolverMessage({
        ...request,
        solver: "crank-nicolson",
        gridX: { xMin: 0, xMax: 1, nx: 11 },
        gridY: { xMin: 0, xMax: 1, nx: 11 },
        dt: 0.05,
        steps: 4,
        initial: { kind: "expression", source: "exp(-((x-0.5)^2+(y-0.5)^2)*2000)" },
      }),
    );
    expect(solution.method).toBe("Crank-Nicolson");
    expect(solution.warnings.some((w) => w.includes("not monotone"))).toBe(true);
  });

  it("applies a source expression in x, y and t", () => {
    const solution = expectOk(
      respondToSolverMessage({ ...request, source: { kind: "expression", source: "1 + 0*t" }, initial: { kind: "constant", value: 0 } }),
    );
    expect(solution.globalMax).toBeGreaterThan(0);
  });

  it.each([
    ["a function in place of a field", { ...request, initial: () => 1 }],
    ["a wrong protocol version", { ...request, v: 2 }],
    ["an unknown solver", { ...request, solver: "eval" }],
    ["a non-finite number", { ...request, alpha: Number.NaN }],
    ["an oversized expression", { ...request, initial: { kind: "expression", source: "x".repeat(501) } }],
    ["a non-object", "solve"],
  ])("rejects %s without throwing", (_name, message) => {
    const response = respondToSolverMessage(message);
    expect(response.ok).toBe(false);
  });

  it("reports solver errors by name instead of throwing", () => {
    const response = respondToSolverMessage({ ...request, dt: 1 });
    expect(response.ok).toBe(false);
    if (!response.ok) expect(response.error.name).toBe("NumericalInstabilityError");
  });

  it("rejects code-like expressions through the bounded parser", () => {
    const response = respondToSolverMessage({ ...request, initial: { kind: "expression", source: "x = 1; process.exit()" } });
    expect(response.ok).toBe(false);
  });
});

describe("worker wiring", () => {
  it("answers each message on the scope it was installed on", () => {
    const sent: SolverResponse[] = [];
    const scope: SolverWorkerScope = { onmessage: null, postMessage: (m) => void sent.push(m) };
    installSolverWorker(scope);
    scope.onmessage?.({ data: request });
    expect(sent).toHaveLength(1);
    expect(sent[0].ok).toBe(true);
  });
});

/** In-memory Worker double: answers through the real protocol, on demand. */
class FakeWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  terminated = false;
  posted: unknown[] = [];
  postMessage(message: unknown) {
    this.posted.push(message);
  }
  terminate() {
    this.terminated = true;
  }
  reply(message: unknown) {
    this.onmessage?.({ data: respondToSolverMessage(message) } as MessageEvent);
  }
}

describe("solver client", () => {
  it("falls back to a synchronous solve when no Worker exists", async () => {
    const client = createSolverClient(null);
    const solution = await client.solve(params);
    expect(solution.u).toHaveLength(11);
    await expect(client.solve({ ...params, dt: 1 })).rejects.toMatchObject({ name: "NumericalInstabilityError" });
  });

  it("falls back when the Worker cannot be constructed", async () => {
    const client = createSolverClient(() => {
      throw new Error("blocked");
    });
    expect((await client.solve(params)).u).toHaveLength(11);
  });

  it("posts a versioned data-only message and resolves with the reply", async () => {
    const worker = new FakeWorker();
    const client = createSolverClient(() => worker as unknown as Worker);
    const promise = client.solve(params);
    const message = worker.posted[0] as { v: number; id: number };
    expect(message.v).toBe(SOLVER_PROTOCOL_VERSION);
    worker.reply(message);
    expect((await promise).globalMax).toBeCloseTo(1, 12);
  });

  it("terminates the old worker and rejects the old solve when superseded", async () => {
    const workers: FakeWorker[] = [];
    const client = createSolverClient(() => {
      const worker = new FakeWorker();
      workers.push(worker);
      return worker as unknown as Worker;
    });
    const first = client.solve(params);
    const second = client.solve({ ...params, steps: 5 });
    await expect(first).rejects.toBeInstanceOf(SolverCancelledError);
    expect(workers[0].terminated).toBe(true);
    workers[0].reply(workers[0].posted[0]); // a late reply from the dead worker is ignored
    workers[1].reply(workers[1].posted[0]);
    expect((await second).t).toHaveLength(6);
  });

  it("terminate() cancels the running solve and releases the worker", async () => {
    const worker = new FakeWorker();
    const client = createSolverClient(() => worker as unknown as Worker);
    const promise = client.solve(params);
    client.terminate();
    await expect(promise).rejects.toBeInstanceOf(SolverCancelledError);
    expect(worker.terminated).toBe(true);
  });

  it("rejects the pending solve when the worker errors", async () => {
    const worker = new FakeWorker();
    const client = createSolverClient(() => worker as unknown as Worker);
    const promise = client.solve(params);
    worker.onerror?.({ message: "boom" } as ErrorEvent);
    await expect(promise).rejects.toThrow("boom");
    expect(worker.terminated).toBe(true);
  });
});
