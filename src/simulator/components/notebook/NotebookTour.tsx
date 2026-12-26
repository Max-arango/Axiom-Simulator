import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { NotebookStrings } from "./notebookI18n.ts";

export interface TourStepDef {
  /** data-tour value of the element to highlight; falls back to centered card. */
  target: string;
  /** Optional fallback target when the primary one is absent (e.g. empty notebook). */
  fallback?: string;
  onTry?: () => void;
}

interface Rect { top: number; left: number; width: number; height: number }

interface NotebookTourProps {
  steps: TourStepDef[];
  t: NotebookStrings;
  onClose: () => void;
}

const PAD = 6;
const MARGIN = 8;
const CARD_WIDTH = 340;

function findTarget(step: TourStepDef): HTMLElement | null {
  const primary = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
  if (primary) return primary;
  if (step.fallback) return document.querySelector<HTMLElement>(`[data-tour="${step.fallback}"]`);
  return null;
}

/** Interactive guided tour: spotlights real controls step by step. */
export function NotebookTour({ steps, t, onClose }: NotebookTourProps) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const total = steps.length;
  const step = steps[index];
  const text = t.tour.steps[index];

  const measure = useCallback(() => {
    const el = findTarget(step);
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, [step]);

  useLayoutEffect(() => {
    const el = findTarget(step);
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
    // Measure after layout settles (next frame), keeping setState out of the effect body.
    const frame = window.requestAnimationFrame(measure);
    const onChange = () => measure();
    window.addEventListener("resize", onChange);
    window.addEventListener("scroll", onChange, true);
    const timer = window.setTimeout(measure, 250);
    return () => {
      window.removeEventListener("resize", onChange);
      window.removeEventListener("scroll", onChange, true);
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
    };
  }, [step, measure]);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    if (!rect) {
      setCardPos({ top: Math.max(MARGIN, (vh - ch) / 2), left: Math.max(MARGIN, (vw - cw) / 2) });
      return;
    }
    const narrow = vw < 640;
    let top: number;
    let left: number;
    if (narrow) {
      // Dock to the edge farthest from the highlighted element.
      const targetCenter = rect.top + rect.height / 2;
      top = targetCenter > vh / 2 ? MARGIN : vh - ch - MARGIN;
      left = (vw - cw) / 2;
    } else {
      const below = rect.top + rect.height + MARGIN;
      const above = rect.top - ch - MARGIN;
      if (below + ch <= vh - MARGIN) top = below;
      else if (above >= MARGIN) top = above;
      else top = Math.max(MARGIN, vh - ch - MARGIN);
      left = rect.left;
      // If the card would cover a tall target, place it to the side when possible.
      if (rect.height > vh * 0.5 && rect.left + rect.width + MARGIN + cw <= vw - MARGIN) {
        left = rect.left + rect.width + MARGIN;
        top = Math.max(MARGIN, Math.min(rect.top, vh - ch - MARGIN));
      }
    }
    left = Math.max(MARGIN, Math.min(left, vw - cw - MARGIN));
    top = Math.max(MARGIN, Math.min(top, vh - ch - MARGIN));
    setCardPos({ top, left });
  }, [rect, index, t]);

  const next = useCallback(() => {
    if (index >= total - 1) onClose();
    else setIndex(index + 1);
  }, [index, total, onClose]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); onClose(); }
      else if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, back, onClose]);

  const isLast = index === total - 1;
  const tryIt = step.onTry;

  return (
    <div data-testid="notebook-tour" role="dialog" aria-modal="false" aria-label={t.tour.label}>
      {rect ? (
        <div
          className="nb-tour-spot"
          data-testid="notebook-tour-spotlight"
          style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
        />
      ) : (
        <div className="nb-tour-spot" style={{ top: "50%", left: "50%", width: 0, height: 0 }} />
      )}
      <div
        ref={cardRef}
        className="nb-tour-card p-4"
        data-testid="notebook-tour-card"
        style={{
          width: `min(${CARD_WIDTH}px, calc(100vw - ${MARGIN * 2}px))`,
          top: cardPos?.top ?? -9999,
          left: cardPos?.left ?? -9999,
          visibility: cardPos ? "visible" : "hidden",
        }}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="nb-chip nb-chip-accent" data-testid="notebook-tour-progress">{t.tour.stepOf(index + 1, total)}</span>
          <button type="button" className="nb-btn" onClick={onClose} data-testid="notebook-tour-skip">{t.tour.skip}</button>
        </div>
        <div className="nb-progress mb-3" aria-hidden="true">
          <span style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>
        <h2 className="mb-1 text-base font-semibold" style={{ fontFamily: "var(--font-display, inherit)" }}>{text.title}</h2>
        <p className="nb-muted text-sm leading-relaxed">{text.body}</p>
        {tryIt && text.tryIt && (
          <button
            type="button"
            className="nb-btn nb-btn-accent mt-3"
            data-testid="notebook-tour-try"
            onClick={() => { tryIt(); window.setTimeout(measure, 50); }}
          >
            ✦ {text.tryIt}
          </button>
        )}
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" className="nb-btn nb-btn-outline" onClick={back} disabled={index === 0} data-testid="notebook-tour-back">
            ← {t.tour.back}
          </button>
          <button type="button" ref={nextRef} className="nb-btn nb-btn-primary" onClick={next} data-testid="notebook-tour-next">
            {isLast ? t.tour.done : `${t.tour.next} →`}
          </button>
        </div>
      </div>
    </div>
  );
}
