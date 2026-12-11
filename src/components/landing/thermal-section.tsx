"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InstrumentFrame } from "@/components/landing/instrument-frame";
import { LangToggle } from "@/components/landing/lang-toggle";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";
import { useLang } from "@/components/landing/use-lang";
import type { ChangelogCopy, ChangelogLang } from "@/data/changelog";
import { changelogText } from "@/data/changelog";

const COPY = {
  eyebrow: { en: "Thermal Lab", es: "Thermal Lab" },
  titleLead: { en: "A plate of heat,", es: "Una placa de calor," },
  titleEm: { en: "in motion.", es: "en movimiento." },
  description: {
    en: "Two-dimensional heat conduction on the shared mathematical core. Type a temperature field, pick a material, and watch isotherms move.",
    es: "Conducción de calor en dos dimensiones sobre el núcleo matemático compartido. Escribe un campo de temperatura, elige un material y mira moverse las isotermas.",
  },
  equation: "∂T/∂t = α ∇²T + s",
  cta: { en: "Open Thermal Lab", es: "Abrir Thermal Lab" },
  changelog: { en: "Read the changelog", es: "Leer el registro de cambios" },
  schematicLabel: "HEAT.2D · schematic",
  schematicMeta: "T(x, y, t)",
  schematicCaption: {
    en: "Schematic isotherms on a warm plate. The lab computes the real contours.",
    es: "Isotermas esquemáticas sobre una placa caliente. El laboratorio calcula los contornos reales.",
  },
} as const;

const FEATURES: readonly { title: ChangelogCopy; body: ChangelogCopy }[] = [
  {
    title: { en: "2D heat conduction", es: "Conducción de calor en 2D" },
    body: {
      en: "The solver marches ∂T/∂t = α ∇²T + s. Diffusivity α comes from the material, and s is the temperature rate of a source or sink.",
      es: "El solver avanza ∂T/∂t = α ∇²T + s. La difusividad α sale del material, y s es la tasa de temperatura de una fuente o un sumidero.",
    },
  },
  {
    title: { en: "AST temperature fields", es: "Campos de temperatura AST" },
    body: {
      en: "A custom field T(x, y, t) compiles through the shared parser to a ThermalField. The evaluator never calls eval.",
      es: "Un campo T(x, y, t) se compila con el parser compartido a un ThermalField. El evaluador nunca llama a eval.",
    },
  },
  {
    title: { en: "Material presets", es: "Materiales" },
    body: {
      en: "Copper, Aluminum, Water, Air, and Glass. Each preset stores conductivity, density, and specific heat; α = k / (ρ c) is computed, not typed.",
      es: "Cobre, aluminio, agua, aire y vidrio. Cada preset guarda conductividad, densidad y calor específico; α = k / (ρ c) se calcula, no se escribe a mano.",
    },
  },
  {
    title: { en: "Gaussian sources and sinks", es: "Fuentes y sumideros gaussianos" },
    body: {
      en: "A positive Gaussian amplitude heats the plate. A negative amplitude is a sink.",
      es: "Una amplitud gaussiana positiva calienta la placa. Una amplitud negativa es un sumidero.",
    },
  },
  {
    title: { en: "Dirichlet and adiabatic edges", es: "Bordes de Dirichlet y adiabáticos" },
    body: {
      en: "Dirichlet faces hold a prescribed temperature. On an adiabatic box with no source, the weighted energy stays constant.",
      es: "Las caras de Dirichlet fijan una temperatura. En una caja adiabática sin fuente, la energía ponderada se conserva.",
    },
  },
  {
    title: { en: "Marching-squares isotherms", es: "Isotermas por marching squares" },
    body: {
      en: "Level sets of the temperature field are drawn with marching squares, including saddles that meet inside a cell, and they update as the solution plays.",
      es: "Las curvas de nivel de la temperatura se dibujan con marching squares, incluidas las sillas que se unen dentro de una celda, y se actualizan mientras la solución se reproduce.",
    },
  },
  {
    title: { en: "Play, Pause, and Step", es: "Play, Pause y Step" },
    body: {
      en: "Playback is continuous: Play keeps advancing the time index, Pause holds it, and Step moves one frame.",
      es: "La reproducción es continua: Play sigue avanzando el índice de tiempo, Pause lo detiene y Step mueve un cuadro.",
    },
  },
];

const MATERIALS = ["Copper", "Aluminum", "Water", "Air", "Glass"] as const;

function text(copy: ChangelogCopy, lang: ChangelogLang): string {
  return changelogText(copy, lang);
}

function HeatSchematic() {
  return (
    <svg
      viewBox="0 0 320 220"
      role="img"
      aria-label="Schematic of a hot center cooling toward the edge, with three closed isotherms."
      className="h-auto w-full"
    >
      <defs>
        <radialGradient id="thermal-landing-heat" cx="42%" cy="46%" r="68%">
          <stop offset="0%" stopColor="#e0673d" />
          <stop offset="42%" stopColor="#c2451d" />
          <stop offset="78%" stopColor="#8c3b2a" />
          <stop offset="100%" stopColor="#1c1b18" />
        </radialGradient>
      </defs>
      <rect x="8" y="8" width="304" height="204" rx="14" fill="url(#thermal-landing-heat)" />
      <ellipse cx="148" cy="104" rx="92" ry="68" fill="none" stroke="#f0eee5" strokeOpacity="0.85" strokeWidth="1.4" />
      <ellipse cx="156" cy="108" rx="62" ry="44" fill="none" stroke="#f0eee5" strokeOpacity="0.7" strokeWidth="1.3" />
      <ellipse cx="164" cy="112" rx="34" ry="22" fill="none" stroke="#f0eee5" strokeOpacity="0.9" strokeWidth="1.5" />
      <circle cx="176" cy="116" r="3.5" fill="#f0eee5" />
      <text x="24" y="196" fill="#f0eee5" fillOpacity="0.75" fontFamily="ui-monospace, monospace" fontSize="10">
        T high
      </text>
      <text x="248" y="196" fill="#f0eee5" fillOpacity="0.75" fontFamily="ui-monospace, monospace" fontSize="10">
        T low
      </text>
    </svg>
  );
}

export function ThermalSection() {
  const { lang, setLang } = useLang();

  return (
    <section
      id="thermal"
      data-testid="thermal-highlight"
      className="scroll-mt-16 border-t border-line bg-paper"
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Reveal className="min-w-0 flex-1">
            <SectionHeading
              eyebrow={text(COPY.eyebrow, lang)}
              title={
                <>
                  {text(COPY.titleLead, lang)}{" "}
                  <em className="text-vermilion">{text(COPY.titleEm, lang)}</em>
                </>
              }
              description={text(COPY.description, lang)}
            />
          </Reveal>
          <LangToggle lang={lang} onChange={setLang} className="shrink-0 self-start sm:self-auto" />
        </div>

        <div className="mt-12 grid items-start gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <ol className="space-y-5">
            {FEATURES.map((feature, index) => (
              <li key={feature.title.en} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <span className="mt-0.5 font-mono text-[11px] tabular-nums text-vermilion">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-[15px] font-semibold tracking-tight text-ink">
                    {text(feature.title, lang)}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-graphite">{text(feature.body, lang)}</p>
                </div>
              </li>
            ))}
          </ol>

          <InstrumentFrame
            static
            label={COPY.schematicLabel}
            meta={COPY.schematicMeta}
            bodyClassName="bg-void"
            footer={
              <p className="font-mono text-[11px] text-graphite">
                {COPY.equation}
              </p>
            }
          >
            <HeatSchematic />
            <ul className="flex flex-wrap gap-2 px-4 pb-4" aria-label={lang === "en" ? "Material presets" : "Materiales"}>
              {MATERIALS.map((name) => (
                <li
                  key={name}
                  className="rounded-sm border border-cream/15 bg-cream/5 px-2 py-1 font-mono text-[11px] text-cream/80"
                >
                  {name}
                </li>
              ))}
            </ul>
            <p className="px-4 pb-4 text-xs leading-relaxed text-cream/60">{text(COPY.schematicCaption, lang)}</p>
          </InstrumentFrame>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Button asChild size="lg" className="font-semibold shadow-none">
            <Link href="/simulator/thermal" data-cta="thermal-lab" data-testid="thermal-lab-cta">
              {text(COPY.cta, lang)}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
          <Link
            href="/changelog"
            className="focusable rounded-sm text-sm font-medium text-ink underline decoration-vermilion/50 decoration-1 underline-offset-4 transition-colors hover:decoration-vermilion"
          >
            {text(COPY.changelog, lang)}
          </Link>
        </div>
      </div>
    </section>
  );
}
