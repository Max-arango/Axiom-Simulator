"use client";

import { useMemo, useState } from "react";
import {
  CHANGELOG_CATEGORIES,
  CHANGELOG_RELEASES,
  CHANGELOG_UI,
  changelogCommitUrl,
  changelogText,
  filterChangelog,
  type ChangelogCategory,
} from "@/data/changelog";
import { LangToggle } from "@/components/landing/lang-toggle";
import { useLang } from "@/components/landing/use-lang";
import { cn } from "@/lib/utils";

const BADGE_CLASS: Record<ChangelogCategory, string> = {
  added: "bg-vermilion-soft text-vermilion-deep",
  fixed: "bg-amber/15 text-amber",
  verified: "bg-teal-soft text-teal",
};

export function ChangelogBrowser() {
  const { lang, setLang } = useLang();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ChangelogCategory | "all">("all");

  const releases = useMemo(
    () => filterChangelog(CHANGELOG_RELEASES, { query, category }),
    [query, category],
  );

  const t = (copy: { en: string; es: string }) => changelogText(copy, lang);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="mono-label flex items-center gap-2.5 text-graphite">
            <span aria-hidden="true" className="inline-block size-[7px] bg-vermilion" />
            {t(CHANGELOG_UI.eyebrow)}
          </p>
          <h1 className="mt-4 font-display text-4xl tracking-tight text-ink sm:text-5xl">
            {t(CHANGELOG_UI.title)}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-graphite sm:text-lg">{t(CHANGELOG_UI.intro)}</p>
        </div>
        <LangToggle lang={lang} onChange={setLang} className="shrink-0 self-start sm:self-auto" />
      </div>

      <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="block min-w-0 flex-1">
          <span className="sr-only">{t(CHANGELOG_UI.searchLabel)}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t(CHANGELOG_UI.searchPlaceholder)}
            data-testid="changelog-search"
            className="focusable h-10 w-full max-w-md rounded-md border border-line bg-card px-3 text-sm text-ink outline-none placeholder:text-graphite/70"
          />
        </label>
        <div role="group" aria-label={t(CHANGELOG_UI.filtersLabel)} className="flex flex-wrap gap-2">
          <FilterButton
            selected={category === "all"}
            testId="changelog-filter-all"
            label={t(CHANGELOG_UI.categories.all)}
            onClick={() => setCategory("all")}
          />
          {CHANGELOG_CATEGORIES.map((id) => (
            <FilterButton
              key={id}
              selected={category === id}
              testId={`changelog-filter-${id}`}
              label={t(CHANGELOG_UI.categories[id])}
              onClick={() => setCategory(id)}
            />
          ))}
        </div>
      </div>

      {releases.length === 0 ? (
        <p className="mt-12 text-sm text-graphite" data-testid="changelog-empty">
          {t(CHANGELOG_UI.empty)}
        </p>
      ) : (
        <ol className="mt-10 space-y-6">
          {releases.map((release) => (
            <li key={release.id}>
              <article
                data-testid="changelog-release"
                data-commit={release.commit}
                className="rounded-lg border border-line bg-card p-6 shadow-xs sm:p-8"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between">
                  <h2 className="font-display text-2xl tracking-tight text-ink sm:text-3xl">
                    {t(release.title)}
                  </h2>
                  <p className="font-mono text-[11px] tabular-nums text-graphite">
                    {t(CHANGELOG_UI.packageLabel)} {release.packageVersion} · {release.date} · {release.commit}
                  </p>
                </div>
                <p className="mt-4 max-w-3xl text-sm leading-relaxed text-graphite sm:text-base">
                  {t(release.summary)}
                </p>
                <a
                  href={changelogCommitUrl(release.commitFull)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="focusable mt-3 inline-flex rounded-sm text-sm font-medium text-vermilion underline decoration-vermilion/40 underline-offset-4 hover:decoration-vermilion"
                >
                  {t(CHANGELOG_UI.viewCommit)}
                </a>
                <ul className="mt-6 space-y-5 border-t border-line pt-6">
                  {release.items.map((item) => (
                    <li key={item.id} data-testid="changelog-item" data-category={item.category}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                            BADGE_CLASS[item.category],
                          )}
                        >
                          {t(CHANGELOG_UI.categories[item.category])}
                        </span>
                        <h3 className="text-[15px] font-semibold tracking-tight text-ink">{t(item.title)}</h3>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-graphite">{t(item.detail)}</p>
                    </li>
                  ))}
                </ul>
              </article>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function FilterButton({
  selected,
  label,
  testId,
  onClick,
}: {
  selected: boolean;
  label: string;
  testId: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "focusable rounded-md border px-3 py-1.5 text-sm font-medium transition-colors",
        selected
          ? "border-ink bg-ink text-paper"
          : "border-line bg-card text-graphite hover:border-ink/30 hover:text-ink",
      )}
    >
      {label}
    </button>
  );
}
