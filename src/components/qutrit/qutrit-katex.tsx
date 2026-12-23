// Safe KaTeX helpers for the Qutrit Lab panels.
// KaTeX output is static HTML generated from trusted in-repo constants and
// engine-produced LaTeX (never from user-typed text): trust=false, strict=ignore,
// throwOnError=false. Prose is rendered as React text nodes, never as raw HTML.

import "katex/dist/katex.min.css";
import "./qutrit-panels.css";
import katex from "katex";
import type { ReactElement } from "react";

export interface MathSegment {
  readonly kind: "text" | "math";
  readonly value: string;
}

/** Render LaTeX to a static KaTeX HTML string. Never throws. */
export function renderQutritTex(tex: string, display = false): string {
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

/** Split prose on inline `$...$` LaTeX segments. An unmatched `$` stays plain text. */
export function splitMathSegments(text: string): MathSegment[] {
  const parts = text.split("$");
  const segments: MathSegment[] = [];
  const pairedEnd = parts.length % 2 === 1 ? parts.length : parts.length - 1;
  for (let i = 0; i < parts.length; i++) {
    const value = parts[i];
    if (i % 2 === 1 && i < pairedEnd) {
      if (value.length > 0) segments.push({ kind: "math", value });
    } else if (i % 2 === 1) {
      // Dangling opener: restore the literal dollar sign.
      segments.push({ kind: "text", value: "$" + value });
    } else if (value.length > 0) {
      segments.push({ kind: "text", value });
    }
  }
  return segments;
}

export function QutritTex({
  tex,
  display = false,
  className,
}: {
  tex: string;
  display?: boolean;
  className?: string;
}): ReactElement {
  const classes = [display ? "qutrit-katex-block" : "qutrit-katex-inline", className]
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .join(" ");
  const html = renderQutritTex(tex, display);
  if (html === "") {
    return <span className={classes}>{tex}</span>;
  }
  return (
    <span
      className={classes}
      data-qutrit-tex=""
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function QutritMathText({
  text,
  className,
}: {
  text: string;
  className?: string;
}): ReactElement {
  const segments = splitMathSegments(text);
  return (
    <span className={className}>
      {segments.map((segment, index) =>
        segment.kind === "math" ? (
          <QutritTex key={index} tex={segment.value} />
        ) : (
          <span key={index}>{segment.value}</span>
        ),
      )}
    </span>
  );
}
