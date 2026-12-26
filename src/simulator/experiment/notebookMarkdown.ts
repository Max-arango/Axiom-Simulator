import { emptyExperiment, type Cell, type Experiment, type LabCell } from "./types.ts";
import { validate, type DeserializeResult } from "./serialize.ts";
import { labHref } from "./labLinks.ts";

// Markdown export / import for notebooks. Each cell is wrapped in an HTML
// comment marker (invisible in rendered Markdown) so a round trip restores the
// exact cell structure, including lab cells. Files without markers are imported
// as a single Markdown cell. Imported data goes through the same validator as
// JSON, so untrusted Markdown cannot bypass limits or link checks.

export const MARKDOWN_MARKER = "axiom-notebook";

const cellMarker = (kind: Cell["kind"]) => `<!-- ${MARKDOWN_MARKER}:cell ${kind} -->`;
const LAB_FENCE = "```axiom-lab";

function fence(lang: string, body: string): string {
  const trimmed = body.replace(/\n+$/, "");
  return "```" + lang + "\n" + trimmed + "\n```";
}

export function exportMarkdown(exp: Experiment): string {
  const parts: string[] = [`<!-- ${MARKDOWN_MARKER}:v1 -->`, `# ${exp.metadata.title}`];
  if (exp.metadata.description.trim()) parts.push(exp.metadata.description.trim());
  for (const cell of exp.cells) {
    parts.push(cellMarker(cell.kind));
    switch (cell.kind) {
      case "markdown":
        parts.push(cell.source.trim() === "" ? "*(empty text cell)*" : cell.source.trim());
        break;
      case "parameter":
        parts.push(`**Parameter** $${cell.name} = ${cell.value}$ (min ${cell.min}, max ${cell.max}, step ${cell.step})`);
        parts.push(fence("axiom-parameter", JSON.stringify({ name: cell.name, value: cell.value, min: cell.min, max: cell.max, step: cell.step })));
        break;
      case "expression":
        parts.push(`**Expression** $${cell.name}$:`);
        parts.push(fence("axiom-expression", JSON.stringify({ name: cell.name, source: cell.source })));
        break;
      case "analysis":
        parts.push(`**Analysis** of $${cell.targetName}$`);
        parts.push(fence("axiom-analysis", JSON.stringify({ targetName: cell.targetName })));
        break;
      case "lab":
        parts.push(labMarkdown(cell));
        break;
    }
  }
  return parts.join("\n\n") + "\n";
}

const LAB_NAMES: Record<LabCell["lab"], string> = { ternary: "Ternary Lab", qutrit: "Qutrit Lab", cpu: "Virtual CPU (Axiom-T9)" };

function labMarkdown(cell: LabCell): string {
  const lines: string[] = [`**${LAB_NAMES[cell.lab]}** — ${cell.title || LAB_NAMES[cell.lab]}`];
  if (cell.notes.trim()) lines.push("", cell.notes.trim());
  lines.push("", `[Open in ${LAB_NAMES[cell.lab]}](${labHref(cell.lab, cell.link)})`);
  if (cell.lab === "qutrit" && cell.qutrits > 0) lines.push("", `Qutrits: ${cell.qutrits}`);
  if (cell.lab === "cpu" && cell.source.trim()) lines.push("", fence("asm", cell.source));
  const data = { lab: cell.lab, title: cell.title, notes: cell.notes, link: cell.link, source: cell.source, qutrits: cell.qutrits };
  lines.push("", LAB_FENCE, JSON.stringify(data), "```");
  return lines.join("\n");
}

interface RawBlock { kind: string; body: string }

function splitBlocks(md: string): RawBlock[] {
  const re = new RegExp(`<!-- ${MARKDOWN_MARKER}:cell ([a-z]+) -->`, "g");
  const blocks: RawBlock[] = [];
  const matches = [...md.matchAll(re)];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index ?? md.length : md.length;
    blocks.push({ kind: m[1], body: md.slice(start, end).trim() });
  }
  return blocks;
}

function fencedJson(body: string, lang: string): unknown {
  const re = new RegExp("```" + lang + "\\n([\\s\\S]*?)\\n```");
  const m = re.exec(body);
  if (!m) return undefined;
  try {
    return JSON.parse(m[1]);
  } catch {
    return undefined;
  }
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** Parses a Markdown notebook produced by exportMarkdown (or plain Markdown). */
export function importMarkdown(md: string): DeserializeResult {
  const blocks = splitBlocks(md);
  const exp = emptyExperiment("Imported notebook");
  const titleMatch = /^# (.+)$/m.exec(md.split(`<!-- ${MARKDOWN_MARKER}:cell`)[0] ?? "");
  if (titleMatch) exp.metadata.title = titleMatch[1].trim();

  if (blocks.length === 0) {
    if (md.trim() === "") return { ok: false, errors: ["empty Markdown file"] };
    exp.cells = [{ id: "md0", kind: "markdown", source: md.trim() }];
    return validate(exp);
  }

  const cells: Cell[] = [];
  const errors: string[] = [];
  blocks.forEach((b, i) => {
    const id = `c${i}`;
    switch (b.kind) {
      case "markdown":
        cells.push({ id, kind: "markdown", source: b.body === "*(empty text cell)*" ? "" : b.body });
        break;
      case "parameter": {
        const d = fencedJson(b.body, "axiom-parameter");
        if (!isRecord(d)) { errors.push(`cell ${i}: missing parameter data`); break; }
        cells.push({ id, kind: "parameter", name: String(d.name ?? ""), value: Number(d.value), min: Number(d.min), max: Number(d.max), step: Number(d.step) });
        break;
      }
      case "expression": {
        const d = fencedJson(b.body, "axiom-expression");
        if (!isRecord(d)) { errors.push(`cell ${i}: missing expression data`); break; }
        cells.push({ id, kind: "expression", name: String(d.name ?? ""), source: String(d.source ?? "") });
        break;
      }
      case "analysis": {
        const d = fencedJson(b.body, "axiom-analysis");
        if (!isRecord(d)) { errors.push(`cell ${i}: missing analysis data`); break; }
        cells.push({ id, kind: "analysis", targetName: String(d.targetName ?? "") });
        break;
      }
      case "lab": {
        const d = fencedJson(b.body, "axiom-lab");
        if (!isRecord(d)) { errors.push(`cell ${i}: missing lab data`); break; }
        const lab = d.lab;
        if (lab !== "ternary" && lab !== "qutrit" && lab !== "cpu") { errors.push(`cell ${i}: unknown lab "${String(lab)}"`); break; }
        cells.push({
          id,
          kind: "lab",
          lab,
          title: typeof d.title === "string" ? d.title : "",
          notes: typeof d.notes === "string" ? d.notes : "",
          link: typeof d.link === "string" ? d.link : "",
          source: typeof d.source === "string" ? d.source : "",
          qutrits: typeof d.qutrits === "number" ? d.qutrits : 0,
        });
        break;
      }
      default:
        errors.push(`cell ${i}: unknown kind "${b.kind}"`);
    }
  });
  if (errors.length) return { ok: false, errors };
  exp.cells = cells;
  return validate(exp);
}

/** Imports either a JSON experiment or a Markdown notebook, detected by content. */
export function importNotebookText(text: string, deserializeJson: (json: string) => DeserializeResult): DeserializeResult {
  const trimmed = text.trim();
  if (trimmed.startsWith("{")) return deserializeJson(trimmed);
  return importMarkdown(text);
}
