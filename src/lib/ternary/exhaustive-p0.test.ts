import { describe, it, expect } from "vitest";
import { System, Trit, tritValues, equals } from "./trit.ts";
import { GATE_ARITY, GateName, gatesFor } from "./gates.ts";
import {
  Circuit,
  CircuitNode,
  Edge,
  simulate,
} from "./circuit.ts";
import {
  decimalToBalanced,
  balancedToDecimal,
  decimalToUnbalanced,
  unbalancedToDecimal,
  balancedToUnbalanced,
  unbalancedToBalanced,
  encode,
  decode,
  toSystem,
} from "./convert.ts";
import {
  add,
  addTrace,
  sub,
  mul,
  neg,
  inc,
  dec,
  sign,
  compare,
} from "./arith.ts";

const SYSTEMS: System[] = ["balanced", "unbalanced"];
const ALL_GATES = Object.keys(GATE_ARITY) as GateName[];

/** Every length-n tuple drawn from `vals` (odometer order). */
function tuples<T>(vals: readonly T[], n: number): T[][] {
  let acc: T[][] = [[]];
  for (let i = 0; i < n; i++)
    acc = acc.flatMap((prefix) => vals.map((v) => [...prefix, v]));
  return acc;
}

function legal(system: System, t: number): boolean {
  return tritValues(system).includes(t as Trit);
}

/** Inputs → gate → output circuit for one gate. */
function gateCircuit(system: System, name: GateName, ins: Trit[]): Circuit {
  const arity = GATE_ARITY[name];
  const nodes: CircuitNode[] = [{ id: "A", kind: "input" }];
  if (arity === 2) nodes.push({ id: "B", kind: "input" });
  nodes.push({ id: "g", kind: "gate", gate: name });
  nodes.push({ id: "out", kind: "output" });
  const edges: Edge[] = [{ from: "A", to: "g", port: 0 }];
  if (arity === 2) edges.push({ from: "B", to: "g", port: 1 });
  edges.push({ from: "g", to: "out", port: 0 });
  const inputs: Record<string, Trit> = { A: ins[0] };
  if (arity === 2) inputs.B = ins[1];
  return { nodes, edges, inputs, system };
}

// --- 1. Exhaustive gate truth tables and domain closure. -------------------

describe("exhaustive gates: 3^1, 3^2 and 3^3 (chains) in both systems", () => {
  for (const system of SYSTEMS) {
    it(`${system}: every gate output is in the active alphabet`, () => {
      const g = gatesFor(system);
      const vals = tritValues(system);
      for (const name of ALL_GATES) {
        const arity = GATE_ARITY[name];
        for (const ins of tuples(vals, arity)) {
          const out =
            arity === 1 ? g[name](ins[0], 0) : g[name](ins[0], ins[1]);
          expect(legal(system, out)).toBe(true);
        }
      }
    });

    it(`${system}: COMPARE maps A<B/A=B/A>B to the system's own alphabet`, () => {
      const g = gatesFor(system);
      const vals = tritValues(system);
      for (const a of vals)
        for (const b of vals) {
          const expected =
            a < b
              ? system === "balanced"
                ? -1
                : 0
              : a === b
                ? system === "balanced"
                  ? 0
                  : 1
                : system === "balanced"
                  ? 1
                  : 2;
          expect(g.COMPARE(a, b)).toBe(expected);
        }
    });

    it(`${system}: circuit evaluation matches the gate oracle and stays closed`, () => {
      const g = gatesFor(system);
      const vals = tritValues(system);
      for (const name of ALL_GATES) {
        const arity = GATE_ARITY[name];
        for (const ins of tuples(vals, arity)) {
          const { values } = simulate(gateCircuit(system, name, ins));
          const expected =
            arity === 1 ? g[name](ins[0], 0) : g[name](ins[0], ins[1]);
          expect(values.g).toBe(expected);
          expect(values.out).toBe(expected);
          expect(legal(system, values.out)).toBe(true);
        }
      }
    });
  }

  it("unbalanced COMPARE→NOT never emits 3 or -1", () => {
    const vals = tritValues("unbalanced");
    for (const a of vals)
      for (const b of vals) {
        const c: Circuit = {
          system: "unbalanced",
          nodes: [
            { id: "A", kind: "input" },
            { id: "B", kind: "input" },
            { id: "cmp", kind: "gate", gate: "COMPARE" },
            { id: "n", kind: "gate", gate: "NOT" },
            { id: "out", kind: "output" },
          ],
          edges: [
            { from: "A", to: "cmp", port: 0 },
            { from: "B", to: "cmp", port: 1 },
            { from: "cmp", to: "n", port: 0 },
            { from: "n", to: "out", port: 0 },
          ],
          inputs: { A: a, B: b },
        };
        const { values } = simulate(c);
        expect(values.cmp).toBe(
          a < b ? 0 : a === b ? 1 : 2,
        );
        expect(values.n).toBe(2 - values.cmp);
        expect(legal("unbalanced", values.out)).toBe(true);
      }
  });
});

// --- 2. Exhaustive conversion round-trips. ---------------------------------

describe("exhaustive conversion round-trips", () => {
  it("balanced ↔ decimal over -300..300", () => {
    for (let n = -300; n <= 300; n++) {
      expect(balancedToDecimal(decimalToBalanced(n))).toBe(n);
    }
  });

  it("unbalanced ↔ decimal over 0..300", () => {
    for (let n = 0; n <= 300; n++) {
      expect(unbalancedToDecimal(decimalToUnbalanced(n))).toBe(n);
    }
  });

  it("balanced ↔ decimal ↔ unbalanced over 0..300", () => {
    for (let n = 0; n <= 300; n++) {
      const bal = decimalToBalanced(n);
      const unb = decimalToUnbalanced(n);
      expect(unbalancedToDecimal(balancedToUnbalanced(bal))).toBe(n);
      expect(balancedToDecimal(unbalancedToBalanced(unb))).toBe(n);
    }
  });

  it("tagged encode/decode/toSystem round-trip over -300..300", () => {
    for (let n = -300; n <= 300; n++) {
      expect(decode(encode(n, "balanced"))).toBe(n);
      if (n >= 0) {
        expect(decode(encode(n, "unbalanced"))).toBe(n);
        expect(decode(toSystem(encode(n, "balanced"), "unbalanced"))).toBe(n);
        expect(decode(toSystem(encode(n, "unbalanced"), "balanced"))).toBe(n);
      }
    }
  });

  it("safe-integer boundaries round-trip exactly", () => {
    const balancedValues = [
      Number.MAX_SAFE_INTEGER,
      Number.MAX_SAFE_INTEGER - 1,
      Number.MIN_SAFE_INTEGER,
      Number.MIN_SAFE_INTEGER + 1,
      0,
      1,
      -1,
    ];
    for (const n of balancedValues) {
      expect(balancedToDecimal(decimalToBalanced(n))).toBe(n);
    }
    for (const n of [
      0,
      1,
      Number.MAX_SAFE_INTEGER - 1,
      Number.MAX_SAFE_INTEGER,
    ]) {
      expect(unbalancedToDecimal(decimalToUnbalanced(n))).toBe(n);
    }
  });

  it("conversion refuses non-finite and unsafe inputs", () => {
    const bad = [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1,
    ];
    for (const n of bad) {
      expect(() => decimalToBalanced(n)).toThrow(RangeError);
      expect(() => decimalToUnbalanced(n)).toThrow(RangeError);
    }
  });
});

// --- 3. Half-adder, full-adder and multi-trit arithmetic identities. --------

/** Composed from two half-adders, exactly as a ripple full-adder does. */
function composedFullAdd(
  system: System,
  a: Trit,
  b: Trit,
  c: Trit,
): { sum: Trit; carry: number } {
  const g = gatesFor(system);
  const s1 = g.SUM(a, b);
  const c1 = g.CARRY(a, b);
  const sum = g.SUM(s1, c);
  const c2 = g.CARRY(s1, c);
  return { sum, carry: c1 + c2 };
}

describe("half-adder and full-adder semantics (both systems)", () => {
  for (const system of SYSTEMS) {
    it(`${system}: half-adder reconstructs a+b for all 9 pairs`, () => {
      const g = gatesFor(system);
      const vals = tritValues(system);
      for (const a of vals)
        for (const b of vals) {
          const sum = g.SUM(a, b);
          const carry = g.CARRY(a, b);
          expect(3 * carry + sum).toBe(a + b);
          expect(legal(system, sum)).toBe(true);
          expect(legal(system, carry)).toBe(true);
        }
    });

    it(`${system}: composed full adder reconstructs a+b+c for all 27 triples`, () => {
      const vals = tritValues(system);
      for (const a of vals)
        for (const b of vals)
          for (const c of vals) {
            const { sum, carry } = composedFullAdd(system, a, b, c);
            expect(legal(system, sum)).toBe(true);
            expect(3 * carry + sum).toBe(a + b + c);
            if (system === "balanced") {
              expect(carry).toBeGreaterThanOrEqual(-1);
              expect(carry).toBeLessThanOrEqual(1);
            } else {
              expect(carry).toBeGreaterThanOrEqual(0);
              expect(carry).toBeLessThanOrEqual(2);
            }
          }
    });
  }

  it("documents the audit examples: unbalanced 2+2 and balanced (+1)+(+1)", () => {
    expect(unbalancedGatesPair(2, 2)).toEqual({ sum: 1, carry: 1 }); // 4 = 1*3+1
    expect(balancedGatesPair(1, 1)).toEqual({ sum: -1, carry: 1 }); // +2 = (+1)*3+(-1)
  });
});

function unbalancedGatesPair(a: Trit, b: Trit): { sum: Trit; carry: Trit } {
  const g = gatesFor("unbalanced");
  return { sum: g.SUM(a, b), carry: g.CARRY(a, b) };
}

function balancedGatesPair(a: Trit, b: Trit): { sum: Trit; carry: Trit } {
  const g = gatesFor("balanced");
  return { sum: g.SUM(a, b), carry: g.CARRY(a, b) };
}

describe("multi-trit balanced arithmetic identities", () => {
  const values = [-28, -13, -9, -4, -1, 0, 1, 2, 5, 8, 13, 27];
  const E = decimalToBalanced;
  const D = balancedToDecimal;
  const encoded = values.map(E);

  it("add is commutative and associative", () => {
    for (const A of encoded)
      for (const B of encoded) {
        expect(equals(add(A, B), add(B, A))).toBe(true);
        for (const C of encoded)
          expect(equals(add(add(A, B), C), add(A, add(B, C)))).toBe(true);
      }
  });

  it("zero is the additive identity; negation is additive inverse", () => {
    for (const A of encoded) {
      expect(equals(add(A, []), A)).toBe(true);
      expect(equals(add([], A), A)).toBe(true);
      expect(equals(add(A, neg(A)), [])).toBe(true);
      expect(equals(neg(neg(A)), A)).toBe(true);
      expect(D(add(A, [1]))).toBe(D(A) + 1);
      expect(D(sub(A, [1]))).toBe(D(A) - 1);
      expect(equals(add(A, [1]), inc(A))).toBe(true);
      expect(equals(sub(A, [1]), dec(A))).toBe(true);
      expect(D(dec(inc(A)))).toBe(D(A));
    }
  });

  it("neg distributes over add and preserves order direction", () => {
    for (const A of encoded)
      for (const B of encoded) {
        expect(equals(neg(add(A, B)), add(neg(A), neg(B)))).toBe(true);
        expect(compare(A, B)).toBe(-compare(B, A) || 0);
        expect(sign(neg(A))).toBe(-sign(A) || 0);
      }
  });

  it("inc/dec walk the integer line and addTrace steps are consistent", () => {
    for (let n = -40; n <= 40; n++) {
      expect(D(inc(E(n)))).toBe(n + 1);
      expect(D(dec(E(n)))).toBe(n - 1);
    }
    for (const A of encoded)
      for (const B of encoded) {
        const { result, steps } = addTrace(A, B);
        expect(D(result)).toBe(D(A) + D(B));
        for (const s of steps) {
          expect(s.sum).toBe(s.a + s.b + s.carryIn);
          expect(s.sum).toBe(3 * s.carryOut + s.digit);
        }
      }
  });

  it("mul agrees with the decimal product and is commutative", () => {
    for (const A of encoded)
      for (const B of encoded) {
        expect(D(mul(A, B))).toBe(D(A) * D(B) || 0);
        expect(equals(mul(A, B), mul(B, A))).toBe(true);
      }
  });

  it("carry propagates across a long chain without wrapping", () => {
    // 3^8 - 1 = 6560 is a run of digits that forces a carry through every
    // place when incremented to 3^8 (a new high-order trit).
    for (let k = 1; k <= 8; k++) {
      const n = 3 ** k - 1;
      const encodedN = E(n);
      expect(D(add(encodedN, E(1)))).toBe(3 ** k);
      expect(D(add(encodedN, encodedN))).toBe(2 * n);
    }
  });
});
