"use client";

import { Github, Linkedin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LangToggle } from "@/components/landing/lang-toggle";
import { Reveal } from "@/components/landing/reveal";
import { SectionHeading } from "@/components/landing/section-heading";
import { useLang } from "@/components/landing/use-lang";
import type { ChangelogCopy, ChangelogLang } from "@/data/changelog";
import { changelogText } from "@/data/changelog";

const LINKS = {
  github: "https://github.com/Max-arango",
  linkedin: "https://www.linkedin.com/in/max-arango-acosta/",
} as const;

const COPY = {
  eyebrow: { en: "About", es: "Sobre nosotros" },
  titleLead: { en: "Who We ", es: "¿Quiénes " },
  titleEm: { en: "Are", es: "somos?" },
  bio: [
    {
      en: "Maximiliano Arango Acosta is a researcher and science communicator in quantum computing, ternary computing, and AI at QPT-AI. Based in Medellín, Colombia, and affiliated with Universidad EAFIT, he is the creator of AXIOM.",
      es: "Maximiliano Arango Acosta es un investigador y divulgador científico en computación cuántica, computación ternaria e IA en QPT-AI. Radicado en Medellín, Colombia, y vinculado a la Universidad EAFIT, es el creador de AXIOM.",
    },
    {
      en: "As an independent scientific researcher and open-source contributor, Max focuses on cybersecurity, secure software, and AI-powered detection. He is a Linux enthusiast and a student of quantum algorithms.",
      es: "Como investigador científico independiente y colaborador de código abierto, Max se enfoca en ciberseguridad, software seguro y detección impulsada por IA. Es un entusiasta de Linux y estudiante de algoritmos cuánticos.",
    },
  ],
  quote: {
    en: "Build secure systems. Understand how they fail. Never stop learning.",
    es: "Construye sistemas seguros. Entiende cómo fallan. Nunca dejes de aprender.",
  },
} as const;

function text(copy: ChangelogCopy, lang: ChangelogLang): string {
  return changelogText(copy, lang);
}

export function AboutSection() {
  const { lang, setLang } = useLang();

  return (
    <section
      id="quienes-somos"
      data-testid="about-section"
      className="scroll-mt-16 border-t border-line bg-paper"
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Reveal className="min-w-0 flex-1">
            <SectionHeading
              eyebrow={text(COPY.eyebrow, lang)}
              title={
                <>
                  {text(COPY.titleLead, lang)}
                  <em className="text-vermilion">{text(COPY.titleEm, lang)}</em>
                </>
              }
              description=""
            />
          </Reveal>
          <LangToggle lang={lang} onChange={setLang} className="shrink-0 self-start sm:self-auto" />
        </div>

        <div className="mt-12 grid items-start gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <Reveal delay={100}>
            <div className="space-y-6">
              {COPY.bio.map((para, i) => (
                <p key={i} className="text-base leading-relaxed text-graphite">
                  {text(para, lang)}
                </p>
              ))}
              <div className="mt-10 flex flex-wrap items-center gap-4">
                <Button asChild size="lg" variant="outline" className="font-semibold shadow-none">
                  <a href={LINKS.github} target="_blank" rel="noopener noreferrer" data-testid="about-github">
                    <Github className="size-4" aria-hidden="true" />
                    GitHub
                  </a>
                </Button>
                <Button asChild size="lg" variant="outline" className="font-semibold shadow-none">
                  <a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer" data-testid="about-linkedin">
                    <Linkedin className="size-4" aria-hidden="true" />
                    LinkedIn
                  </a>
                </Button>
              </div>
            </div>
          </Reveal>

          <Reveal delay={180}>
            <div className="rounded-xl border border-line bg-card p-8 shadow-sm">
              <blockquote className="relative">
                <span
                  className="absolute -left-4 -top-4 select-none font-serif text-6xl text-vermilion/10"
                  aria-hidden="true"
                >
                  “
                </span>
                <p className="relative z-10 font-serif text-xl italic leading-relaxed text-ink">
                  {text(COPY.quote, lang)}
                </p>
                <footer className="mt-4 font-mono text-[11px] uppercase tracking-wider text-graphite/60">
                  — Maximiliano Arango Acosta
                </footer>
              </blockquote>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
