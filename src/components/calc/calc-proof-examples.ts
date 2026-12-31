import type { Localized } from "@/lib/calc/types";

export interface CalcProofExample {
  readonly domain: "proof";
  readonly query: string;
  readonly label: Localized;
}

export const CALC_PROOF_EXAMPLES: readonly CalcProofExample[] = [
  {
    domain: "proof",
    query: "prove (x+1)^2 = x^2+2x+1",
    label: { en: "Polynomial identity", es: "Identidad polinómica" },
  },
  {
    domain: "proof",
    query: "prove (x+1)^2 = x^2+1",
    label: { en: "False identity", es: "Identidad falsa" },
  },
  {
    domain: "proof",
    query: "prove sum k from 1 to n = n(n+1)/2",
    label: { en: "Induction", es: "Inducción" },
  },
  {
    domain: "proof",
    query: "prove NEG(MIN(a,b)) = MAX(NEG(a), NEG(b))",
    label: { en: "Ternary De Morgan", es: "De Morgan ternario" },
  },
  {
    domain: "proof",
    query: "prove H3_DAG H3 = I",
    label: { en: "Qutrit unitarity", es: "Unitariedad qutrit" },
  },
  {
    domain: "proof",
    query: "prove t9 range is -9841 to 9841",
    label: { en: "T9 range", es: "Rango T9" },
  },
];
