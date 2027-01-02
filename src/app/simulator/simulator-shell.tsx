"use client";

import type { AppMode } from "@/simulator/store";
import { useLang } from "@/components/landing/use-lang";
import { CALC_LAB_COPY } from "@/simulator/calcEntry";

interface SimulatorShellProps {
  initialMode?: AppMode;
}

const WORKSPACE_TABS: readonly { id: Exclude<AppMode, "home">; label: string; blurb: string; href: string }[] = [
  { id: "calculator", label: "Calculator", blurb: "Plot 2D & 3D functions.", href: "/simulator/calculator" },
  { id: "fractal", label: "Fractal Lab", blurb: "Zoom the Mandelbrot & Julia sets.", href: "/simulator/fractal" },
  { id: "bloch", label: "Bloch Sphere", blurb: "Qubit states, gates & pulses.", href: "/simulator/bloch" },
  { id: "quantum", label: "Quantum Lab", blurb: "Build & simulate qubit circuits.", href: "/simulator/quantum" },
  { id: "fourd", label: "4D", blurb: "Rotate tesseracts & polytopes.", href: "/simulator/4d" },
  { id: "topo", label: "Topology", blurb: "Morph surfaces, read invariants.", href: "/simulator/topology" },
  { id: "dynamics", label: "Dynamics", blurb: "Phase portraits & ODE trajectories.", href: "/simulator/dynamics" },
  { id: "dynamics3d", label: "Dynamics 3D", blurb: "3D gravity & strange attractors.", href: "/simulator/dynamics-3d" },
  { id: "life", label: "Game of Life", blurb: "Conway's cellular automaton.", href: "/simulator/life" },
  { id: "inspector", label: "Inspector", blurb: "Inspect ASTs, matrices & eigenvalues.", href: "/simulator/inspector" },
  { id: "notebook", label: "Notebook", blurb: "Reproducible math experiments.", href: "/simulator/notebook" },
  { id: "docs", label: "Docs", blurb: "Mathematical reference & guide.", href: "/simulator/docs" },
  { id: "thermal", label: "Thermal Lab", blurb: "2D heat equation & diffusion solver.", href: "/simulator/thermal" },
];

const EXTERNAL_LABS: readonly {
  id: string;
  label: string;
  blurb: string;
  href: string;
  tags?: readonly string[];
  wrap?: boolean;
}[] = [
  { id: "ternary", label: "Ternary Lab", blurb: "Balanced ternary logic & circuits.", href: "/ternary" },
  { id: "qutrit", label: "Qutrit Lab", blurb: "3-level quantum states & Gell-Mann geometry.", href: "/qutrit" },
  { id: "cpu", label: "Virtual CPU", blurb: "Axiom-T9 balanced ternary Von Neumann architecture.", href: "/cpu" },
  {
    id: "calc",
    label: "Axiom Calculator",
    blurb: CALC_LAB_COPY.en.blurb,
    href: "/calc",
    tags: CALC_LAB_COPY.en.tags,
    wrap: true,
  },
];

function ShellLogoMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <line x1="5" y1="26" x2="27" y2="26" stroke="currentColor" strokeWidth="1.2" opacity="0.28" />
      <line x1="5" y1="6" x2="5" y2="26" stroke="currentColor" strokeWidth="1.2" opacity="0.28" />
      <path d="M5 24 Q 16 14 27 6" stroke="#e0673d" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="16" cy="14" r="2.2" fill="#e0673d" />
    </svg>
  );
}

/**
 * Lightweight SSR shell rendered immediately in initial HTML so /simulator
 * and /simulator/[workspace] paint meaningfully at FCP before the heavy
 * interactive client workspace bundle downloads and hydrates.
 */
export function SimulatorShell({ initialMode }: SimulatorShellProps) {
  const activeMode = initialMode ?? "home";
  const { lang } = useLang();
  const calcCopy = CALC_LAB_COPY[lang];

  if (activeMode === "home") {
    return (
      <div className="scroll-thin h-full overflow-y-auto bg-void" data-ssr-shell="home">
        <div className="mx-auto flex min-h-full max-w-4xl flex-col px-6">
          <div className="flex items-center gap-2.5 pt-8 text-ink">
            <ShellLogoMark className="size-6" />
            <span className="font-display text-lg leading-none tracking-tight">
              <em className="text-vermilion-400">AXIOM</em>
            </span>
          </div>

          <div className="relative z-30 pt-12 sm:pt-16">
            <h1 className="font-display text-3xl leading-tight tracking-tight text-ink sm:text-[2.5rem]">
              What do you want to explore?
            </h1>
            <div className="relative mt-5">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-graphite"
              >
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                <line x1="16.5" y1="16.5" x2="21" y2="21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                readOnly
                aria-label="Search workspaces"
                placeholder="Search a tool, topic, or example — try “Lorenz”, “eigenvalue”, “Mandelbrot”"
                className="w-full rounded-xl border border-line bg-void-soft py-3.5 pl-12 pr-4 text-base text-ink outline-none placeholder:text-graphite/60"
              />
            </div>
          </div>

          <p className="mono-label mt-12 mb-3 text-graphite">All workspaces</p>
          <div className="relative z-0 grid gap-3 pb-14 sm:grid-cols-2">
            {WORKSPACE_TABS.map((ws) => (
              <a
                key={ws.id}
                href={ws.href}
                className="flex items-center gap-4 rounded-xl border border-line bg-void-soft p-3.5 text-left"
              >
                <span className="graph-paper flex size-14 shrink-0 items-center justify-center rounded-lg border border-line bg-void">
                  <span className="size-3 rounded-full bg-vermilion-400/70" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg leading-tight tracking-tight text-ink">{ws.label}</span>
                  <span className="block truncate text-sm text-graphite">{ws.blurb}</span>
                </span>
                <span aria-hidden="true" className="shrink-0 pr-1 text-graphite/40">
                  →
                </span>
              </a>
            ))}
            {EXTERNAL_LABS.map((lab) => {
              const isCalc = lab.id === "calc";
              const label = isCalc ? calcCopy.name : lab.label;
              const blurb = isCalc ? calcCopy.blurb : lab.blurb;
              const tags = isCalc ? calcCopy.tags : lab.tags;
              return (
                <a
                  key={lab.id}
                  href={lab.href}
                  className="flex items-center gap-4 rounded-xl border border-line bg-void-soft p-3.5 text-left"
                >
                  <span className="graph-paper flex size-14 shrink-0 items-center justify-center rounded-lg border border-line bg-void">
                    <span className="size-3 rounded-full bg-vermilion-400/70" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg leading-tight tracking-tight text-ink">{label}</span>
                    <span className={`block text-sm text-graphite ${lab.wrap ? "" : "truncate"}`}>{blurb}</span>
                    {tags && (
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-line bg-void px-2 py-0.5 font-mono text-[10px] leading-none text-graphite"
                          >
                            {tag}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span aria-hidden="true" className="shrink-0 pr-1 text-graphite/40">
                    →
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const currentTab = WORKSPACE_TABS.find((t) => t.id === activeMode);

  return (
    <div className="flex h-full flex-col bg-void" data-ssr-shell={activeMode}>
      <nav
        aria-label="Simulator workspaces"
        className="graph-paper flex items-center gap-1 overflow-x-auto border-b border-line bg-void px-3 py-2 scroll-thin"
      >
        <a
          href="/simulator"
          title="Back to workspaces"
          className="mr-3 flex shrink-0 items-center gap-2 rounded-sm text-ink"
        >
          <ShellLogoMark className="size-6 shrink-0" />
          <span className="font-display text-[19px] leading-none tracking-tight">
            <em className="text-vermilion-400">AXIOM</em>
          </span>
        </a>
        {WORKSPACE_TABS.map((t) => (
          <a
            key={t.id}
            href={t.href}
            className={`shrink-0 rounded-sm px-3 py-1 text-xs font-medium ${
              activeMode === t.id
                ? "bg-vermilion-500/15 text-vermilion-200 ring-1 ring-vermilion-400/40"
                : "text-graphite"
            }`}
          >
            {t.label}
          </a>
        ))}
        {EXTERNAL_LABS.map((lab) => (
          <a
            key={lab.id}
            href={lab.href}
            className="flex shrink-0 items-center gap-1 rounded-sm px-3 py-1 text-xs font-medium text-graphite"
          >
            {lab.id === "calc" ? calcCopy.name : lab.label}
            <span aria-hidden="true" className="text-[10px] opacity-70">
              ↗
            </span>
          </a>
        ))}
      </nav>
      <div
        className="flex flex-1 items-center justify-center bg-void px-6 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="max-w-sm space-y-2">
          <p className="font-display text-xl text-ink">{currentTab?.label ?? "AXIOM Simulator"}</p>
          <p className="text-xs text-graphite">
            {currentTab?.blurb ?? "Loading interactive workspace…"}
          </p>
        </div>
      </div>
    </div>
  );
}
