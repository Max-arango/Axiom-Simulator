import { useMemo, useState } from "react";
import {
  isTopology,
  isContinuous,
  isHomeomorphism,
  preimage,
  type Pt,
  type FiniteSpace,
  type FMap,
} from "../../topo/core/finiteSpace";
import { derivedSnapshot } from "../../topo/core/pointSet";

// ---------------------------------------------------------------------------
// Input adapter (FINDING-013-UI / abstract topology): parses the user JSON and
// adapts it to the ENGINE types. The engine is never rewritten and no eval is
// used; F keys pass through VERBATIM so the engine's own resolution applies
// (typed keys like "n:1" / "s:\"1\"" first, then legacy String(point) keys).
// ---------------------------------------------------------------------------

export interface TopoScenario {
  X: FiniteSpace;
  Y: FiniteSpace;
  F: Record<string, Pt>; // FMap table; keys as written by the user
  U?: Pt[];              // subset of Y whose preimage is computed
}

export type ParseResult =
  | { ok: true; scenario: TopoScenario }
  | { ok: false; error: string };

const isPt = (v: unknown): v is Pt => typeof v === "string" || typeof v === "number";
const ptType = (v: unknown) => (v === null ? "null" : typeof v);

function parseFiniteSpace(v: unknown, name: string): { space?: FiniteSpace; error?: string } {
  if (typeof v !== "object" || v === null || Array.isArray(v))
    return { error: `invalid input: ${name} must be an object with "points" and "opens"` };
  const o = v as Record<string, unknown>;
  if (!Array.isArray(o.points))
    return { error: `invalid input: ${name}.points must be an array of strings/numbers` };
  const points: Pt[] = [];
  for (let i = 0; i < o.points.length; i++) {
    if (!isPt(o.points[i]))
      return { error: `invalid input: ${name}.points[${i}] must be a string or a number, got ${ptType(o.points[i])}` };
    points.push(o.points[i]);
  }
  if (!Array.isArray(o.opens))
    return { error: `invalid input: ${name}.opens must be an array of subsets (arrays of points)` };
  const opens: Pt[][] = [];
  for (let i = 0; i < o.opens.length; i++) {
    const s = o.opens[i];
    if (!Array.isArray(s))
      return { error: `invalid input: ${name}.opens[${i}] must be an array of points` };
    const sub: Pt[] = [];
    for (let j = 0; j < s.length; j++) {
      if (!isPt(s[j]))
        return { error: `invalid input: ${name}.opens[${i}][${j}] must be a string or a number, got ${ptType(s[j])}` };
      sub.push(s[j]);
    }
    opens.push(sub);
  }
  return { space: { points, opens } };
}

/** Parse the scenario JSON. Own-property writes keep keys like "__proto__" safe. */
export function parseTopoScenario(json: string): ParseResult {
  let root: unknown;
  try {
    root = JSON.parse(json);
  } catch (e) {
    return { ok: false, error: `invalid JSON: ${(e as Error).message}` };
  }
  if (typeof root !== "object" || root === null || Array.isArray(root))
    return { ok: false, error: 'invalid input: the scenario must be a JSON object with keys "X", "Y", "F" and optional "U"' };
  const o = root as Record<string, unknown>;
  if (!("X" in o)) return { ok: false, error: 'invalid input: missing "X" (domain space)' };
  if (!("Y" in o)) return { ok: false, error: 'invalid input: missing "Y" (codomain space)' };
  if (!("F" in o)) return { ok: false, error: 'invalid input: missing "F" (map table, e.g. { "a": "x" })' };
  const px = parseFiniteSpace(o.X, "X");
  if (px.error || !px.space) return { ok: false, error: px.error ?? "invalid input: X" };
  const py = parseFiniteSpace(o.Y, "Y");
  if (py.error || !py.space) return { ok: false, error: py.error ?? "invalid input: Y" };
  if (typeof o.F !== "object" || o.F === null || Array.isArray(o.F))
    return { ok: false, error: 'invalid input: F must be an object mapping domain points to images, e.g. { "a": "x" }' };
  const F: Record<string, Pt> = {};
  const setOwn = (k: string, v: Pt) =>
    Object.defineProperty(F, k, { value: v, enumerable: true, writable: true, configurable: true });
  for (const [k, v] of Object.entries(o.F)) {
    if (!isPt(v))
      return { ok: false, error: `invalid input: F["${k}"] must be a string or a number, got ${ptType(v)}` };
    setOwn(k, v);
  }
  let U: Pt[] | undefined;
  if ("U" in o && o.U !== undefined && o.U !== null) {
    if (!Array.isArray(o.U))
      return { ok: false, error: "invalid input: U must be an array of points (the subset of Y whose preimage is computed)" };
    U = [];
    for (let i = 0; i < o.U.length; i++) {
      if (!isPt(o.U[i]))
        return { ok: false, error: `invalid input: U[${i}] must be a string or a number, got ${ptType(o.U[i])}` };
      U.push(o.U[i]);
    }
  }
  return { ok: true, scenario: { X: px.space, Y: py.space, F, U } };
}

// --- Worked examples (editable in the UI; the first one is the default) ------

export const EXAMPLES: { label: string; json: string }[] = [
  {
    label: "Continuous, not a homeomorphism",
    json: `{
  "X": { "points": ["a", "b"], "opens": [[], ["a"], ["a", "b"]] },
  "Y": { "points": ["a", "b"], "opens": [[], ["a", "b"]] },
  "F": { "a": "a", "b": "b" },
  "U": ["a"]
}`,
  },
  {
    label: "Homeomorphism (discrete rename)",
    json: `{
  "X": { "points": ["a", "b", "c"], "opens": [[], ["a"], ["b"], ["c"], ["a", "b"], ["a", "c"], ["b", "c"], ["a", "b", "c"]] },
  "Y": { "points": ["x", "y", "z"], "opens": [[], ["x"], ["y"], ["z"], ["x", "y"], ["x", "z"], ["y", "z"], ["x", "y", "z"]] },
  "F": { "a": "x", "b": "y", "c": "z" },
  "U": ["y", "z"]
}`,
  },
  {
    label: "Invalid topology (open outside X)",
    json: `{
  "X": { "points": ["a"], "opens": [[], ["a"], ["b"]] },
  "Y": { "points": ["a"], "opens": [[], ["a"]] },
  "F": { "a": "a" }
}`,
  },
  {
    label: "Incomplete map (not total on X)",
    json: `{
  "X": { "points": ["a", "b"], "opens": [[], ["a"], ["b"], ["a", "b"]] },
  "Y": { "points": ["x", "y"], "opens": [[], ["x"], ["y"], ["x", "y"]] },
  "F": { "a": "x" },
  "U": ["y"]
}`,
  },
  {
    label: "Types: 1 ≠ '1' (typed keys n:1, s:\"1\")",
    json: `{
  "X": { "points": [1, "1"], "opens": [[], [1], ["1"], [1, "1"]] },
  "Y": { "points": ["a", "b"], "opens": [[], ["a"], ["b"], ["a", "b"]] },
  "F": { "n:1": "a", "s:\\"1\\"": "b" },
  "U": ["b"]
}`,
  },
  {
    label: "Legacy String keys (swap, indiscrete)",
    json: `{
  "X": { "points": ["a", "b"], "opens": [[], ["a", "b"]] },
  "Y": { "points": ["a", "b"], "opens": [[], ["a", "b"]] },
  "F": { "a": "b", "b": "a" }
}`,
  },
];

// --- Panel --------------------------------------------------------------------

const YesNo = ({ v }: { v: boolean }) => (
  <span className={v ? "text-emerald-300" : "text-red-300"}>{v ? "yes" : "no"}</span>
);

export function FiniteSpacePanel() {
  const [json, setJson] = useState(EXAMPLES[0].json);

  const parsed = useMemo(() => parseTopoScenario(json), [json]);
  const computed = useMemo(() => {
    if (!parsed.ok) return null;
    const { X, Y, F, U } = parsed.scenario;
    const f: FMap = { map: F };
    return {
      topoX: isTopology(X),
      topoY: isTopology(Y),
      hom: isHomeomorphism(f, X, Y),
      cont: isContinuous(f, X, Y),
      U,
      pre: (() => {
        if (!U) return { skipped: true as const };
        try {
          return { skipped: false as const, points: preimage(f, X, U) };
        } catch (e) {
          return { skipped: false as const, error: (e as Error).message };
        }
      })(),
      derived: derivedSnapshot(X, Y),
    };
  }, [parsed]);

  const ta =
    "w-full rounded bg-stone-900/80 px-2 py-1.5 font-mono text-[11px] leading-relaxed text-stone-200 outline-none ring-1 ring-white/10 focus:ring-vermilion-400";

  return (
    <div className="flex flex-col">
      <div className="mb-2 text-[10px] leading-relaxed text-stone-500">
        Define a finite scenario as JSON and run the EXACT engine checks (no sampling, no
        evaluation). Map keys resolve as the engine does: typed keys (<code className="text-stone-400">n:1</code>,{" "}
        <code className="text-stone-400">s:&quot;1&quot;</code>) first, then legacy{" "}
        <code className="text-stone-400">String(point)</code> keys. Domains mixing points with
        the same <code className="text-stone-400">String()</code> need typed keys.
      </div>

      <div className="mb-2 flex flex-wrap gap-1">
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            onClick={() => setJson(ex.json)}
            className={`rounded px-1.5 py-0.5 text-[11px] ${json === ex.json ? "bg-vermilion-500/15 text-vermilion-200 ring-1 ring-vermilion-400/40" : "bg-white/5 text-stone-400 hover:bg-white/10 hover:text-vermilion-200"}`}
          >
            {ex.label}
          </button>
        ))}
      </div>

      <textarea
        className={`${ta} h-44 resize-y`}
        spellCheck={false}
        value={json}
        onChange={(e) => setJson(e.target.value)}
        aria-label="Finite topology scenario JSON"
      />

      {!parsed.ok ? (
        <div className="mt-2 rounded bg-red-500/10 px-2 py-1.5 text-xs text-red-300 ring-1 ring-red-400/30">
          ✗ {parsed.error}
        </div>
      ) : computed !== null && (
        <>
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-stone-400">Topology of X</span>
              <span>
                <YesNo v={computed.topoX.valid} />
                {computed.topoX.reason ? <span className="ml-1 text-stone-500">({computed.topoX.reason})</span> : null}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-400">Topology of Y</span>
              <span>
                <YesNo v={computed.topoY.valid} />
                {computed.topoY.reason ? <span className="ml-1 text-stone-500">({computed.topoY.reason})</span> : null}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-400">F continuous (X→Y)</span>
              <YesNo v={computed.cont} />
            </div>
          </div>

          <div
            className={`mt-2 rounded px-2 py-1.5 text-xs ${
              computed.hom.invalid_input
                ? "bg-amber-500/10 text-amber-300 ring-1 ring-amber-400/30"
                : computed.hom.homeomorphism
                  ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/30"
                  : "bg-red-500/10 text-red-300 ring-1 ring-red-400/30"
            }`}
          >
            <div className="font-medium">
              {computed.hom.invalid_input
                ? "⚠ Invalid input — no verdict is asserted"
                : computed.hom.homeomorphism
                  ? "✓ Homeomorphism"
                  : "✗ Not a homeomorphism"}
            </div>
            <div className="mt-0.5 text-[11px] opacity-90">{computed.hom.reason}</div>
            <div className="mt-1 flex gap-3 text-[10px] text-stone-400">
              <span>bijective: <YesNo v={computed.hom.bijective} /></span>
              <span>continuous: <YesNo v={computed.hom.continuous} /></span>
              <span>inverse continuous: <YesNo v={computed.hom.inverseContinuous} /></span>
            </div>
          </div>

          <ul data-testid="derived-spaces" className="mt-2 space-y-0.5 rounded bg-white/5 px-2 py-1.5 text-[11px] leading-relaxed text-stone-400">
            {computed.derived.lines.map((line, i) => <li key={i}>{line}</li>)}
          </ul>

          <div className="mt-2 rounded bg-white/5 px-2 py-1.5 text-xs text-stone-300">
            {computed.pre.skipped ? (
              <span className="text-stone-500">Add optional "U" to compute the preimage f⁻¹(U).</span>
            ) : computed.pre.error ? (
              <span className="text-red-300">Preimage error — {computed.pre.error}</span>
            ) : (
              <span>
                Preimage f⁻¹(U) = [{" "}
                {computed.pre.points!.map((p, i) => (
                  <span key={i}>
                    {i > 0 ? ", " : ""}
                    <code className="text-vermilion-200">{typeof p === "string" ? `"${p}"` : String(p)}</code>
                  </span>
                ))}{" "}
                ]
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
