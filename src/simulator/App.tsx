import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useStore, type AppMode } from "./store.ts";
import { useNotebook } from "./experiment/notebookStore.ts";
import { searchMath, type SearchEntry } from "./search/mathSearch.ts";
import { LogoMark } from "./components/Logo.tsx";
import { HomeView } from "./components/HomeView.tsx";
import { navigateTo, SEGMENT_TO_MODE } from "./routes.ts";
import { createManagedRafLoop } from "./lib/raf-guard.ts";
import { useLang } from "@/components/landing/use-lang";
import { CALC_LAB_COPY } from "./calcEntry.ts";

// Workspace views are lazy-loaded so /simulator (HomeView) downloads minimal JS.
const GraphView = lazy(() => import("./components/graph/GraphView.tsx").then((m) => ({ default: m.GraphView })));
const BlochView = lazy(() => import("./components/bloch/BlochView.tsx").then((m) => ({ default: m.BlochView })));
const FourDView = lazy(() => import("./components/fourd/FourDView.tsx").then((m) => ({ default: m.FourDView })));
const TopoView = lazy(() => import("./components/topo/TopoView.tsx").then((m) => ({ default: m.TopoView })));
const DynamicsView = lazy(() => import("./components/dynamics/DynamicsView.tsx").then((m) => ({ default: m.DynamicsView })));
const FractalWorkspace = lazy(() => import("./components/fractal/FractalWorkspace.tsx").then((m) => ({ default: m.FractalWorkspace })));
const ThermalWorkspace = lazy(() => import("./components/thermal/ThermalWorkspace.tsx").then((m) => ({ default: m.ThermalWorkspace })));

// KaTeX-heavy views are lazy-loaded to keep the initial bundle lean.
const DocsView = lazy(() => import("./components/docs/DocsView.tsx").then((m) => ({ default: m.DocsView })));
const Dynamics3DView = lazy(() => import("./components/dynamics3d/Dynamics3DView.tsx").then((m) => ({ default: m.Dynamics3DView })));
const InspectorView = lazy(() => import("./components/inspector/InspectorView.tsx").then((m) => ({ default: m.InspectorView })));
const NotebookView = lazy(() => import("./components/notebook/NotebookView.tsx").then((m) => ({ default: m.NotebookView })));
const QuantumLabView = lazy(() => import("./components/quantum/QuantumLabView.tsx").then((m) => ({ default: m.QuantumLabView })));
const LifeView = lazy(() => import("./components/life/LifeView.tsx").then((m) => ({ default: m.LifeView })));

/** Drives parameter animation only while playing and tab is visible. */
function useAnimDriver() {
  const animPlaying = useStore((s) => s.anim.playing);
  useEffect(() => {
    if (!animPlaying) return;
    const loop = createManagedRafLoop({
      onFrame: (_now, dtSec) => {
        useStore.getState().animTick(dtSec);
      },
      isActive: () => useStore.getState().anim.playing,
    });
    loop.start();
    return () => loop.dispose();
  }, [animPlaying]);
}

/** Sync appMode with the browser URL (pushState on navigate, popstate on back). */
function useUrlSync(initialMode?: AppMode) {
  useEffect(() => {
    // Set mode from the page prop (direct URL access or landing card click).
    if (initialMode) {
      useStore.getState().setAppMode(initialMode);
    } else {
      // Fallback: read pathname in case no prop was passed.
      const seg = window.location.pathname.replace(/^\/simulator\/?/, "");
      const mode = SEGMENT_TO_MODE[seg];
      if (mode) useStore.getState().setAppMode(mode);
    }

    // Handle browser back/forward within the simulator.
    const onPop = () => {
      const seg = window.location.pathname.replace(/^\/simulator\/?/, "");
      useStore.getState().setAppMode(SEGMENT_TO_MODE[seg] ?? "home");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

function MathSearch() {
  const loadExample = useNotebook((s) => s.loadExample);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const hits = useMemo(() => (query.trim() ? searchMath(query) : []), [query]);

  const go = (e: SearchEntry) => {
    setQuery("");
    setOpen(false);
    if (e.kind === "workspace") {
      navigateTo(e.route as AppMode);
    } else if (e.kind === "doc") {
      navigateTo("docs");
      setTimeout(() => document.getElementById(`doc-${e.route}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } else if (e.kind === "example") {
      navigateTo("notebook");
      setTimeout(() => loadExample(e.route), 0);
    } else if (e.kind === "lab") {
      window.location.assign(e.href ?? e.route);
    } else {
      navigateTo("inspector");
    }
  };

  const kindLabel: Record<SearchEntry["kind"], string> = { workspace: "wsp", doc: "doc", capability: "cap", example: "ex", lab: "lab" };

  return (
    <div className="relative ml-auto" ref={boxRef}>
      <input
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search… (eigenvalue, RK4, Lorenz, …)"
        className="w-56 rounded bg-white/5 px-2 py-1 text-xs text-stone-200 outline-none ring-1 ring-white/10 focus:ring-vermilion-400/40"
      />
      {open && query.trim() && (
        <div className="absolute right-0 top-full z-50 mt-1 max-h-72 w-72 overflow-y-auto rounded border border-white/10 bg-[#1c1b18] shadow-xl">
          {hits.length === 0 && <div className="px-3 py-2 text-xs text-stone-500">No matches</div>}
          {hits.map((h) => (
            <button key={h.id} onMouseDown={() => go(h)}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-stone-300 hover:bg-white/5">
              <span className="rounded bg-white/5 px-1 text-[9px] uppercase text-stone-500">{kindLabel[h.kind]}</span>
              <span className="truncate">{h.title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ModeNav() {
  const appMode = useStore((s) => s.appMode);
  const { lang } = useLang();
  const calcName = CALC_LAB_COPY[lang].name;
  const tabs: { id: AppMode; label: string }[] = [
    { id: "calculator", label: "Calculator" },
    { id: "fractal", label: "Fractal Lab" },
    { id: "bloch", label: "Bloch Sphere" },
    { id: "quantum", label: "Quantum Lab" },
    { id: "fourd", label: "4D" },
    { id: "topo", label: "Topology" },
    { id: "dynamics", label: "Dynamics" },
    { id: "dynamics3d", label: "Dynamics 3D" },
    { id: "life", label: "Game of Life" },
    { id: "inspector", label: "Inspector" },
    { id: "notebook", label: "Notebook" },
    { id: "docs", label: "Docs" },
    { id: "thermal", label: "Thermal Lab" },
  ];
  return (
    <div className="graph-paper flex items-center gap-1 overflow-x-auto border-b border-line bg-void px-3 py-2 scroll-thin">
      <button
        onClick={() => navigateTo("home" as AppMode)}
        title="Back to workspaces"
        className="focusable mr-3 flex shrink-0 items-center gap-2 rounded-sm text-ink transition-opacity hover:opacity-80"
      >
        <LogoMark className="size-6 shrink-0" />
        <span className="font-display text-[19px] leading-none tracking-tight">
          <em className="text-vermilion-400">AXIOM</em>
        </span>
      </button>
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => navigateTo(t.id)}
          className={`shrink-0 rounded-sm px-3 py-1 text-xs font-medium transition ${
            appMode === t.id
              ? "bg-vermilion-500/15 text-vermilion-200 ring-1 ring-vermilion-400/40"
              : "text-graphite hover:bg-white/5 hover:text-ink"
          }`}
        >
          {t.label}
        </button>
      ))}
      <a
        href="/ternary"
        title="Ternary Lab — external lab"
        className="flex shrink-0 items-center gap-1 rounded-sm px-3 py-1 text-xs font-medium text-graphite transition hover:bg-white/5 hover:text-ink"
      >
        Ternary Lab
        <span aria-hidden className="text-[10px] opacity-70">↗</span>
      </a>
      <a
        href="/qutrit"
        title="Qutrit Lab — external lab"
        className="flex shrink-0 items-center gap-1 rounded-sm px-3 py-1 text-xs font-medium text-graphite transition hover:bg-white/5 hover:text-ink"
      >
        Qutrit Lab
        <span aria-hidden className="text-[10px] opacity-70">↗</span>
      </a>
      <a
        href="/cpu"
        title="Virtual CPU — external lab"
        className="flex shrink-0 items-center gap-1 rounded-sm px-3 py-1 text-xs font-medium text-graphite transition hover:bg-white/5 hover:text-ink"
      >
        Virtual CPU
        <span aria-hidden className="text-[10px] opacity-70">↗</span>
      </a>
      <a
        href="/calc"
        title={`${calcName} — external calculator`}
        className="flex shrink-0 items-center gap-1 rounded-sm px-3 py-1 text-xs font-medium text-graphite transition hover:bg-white/5 hover:text-ink"
      >
        {calcName}
        <span aria-hidden className="text-[10px] opacity-70">↗</span>
      </a>
      <MathSearch />
    </div>
  );
}

interface AppProps {
  initialMode?: AppMode;
}

export function App({ initialMode }: AppProps) {
  useAnimDriver();
  useUrlSync(initialMode);
  const appMode = useStore((s) => s.appMode);

  if (appMode === "home") return <HomeView />;

  return (
    <div className="flex h-full flex-col">
      <ModeNav />
      <Suspense fallback={<div className="p-8 text-sm text-stone-500">Loading…</div>}>
        {appMode === "calculator" ? (
          <GraphView />
        ) : appMode === "bloch" ? (
          <BlochView />
        ) : appMode === "quantum" ? (
          <QuantumLabView />
        ) : appMode === "fourd" ? (
          <FourDView />
        ) : appMode === "topo" ? (
          <TopoView />
        ) : appMode === "dynamics" ? (
          <DynamicsView />
        ) : appMode === "dynamics3d" ? (
          <Dynamics3DView />
        ) : appMode === "life" ? (
          <LifeView />
        ) : appMode === "inspector" ? (
          <InspectorView />
        ) : appMode === "notebook" ? (
          <NotebookView />
        ) : appMode === "docs" ? (
          <DocsView />
        ) : appMode === "thermal" ? (
          <ThermalWorkspace />
        ) : (
          <FractalWorkspace />
        )}
      </Suspense>
    </div>
  );
}
