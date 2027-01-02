"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, ArrowUpRight, Calculator, Copy, Share2, Trash2 } from "lucide-react";
import { ThemeToggle } from "@/components/auth/theme-toggle";
import { LangToggle } from "@/components/landing/lang-toggle";
import { useLang } from "@/components/landing/use-lang";
import {
  CALC_LIMITS,
  type CalcDomain,
  type CalcFailure,
  type CalcFunctionDef,
  type CalcResult,
  type CalcSuccess,
  type CalcTable,
  type Localized,
  type ProofVerdict,
} from "@/lib/calc/types";
import {
  CALC_EXAMPLES,
  decodeCalcHash,
  encodeCalcQuery,
  evaluateQuery,
} from "@/lib/calc";
import { addCalcHistory, clearCalcHistory, useCalcHistory } from "./calc-history";
import { CalcTex } from "./calc-katex";
import { CalcPlotRenderer } from "./calc-plot";
import { loadCalcDefinitions, setCalcDefinitions, useCalcDefinitions } from "./calc-definitions";
import { CALC_UI, calcText } from "./calc-i18n";
import { CALC_PROOF_EXAMPLES } from "./calc-proof-examples";

const PRIMARY_BUTTON =
  "focusable inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-vermilion-deep bg-vermilion-deep px-4 py-2 text-sm font-semibold text-cream shadow-xs transition hover:bg-vermilion-deep/90 disabled:opacity-50";
const SECONDARY_BUTTON =
  "focusable inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-line bg-card px-3.5 py-2 text-sm font-medium text-ink shadow-xs transition hover:border-vermilion/50 hover:text-vermilion-deep dark:hover:text-vermilion-200";
const DOMAIN_ORDER: readonly CalcDomain[] = ["arithmetic", "algebra", "ternary", "qutrit", "cpu", "proof", "trig", "functions", "calculus", "series", "conics", "geometry", "plot"];
const PROOF_BADGE: Record<ProofVerdict, string> = {
  proved: "border-teal/40 bg-teal-soft text-ink dark:border-teal/50",
  false:
    "border-destructive/40 bg-vermilion-soft text-vermilion-deep dark:border-destructive/50 dark:text-vermilion-200",
  unproved: "border-line bg-secondary text-ink",
};

/** Engines already prefix interpretations ("Interpreted as: ..."); the label is rendered separately. */
function stripInterpretationPrefix(text: string): string {
  return text.replace(/^\s*(?:interpreted as|interpretado como)\s*:?\s*/i, "");
}

const LATEX_FUNCTIONS = new Set([
  "sin", "cos", "tan", "cot", "sec", "csc",
  "arcsin", "arccos", "arctan",
  "sinh", "cosh", "tanh",
  "log", "ln", "exp", "lim",
]);

function readLatexCommand(input: string, index: number): { name: string; next: number } {
  const start = index + 1;
  if (start >= input.length) return { name: "\\", next: start };
  if (/[A-Za-z]/.test(input[start])) {
    let end = start;
    while (end < input.length && /[A-Za-z]/.test(input[end])) end++;
    return { name: input.slice(start, end), next: end };
  }
  return { name: input[start], next: start + 1 };
}

function readLatexGroup(input: string, index: number): { content: string; next: number } {
  let depth = 0;
  for (let i = index; i < input.length; i++) {
    if (input[i] === "{") depth++;
    else if (input[i] === "}") {
      depth--;
      if (depth === 0) return { content: input.slice(index + 1, i), next: i + 1 };
    }
  }
  return { content: input.slice(index + 1), next: input.length };
}

function readLatexArgument(input: string, index: number): { value: string; next: number } {
  let i = index;
  while (i < input.length && /\s/.test(input[i])) i++;
  if (i >= input.length) return { value: "", next: i };
  if (input[i] === "{") {
    const group = readLatexGroup(input, i);
    return { value: latexFormulaToPlain(group.content), next: group.next };
  }
  if (input[i] === "\\") {
    const command = readLatexCommand(input, i);
    const token = input.slice(i, command.next);
    return { value: latexFormulaToPlain(token), next: command.next };
  }
  return { value: input[i], next: i + 1 };
}

function latexFormulaToPlain(input: string): string {
  let out = "";
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === "\\") {
      const command = readLatexCommand(input, i);
      const name = command.name;
      i = command.next;
      if (name === "frac") {
        const numerator = readLatexArgument(input, i);
        const denominator = readLatexArgument(input, numerator.next);
        out += `${numerator.value}/${denominator.value}`;
        i = denominator.next;
      } else if (name === "sqrt") {
        const arg = readLatexArgument(input, i);
        out += `sqrt(${arg.value})`;
        i = arg.next;
      } else if (name === "mathbb") {
        const arg = readLatexArgument(input, i);
        out += arg.value === "Z" ? "ℤ" : arg.value;
        i = arg.next;
      } else if (name === "text" || name === "mathrm" || name === "operatorname") {
        const arg = readLatexArgument(input, i);
        out += arg.value;
        i = arg.next;
      } else if (
        name === "left" || name === "right" || name === "," || name === ";" ||
        name === ":" || name === "!" || name === " " || name === "quad" || name === "qquad" ||
        name === "cdot" || name === "times"
      ) {
        // delimiters, spacing and multiplication marks add no formula content
      } else if (name === "pi") out += "π";
      else if (name === "theta") out += "θ";
      else if (name === "infty") out += "∞";
      else if (name === "in") out += "∈";
      else if (LATEX_FUNCTIONS.has(name)) out += name;
      else out += `\\${name}`;
    } else if (ch === "{") {
      const group = readLatexGroup(input, i);
      out += latexFormulaToPlain(group.content);
      i = group.next;
    } else if (ch === "}") {
      i++;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

function normalizeFormula(text: string): string {
  return text
    .replace(/\u03c0/g, "pi")
    .replace(/\u03b8/g, "theta")
    .replace(/\u221e/g, "infinity")
    .replace(/\u2208/g, "in")
    .replace(/\u2124/g, "Z")
    .replace(/\u2212/g, "-")
    .replace(/\u00b7/g, "")
    .replace(/\u221a/g, "sqrt")
    .replace(/\s+/g, "")
    .replace(/[{}]/g, "")
    .replace(/\*/g, (match: string, offset: number, source: string) => {
      const prev = source[offset - 1] ?? "";
      const next = source[offset + 1] ?? "";
      return /\d/.test(prev) && /\d/.test(next) ? match : "";
    });
}

function isSameFormula(plain: string, latex: string): boolean {
  const left = normalizeFormula(plain);
  const right = normalizeFormula(latexFormulaToPlain(latex));
  return left.length > 0 && left === right;
}

function fallbackFailure(raw: string): CalcFailure {
  return {
    ok: false,
    query: raw,
    code: "unknown",
    error: CALC_UI.engineError,
    hint: CALC_UI.engineErrorHint,
  };
}

function ResultTable({ table, lang }: { table: CalcTable; lang: "en" | "es" }) {
  const rows = table.localizedRows
    ? table.localizedRows.map((row) => row.map((cell) => calcText(cell, lang)))
    : table.rows;
  return (
    <div
      className="mt-5 max-w-full overflow-x-auto rounded-lg border border-line"
      data-testid="calc-table"
      tabIndex={0}
      role="region"
      aria-label={table.caption ? calcText(table.caption, lang) : lang === "es" ? "Tabla de resultados" : "Results table"}
    >
      <table className="w-full border-collapse text-left text-sm">
        {table.caption ? (
          <caption className="border-b border-line bg-paper px-3 py-2 text-left text-xs text-graphite">
            {calcText(table.caption, lang)}
          </caption>
        ) : null}
        <thead className="bg-paper">
          <tr>
            {table.headers.map((header, index) => (
              <th
                key={index}
                scope="col"
                className="whitespace-nowrap border-b border-line px-3 py-2 font-mono text-xs font-semibold text-ink"
              >
                {calcText(header, lang)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-line/50 last:border-b-0">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="whitespace-nowrap px-3 py-1.5 font-mono text-xs text-ink">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface ResultViewProps {
  result: CalcResult;
  lang: "en" | "es";
  copied: "result" | "share" | null;
  fallbackText: string | null;
  onCopyResult: (result: CalcSuccess) => void;
  onShare: (result: CalcSuccess) => void;
  onRunQuery: (query: string) => void;
}

function ResultView({
  result,
  lang,
  copied,
  fallbackText,
  onCopyResult,
  onShare,
  onRunQuery,
}: ResultViewProps) {
  const t = (copy: Localized) => calcText(copy, lang);

  if (!result.ok) {
    return (
      <article
        role="alert"
        data-testid="calc-error"
        className="min-w-0 rounded-xl border border-destructive/40 bg-vermilion-soft p-5 shadow-xs sm:p-6"
      >
        <h2 className="mono-label text-vermilion-deep dark:text-vermilion-200">{t(CALC_UI.error)}</h2>
        <p
          className="mt-3 break-words text-base font-medium text-ink [overflow-wrap:anywhere]"
          data-testid="calc-error-message"
        >
          {t(result.error)}
        </p>
        {result.hint ? (
          <p
            className="mt-2 break-words text-sm text-ink [overflow-wrap:anywhere]"
            data-testid="calc-error-hint"
          >
            {t(result.hint)}
          </p>
        ) : null}
        {result.suggestions && result.suggestions.length > 0 ? (
          <div
            className="mt-3 flex flex-wrap items-center gap-2"
            data-testid="calc-suggestions"
            role="group"
            aria-label={t(CALC_UI.suggestions)}
          >
            {result.suggestions.map((suggestion, index) => (
              <button
                key={`${suggestion.query}-${index}`}
                type="button"
                onClick={() => onRunQuery(suggestion.query)}
                data-testid={`calc-suggestion-${index}`}
                className={SECONDARY_BUTTON}
              >
                {t(suggestion.label)}
              </button>
            ))}
          </div>
        ) : null}
      </article>
    );
  }

  const labName = result.lab ? t(CALC_UI.labs[result.lab.lab]) : null;
  const hasPods = result.pods !== undefined && result.pods.length > 0;

  return (
    <article
      data-testid="calc-result"
      className="min-w-0 rounded-xl border border-line bg-card p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="mono-label rounded-sm bg-secondary px-2 py-0.5 text-graphite">
          {t(CALC_UI.domains[result.domain])}
        </span>
      </div>

      {hasPods ? (
        <div className="mt-4 flex min-w-0 flex-col gap-3" data-testid="calc-pods">
          {result.pods?.map((pod, index) => (
            <section
              key={`${pod.id}-${index}`}
              data-testid={`calc-pod-${pod.id}`}
              className="min-w-0 rounded-lg border border-line/60 bg-paper px-4 py-3"
            >
              <h3 className="mono-label text-graphite">{t(pod.title)}</h3>
              {pod.text && !(pod.latex && isSameFormula(t(pod.text), pod.latex)) ? (
                <p className="mt-2 break-words text-base font-medium text-ink [overflow-wrap:anywhere]">
                  {t(pod.text)}
                </p>
              ) : null}
              {pod.latex ? (
                <div className="mt-2 max-w-full overflow-x-auto">
                  <CalcTex tex={pod.latex} display />
                </div>
              ) : null}
              {pod.mono && !(pod.latex && isSameFormula(pod.mono, pod.latex)) ? (
                <pre
                  tabIndex={0}
                  role="region"
                  aria-label={t(pod.title)}
                  className="mt-2 max-w-full overflow-x-auto whitespace-pre rounded-md border border-line/60 bg-card p-3 font-mono text-xs text-ink"
                >
                  {pod.mono}
                </pre>
              ) : null}
              {pod.table ? <ResultTable table={pod.table} lang={lang} /> : null}
              {pod.plot ? (
                <div className="mt-3 min-w-0">
                  <CalcPlotRenderer data={pod.plot} lang={lang} />
                </div>
              ) : null}
            </section>
          ))}
        </div>
      ) : (
        <>
          <p className="mt-4 text-sm text-graphite" data-testid="calc-interpretation">
            <span className="mono-label mr-2 text-vermilion-deep dark:text-vermilion-200">
              {t(CALC_UI.interpretedAs)}
            </span>
            <span className="break-words text-ink [overflow-wrap:anywhere]">
              {stripInterpretationPrefix(t(result.interpretation))}
            </span>
          </p>

          <div className="mt-4 rounded-lg border border-line/60 bg-paper px-4 py-4">
            {result.latex ? (
              <div
                className="mb-2"
                data-testid={isSameFormula(t(result.result), result.latex) ? "calc-answer" : undefined}
              >
                <CalcTex tex={result.latex} display />
              </div>
            ) : null}
            {result.latex && isSameFormula(t(result.result), result.latex) ? null : (
              <p
                className="break-words font-display text-2xl leading-snug text-ink [overflow-wrap:anywhere] sm:text-3xl"
                data-testid="calc-answer"
              >
                {t(result.result)}
              </p>
            )}
          </div>
        </>
      )}

      {result.alternatives && result.alternatives.length > 0 ? (
        <div
          className="mt-4 flex flex-wrap items-center gap-2"
          data-testid="calc-alternatives"
          role="group"
          aria-label={t(CALC_UI.alternatives)}
        >
          {result.alternatives.map((alternative, index) => (
            <button
              key={`${alternative.query}-${index}`}
              type="button"
              onClick={() => onRunQuery(alternative.query)}
              data-testid={`calc-alternative-${index}`}
              className={SECONDARY_BUTTON}
            >
              <span className="mono-label text-graphite">{t(CALC_UI.assuming)}</span>
              <span className="text-graphite" aria-hidden="true">
                ·
              </span>
              <span>{t(alternative.label)}</span>
            </button>
          ))}
        </div>
      ) : null}

      {result.proof ? (
        <div className="mt-4 rounded-lg border border-line/60 bg-paper px-4 py-3" data-testid="calc-proof">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="calc-proof-verdict"
              data-verdict={result.proof.verdict}
              className={`mono-label inline-flex items-center rounded-full border px-2.5 py-1 ${PROOF_BADGE[result.proof.verdict]}`}
            >
              {t(CALC_UI.proofVerdicts[result.proof.verdict])}
            </span>
            <span className="text-sm text-graphite" data-testid="calc-proof-method">
              <span className="mono-label mr-2 text-graphite">{t(CALC_UI.method)}</span>
              {" "}
              {t(result.proof.method)}
            </span>
          </div>
          {result.proof.counterexample ? (
            <p
              className="mt-2 break-words text-sm text-ink [overflow-wrap:anywhere]"
              data-testid="calc-proof-counterexample"
            >
              <span className="mono-label mr-2 text-vermilion-deep dark:text-vermilion-200">
                {t(CALC_UI.counterexample)}
              </span>
              {t(result.proof.counterexample)}
            </p>
          ) : null}
        </div>
      ) : null}

      {!hasPods && result.table ? <ResultTable table={result.table} lang={lang} /> : null}

      {result.steps.length > 0 ? (
        <details
          key={result.query}
          open
          className="mt-5 rounded-lg border border-line bg-paper/60"
          data-testid="calc-steps"
        >
          <summary className="focusable cursor-pointer list-inside px-3 py-2.5 text-sm font-medium text-ink">
            <span>{t(CALC_UI.steps)}</span>{" "}
            <span className="font-mono text-xs text-graphite">({result.steps.length})</span>
          </summary>
          <ol className="flex flex-col gap-3 border-t border-line/60 px-4 py-3 pl-8 text-sm">
            {result.steps.map((step, index) => (
              <li key={index} className="min-w-0">
                <p className="break-words font-medium text-ink [overflow-wrap:anywhere]">
                  {t(step.title)}
                </p>
                {step.detail && !(step.latex && isSameFormula(t(step.detail), step.latex)) ? (
                  <p className="mt-1 break-words text-graphite [overflow-wrap:anywhere]">
                    {t(step.detail)}
                  </p>
                ) : null}
                {step.latex ? (
                  <div className="mt-2">
                    <CalcTex tex={step.latex} display />
                  </div>
                ) : null}
                {step.mono && !(step.latex && isSameFormula(step.mono, step.latex)) ? (
                  <pre
                    tabIndex={0}
                    role="region"
                    aria-label={t(step.title)}
                    className="mt-2 max-w-full overflow-x-auto whitespace-pre rounded-md border border-line/60 bg-card p-3 font-mono text-xs text-ink"
                  >
                    {step.mono}
                  </pre>
                ) : null}
              </li>
            ))}
          </ol>
        </details>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onCopyResult(result)}
          className={SECONDARY_BUTTON}
          data-testid="calc-copy-result"
        >
          <Copy className="size-4" aria-hidden="true" />
          <span>{t(CALC_UI.copyResult)}</span>
        </button>
        <button
          type="button"
          onClick={() => onShare(result)}
          className={SECONDARY_BUTTON}
          data-testid="calc-share"
        >
          <Share2 className="size-4" aria-hidden="true" />
          <span>{t(CALC_UI.share)}</span>
        </button>
        {result.lab && labName ? (
          <Link
            href={result.lab.href}
            data-testid="calc-lab-link"
            className="focusable inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-vermilion/40 bg-vermilion-soft px-3.5 py-2 text-sm font-semibold text-vermilion-deep transition hover:border-vermilion dark:text-vermilion-200"
          >
            <span>{t(CALC_UI.openInLab)}</span>
            <span aria-hidden="true">·</span>
            <span>{labName}</span>
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null}
        <span className="text-xs font-medium text-teal dark:text-[#6cc0ad]" aria-live="polite">
          {copied === "result" ? t(CALC_UI.copied) : copied === "share" ? t(CALC_UI.linkCopied) : ""}
        </span>
      </div>

      {fallbackText !== null ? (
        <label className="mt-3 block">
          <span className="mono-label text-graphite">{t(CALC_UI.copyManually)}</span>
          <input
            readOnly
            value={fallbackText}
            aria-label={t(CALC_UI.copyManually)}
            data-testid="calc-copy-fallback"
            onFocus={(event) => event.currentTarget.select()}
            className="focusable mt-1 w-full rounded-md border border-line bg-paper px-3 py-2 font-mono text-xs text-ink"
          />
        </label>
      ) : null}
    </article>
  );
}

export function CalcApp() {
  const { lang, setLang } = useLang();
  const [input, setInput] = useState("");
  const [result, setResult] = useState<CalcResult | null>(null);
  const history = useCalcHistory();
  const definitions = useCalcDefinitions();
  const definitionsRef = useRef<readonly CalcFunctionDef[]>(definitions);
  const [fallbackText, setFallbackText] = useState<string | null>(null);
  const [copied, setCopied] = useState<"result" | "share" | null>(null);

  useEffect(() => {
    definitionsRef.current = definitions;
  }, [definitions]);

  useEffect(() => {
    const root = document.documentElement;
    const previous = root.lang;
    root.lang = lang;
    return () => {
      if (root.lang === lang) root.lang = previous;
    };
  }, [lang]);

  const compute = useCallback((raw: string) => {
    let next: CalcResult;
    const currentDefinitions =
      definitionsRef.current.length > 0 ? definitionsRef.current : loadCalcDefinitions();
    try {
      next =
        currentDefinitions.length > 0
          ? evaluateQuery(raw, { definitions: currentDefinitions })
          : evaluateQuery(raw);
    } catch {
      next = fallbackFailure(raw);
    }
    if (next.ok && next.definitionsChanged) {
      const nextDefinitions = next.definitions ?? [];
      definitionsRef.current = nextDefinitions;
      setCalcDefinitions(nextDefinitions);
    }
    setInput(raw);
    setResult(next);
    setFallbackText(null);
    setCopied(null);

    const query = raw.trim().length > 0 ? raw : "";
    // Over-limit input is rejected by the engine: do not persist it to history or the URL,
    // otherwise a reload would restore a truncated query with a different result.
    if (query.length > 0 && query.length <= CALC_LIMITS.maxInputChars) {
      addCalcHistory(query);
      if (typeof window !== "undefined") {
        try {
          const hash = encodeCalcQuery(query);
          if (hash && window.location.hash !== hash) {
            // Push so browser Back/Forward move between calculations.
            window.history.pushState(null, "", hash);
          } else if (!hash && window.location.hash) {
            window.history.replaceState(null, "", window.location.pathname);
          }
        } catch {
          // History API unavailable: keep the calculation in memory.
        }
      }
    }
  }, []);

  const dropHash = () => {
    if (typeof window === "undefined" || !window.location.hash) return;
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch {
      // History API unavailable: nothing to clean.
    }
  };

  useEffect(() => {
    const applyHash = () => {
      const query = decodeCalcHash(window.location.hash);
      if (query !== null) compute(query);
    };
    const applyPop = () => {
      const query = decodeCalcHash(window.location.hash);
      if (query !== null) {
        compute(query);
        return;
      }
      setInput("");
      setResult(null);
      setFallbackText(null);
      setCopied(null);
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    window.addEventListener("popstate", applyPop);
    return () => {
      window.removeEventListener("hashchange", applyHash);
      window.removeEventListener("popstate", applyPop);
    };
  }, [compute]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    compute(input);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    compute(input);
  };

  const handleClear = () => {
    setInput("");
    setResult(null);
    setFallbackText(null);
    setCopied(null);
    dropHash();
  };

  const handleClearHistory = () => {
    clearCalcHistory();
    dropHash();
  };

  const shareUrlFor = (query: string): string => {
    const origin =
      typeof window !== "undefined" && window.location.origin && window.location.origin !== "null"
        ? window.location.origin
        : "https://axiom-simulator.vercel.app";
    return `${origin}/calc${encodeCalcQuery(query)}`;
  };

  const copyToClipboard = async (text: string, kind: "result" | "share") => {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      try {
        await navigator.clipboard.writeText(text);
        setFallbackText(null);
        setCopied(kind);
        return;
      } catch {
        // Clipboard permission denied or unavailable: show the fallback input.
      }
    }
    setCopied(null);
    setFallbackText(text);
  };

  const handleCopyResult = (success: CalcSuccess) => {
    void copyToClipboard(success.copyText, "result");
  };

  const handleShare = (success: CalcSuccess) => {
    void copyToClipboard(shareUrlFor(success.query), "share");
  };

  const t = (copy: Localized) => calcText(copy, lang);
  const exampleGroups = DOMAIN_ORDER.map((domain) => {
    if (domain === "proof") {
      return {
        domain,
        label: CALC_UI.proofsExamples,
        items: CALC_PROOF_EXAMPLES.map((example, index) => ({
          ...example,
          index: CALC_EXAMPLES.length + index,
        })),
      };
    }
    return {
      domain,
      label: CALC_UI.domains[domain],
      items: CALC_EXAMPLES.map((example, index) => ({ ...example, index })).filter(
        (example) => example.domain === domain,
      ),
    };
  }).filter((group) => group.items.length > 0);

  return (
    <div data-testid="calc-root" lang={lang} className="min-h-screen bg-paper text-ink">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="flex flex-col gap-3 border-b border-line pb-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex size-8 items-center justify-center rounded-lg border border-vermilion/25 bg-vermilion-soft text-vermilion-deep dark:text-vermilion-200">
                  <Calculator className="size-4" aria-hidden="true" />
                </span>
                <h1 className="font-display text-2xl font-medium tracking-tight text-ink sm:text-3xl">
                  {t(CALC_UI.title)}
                </h1>
                <span className="rounded-full border border-line bg-muted px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-graphite">
                  {t(CALC_UI.eyebrow)}
                </span>
              </div>
              <p className="max-w-2xl text-sm text-graphite">{t(CALC_UI.intro)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <LangToggle lang={lang} onChange={setLang} />
              <ThemeToggle />
              <Link
                href="/simulator"
                className="focusable inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-card px-3.5 py-2 font-mono text-xs text-graphite shadow-xs transition hover:border-vermilion/50 hover:text-ink sm:min-h-0"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                {t(CALC_UI.backToSimulator)}
              </Link>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
            <form
              onSubmit={handleSubmit}
              className="min-w-0 rounded-xl border border-line bg-card p-4 shadow-xs sm:p-5"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="calc-input" className="mono-label text-graphite">
                    {t(CALC_UI.expression)}
                  </label>
                  <span
                    className={`font-mono text-[11px] ${
                      input.length > CALC_LIMITS.maxInputChars
                        ? "text-vermilion-deep dark:text-vermilion-200"
                        : "text-graphite"
                    }`}
                  >
                    {input.length}/{CALC_LIMITS.maxInputChars}
                  </span>
                </div>
                <textarea
                  id="calc-input"
                  data-testid="calc-input"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={t(CALC_UI.placeholder)}
                  aria-describedby="calc-input-hint"
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  rows={3}
                  className="focusable block min-h-[108px] w-full resize-y rounded-lg border border-line bg-paper px-3 py-2.5 font-mono text-sm leading-relaxed text-ink placeholder:text-graphite"
                />
                <p id="calc-input-hint" className="text-xs text-graphite">
                  {t(CALC_UI.inputHint)}
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="submit" className={PRIMARY_BUTTON} data-testid="calc-submit">
                  <span>{t(CALC_UI.calculate)}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className={SECONDARY_BUTTON}
                  data-testid="calc-clear"
                >
                  <span>{t(CALC_UI.clear)}</span>
                </button>
              </div>
            </form>

            <section
              aria-labelledby="calc-examples-heading"
              className="min-w-0 rounded-xl border border-line bg-card p-4 shadow-xs sm:p-5"
              data-testid="calc-examples"
            >
              <h2 id="calc-examples-heading" className="mono-label text-graphite">
                {t(CALC_UI.examples)}
              </h2>
              <div className="mt-3 flex flex-col gap-3">
                {exampleGroups.map((group) => (
                  <div key={group.domain} data-testid={`calc-examples-${group.domain}`}>
                    <h3 className="mono-label text-vermilion-deep dark:text-vermilion-200">
                      {t(group.label)}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {group.items.map((example) => (
                        <button
                          key={example.index}
                          type="button"
                          onClick={() => compute(example.query)}
                          data-testid={`calc-example-${example.index}`}
                          data-domain={group.domain}
                          title={example.query}
                          className="focusable max-w-full rounded-full border border-line bg-paper px-3 py-1.5 text-left font-mono text-xs text-ink transition hover:border-vermilion/50 hover:bg-secondary"
                        >
                          {t(example.label)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section
              aria-labelledby="calc-history-heading"
              className="min-w-0 rounded-xl border border-line bg-card p-4 shadow-xs sm:p-5"
              data-testid="calc-history"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="calc-history-heading" className="mono-label text-graphite">
                  {t(CALC_UI.history)}
                </h2>
                <button
                  type="button"
                  onClick={handleClearHistory}
                  disabled={history.length === 0}
                  data-testid="calc-history-clear"
                  className="focusable inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-line bg-paper px-2.5 py-1 text-xs font-medium text-graphite transition hover:border-vermilion/50 hover:text-ink disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  <span>{t(CALC_UI.clearHistory)}</span>
                </button>
              </div>
              {history.length === 0 ? (
                <p className="mt-3 text-sm text-graphite" data-testid="calc-history-empty">
                  {t(CALC_UI.historyEmpty)}
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-1.5">
                  {history.map((item) => (
                    <li key={item} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => compute(item)}
                        data-testid="calc-history-item"
                        className="focusable block w-full break-words rounded-md border border-transparent px-2.5 py-2 text-left font-mono text-xs text-ink transition [overflow-wrap:anywhere] hover:border-line hover:bg-paper"
                      >
                        {item}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="calc-definitions-heading"
              className="min-w-0 rounded-xl border border-line bg-card p-4 shadow-xs sm:p-5"
              data-testid="calc-definitions"
            >
              <h2 id="calc-definitions-heading" className="mono-label text-graphite">
                {t(CALC_UI.definitions)}
              </h2>
              {definitions.length === 0 ? (
                <p className="mt-3 text-sm text-graphite" data-testid="calc-definitions-empty">
                  {t(CALC_UI.definitionsEmpty)}
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {definitions.map((definition) => {
                    const expression = `${definition.name}(${definition.params.join(", ")}) = ${definition.body}`;
                    return (
                      <li
                        key={definition.name}
                        data-testid={`calc-definition-${definition.name}`}
                        className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-paper px-2.5 py-2"
                      >
                        <code className="min-w-0 break-words font-mono text-xs text-ink [overflow-wrap:anywhere]">
                          {expression}
                        </code>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInput(expression)}
                            data-testid={`calc-definition-edit-${definition.name}`}
                            className="focusable inline-flex min-h-[32px] items-center rounded-md border border-line bg-card px-2.5 py-1 text-xs font-medium text-ink transition hover:border-vermilion/50"
                          >
                            {t(CALC_UI.edit)}
                          </button>
                          <button
                            type="button"
                            onClick={() => compute(`delete ${definition.name}`)}
                            data-testid={`calc-definition-delete-${definition.name}`}
                            className="focusable inline-flex min-h-[32px] items-center rounded-md border border-line bg-card px-2.5 py-1 text-xs font-medium text-ink transition hover:border-vermilion/50"
                          >
                            {t(CALC_UI.delete)}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <section
            aria-label={t(CALC_UI.resultsRegion)}
            aria-live="polite"
            aria-atomic="true"
            className="min-w-0 lg:col-span-7"
          >
            {result ? (
              <ResultView
                result={result}
                lang={lang}
                copied={copied}
                fallbackText={fallbackText}
                onCopyResult={handleCopyResult}
                onShare={handleShare}
                onRunQuery={compute}
              />
            ) : (
              <div
                className="rounded-xl border border-dashed border-line bg-card/60 p-6 text-sm text-graphite"
                data-testid="calc-empty-result"
              >
                {t(CALC_UI.emptyResult)}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
