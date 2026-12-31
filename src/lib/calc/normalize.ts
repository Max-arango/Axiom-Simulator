import { CALC_LIMITS } from "./types";

const SUPERSCRIPTS: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
  "⁻": "-",
};

const SUBSCRIPTS: Record<string, string> = {
  "₀": "0",
  "₁": "1",
  "₂": "2",
  "₃": "3",
};

export function normalizeQuery(raw: string): string {
  let s = raw.trim();
  if (s.length === 0) return "";
  // unicode replacements
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "−" || ch === "–") {
      out += "-";
      continue;
    }
    if (ch === "×" || ch === "·") {
      out += "*";
      continue;
    }
    if (ch === "÷") {
      out += "/";
      continue;
    }
    if (ch === "⟩") {
      out += ">";
      continue;
    }
    if (ch === "⟨") {
      out += "<";
      continue;
    }
    const sub = SUBSCRIPTS[ch];
    if (sub !== undefined) {
      out += sub;
      continue;
    }
    const sup = SUPERSCRIPTS[ch];
    if (sup !== undefined) {
      // convert a run of superscripts into ^<digits>
      let digits = sup;
      let j = i + 1;
      while (j < s.length) {
        const sn = SUPERSCRIPTS[s[j]];
        if (sn === undefined) break;
        digits += sn;
        j++;
      }
      // only emit ^ if we got at least one digit (or minus+digit)
      out += "^" + digits;
      i = j - 1;
      continue;
    }
    out += ch;
  }

  // collapse spaces/tabs within lines, keep newlines
  const lines = out.split(/\r\n|\r|\n/);
  const normalizedLines = lines.map((line) =>
    line.replace(/[ \t]+/g, " ").trim(),
  );
  s = normalizedLines.join("\n").trim();

  // length guard (classifier also checks, but keep safe)
  if (s.length > CALC_LIMITS.maxInputChars) {
    return s.slice(0, CALC_LIMITS.maxInputChars);
  }
  return s;
}
