"use client";

import { useCpuLang } from "./cpu-prefs";
import { cpuText } from "./cpu-i18n";

import {
  memo,
  useState,
  useMemo,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type UIEvent,
} from "react";
import { CpuState, formatTrits9, decodeInstruction, disassembleInstruction } from "@/lib/cpu";
import { Database } from "lucide-react";

interface RamInspectorProps {
  state: CpuState;
  lastWrittenAddr?: number | number[] | null;
  writtenAddr?: number | number[] | null;
  lastWrittenAddress?: number | number[] | null;
  writtenAddress?: number | number[] | null;
  lastWritten?: number | number[] | null;
  written?: number | number[] | null;
}

/** Fixed row pitch in px (previous natural row height was ~29.5px including the divider). */
export const RAM_ROW_HEIGHT = 30;
/** Extra rows rendered above and below the viewport so fast scrolling never shows blank gaps. */
const OVERSCAN = 8;
/** Viewport height assumed during SSR and the hydration render, so both produce identical markup. */
const SSR_VIEWPORT_HEIGHT = 420;
const RAM_SIZE = 729;

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;


const RamTritDisplay = memo(function RamTritDisplay({ value }: { value: number }) {
  const s = formatTrits9(value, "-0+");
  return (
    <div className="flex items-center gap-1 font-mono tabular-nums text-[9px]" title={s} aria-label={"Trits: " + s}>
      {[0, 3, 6].map((offset) => (
        <span key={offset} className="inline-flex items-center gap-0.5">
          {[0, 1, 2].map((j) => {
            const t = s[offset + j];
            if (t === "-") {
              return (
                <span key={j} className="text-vermilion bg-vermilion-soft/80 rounded-[3px] px-[2px] font-semibold">
                  -
                </span>
              );
            }
            if (t === "+") {
              return (
                <span key={j} className="text-teal bg-teal-soft/80 rounded-[3px] px-[2px] font-semibold">
                  +
                </span>
              );
            }
            return (
              <span key={j} className="text-graphite/60 px-[1px]">
                0
              </span>
            );
          })}
        </span>
      ))}
    </div>
  );
});

interface RamRowProps {
  addr: number;
  val: number;
  disassembly: string;
  isPc: boolean;
  isSp: boolean;
  isWritten: boolean;
  isTarget: boolean;
  top: number;
  rowIndex: number;
}

const RamRow = memo(function RamRow({
  addr,
  val,
  disassembly,
  isPc,
  isSp,
  isWritten,
  isTarget,
  top,
  rowIndex,
}: RamRowProps) {
  const style: CSSProperties = {
    position: "absolute",
    top,
    left: 0,
    right: 0,
    height: RAM_ROW_HEIGHT,
  };
  return (
    <div
      role="row"
      id={"ram-row-" + addr}
      data-testid={"ram-row-" + addr}
      data-ram-addr={addr}
      data-jump-target={isTarget ? "true" : undefined}
      aria-rowindex={rowIndex + 2}
      tabIndex={-1}
      style={style}
      className={"grid grid-cols-[4.5rem_3rem_6.5rem_minmax(0,1fr)] items-center border-b sm:grid-cols-[6rem_4rem_7rem_minmax(0,1fr)] border-line/30 outline-none transition-colors hover:bg-muted/50 " +
        (isPc
          ? "bg-vermilion-soft/40 border-l-2 border-l-vermilion"
          : isSp
          ? "bg-amber/20 border-l-2 border-l-amber"
          : isWritten
          ? "bg-teal-soft/30 border-l-2 border-l-teal"
          : "") +
        (isTarget ? " ring-2 ring-inset ring-vermilion/70" : "")}
    >
      <div role="cell" className="pl-2 text-left whitespace-nowrap">
        <span
          className={"text-[10px] " +
            (isPc
              ? "text-vermilion font-bold"
              : isSp
              ? "text-amber font-bold"
              : isWritten
              ? "text-teal font-bold"
              : "text-graphite/70")}
        >
          {addr}
        </span>
        {isPc && (
          <span className="ml-1.5 rounded bg-vermilion-soft px-1 py-0.5 text-[8px] font-bold text-vermilion border border-vermilion/30">
            PC
          </span>
        )}
        {isSp && (
          <span className="ml-1.5 rounded bg-amber/20 px-1 py-0.5 text-[8px] font-bold text-amber border border-amber/30">
            SP
          </span>
        )}
        {isWritten && (
          <span
            className="ml-1.5 inline-flex items-center justify-center size-3.5 rounded-full bg-teal text-cream text-[8px] font-bold"
            title="Written by last instruction"
          >
            W
          </span>
        )}
      </div>
      <div
        role="cell"
        className={"text-right pr-4 text-[10px] font-medium " + (val !== 0 ? "text-ink font-bold" : "text-graphite/40")}
      >
        {val}
      </div>
      <div role="cell">
        <RamTritDisplay value={val} />
      </div>
      <div role="cell" className="text-[10px] truncate">
        <span className={val !== 0 ? "text-ink/90 font-medium" : "text-graphite/30"}>{disassembly}</span>
      </div>
    </div>
  );
});

export function RamInspector({
  state,
  lastWrittenAddr,
  writtenAddr,
  lastWrittenAddress,
  writtenAddress,
  lastWritten,
  written,
}: RamInspectorProps) {
  const lang = useCpuLang();
  const t = cpuText(lang);
  const [filterNonZero, setFilterNonZero] = useState(false);
  const [jumpAddr, setJumpAddr] = useState("");
  const [targetAddr, setTargetAddr] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(SSR_VIEWPORT_HEIGHT);
  const pendingFocus = useRef<number | null>(null);
  const animFrame = useRef<number | null>(null);

  const writtenTarget = lastWrittenAddr ?? writtenAddr ?? lastWrittenAddress ?? writtenAddress ?? lastWritten ?? written;

  const visibleRows = useMemo(() => {
    const rows: number[] = [];
    for (let i = 0; i < RAM_SIZE; i++) {
      if (filterNonZero && state.ram[i] === 0 && state.pc !== i && state.sp !== i) continue;
      rows.push(i);
    }
    return rows;
  }, [state.ram, state.pc, state.sp, filterNonZero]);

  const indexOfAddr = useMemo(() => {
    const map = new Map<number, number>();
    visibleRows.forEach((addr, idx) => map.set(addr, idx));
    return map;
  }, [visibleRows]);

  const rowCount = visibleRows.length;
  const totalHeight = rowCount * RAM_ROW_HEIGHT;

  // Measure the real viewport after mount and whenever it resizes.
  useIsomorphicLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.clientHeight;
      if (h > 0) setViewportHeight((prev) => (prev === h ? prev : h));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (animFrame.current !== null) cancelAnimationFrame(animFrame.current);
    };
  }, []);

  const handleScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    setScrollTop((prev) => (prev === top ? prev : top));
  }, []);

  const scrollToAddr = useCallback(
    (addr: number) => {
      const el = scrollRef.current;
      const idx = indexOfAddr.get(addr);
      if (!el || idx === undefined) return;
      const viewH = el.clientHeight || viewportHeight;
      const maxTop = Math.max(0, rowCount * RAM_ROW_HEIGHT - viewH);
      const desired = idx * RAM_ROW_HEIGHT - (viewH - RAM_ROW_HEIGHT) / 2;
      const top = Math.min(maxTop, Math.max(0, desired));
      const reduceMotion =
        typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (animFrame.current !== null) {
        cancelAnimationFrame(animFrame.current);
        animFrame.current = null;
      }

      if (typeof el.scrollTo === "function" && !reduceMotion && Math.abs(el.scrollTop - top) > 1) {
        el.scrollTo({ top, behavior: "smooth" });
        // Track the animated scroll position so the virtual window follows the viewport
        // even in environments that coalesce scroll events. Stops once the target is reached.
        const started = performance.now();
        const follow = () => {
          const current = scrollRef.current;
          if (!current) {
            animFrame.current = null;
            return;
          }
          setScrollTop((prev) => (prev === current.scrollTop ? prev : current.scrollTop));
          if (Math.abs(current.scrollTop - top) > 1 && performance.now() - started < 1500) {
            animFrame.current = requestAnimationFrame(follow);
          } else {
            animFrame.current = null;
          }
        };
        animFrame.current = requestAnimationFrame(follow);
      } else {
        el.scrollTop = top;
        setScrollTop(top);
      }
      setTargetAddr(addr);
      pendingFocus.current = addr;
    },
    [indexOfAddr, rowCount, viewportHeight],
  );

  // Focus the jumped-to row once it is mounted (after the virtual window re-renders).
  useEffect(() => {
    const addr = pendingFocus.current;
    if (addr === null) return;
    const row = document.getElementById("ram-row-" + addr);
    if (row) {
      row.focus({ preventScroll: true });
      pendingFocus.current = null;
    }
  });

  // When the filter changes, the list shrinks or grows; resync with the DOM scroll position.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) setScrollTop(el.scrollTop);
  }, [filterNonZero, rowCount]);

  const handleJump = (e: FormEvent) => {
    e.preventDefault();
    const addr = parseInt(jumpAddr, 10);
    if (!isNaN(addr) && addr >= 0 && addr <= RAM_SIZE - 1) {
      scrollToAddr(addr);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (rowCount === 0) return;
    if (e.key === "Home") {
      e.preventDefault();
      scrollToAddr(visibleRows[0]);
    } else if (e.key === "End") {
      e.preventDefault();
      scrollToAddr(visibleRows[rowCount - 1]);
    }
  };

  // Clamp stale scroll positions (e.g. filter toggled while scrolled far down).
  const effectiveScrollTop = Math.min(scrollTop, Math.max(0, totalHeight - viewportHeight));
  const first = Math.max(0, Math.floor(effectiveScrollTop / RAM_ROW_HEIGHT) - OVERSCAN);
  const last = Math.min(rowCount, Math.ceil((effectiveScrollTop + viewportHeight) / RAM_ROW_HEIGHT) + OVERSCAN);

  const rendered: ReactNode[] = [];
  for (let idx = first; idx < last; idx++) {
    const addr = visibleRows[idx];
    const val = state.ram[addr];
    const decoded = decodeInstruction(state.ram, addr);
    rendered.push(
      <RamRow
        key={addr}
        addr={addr}
        val={val}
        disassembly={disassembleInstruction(decoded)}
        isPc={state.pc === addr}
        isSp={state.sp === addr}
        isWritten={Array.isArray(writtenTarget) ? writtenTarget.includes(addr) : writtenTarget === addr}
        isTarget={targetAddr === addr}
        top={idx * RAM_ROW_HEIGHT}
        rowIndex={idx}
      />,
    );
  }

  const quickBtn =
    "inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded border border-line bg-muted px-2 py-0.5 text-[10px] text-graphite transition hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-1.5 sm:text-[9px]";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-card p-4 shadow-xs font-mono text-[11px] h-[520px]">
      <div className="flex flex-col gap-2.5 border-b border-line pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-vermilion" />
            <span className="font-semibold text-ink text-xs uppercase tracking-wider">{t.ramTitle}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleJump} className="flex items-center gap-1">
              <input
                type="number"
                min={0}
                max={728}
                placeholder={t.addr}
                aria-label="Jump to RAM address"
                value={jumpAddr}
                onChange={(e) => setJumpAddr(e.target.value)}
                className="min-h-[40px] w-16 rounded border border-line bg-card px-1.5 py-0.5 text-[10px] sm:min-h-0 sm:w-14 text-ink outline-none focus:border-vermilion/50 focus:ring-1 focus:ring-vermilion/30"
              />
              <button type="submit" className={quickBtn}>
                {t.go}
              </button>
            </form>

            <div className="h-4 w-px bg-line mx-1" />

            <button type="button" onClick={() => scrollToAddr(0)} className={quickBtn}>
              {t.start}
            </button>
            <button type="button" onClick={() => scrollToAddr(state.pc)} className={quickBtn}>
              PC
            </button>
            <button type="button" onClick={() => scrollToAddr(state.sp)} className={quickBtn}>
              SP
            </button>
            <button type="button" onClick={() => scrollToAddr(100)} className={quickBtn}>
              100
            </button>
            <button type="button" onClick={() => scrollToAddr(200)} className={quickBtn}>
              200
            </button>

            <label className="ml-2 flex min-h-[40px] cursor-pointer items-center gap-1.5 sm:min-h-0">
              <input
                type="checkbox"
                checked={filterNonZero}
                onChange={(e) => setFilterNonZero(e.target.checked)}
                className="size-3 accent-vermilion"
              />
              <span className="text-[10px] text-graphite select-none">{t.nonZero}</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[10px] text-graphite pt-1">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-vermilion" />
            <span>{t.legendPc}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-amber" />
            <span>{t.legendSp}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-teal" />
            <span>{t.legendWritten}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-ink" />
            <span>{t.legendNonZero}</span>
          </span>
        </div>
      </div>

      <div role="table" aria-rowcount={rowCount + 1} data-testid="ram-table" className="flex min-h-0 flex-1 flex-col">
        <div
          role="row"
          aria-rowindex={1}
          className="grid grid-cols-[4.5rem_3rem_6.5rem_minmax(0,1fr)] border-b border-line/50 pr-1 text-left text-[9px] text-graphite/60 sm:grid-cols-[6rem_4rem_7rem_minmax(0,1fr)]"
          
        >
          <div role="columnheader" className="py-1.5 pl-2 text-left font-medium">
            {t.addr}
          </div>
          <div role="columnheader" className="py-1.5 pr-4 text-right font-medium">
            {t.value}
          </div>
          <div role="columnheader" className="py-1.5 font-medium">
            {t.ternary}
          </div>
          <div role="columnheader" className="py-1.5 font-medium">
            {t.instrData}
          </div>
        </div>
        <div
          ref={scrollRef}
          data-testid="ram-scroll"
          role="rowgroup"
          tabIndex={0}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          className="relative flex-1 overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar outline-none focus-visible:ring-1 focus-visible:ring-vermilion/40"
        >
          <div data-testid="ram-spacer" className="relative w-full" style={{ height: totalHeight }}>
            {rendered}
          </div>
        </div>
      </div>
    </div>
  );
}
