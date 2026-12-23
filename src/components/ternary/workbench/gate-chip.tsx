import { GATE_ARITY, type GateName } from "@/lib/ternary";

export type ChipCategory = "unary" | "binary" | "compare" | "sequential";

export const CHIP_TONE: Record<ChipCategory, string> = {
  unary:
    "border-vermilion-400/45 bg-vermilion-500/10 text-vermilion-200 hover:border-vermilion-300/70",
  binary:
    "border-teal-400/40 bg-teal-500/10 text-teal-200 hover:border-teal-300/70",
  compare:
    "border-amber-400/40 bg-amber-500/10 text-amber-200 hover:border-amber-300/70",
  sequential:
    "border-sky-400/40 bg-sky-500/10 text-sky-200 hover:border-sky-300/70",
};

const ACTIVE_TONE: Record<ChipCategory, string> = {
  unary: "border-vermilion-300 bg-vermilion-500/25 text-vermilion-100 ring-1 ring-vermilion-400/40",
  binary: "border-teal-300 bg-teal-500/25 text-teal-100 ring-1 ring-teal-400/40",
  compare: "border-amber-300 bg-amber-500/25 text-amber-100 ring-1 ring-amber-400/40",
  sequential: "border-sky-300 bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40",
};

export const GATE_DESCRIPTIONS: Record<string, string> = {
  NOT: "Inverts trit (-1 -> +1, 0 -> 0, +1 -> -1)",
  AND: "Bounded conjunction: minimum of inputs",
  OR: "Bounded disjunction: maximum of inputs",
  SUM: "Balanced ternary sum modulo 3",
  CARRY: "Balanced ternary addition carry",
  CONSENSUS: "Returns input if all agree, else 0",
  ANY: "Returns non-zero input if any, else 0",
  NEG: "Negates input trit",
  INC: "Increments trit",
  DEC: "Decrements trit",
  COMPARE: "Compares two trits",
};

const GATE_NAMES = Object.keys(GATE_ARITY) as GateName[];

export interface GateCategoryGroup {
  readonly category: ChipCategory;
  readonly title: string;
  readonly gates: readonly GateName[];
}

/** Gate families are derived from the engine's arity record, not re-declared. */
export const GATE_CATEGORY_GROUPS: readonly GateCategoryGroup[] = [
  {
    category: "unary",
    title: "Unary",
    gates: GATE_NAMES.filter((gate) => GATE_ARITY[gate] === 1),
  },
  {
    category: "binary",
    title: "Binary",
    gates: GATE_NAMES.filter(
      (gate) => GATE_ARITY[gate] === 2 && gate !== "COMPARE",
    ),
  },
  {
    category: "compare",
    title: "Compare",
    gates: GATE_NAMES.filter((gate) => gate === "COMPARE"),
  },
];

export function GateChip({
  gate,
  category,
  active = false,
  onClick,
  draggable = false,
  onDragStart,
  onDragEnd,
  dragLabel,
}: {
  gate: GateName;
  category: ChipCategory;
  active?: boolean;
  onClick?: () => void;
  draggable?: boolean;
  onDragStart?: (event: React.DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: (event: React.DragEvent<HTMLButtonElement>) => void;
  dragLabel?: string;
}) {
  const desc = GATE_DESCRIPTIONS[gate] || gate;
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      data-draggable={draggable ? "true" : undefined}
      title={dragLabel ? `${gate}: ${desc} — ${dragLabel}` : `${gate}: ${desc}`}
      className={`focusable h-8 ${draggable ? "cursor-grab active:cursor-grabbing" : ""} rounded border px-2 font-mono text-[11px] font-semibold transition flex items-center justify-center ${
        active ? ACTIVE_TONE[category] : CHIP_TONE[category]
      }`}
    >
      {gate}
    </button>
  );
}

export function CategoryChip({
  label,
  category,
}: {
  label: string;
  category: ChipCategory;
}) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${CHIP_TONE[category]}`}
    >
      {label}
    </span>
  );
}
