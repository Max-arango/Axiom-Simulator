"use client";

import "katex/dist/katex.min.css";
import katex from "katex";
import type { ReactElement } from "react";

export function renderCalcTex(tex: string, display = false): string {
  try {
    return katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      strict: "ignore",
      trust: false,
      output: "htmlAndMathml",
    });
  } catch {
    return "";
  }
}

export function CalcTex({
  tex,
  display = false,
  className,
}: {
  tex: string;
  display?: boolean;
  className?: string;
}): ReactElement {
  const html = renderCalcTex(tex, display);
  const classes = [display ? "block max-w-full overflow-x-auto" : "inline-block max-w-full align-middle", className]
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .join(" ");
  if (html === "") {
    return <span className={classes}>{tex}</span>;
  }
  return <span className={classes} data-calc-tex="" dangerouslySetInnerHTML={{ __html: html }} />;
}
