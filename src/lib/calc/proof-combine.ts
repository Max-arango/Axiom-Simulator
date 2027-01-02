import {
  calcError,
  capSteps,
  type CalcProof,
  type CalcResult,
  type CalcStep,
  type CalcSuccess,
  type Localized,
} from "./types";

const bi = (en: string, es: string): Localized => ({ en, es });

const PREDICATE_WORD_RE =
  /\b(?:unitary|unitaria|unitario|unitarias|unitarios|normalized|normalizado|normalizada|normalizados|normalizadas|norm|norma|flip|flips|flipping|invert|inverts|invierte|invierten|negation|negaci[oó]n|range|rango|ends?\s+(?:with|at)|termina\s+(?:con|en)|finaliza\s+con|acaba\s+con|sum\b|suma\b|sumatoria\b|equals?)\b/i;

function hasStandalonePredicate(part: string): boolean {
  const s = part.trim();
  if (s.length === 0) return false;
  if (/[^=≡≠!<>\s]\s*(?:==|=|≡|≠|!=)\s*[^=≡≠!<>\s]/.test(s)) return true;
  return PREDICATE_WORD_RE.test(s);
}

export function splitProofConjunction(statement: string): string[] | null {
  const cuts: { end: number; resume: number }[] = [];
  let depth = 0;
  let i = 0;
  while (i < statement.length) {
    const ch = statement[i];
    if (ch === "(" || ch === "[" || ch === "{") depth++;
    else if (ch === ")" || ch === "]" || ch === "}") {
      depth--;
      if (depth < 0) return null;
    } else if (depth === 0) {
      if (ch === ";") {
        cuts.push({ end: i, resume: i + 1 });
        i++;
        continue;
      }
      if (/\s/.test(ch)) {
        const m = /^\s+(?:and|y)\s+/i.exec(statement.slice(i));
        if (m) {
          cuts.push({ end: i, resume: i + m[0].length });
          i += m[0].length;
          continue;
        }
      }
    }
    i++;
  }
  if (cuts.length === 0) return null;
  const parts: string[] = [];
  let start = 0;
  for (const cut of cuts) {
    const piece = statement.slice(start, cut.end).trim();
    if (piece.length > 0) parts.push(piece);
    start = cut.resume;
  }
  const last = statement.slice(start).trim();
  if (last.length > 0) parts.push(last);
  if (parts.length < 2) return null;
  if (!parts.every(hasStandalonePredicate)) return null;
  return parts;
}

export function combineProofConjunction(
  query: string,
  parts: readonly string[],
  results: readonly CalcResult[],
): CalcResult {
  for (const result of results) {
    if (!result.ok) {
      return calcError(query, result.code, result.error, result.hint);
    }
    if (!result.proof) {
      return calcError(
        query,
        "unsupported",
        bi(
          "Each part of a conjunction must be a substantiated proof statement.",
          "Cada parte de una conjunción debe ser una afirmación demostrable.",
        ),
      );
    }
  }
  const successes = results as CalcSuccess[];
  let counterexample: Localized | undefined;
  let falseIndex = -1;
  let unproved = false;
  for (let i = 0; i < successes.length; i++) {
    const proof = successes[i].proof;
    if (!proof) continue;
    if (proof.verdict === "false" && falseIndex === -1) {
      falseIndex = i;
      counterexample = proof.counterexample ?? successes[i].result;
    }
    if (proof.verdict === "unproved") unproved = true;
  }
  const verdict: CalcProof["verdict"] =
    falseIndex !== -1 ? "false" : unproved ? "unproved" : "proved";

  const methods = successes.map((r) => r.proof?.method ?? bi("Proof", "Demostración"));
  const method = bi(
    methods.map((m) => m.en).join("; "),
    methods.map((m) => m.es).join("; "),
  );
  const steps: CalcStep[] = [];
  successes.forEach((r, index) => {
    steps.push({
      title: bi(`Part ${index + 1}`, `Parte ${index + 1}`),
      detail: bi(parts[index] ?? "", parts[index] ?? ""),
    });
    steps.push(...r.steps);
  });

  const result: Localized =
    verdict === "proved"
      ? bi(
          `Proved: all ${successes.length} parts hold.`,
          `Demostrado: se cumplen las ${successes.length} partes.`,
        )
      : verdict === "false"
        ? bi(
            `False: part ${falseIndex + 1} fails. ${counterexample?.en ?? ""}`.trim(),
            `Falso: la parte ${falseIndex + 1} falla. ${counterexample?.es ?? ""}`.trim(),
          )
        : bi(
            "Not proved within limits: at least one part could not be established.",
            "No demostrado dentro de los límites: al menos una parte no se pudo establecer.",
          );
  const interpretation = bi(
    `Conjunction of ${successes.length} statements, each checked separately.`,
    `Conjunción de ${successes.length} afirmaciones, cada una comprobada por separado.`,
  );
  const proof: CalcProof =
    verdict === "false"
      ? { verdict, method, counterexample }
      : { verdict, method };
  const firstLab = successes.find((r) => r.lab)?.lab;
  const copyText = result.en;
  return {
    ok: true,
    domain: "proof",
    query,
    interpretation,
    result,
    steps: capSteps(steps),
    ...(firstLab ? { lab: firstLab } : {}),
    proof,
    copyText,
  };
}
