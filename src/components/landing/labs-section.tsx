"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { LangToggle } from "@/components/landing/lang-toggle";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";
import { useLang } from "@/components/landing/use-lang";
import { LABS } from "@/data/labs";

const COPY = {
  eyebrow: { en: "Specialized Labs", es: "Laboratorios especializados" },
  titleLead: { en: "Advanced ", es: "Laboratorios " },
  titleEm: { en: "Interactive Labs", es: "interactivos avanzados" },
  description: {
    en: "Specialized experimental environments built on the shared mathematical foundation — balanced ternary logic, 3-level quantum states, and a virtual ternary CPU.",
    es: "Entornos experimentales especializados construidos sobre la base matemática compartida: lógica ternaria equilibrada, estados cuánticos de 3 niveles y una CPU ternaria virtual.",
  },
  open: { en: "Open Lab", es: "Abrir laboratorio" },
} as const;

export function LabsSection() {
  const { lang, setLang } = useLang();

  return (
    <section
      id="labs"
      data-testid="labs-section"
      className="scroll-mt-16 border-t border-line bg-paper"
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Reveal className="min-w-0 flex-1">
            <SectionHeading
              eyebrow={COPY.eyebrow[lang]}
              title={
                <>
                  {COPY.titleLead[lang]}
                  <em className="text-vermilion">{COPY.titleEm[lang]}</em>
                </>
              }
              description={COPY.description[lang]}
            />
          </Reveal>
          <LangToggle lang={lang} onChange={setLang} className="shrink-0 self-start sm:self-auto" />
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {LABS.map((lab, i) => (
            <Reveal key={lab.id} delay={(i % 3) * 70}>
              <Link
                href={lab.href}
                data-testid={"lab-card-" + lab.id}
                className="group focusable flex flex-col justify-between overflow-hidden rounded-lg border border-line bg-card p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-ink/25 hover:shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="mono-label rounded-sm bg-secondary px-2 py-0.5 text-[10px] text-graphite">
                      {lab.statusLabel[lang]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[13px] font-medium text-graphite/70 transition-colors group-hover:text-vermilion">
                      {COPY.open[lang]}
                      <ArrowUpRight
                        className="size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-ink">
                    {lab.name[lang]}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-vermilion/90">
                    {lab.tagline[lang]}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-graphite">
                    {lab.description[lang]}
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap gap-1.5 pt-4 border-t border-line/60">
                  {lab.tags[lang].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-sm bg-paper px-2 py-0.5 font-mono text-[11px] text-graphite/80"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
