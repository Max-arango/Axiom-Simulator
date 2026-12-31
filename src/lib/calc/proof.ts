import { calcError, type CalcResult, type Localized } from "./types";
import { solveProofAlgebra } from "./proof-algebra";
import { solveProofCpu, solveProofTernary } from "./proof-ternary";
import { solveProofQutrit } from "./proof-qutrit";

const TRIGGERS = [
  "demuestra que",
  "demostrar que",
  "prueba que",
  "prove that",
  "show that",
  "verify that",
  "verifica que",
  "demuestra",
  "demostrar",
  "prueba",
  "prove",
  "verify",
  "verifica",
].sort((a, b) => b.length - a.length);

const PROOF_HINT: Localized = {
  en: "Try: prove (x+1)^2 = x^2+2x+1, prove sum k from 1 to n = n(n+1)/2, prove NEG(NEG(a)) = a, prove H3_DAG H3 = I, or prove t9 range is -9841 to 9841.",
  es: "Prueba: demuestra que (x+1)^2 = x^2+2x+1, demuestra que la suma de k desde 1 hasta n = n(n+1)/2, demuestra que NEG(NEG(a)) = a, demuestra que H3_DAG H3 = I, o demuestra que el rango T9 es de -9841 a 9841.",
};

const TRAILING_QUALIFIER =
  /(?:^|[\s,]+)(?:for\s+(?:all|every|any)|para\s+(?:todo|toda|todos|todas)|∀|\\forall)\s*[^=]*$/i;

const CPU_RE =
  /\bt9\b|9[-\s]?trits?\b|\bregister(?:s)?\b|\bregistros?\b|\bprogram(?:a|me|s)?\b|\bends?\s+(?:with|at)\b|\btermina\s+(?:con|en)\b|\bfinaliza\s+con\b|\bacaba\s+con\b/i;
const CPU_REG_RE = /\bR[0-8]\b/;
const TERNARY_RE =
  /\b(?:NEG|MIN|MAX|ternary|ternario|ternaria|ternarios|ternarias|trit|trits|balanced|balanceado|balanceada|balanceados|balanceadas)\b/i;
const QUTRIT_RE =
  /\b(?:H3|X3|Z3|I3|SWAP01|SWAP12|SWAP02|CSUM|CZ3|SWAP3|qutrit|qutrits|qudit|qudits|unitary|unitaria|unitario|unitarias|unitarios|omega|matrix|matrices|matriz|dagger|normalize|normaliza|norm)\b|ω|ω²|†|_DAG\b/i;
const ALGEBRA_RE =
  /\b(?:sum|suma|sumatoria|induction|induccion|inducción|polynomial|polynomials|polinomio|polinomios)\b|Σ|∑|^sum_/i;

type EngineName = "ternary" | "cpu" | "qutrit" | "algebra";

interface Engine {
  readonly name: EngineName;
  readonly run: (statement: string, raw: string) => CalcResult | null;
}

const ENGINES: Record<EngineName, Engine> = {
  ternary: { name: "ternary", run: solveProofTernary },
  cpu: { name: "cpu", run: solveProofCpu },
  qutrit: { name: "qutrit", run: solveProofQutrit },
  algebra: { name: "algebra", run: solveProofAlgebra },
};

function stripTrigger(q: string): string | null {
  const lower = q.toLowerCase();
  for (const trigger of TRIGGERS) {
    if (!lower.startsWith(trigger)) continue;
    const next = lower[trigger.length];
    if (next !== undefined && /[a-z0-9_]/.test(next)) continue;
    return q.slice(trigger.length).replace(/^[\s:]+/, "").trim();
  }
  return null;
}

function stripTrailingQualifiers(statement: string): string {
  let s = statement.trim();
  for (let i = 0; i < 2; i++) {
    const next = s.replace(TRAILING_QUALIFIER, "").trim();
    if (next === s) break;
    s = next;
  }
  return s;
}

function route(statement: string): Engine[] {
  const order = [ENGINES.ternary, ENGINES.cpu, ENGINES.qutrit, ENGINES.algebra];
  const preferred: EngineName | null =
    CPU_RE.test(statement) || CPU_REG_RE.test(statement)
      ? "cpu"
      : TERNARY_RE.test(statement)
        ? "ternary"
        : QUTRIT_RE.test(statement)
          ? "qutrit"
          : ALGEBRA_RE.test(statement)
            ? "algebra"
            : null;
  if (preferred === null) return order;
  return [ENGINES[preferred], ...order.filter((engine) => engine.name !== preferred)];
}

export function solveProof(q: string): CalcResult | null {
  if (typeof q !== "string") return null;
  try {
    const remainder = stripTrigger(q);
    if (remainder === null) return null;
    const statement = stripTrailingQualifiers(remainder);
    if (statement.length === 0) {
      return calcError(
        q,
        "unsupported",
        {
          en: "Write a statement to prove after the trigger.",
          es: "Escribe una afirmación para demostrar después del verbo.",
        },
        PROOF_HINT,
      );
    }
    for (const engine of route(statement)) {
      try {
        const result = engine.run(statement, q);
        if (result) return result;
      } catch {
        return calcError(
          q,
          "syntax",
          {
            en: "The proof could not be completed.",
            es: "No se pudo completar la demostración.",
          },
          PROOF_HINT,
        );
      }
    }
    return calcError(
      q,
      "unsupported",
      {
        en: "I couldn't check this proof statement.",
        es: "No pude comprobar esta afirmación.",
      },
      PROOF_HINT,
    );
  } catch {
    return calcError(
      typeof q === "string" ? q : "",
      "syntax",
      {
        en: "The proof could not be completed.",
        es: "No se pudo completar la demostración.",
      },
      PROOF_HINT,
    );
  }
}
