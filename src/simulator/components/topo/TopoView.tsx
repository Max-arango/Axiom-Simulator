import { useEffect, useMemo, useRef, useState } from "react";
import { TopoSurface } from "./TopoSurface.tsx";
import { FiniteSpacePanel } from "./FiniteSpacePanel";
import { WorkspaceShell } from "../workspace/WorkspaceShell.tsx";
import { useTopo } from "../../topo/topoStore.ts";
import { SURFACES, SURFACE_BY_ID } from "../../topo/surfaces.ts";
import { homeomorphicSurfaces, type HomeoStatus } from "../../topo/topology.ts";
import { formatBetti, surfaceHomology, type SurfaceHomology } from "../../topo/homology.ts";
import type { MeshInvariants } from "../../topo/invariants.ts";

// FINDING-013-UI: the verdict has FOUR states. homeomorphic:null (cannot_classify /
// invalid_input) is NEVER presented as "not homeomorphic" — that would be a false
// proof. Styling and copy are selected by verdict.status, never by truthiness.
const STATUS_STYLE: Record<HomeoStatus, string> = {
  homeomorphic: "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-400/30",
  not_homeomorphic: "bg-red-500/10 text-red-300 ring-1 ring-red-400/30",
  cannot_classify: "bg-amber-500/10 text-amber-300 ring-1 ring-amber-400/30",
  invalid_input: "bg-red-500/10 text-red-300 ring-1 ring-red-400/30",
};
const STATUS_LABEL: Record<HomeoStatus, string> = {
  homeomorphic: "✓ Homeomorphic",
  not_homeomorphic: "✗ Not homeomorphic",
  cannot_classify: "⚠ Cannot classify",
  invalid_input: "✗ Invalid input",
};

export function TopoView() {
  const s = useTopo();
  const [tab, setTab] = useState<"geometric" | "abstract">("geometric");
  const panelTop = useRef<HTMLDivElement>(null);
  // The shell scroller keeps its offset across tabs. Extra geometric rows leave
  // it parked low, and the abstract example chips then sit under the chrome
  // when a later click scrolls them. Put the new tab at the top of the panel.
  useEffect(() => {
    const node = panelTop.current;
    if (!node) return;
    let parent = node.parentElement;
    while (parent) {
      const overflow = getComputedStyle(parent).overflowY;
      if (overflow === "auto" || overflow === "scroll") {
        parent.scrollTop = 0;
        break;
      }
      parent = parent.parentElement;
    }
  }, [tab]);
  const src = SURFACE_BY_ID[s.sourceId];
  const dst = SURFACE_BY_ID[s.targetId];
  // Metrics follow the resolution shown on screen (cache is keyed id@res).
  const verdict = homeomorphicSurfaces(s.sourceId, s.targetId, s.res);
  const a = verdict.a;
  const b = verdict.b;
  const homologyA = useMemo(() => surfaceHomology(s.sourceId), [s.sourceId]);
  const homologyB = useMemo(() => surfaceHomology(s.targetId), [s.targetId]);

  // The morph is OFFERED only when the classification theorem actually applies
  // AND the parametric animation machinery can express it.
  const morphAvailable = verdict.status === "homeomorphic" && !!src && !!dst && src.domain === dst.domain;

  const sel = "w-full rounded bg-stone-800/80 px-2 py-1.5 text-sm text-stone-200 outline-none focus:ring-1 focus:ring-vermilion-400";

  return (
    <WorkspaceShell
      title="Topology"
      panelWidth={320}
      panel={
        <div ref={panelTop} className="flex flex-col [overflow-anchor:none]">
          <div className="flex gap-1 px-4 pt-3">
            {(["geometric", "abstract"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 rounded py-1.5 text-xs font-medium ${tab === t ? "bg-vermilion-500/15 text-vermilion-200 ring-1 ring-vermilion-400/40" : "text-stone-400 hover:bg-white/5"}`}
              >
                {t === "geometric" ? "Geometric Topology" : "Abstract Topology"}
              </button>
            ))}
          </div>

          {tab === "abstract" ? (
            <div className="border-b border-white/5 px-4 py-3">
              <FiniteSpacePanel />
            </div>
          ) : (
            <div className="flex flex-col">
              <Section title="Object">
                <label className="mb-1 block text-[11px] text-stone-400">shape</label>
                <select className={sel} value={s.sourceId} onChange={(e) => s.setSource(e.target.value)}>
                  {SURFACES.map((x) => <option key={x.id} value={x.id}>{x.label} (genus {x.genus})</option>)}
                </select>
              </Section>

              <Section title="Isotopy visualization (morph →)">
                <div className="mb-2 flex flex-wrap gap-1">
                  {[
                    ["Mug ↔ Donut", "torus", "mug"],
                    ["Cup ↔ Ball", "cup", "sphere"],
                    ["Plate ↔ Bowl", "plate", "bowl"],
                    ["CD ↔ Donut", "cd", "torus"],
                  ].map(([label, a2, b2]) => (
                    <button key={label} onClick={() => s.setPair(a2, b2)} className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-stone-400 hover:bg-white/10 hover:text-vermilion-200">{label}</button>
                  ))}
                </div>
                <label className="mb-1 block text-[11px] text-stone-400">deform into</label>
                <select className={sel} value={s.targetId} onChange={(e) => s.setTarget(e.target.value)}>
                  {SURFACES.map((x) => <option key={x.id} value={x.id}>{x.label} (genus {x.genus})</option>)}
                </select>

                <div className={`mt-2 rounded px-2 py-1.5 text-xs ${STATUS_STYLE[verdict.status]}`}>
                  <div className="font-medium">{STATUS_LABEL[verdict.status]}</div>
                  {/* verdict.reason is ALWAYS visible, whatever the state */}
                  <div className="mt-0.5 text-[11px] opacity-90">{verdict.reason}</div>
                </div>

                {morphAvailable ? (
                  <>
                    <div className="mt-3 flex items-center justify-between text-xs text-stone-300">
                      <span>morph t</span>
                      <span className="tabular-nums text-vermilion-200">{s.t.toFixed(2)}</span>
                    </div>
                    <input type="range" className="w-full" min={0} max={1} step={0.01} value={s.t} onChange={(e) => s.setT(Number(e.target.value))} />
                    {/* Useful warning kept, now with the exact scope of the claim. */}
                    <p className="mt-1 text-[10px] text-stone-600">
                      The animation is a visualization guided by the verdict — it is NOT a proof of an
                      embedding, an isotopy, or of the homeomorphism itself. The proof is the computed
                      classification: equal χ for closed connected orientable surfaces, or equal
                      crosscap number when both are non-orientable.
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <button onClick={s.togglePlay} className={`flex-1 rounded py-1.5 text-xs font-medium ${s.playing ? "bg-fuchsia-500/20 text-fuchsia-200 ring-1 ring-fuchsia-400/50" : "bg-vermilion-500/15 text-vermilion-200"}`}>
                        {s.playing ? "❚❚ Pause" : "▶ Morph"}
                      </button>
                      <input type="range" className="flex-1" min={0.05} max={1} step={0.05} value={s.speed} onChange={(e) => s.setSpeed(Number(e.target.value))} />
                    </div>
                  </>
                ) : (
                  <p className="mt-2 text-[10px] text-stone-500">
                    {verdict.status === "homeomorphic"
                      ? "Both surfaces are homeomorphic, but they live in different parameter domains — no morph is built here."
                      : verdict.status === "not_homeomorphic"
                        ? "No morph is offered: no homeomorphism exists between these surfaces (computed invariants differ)."
                        : "No morph is offered while the pair cannot be classified."}
                  </p>
                )}
              </Section>

              <Section title="Invariants (computed from mesh)">
                <InvariantsTable a={a} b={b} homologyA={homologyA} homologyB={homologyB} />
                <p className="mt-1.5 text-[10px] text-stone-600">
                  Closed connected surfaces are classified by orientability together with χ:
                  orientable ones by genus g with χ = 2 − 2g, non-orientable ones by the crosscap
                  number k with χ = 2 − k. A boundary, a pinched vertex, a non-manifold edge, an
                  isolated vertex, or a contradictory winding blocks the verdict.
                  Betti numbers are simplicial homology of the resolution-8 triangulation
                  (ℤ₂ and ℚ agree on these orientable surfaces). χ = β₀ − β₁ + β₂.
                </p>
              </Section>

              <Section title="Grab & deform">
                <div className="mb-2 flex gap-1">
                  {(["orbit", "deform"] as const).map((m) => (
                    <button key={m} onClick={() => s.setMode(m)}
                      className={`flex-1 rounded py-1.5 text-xs capitalize transition ${s.mode === m ? "bg-vermilion-500/15 text-vermilion-200 ring-1 ring-vermilion-400/40" : "text-stone-400 hover:bg-white/5"}`}>
                      {m}
                    </button>
                  ))}
                </div>
                <p className="mb-2 text-[10px] text-stone-500">
                  In <b>deform</b> mode, drag on the surface to displace a bump along the normal — a
                  continuous self-deformation of the displayed mesh. The topological verdict always comes
                  from the computed invariants, never from the deformation.
                </p>
                <Slider label="Inflate" value={s.inflate} min={-0.5} max={0.8} step={0.02} onChange={s.setInflate} />
                <Slider label="Twist" value={s.twist} min={-2} max={2} step={0.05} onChange={s.setTwist} />
                <div className="mt-1 flex gap-2">
                  <button onClick={s.randomDeform} className="flex-1 rounded bg-white/5 py-1.5 text-xs text-stone-300 hover:bg-white/10">🎲 Random pull</button>
                  <button onClick={s.resetDeforms} className="flex-1 rounded bg-white/5 py-1.5 text-xs text-stone-300 hover:bg-white/10">Reset deforms</button>
                </div>
              </Section>

              <Section title="Motion & color">
                <div className="mb-2 flex items-center gap-2">
                  <button onClick={s.toggleSpin} className={`flex-1 rounded py-1.5 text-xs font-medium ${s.spin ? "bg-fuchsia-500/20 text-fuchsia-200 ring-1 ring-fuchsia-400/50" : "bg-vermilion-500/15 text-vermilion-200"}`}>
                    {s.spin ? "❚❚ Spinning" : "⟳ Spin in space"}
                  </button>
                  <input type="range" className="flex-1" min={0.1} max={2} step={0.1} value={s.spinSpeed} onChange={(e) => s.setSpinSpeed(Number(e.target.value))} />
                </div>
                <div className="mb-2 grid grid-cols-3 gap-1">
                  {["Solid", "Normal", "Height"].map((m, i) => (
                    <button key={m} onClick={() => s.setColorMode(i)} className={`rounded py-1 text-[11px] ${s.colorMode === i ? "bg-vermilion-500/15 text-vermilion-200 ring-1 ring-vermilion-400/40" : "text-stone-400 hover:bg-white/5"}`}>{m}</button>
                  ))}
                </div>
                <button onClick={s.toggleWireframe} className={`w-full rounded py-1 text-xs ${s.wireframe ? "bg-vermilion-500/15 text-vermilion-200" : "bg-white/5 text-stone-400 hover:bg-white/10"}`}>Wireframe</button>
                <label className="mt-2 flex items-center justify-between text-xs text-stone-300">
                  <span>resolution</span>
                  <input type="range" className="w-40" min={12} max={80} step={4} value={s.res} onChange={(e) => s.setRes(Number(e.target.value))} />
                </label>
              </Section>
            </div>
          )}
        </div>
      }
    >
      {tab === "geometric" ? (
        <>
          <TopoSurface />
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-lg border border-line bg-void-soft/75 px-3 py-1.5 font-mono text-[11px] text-stone-400 backdrop-blur-md">
            {src.label} {morphAvailable && dst.id !== src.id ? `→ ${dst.label}` : ""} · genus {a.genus ?? "—"} · χ = {a.euler} · {s.mode} · drag {s.mode === "deform" ? "to pull" : "to rotate"}
          </div>
        </>
      ) : (
        <div className="flex h-full items-center justify-center p-8 text-center text-xs text-stone-500">
          Abstract Topology mode — finite-space scenarios are verified in the side panel.
          No 3D scene is mounted in this tab.
        </div>
      )}
    </WorkspaceShell>
  );
}

function bettiCell(h: SurfaceHomology | null): string {
  if (!h) return "—";
  const z2 = formatBetti(h.z2);
  const q = formatBetti(h.q);
  return z2 === q ? z2 : `ℤ₂ ${z2} · ℚ ${q}`;
}

/** Source AND destination invariants side by side, straight from verdict.a/b. */
function InvariantsTable({
  a, b, homologyA, homologyB,
}: {
  a: MeshInvariants;
  b: MeshInvariants;
  homologyA: SurfaceHomology | null;
  homologyB: SurfaceHomology | null;
}) {
  const row = (label: string, cell: (m: MeshInvariants) => React.ReactNode, key: string) => (
    <tr key={key}>
      <td className="text-stone-400">{label}</td>
      <td className="text-right text-vermilion-200">{cell(a)}</td>
      <td className="text-right text-vermilion-200">{cell(b)}</td>
    </tr>
  );
  const yn = (v: boolean) => (v ? "yes" : "no");
  return (
    <div>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-[10px] uppercase tracking-wider text-stone-500">
            <th className="text-left font-normal">invariant</th>
            <th className="text-right font-normal">source</th>
            <th className="text-right font-normal">target</th>
          </tr>
        </thead>
        <tbody className="[&_td]:py-0.5 [&_td]:tabular-nums">
          {row("input valid", (m) => (m.valid ? "yes" : "NO"), "valid")}
          {row("V (vertices)", (m) => m.V, "V")}
          {row("E (edges)", (m) => m.E, "E")}
          {row("F (faces)", (m) => m.F, "F")}
          {row("Euler χ = V − E + F", (m) => m.euler, "euler")}
          <tr key="betti">
            <td className="text-stone-400">Betti β₀, β₁, β₂</td>
            <td className="text-right text-vermilion-200">{bettiCell(homologyA)}</td>
            <td className="text-right text-vermilion-200">{bettiCell(homologyB)}</td>
          </tr>
          {row("genus g = (2 − χ)/2", (m) => m.genus ?? "—", "genus")}
          {row("crosscap k = 2 − χ", (m) => m.crosscapNumber ?? "—", "crosscap")}
          {row("boundary cycles", (m) => m.boundaryComponents ?? "—", "boundary")}
          {row("components", (m) => m.components, "components")}
          {row("closed manifold", (m) => yn(m.closedManifold), "closed")}
          {row("edges all ×2", (m) => yn(m.edgeManifold), "edgeManifold")}
          {row("vertex link 1 cycle", (m) => yn(m.vertexLinkManifold), "link")}
          {row("orientable", (m) => yn(m.orientable), "orientable")}
          {row("admits orientation", (m) => (m.intrinsicallyOrientable === null ? "—" : yn(m.intrinsicallyOrientable)), "intrinsic")}
          {row("oriented boundary", (m) => yn(m.orientedBoundary), "orientedBoundary")}
        </tbody>
      </table>
      {[["source", a], ["target", b]].map(([side, m]) => {
        const inv = m as MeshInvariants;
        if (inv.valid && inv.warnings.length === 0) return null;
        return (
          <div key={side as string} className="mt-1 text-[10px] leading-relaxed text-amber-300/80">
            {side as string}: {!inv.valid && <div>✗ {inv.invalid_reason}</div>}
            {inv.warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
          </div>
        );
      })}
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="mb-1.5">
      <div className="flex justify-between text-[11px] text-stone-300">
        <span>{label}</span>
        <span className="tabular-nums text-vermilion-200">{value.toFixed(2)}</span>
      </div>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-white/5 px-4 py-3">
      <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-vermilion-300/70">{title}</h2>
      {children}
    </div>
  );
}
