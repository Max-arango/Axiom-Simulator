// Bilingual (English/Spanish) educational documentation for all 19 qutrit gates.
// Pure data: lookup keyed by QutritGateId plus deterministic list helpers.

import type { SingleGateName, TwoQutritGateName } from "@/lib/qutrit";

export type QutritGateId = SingleGateName | TwoQutritGateName;

export interface LocalizedText {
  readonly en: string;
  readonly es: string;
}

export interface QutritGateDoc {
  readonly id: QutritGateId;
  readonly symbol: string;
  readonly category: "basic" | "swap" | "rotation" | "phase" | "two";
  readonly arity: 1 | 2;
  readonly parametric: boolean;
  readonly name: LocalizedText;
  readonly shortTooltip: LocalizedText;
  /** KaTeX/LaTeX matrix (source-double-escaped). */
  readonly matrixTex: string;
  readonly effects: {
    readonly en: readonly string[];
    readonly es: readonly string[];
  };
  readonly geometry: LocalizedText;
  readonly properties: {
    readonly order: string;
    readonly unitary: boolean;
    readonly hermitian: boolean;
    readonly binaryAnalogy: LocalizedText;
  };
  readonly summary: LocalizedText;
  readonly example: LocalizedText;
}

export const QUTRIT_GATE_IDS: readonly QutritGateId[] = [
  "I3",
  "X3",
  "X3_DAG",
  "Z3",
  "Z3_DAG",
  "H3",
  "H3_DAG",
  "SWAP01",
  "SWAP12",
  "SWAP02",
  "R01",
  "R12",
  "R02",
  "P1",
  "P2",
  "CSUM",
  "CSUM_DAG",
  "CZ3",
  "SWAP3",
];

const P = (rows: readonly (readonly string[])[]): string =>
  `\\begin{pmatrix}${rows.map((row) => row.join("&")).join("\\\\")}\\end{pmatrix}`;

const W = "\\omega";
const HALF_SQRT3 = "\\tfrac{1}{\\sqrt{3}}";

export const QUTRIT_GATE_DOCS: Record<QutritGateId, QutritGateDoc> = {
  I3: {
    id: "I3",
    symbol: "I₃",
    category: "basic",
    arity: 1,
    parametric: false,
    name: { en: "Identity (3-level)", es: "Identidad (3 niveles)" },
    shortTooltip: {
      en: "Leaves every qutrit state unchanged.",
      es: "Deja intacto cualquier estado del qutrit.",
    },
    matrixTex: P([
      ["1", "0", "0"],
      ["0", "1", "0"],
      ["0", "0", "1"],
    ]),
    effects: {
      en: [
        "$I_3|0\\rangle = |0\\rangle$",
        "$I_3|1\\rangle = |1\\rangle$",
        "$I_3|2\\rangle = |2\\rangle$",
      ],
      es: [
        "$I_3|0\\rangle = |0\\rangle$",
        "$I_3|1\\rangle = |1\\rangle$",
        "$I_3|2\\rangle = |2\\rangle$",
      ],
    },
    geometry: {
      en: "The identity leaves the 3-level state and its phase unchanged.",
      es: "La identidad no cambia el estado de 3 niveles ni su fase.",
    },
    properties: {
      order: "1",
      unitary: true,
      hermitian: true,
      binaryAnalogy: {
        en: "The qubit identity I.",
        es: "La identidad de un qubit, I.",
      },
    },
    summary: {
      en: "The abstract identity operator on a single 3-level system. It is a no-op used as a marker or padding step.",
      es: "Operador identidad abstracto sobre un sistema de 3 niveles. No hace nada y sirve como marcador o relleno.",
    },
    example: {
      en: "$I_3(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle$.",
      es: "$I_3(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle$.",
    },
  },
  X3: {
    id: "X3",
    symbol: "X₃",
    category: "basic",
    arity: 1,
    parametric: false,
    name: { en: "Cyclic shift (mod 3)", es: "Desplazamiento cíclico (mód 3)" },
    shortTooltip: {
      en: "Cyclic shift: |k⟩ → |k+1 mod 3⟩.",
      es: "Desplazamiento cíclico: |k⟩ → |k+1 mod 3⟩.",
    },
    matrixTex: P([
      ["0", "0", "1"],
      ["1", "0", "0"],
      ["0", "1", "0"],
    ]),
    effects: {
      en: [
        "$X_3|0\\rangle = |1\\rangle$",
        "$X_3|1\\rangle = |2\\rangle$",
        "$X_3|2\\rangle = |0\\rangle$",
      ],
      es: [
        "$X_3|0\\rangle = |1\\rangle$",
        "$X_3|1\\rangle = |2\\rangle$",
        "$X_3|2\\rangle = |0\\rangle$",
      ],
    },
    geometry: {
      en: "Rotates the three basis levels cyclically by one step.",
      es: "Rota cíclicamente los tres niveles base en un paso.",
    },
    properties: {
      order: "3",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A mod-3 version of Pauli-X / bit flip.",
        es: "Una versión mód 3 de Pauli-X / inversión de bit.",
      },
    },
    summary: {
      en: "The forward cyclic shift raises the computational index by one modulo 3. Three applications return every state to its starting level.",
      es: "El desplazamiento cíclico directo aumenta el índice computacional en uno módulo 3. Tres aplicaciones devuelven todo estado a su nivel inicial.",
    },
    example: {
      en: "$X_3(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\gamma|0\\rangle+\\alpha|1\\rangle+\\beta|2\\rangle$.",
      es: "$X_3(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\gamma|0\\rangle+\\alpha|1\\rangle+\\beta|2\\rangle$.",
    },
  },
  X3_DAG: {
    id: "X3_DAG",
    symbol: "X₃†",
    category: "basic",
    arity: 1,
    parametric: false,
    name: { en: "Inverse cyclic shift", es: "Desplazamiento cíclico inverso" },
    shortTooltip: {
      en: "Inverse cyclic shift: |k⟩ → |k−1 mod 3⟩.",
      es: "Desplazamiento cíclico inverso: |k⟩ → |k−1 mod 3⟩.",
    },
    matrixTex: P([
      ["0", "1", "0"],
      ["0", "0", "1"],
      ["1", "0", "0"],
    ]),
    effects: {
      en: [
        "$X_3^{\\dagger}|0\\rangle = |2\\rangle$",
        "$X_3^{\\dagger}|1\\rangle = |0\\rangle$",
        "$X_3^{\\dagger}|2\\rangle = |1\\rangle$",
      ],
      es: [
        "$X_3^{\\dagger}|0\\rangle = |2\\rangle$",
        "$X_3^{\\dagger}|1\\rangle = |0\\rangle$",
        "$X_3^{\\dagger}|2\\rangle = |1\\rangle$",
      ],
    },
    geometry: {
      en: "Rotates the three basis levels cyclically in the opposite direction.",
      es: "Rota cíclicamente los tres niveles base en sentido contrario.",
    },
    properties: {
      order: "3",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "The inverse of a mod-3 Pauli-X / bit flip.",
        es: "La inversa de un Pauli-X / inversión de bit mód 3.",
      },
    },
    summary: {
      en: "The inverse cyclic shift lowers the computational index by one modulo 3. It is the adjoint and inverse of X3.",
      es: "El desplazamiento cíclico inverso reduce el índice computacional en uno módulo 3. Es el adjunto y la inversa de X3.",
    },
    example: {
      en: "$X_3^{\\dagger}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\beta|0\\rangle+\\gamma|1\\rangle+\\alpha|2\\rangle$.",
      es: "$X_3^{\\dagger}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\beta|0\\rangle+\\gamma|1\\rangle+\\alpha|2\\rangle$.",
    },
  },
  Z3: {
    id: "Z3",
    symbol: "Z₃",
    category: "basic",
    arity: 1,
    parametric: false,
    name: { en: "Clock phase gate", es: "Puerta de fase de reloj" },
    shortTooltip: {
      en: "Clock phase: |k⟩ → ωᵏ|k⟩.",
      es: "Fase de reloj: |k⟩ → ωᵏ|k⟩.",
    },
    matrixTex: P([
      ["1", "0", "0"],
      ["0", W, "0"],
      ["0", "0", `${W}^2`],
    ]),
    effects: {
      en: [
        "$Z_3|0\\rangle = |0\\rangle$",
        `$Z_3|1\\rangle = ${W}|1\\rangle$`,
        `$Z_3|2\\rangle = ${W}^2|2\\rangle$`,
      ],
      es: [
        "$Z_3|0\\rangle = |0\\rangle$",
        `$Z_3|1\\rangle = ${W}|1\\rangle$`,
        `$Z_3|2\\rangle = ${W}^2|2\\rangle$`,
      ],
    },
    geometry: {
      en: "Adds a discrete clock phase proportional to the level index.",
      es: "Añade una fase de reloj discreta proporcional al índice del nivel.",
    },
    properties: {
      order: "3",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A 3-level analogue of the Pauli-Z phase gate.",
        es: "Un análogo de 3 niveles de la puerta de fase Pauli-Z.",
      },
    },
    summary: {
      en: "The clock gate attaches a power of ω = $e^{2\pi i/3}$ to each computational level. Its third power is the identity and it has no effect on |0⟩.",
      es: "La puerta de reloj asigna una potencia de ω = $e^{2\pi i/3}$ a cada nivel computacional. Su tercera potencia es la identidad y no afecta a |0⟩.",
    },
    example: {
      en: `$Z_3(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\beta ${W}|1\\rangle+\\gamma ${W}^2|2\\rangle$.`,
      es: `$Z_3(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\beta ${W}|1\\rangle+\\gamma ${W}^2|2\\rangle$.`,
    },
  },
  Z3_DAG: {
    id: "Z3_DAG",
    symbol: "Z₃†",
    category: "basic",
    arity: 1,
    parametric: false,
    name: { en: "Inverse clock phase gate", es: "Puerta de fase de reloj inversa" },
    shortTooltip: {
      en: "Inverse clock phase: |k⟩ → ω⁻ᵏ|k⟩.",
      es: "Fase de reloj inversa: |k⟩ → ω⁻ᵏ|k⟩.",
    },
    matrixTex: P([
      ["1", "0", "0"],
      ["0", `${W}^2`, "0"],
      ["0", "0", W],
    ]),
    effects: {
      en: [
        "$Z_3^{\\dagger}|0\\rangle = |0\\rangle$",
        `$Z_3^{\\dagger}|1\\rangle = ${W}^2|1\\rangle$`,
        `$Z_3^{\\dagger}|2\\rangle = ${W}|2\\rangle$`,
      ],
      es: [
        "$Z_3^{\\dagger}|0\\rangle = |0\\rangle$",
        `$Z_3^{\\dagger}|1\\rangle = ${W}^2|1\\rangle$`,
        `$Z_3^{\\dagger}|2\\rangle = ${W}|2\\rangle$`,
      ],
    },
    geometry: {
      en: "Adds the opposite discrete clock phase to each level.",
      es: "Añade la fase de reloj discreta opuesta a cada nivel.",
    },
    properties: {
      order: "3",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "An inverse 3-level Pauli-Z phase gate.",
        es: "Una puerta de fase Pauli-Z inversa de 3 niveles.",
      },
    },
    summary: {
      en: "The inverse clock gate multiplies level |k⟩ by $\omega^{-k}$. It is the adjoint and inverse of Z3.",
      es: "La puerta de reloj inversa multiplica el nivel |k⟩ por $\omega^{-k}$. Es el adjunto y la inversa de Z3.",
    },
    example: {
      en: `$Z_3^{\\dagger}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\beta ${W}^2|1\\rangle+\\gamma ${W}|2\\rangle$.`,
      es: `$Z_3^{\\dagger}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\beta ${W}^2|1\\rangle+\\gamma ${W}|2\\rangle$.`,
    },
  },
  H3: {
    id: "H3",
    symbol: "H₃",
    category: "basic",
    arity: 1,
    parametric: false,
    name: { en: "3-level Fourier transform", es: "Transformada de Fourier de 3 niveles" },
    shortTooltip: {
      en: "3-level quantum Fourier transform: H₃|k⟩ = 1/√3 Σⱼ ωʲᵏ|j⟩.",
      es: "Transformada cuántica de Fourier de 3 niveles: H₃|k⟩ = 1/√3 Σⱼ ωʲᵏ|j⟩.",
    },
    matrixTex: `\\frac{1}{\\sqrt{3}}\\begin{pmatrix}1&1&1\\\\1&${W}&${W}^2\\\\1&${W}^2&${W}\\end{pmatrix}`,
    effects: {
      en: [
        `$H_3|0\\rangle = ${HALF_SQRT3}(|0\\rangle+|1\\rangle+|2\\rangle)$`,
        `$H_3|1\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}|1\\rangle+${W}^2|2\\rangle)$`,
        `$H_3|2\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}^2|1\\rangle+${W}|2\\rangle)$`,
      ],
      es: [
        `$H_3|0\\rangle = ${HALF_SQRT3}(|0\\rangle+|1\\rangle+|2\\rangle)$`,
        `$H_3|1\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}|1\\rangle+${W}^2|2\\rangle)$`,
        `$H_3|2\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}^2|1\\rangle+${W}|2\\rangle)$`,
      ],
    },
    geometry: {
      en: "Maps each basis level to a phase-weighted equal superposition; the qutrit analogue of the Hadamard transform.",
      es: "Lleva cada nivel base a una superposición uniforme con fases; el análogo del qutrit a la transformada de Hadamard.",
    },
    properties: {
      order: "4",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "The 3-level analogue of the Hadamard / 2-level Fourier gate.",
        es: "El análogo de 3 niveles de la puerta de Hadamard / Fourier de 2 niveles.",
      },
    },
    summary: {
      en: "H3 is the 3x3 discrete Fourier transform with entries $\omega^{jk}$/√3 under the engine's row/column convention. It creates equal-magnitude superpositions and has order 4 in this dimension.",
      es: "H3 es la transformada discreta de Fourier de 3x3 con entradas $\omega^{jk}$/√3 según la convención de filas y columnas del motor. Crea superposiciones de igual magnitud y tiene orden 4 en esta dimensión.",
    },
    example: {
      en: `$H_3|1\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}|1\\rangle+${W}^2|2\\rangle)$; applying H3 again gives the SWAP12 action (H3^2 = SWAP12).`,
      es: `$H_3|1\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}|1\\rangle+${W}^2|2\\rangle)$; aplicar H3 otra vez da la acción de SWAP12 (H3^2 = SWAP12).`,
    },
  },
  H3_DAG: {
    id: "H3_DAG",
    symbol: "H₃†",
    category: "basic",
    arity: 1,
    parametric: false,
    name: { en: "Inverse 3-level Fourier transform", es: "Transformada de Fourier inversa de 3 niveles" },
    shortTooltip: {
      en: "Inverse 3-level QFT: H₃†|k⟩ = 1/√3 Σⱼ ω⁻ʲᵏ|j⟩.",
      es: "QFT inversa de 3 niveles: H₃†|k⟩ = 1/√3 Σⱼ ω⁻ʲᵏ|j⟩.",
    },
    matrixTex: `\\frac{1}{\\sqrt{3}}\\begin{pmatrix}1&1&1\\\\1&${W}^2&${W}\\\\1&${W}&${W}^2\\end{pmatrix}`,
    effects: {
      en: [
        `$H_3^{\\dagger}|0\\rangle = ${HALF_SQRT3}(|0\\rangle+|1\\rangle+|2\\rangle)$`,
        `$H_3^{\\dagger}|1\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}^2|1\\rangle+${W}|2\\rangle)$`,
        `$H_3^{\\dagger}|2\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}|1\\rangle+${W}^2|2\\rangle)$`,
      ],
      es: [
        `$H_3^{\\dagger}|0\\rangle = ${HALF_SQRT3}(|0\\rangle+|1\\rangle+|2\\rangle)$`,
        `$H_3^{\\dagger}|1\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}^2|1\\rangle+${W}|2\\rangle)$`,
        `$H_3^{\\dagger}|2\\rangle = ${HALF_SQRT3}(|0\\rangle+${W}|1\\rangle+${W}^2|2\\rangle)$`,
      ],
    },
    geometry: {
      en: "Applies the conjugate phase weights, undoing the forward Fourier transform.",
      es: "Aplica los pesos de fase conjugados, deshaciendo la transformada de Fourier directa.",
    },
    properties: {
      order: "4",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "The 3-level analogue of the inverse Hadamard / inverse 2-level QFT.",
        es: "El análogo de 3 niveles de la Hadamard inversa / QFT inversa de 2 niveles.",
      },
    },
    summary: {
      en: "H3† is the adjoint of H3, with entries $\omega^{-jk}$/√3. It is unitary, has order 4, and reverses the forward transform.",
      es: "H3† es el adjunto de H3, con entradas $\omega^{-jk}$/√3. Es unitaria, tiene orden 4 e invierte la transformada directa.",
    },
    example: {
      en: `$H_3^{\\dagger}H_3|k\\rangle = |k\\rangle$; on |1⟩ it prepares $${HALF_SQRT3}(|0\\rangle+${W}^2|1\\rangle+${W}|2\\rangle)$.`,
      es: `$H_3^{\\dagger}H_3|k\\rangle = |k\\rangle$; sobre |1⟩ prepara $${HALF_SQRT3}(|0\\rangle+${W}^2|1\\rangle+${W}|2\\rangle)$.`,
    },
  },
  SWAP01: {
    id: "SWAP01",
    symbol: "S₀₁",
    category: "swap",
    arity: 1,
    parametric: false,
    name: { en: "Subspace swap |0⟩ ↔ |1⟩", es: "Intercambio de subespacio |0⟩ ↔ |1⟩" },
    shortTooltip: {
      en: "Swaps the |0⟩ and |1⟩ levels, leaving |2⟩ fixed.",
      es: "Intercambia los niveles |0⟩ y |1⟩ y deja fijo |2⟩.",
    },
    matrixTex: P([
      ["0", "1", "0"],
      ["1", "0", "0"],
      ["0", "0", "1"],
    ]),
    effects: {
      en: [
        "$S_{01}|0\\rangle = |1\\rangle$",
        "$S_{01}|1\\rangle = |0\\rangle$",
        "$S_{01}|2\\rangle = |2\\rangle$",
      ],
      es: [
        "$S_{01}|0\\rangle = |1\\rangle$",
        "$S_{01}|1\\rangle = |0\\rangle$",
        "$S_{01}|2\\rangle = |2\\rangle$",
      ],
    },
    geometry: {
      en: "Reflects the 0–1 two-level subspace while preserving the |2⟩ level.",
      es: "Refleja el subespacio de dos niveles 0–1 mientras preserva el nivel |2⟩.",
    },
    properties: {
      order: "2",
      unitary: true,
      hermitian: true,
      binaryAnalogy: {
        en: "A level-selective bit swap / partial SWAP on two levels.",
        es: "Un intercambio de bit selectivo por nivel / SWAP parcial en dos niveles.",
      },
    },
    summary: {
      en: "A real permutation that swaps computational levels 0 and 1 only. It is self-inverse and Hermitian.",
      es: "Una permutación real que intercambia solo los niveles computacionales 0 y 1. Es autoinversa y hermítica.",
    },
    example: {
      en: "$S_{01}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\beta|0\\rangle+\\alpha|1\\rangle+\\gamma|2\\rangle$.",
      es: "$S_{01}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\beta|0\\rangle+\\alpha|1\\rangle+\\gamma|2\\rangle$.",
    },
  },
  SWAP12: {
    id: "SWAP12",
    symbol: "S₁₂",
    category: "swap",
    arity: 1,
    parametric: false,
    name: { en: "Subspace swap |1⟩ ↔ |2⟩", es: "Intercambio de subespacio |1⟩ ↔ |2⟩" },
    shortTooltip: {
      en: "Swaps the |1⟩ and |2⟩ levels, leaving |0⟩ fixed.",
      es: "Intercambia los niveles |1⟩ y |2⟩ y deja fijo |0⟩.",
    },
    matrixTex: P([
      ["1", "0", "0"],
      ["0", "0", "1"],
      ["0", "1", "0"],
    ]),
    effects: {
      en: [
        "$S_{12}|0\\rangle = |0\\rangle$",
        "$S_{12}|1\\rangle = |2\\rangle$",
        "$S_{12}|2\\rangle = |1\\rangle$",
      ],
      es: [
        "$S_{12}|0\\rangle = |0\\rangle$",
        "$S_{12}|1\\rangle = |2\\rangle$",
        "$S_{12}|2\\rangle = |1\\rangle$",
      ],
    },
    geometry: {
      en: "Reflects the 1–2 two-level subspace while preserving the |0⟩ level.",
      es: "Refleja el subespacio de dos niveles 1–2 mientras preserva el nivel |0⟩.",
    },
    properties: {
      order: "2",
      unitary: true,
      hermitian: true,
      binaryAnalogy: {
        en: "A level-selective bit swap / partial SWAP on two levels.",
        es: "Un intercambio de bit selectivo por nivel / SWAP parcial en dos niveles.",
      },
    },
    summary: {
      en: "A real permutation that swaps computational levels 1 and 2 only. It is self-inverse and Hermitian.",
      es: "Una permutación real que intercambia solo los niveles computacionales 1 y 2. Es autoinversa y hermítica.",
    },
    example: {
      en: "$S_{12}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\gamma|1\\rangle+\\beta|2\\rangle$.",
      es: "$S_{12}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\gamma|1\\rangle+\\beta|2\\rangle$.",
    },
  },
  SWAP02: {
    id: "SWAP02",
    symbol: "S₀₂",
    category: "swap",
    arity: 1,
    parametric: false,
    name: { en: "Subspace swap |0⟩ ↔ |2⟩", es: "Intercambio de subespacio |0⟩ ↔ |2⟩" },
    shortTooltip: {
      en: "Swaps the |0⟩ and |2⟩ levels, leaving |1⟩ fixed.",
      es: "Intercambia los niveles |0⟩ y |2⟩ y deja fijo |1⟩.",
    },
    matrixTex: P([
      ["0", "0", "1"],
      ["0", "1", "0"],
      ["1", "0", "0"],
    ]),
    effects: {
      en: [
        "$S_{02}|0\\rangle = |2\\rangle$",
        "$S_{02}|1\\rangle = |1\\rangle$",
        "$S_{02}|2\\rangle = |0\\rangle$",
      ],
      es: [
        "$S_{02}|0\\rangle = |2\\rangle$",
        "$S_{02}|1\\rangle = |1\\rangle$",
        "$S_{02}|2\\rangle = |0\\rangle$",
      ],
    },
    geometry: {
      en: "Reflects the 0–2 two-level subspace while preserving the |1⟩ level.",
      es: "Refleja el subespacio de dos niveles 0–2 mientras preserva el nivel |1⟩.",
    },
    properties: {
      order: "2",
      unitary: true,
      hermitian: true,
      binaryAnalogy: {
        en: "A level-selective bit swap / partial SWAP on two levels.",
        es: "Un intercambio de bit selectivo por nivel / SWAP parcial en dos niveles.",
      },
    },
    summary: {
      en: "A real permutation that swaps computational levels 0 and 2 only. It is self-inverse and Hermitian.",
      es: "Una permutación real que intercambia solo los niveles computacionales 0 y 2. Es autoinversa y hermítica.",
    },
    example: {
      en: "$S_{02}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\gamma|0\\rangle+\\beta|1\\rangle+\\alpha|2\\rangle$.",
      es: "$S_{02}(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\gamma|0\\rangle+\\beta|1\\rangle+\\alpha|2\\rangle$.",
    },
  },
  R01: {
    id: "R01",
    symbol: "R₀₁",
    category: "rotation",
    arity: 1,
    parametric: true,
    name: { en: "Rotation in |0⟩–|1⟩ subspace", es: "Rotación en el subespacio |0⟩–|1⟩" },
    shortTooltip: {
      en: "Rotates the |0⟩–|1⟩ subspace by angle θ; |2⟩ is fixed.",
      es: "Rota el subespacio |0⟩–|1⟩ un ángulo θ; |2⟩ queda fijo.",
    },
    matrixTex: P([
      ["\\cos\\theta", "-\\sin\\theta", "0"],
      ["\\sin\\theta", "\\cos\\theta", "0"],
      ["0", "0", "1"],
    ]),
    effects: {
      en: [
        "$R_{01}(\\theta)|0\\rangle = \\cos\\theta\\,|0\\rangle+\\sin\\theta\\,|1\\rangle$",
        "$R_{01}(\\theta)|1\\rangle = -\\sin\\theta\\,|0\\rangle+\\cos\\theta\\,|1\\rangle$",
        "$R_{01}(\\theta)|2\\rangle = |2\\rangle$",
      ],
      es: [
        "$R_{01}(\\theta)|0\\rangle = \\cos\\theta\\,|0\\rangle+\\sin\\theta\\,|1\\rangle$",
        "$R_{01}(\\theta)|1\\rangle = -\\sin\\theta\\,|0\\rangle+\\cos\\theta\\,|1\\rangle$",
        "$R_{01}(\\theta)|2\\rangle = |2\\rangle$",
      ],
    },
    geometry: {
      en: "Rotates the 0–1 plane of the 3-level state by θ; the 2 level is untouched.",
      es: "Rota el plano 0–1 del estado de 3 niveles un ángulo θ; el nivel 2 no cambia.",
    },
    properties: {
      order: "depends on θ (order 4 when θ = π/2)",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A real two-level Givens rotation, analogous to a qubit phase-free rotation.",
        es: "Una rotación real de Givens de dos niveles, análoga a una rotación de qubit sin fase.",
      },
    },
    summary: {
      en: "R01 applies the real rotation matrix [[cosθ,−sinθ],[sinθ,cosθ]] to levels 0 and 1. It is unitary for every θ but not generally Hermitian.",
      es: "R01 aplica la matriz de rotación real [[cosθ,−sinθ],[sinθ,cosθ]] a los niveles 0 y 1. Es unitaria para todo θ pero no es hermítica en general.",
    },
    example: {
      en: "$R_{01}(\\pi/2)|0\\rangle = |1\\rangle$ and $R_{01}(\\pi/2)|1\\rangle = -|0\\rangle$.",
      es: "$R_{01}(\\pi/2)|0\\rangle = |1\\rangle$ y $R_{01}(\\pi/2)|1\\rangle = -|0\\rangle$.",
    },
  },
  R12: {
    id: "R12",
    symbol: "R₁₂",
    category: "rotation",
    arity: 1,
    parametric: true,
    name: { en: "Rotation in |1⟩–|2⟩ subspace", es: "Rotación en el subespacio |1⟩–|2⟩" },
    shortTooltip: {
      en: "Rotates the |1⟩–|2⟩ subspace by angle θ; |0⟩ is fixed.",
      es: "Rota el subespacio |1⟩–|2⟩ un ángulo θ; |0⟩ queda fijo.",
    },
    matrixTex: P([
      ["1", "0", "0"],
      ["0", "\\cos\\theta", "-\\sin\\theta"],
      ["0", "\\sin\\theta", "\\cos\\theta"],
    ]),
    effects: {
      en: [
        "$R_{12}(\\theta)|0\\rangle = |0\\rangle$",
        "$R_{12}(\\theta)|1\\rangle = \\cos\\theta\\,|1\\rangle+\\sin\\theta\\,|2\\rangle$",
        "$R_{12}(\\theta)|2\\rangle = -\\sin\\theta\\,|1\\rangle+\\cos\\theta\\,|2\\rangle$",
      ],
      es: [
        "$R_{12}(\\theta)|0\\rangle = |0\\rangle$",
        "$R_{12}(\\theta)|1\\rangle = \\cos\\theta\\,|1\\rangle+\\sin\\theta\\,|2\\rangle$",
        "$R_{12}(\\theta)|2\\rangle = -\\sin\\theta\\,|1\\rangle+\\cos\\theta\\,|2\\rangle$",
      ],
    },
    geometry: {
      en: "Rotates the 1–2 plane of the 3-level state by θ; the 0 level is untouched.",
      es: "Rota el plano 1–2 del estado de 3 niveles un ángulo θ; el nivel 0 no cambia.",
    },
    properties: {
      order: "depends on θ (order 4 when θ = π/2)",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A real two-level Givens rotation, analogous to a qubit phase-free rotation.",
        es: "Una rotación real de Givens de dos niveles, análoga a una rotación de qubit sin fase.",
      },
    },
    summary: {
      en: "R12 applies the real rotation matrix [[cosθ,−sinθ],[sinθ,cosθ]] to levels 1 and 2. It is unitary for every θ but not generally Hermitian.",
      es: "R12 aplica la matriz de rotación real [[cosθ,−sinθ],[sinθ,cosθ]] a los niveles 1 y 2. Es unitaria para todo θ pero no es hermítica en general.",
    },
    example: {
      en: "$R_{12}(\\pi/2)|1\\rangle = |2\\rangle$ and $R_{12}(\\pi/2)|2\\rangle = -|1\\rangle$.",
      es: "$R_{12}(\\pi/2)|1\\rangle = |2\\rangle$ y $R_{12}(\\pi/2)|2\\rangle = -|1\\rangle$.",
    },
  },
  R02: {
    id: "R02",
    symbol: "R₀₂",
    category: "rotation",
    arity: 1,
    parametric: true,
    name: { en: "Rotation in |0⟩–|2⟩ subspace", es: "Rotación en el subespacio |0⟩–|2⟩" },
    shortTooltip: {
      en: "Rotates the |0⟩–|2⟩ subspace by angle θ; |1⟩ is fixed.",
      es: "Rota el subespacio |0⟩–|2⟩ un ángulo θ; |1⟩ queda fijo.",
    },
    matrixTex: P([
      ["\\cos\\theta", "0", "-\\sin\\theta"],
      ["0", "1", "0"],
      ["\\sin\\theta", "0", "\\cos\\theta"],
    ]),
    effects: {
      en: [
        "$R_{02}(\\theta)|0\\rangle = \\cos\\theta\\,|0\\rangle+\\sin\\theta\\,|2\\rangle$",
        "$R_{02}(\\theta)|1\\rangle = |1\\rangle$",
        "$R_{02}(\\theta)|2\\rangle = -\\sin\\theta\\,|0\\rangle+\\cos\\theta\\,|2\\rangle$",
      ],
      es: [
        "$R_{02}(\\theta)|0\\rangle = \\cos\\theta\\,|0\\rangle+\\sin\\theta\\,|2\\rangle$",
        "$R_{02}(\\theta)|1\\rangle = |1\\rangle$",
        "$R_{02}(\\theta)|2\\rangle = -\\sin\\theta\\,|0\\rangle+\\cos\\theta\\,|2\\rangle$",
      ],
    },
    geometry: {
      en: "Rotates the 0–2 plane of the 3-level state by θ; the 1 level is untouched.",
      es: "Rota el plano 0–2 del estado de 3 niveles un ángulo θ; el nivel 1 no cambia.",
    },
    properties: {
      order: "depends on θ (order 4 when θ = π/2)",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A real two-level Givens rotation, analogous to a qubit phase-free rotation.",
        es: "Una rotación real de Givens de dos niveles, análoga a una rotación de qubit sin fase.",
      },
    },
    summary: {
      en: "R02 applies the real rotation matrix [[cosθ,−sinθ],[sinθ,cosθ]] to levels 0 and 2. It is unitary for every θ but not generally Hermitian.",
      es: "R02 aplica la matriz de rotación real [[cosθ,−sinθ],[sinθ,cosθ]] a los niveles 0 y 2. Es unitaria para todo θ pero no es hermítica en general.",
    },
    example: {
      en: "$R_{02}(\\pi/2)|0\\rangle = |2\\rangle$ and $R_{02}(\\pi/2)|2\\rangle = -|0\\rangle$.",
      es: "$R_{02}(\\pi/2)|0\\rangle = |2\\rangle$ y $R_{02}(\\pi/2)|2\\rangle = -|0\\rangle$.",
    },
  },
  P1: {
    id: "P1",
    symbol: "P₁",
    category: "phase",
    arity: 1,
    parametric: true,
    name: { en: "Phase on |1⟩", es: "Fase sobre |1⟩" },
    shortTooltip: {
      en: "Adds phase e^{iφ} to |1⟩ only.",
      es: "Añade fase e^{iφ} solo a |1⟩.",
    },
    matrixTex: P([
      ["1", "0", "0"],
      ["0", "e^{i\\varphi}", "0"],
      ["0", "0", "1"],
    ]),
    effects: {
      en: [
        "$P_1(\\varphi)|0\\rangle = |0\\rangle$",
        "$P_1(\\varphi)|1\\rangle = e^{i\\varphi}|1\\rangle$",
        "$P_1(\\varphi)|2\\rangle = |2\\rangle$",
      ],
      es: [
        "$P_1(\\varphi)|0\\rangle = |0\\rangle$",
        "$P_1(\\varphi)|1\\rangle = e^{i\\varphi}|1\\rangle$",
        "$P_1(\\varphi)|2\\rangle = |2\\rangle$",
      ],
    },
    geometry: {
      en: "Rotates only the phase of the |1⟩ level around the 3-level phase axis.",
      es: "Rota solo la fase del nivel |1⟩ alrededor del eje de fase de 3 niveles.",
    },
    properties: {
      order: "depends on φ (order 3 when φ = 2π/3)",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A selective phase gate (like a qubit phase gate on level 1).",
        es: "Una puerta de fase selectiva (como una puerta de fase de qubit sobre el nivel 1).",
      },
    },
    summary: {
      en: "P1 multiplies the |1⟩ amplitude by $e^{i\varphi}$ and leaves the other levels unchanged. It is a diagonal unitary with angle-dependent order.",
      es: "P1 multiplica la amplitud de |1⟩ por $e^{i\varphi}$ y deja sin cambios los demás niveles. Es una unitaria diagonal con orden dependiente del ángulo.",
    },
    example: {
      en: "$P_1(\\varphi)(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+e^{i\\varphi}\\beta|1\\rangle+\\gamma|2\\rangle$.",
      es: "$P_1(\\varphi)(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+e^{i\\varphi}\\beta|1\\rangle+\\gamma|2\\rangle$.",
    },
  },
  P2: {
    id: "P2",
    symbol: "P₂",
    category: "phase",
    arity: 1,
    parametric: true,
    name: { en: "Phase on |2⟩", es: "Fase sobre |2⟩" },
    shortTooltip: {
      en: "Adds phase e^{iφ} to |2⟩ only.",
      es: "Añade fase e^{iφ} solo a |2⟩.",
    },
    matrixTex: P([
      ["1", "0", "0"],
      ["0", "1", "0"],
      ["0", "0", "e^{i\\varphi}"],
    ]),
    effects: {
      en: [
        "$P_2(\\varphi)|0\\rangle = |0\\rangle$",
        "$P_2(\\varphi)|1\\rangle = |1\\rangle$",
        "$P_2(\\varphi)|2\\rangle = e^{i\\varphi}|2\\rangle$",
      ],
      es: [
        "$P_2(\\varphi)|0\\rangle = |0\\rangle$",
        "$P_2(\\varphi)|1\\rangle = |1\\rangle$",
        "$P_2(\\varphi)|2\\rangle = e^{i\\varphi}|2\\rangle$",
      ],
    },
    geometry: {
      en: "Rotates only the phase of the |2⟩ level around the 3-level phase axis.",
      es: "Rota solo la fase del nivel |2⟩ alrededor del eje de fase de 3 niveles.",
    },
    properties: {
      order: "depends on φ (order 3 when φ = 2π/3)",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A selective phase gate (like a qubit phase gate on level 2).",
        es: "Una puerta de fase selectiva (como una puerta de fase de qubit sobre el nivel 2).",
      },
    },
    summary: {
      en: "P2 multiplies the |2⟩ amplitude by $e^{i\varphi}$ and leaves the other levels unchanged. It is a diagonal unitary with angle-dependent order.",
      es: "P2 multiplica la amplitud de |2⟩ por $e^{i\varphi}$ y deja sin cambios los demás niveles. Es una unitaria diagonal con orden dependiente del ángulo.",
    },
    example: {
      en: "$P_2(\\varphi)(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\beta|1\\rangle+e^{i\\varphi}\\gamma|2\\rangle$.",
      es: "$P_2(\\varphi)(\\alpha|0\\rangle+\\beta|1\\rangle+\\gamma|2\\rangle)=\\alpha|0\\rangle+\\beta|1\\rangle+e^{i\\varphi}\\gamma|2\\rangle$.",
    },
  },
  CSUM: {
    id: "CSUM",
    symbol: "⊕₃",
    category: "two",
    arity: 2,
    parametric: false,
    name: { en: "Controlled modular sum", es: "Suma modular controlada" },
    shortTooltip: {
      en: "Controlled addition: |c,t⟩ → |c, (t+c) mod 3⟩.",
      es: "Suma controlada: |c,t⟩ → |c, (t+c) mod 3⟩.",
    },
    matrixTex: P([
      ["1", "0", "0", "0", "0", "0", "0", "0", "0"],
      ["0", "1", "0", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "1", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "0", "1", "0", "0", "0"],
      ["0", "0", "0", "1", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "1", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "0", "0", "0", "1", "0"],
      ["0", "0", "0", "0", "0", "0", "0", "0", "1"],
      ["0", "0", "0", "0", "0", "0", "1", "0", "0"],
    ]),
    effects: {
      en: [
        "$\\mathrm{CSUM}|c,t\\rangle = |c,(t+c)\\bmod 3\\rangle$",
        "$\\mathrm{CSUM}|1,1\\rangle = |1,2\\rangle$",
        "$\\mathrm{CSUM}|2,2\\rangle = |2,1\\rangle$",
      ],
      es: [
        "$\\mathrm{CSUM}|c,t\\rangle = |c,(t+c)\\bmod 3\\rangle$",
        "$\\mathrm{CSUM}|1,1\\rangle = |1,2\\rangle$",
        "$\\mathrm{CSUM}|2,2\\rangle = |2,1\\rangle$",
      ],
    },
    geometry: {
      en: "The control qutrit c shifts the target qutrit t cyclically by c steps modulo 3.",
      es: "El qutrit de control c desplaza cíclicamente el qutrit objetivo t en c pasos módulo 3.",
    },
    properties: {
      order: "3",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A mod-3 analogue of the two-qubit CNOT gate.",
        es: "Un análogo mód 3 de la puerta CNOT de dos qubits.",
      },
    },
    summary: {
      en: "CSUM is a 9x9 permutation on two qutrits: the control value c adds to the target level modulo 3. It creates modular entanglement and has order 3.",
      es: "CSUM es una permutación de 9x9 sobre dos qutrits: el valor de control c se suma al nivel objetivo módulo 3. Crea entrelazamiento modular y tiene orden 3.",
    },
    example: {
      en: "$\\mathrm{CSUM}(|1\\rangle\\otimes|2\\rangle)=|1\\rangle\\otimes|0\\rangle$ because $(2+1)\\bmod 3=0$.",
      es: "$\\mathrm{CSUM}(|1\\rangle\\otimes|2\\rangle)=|1\\rangle\\otimes|0\\rangle$ porque $(2+1)\\bmod 3=0$.",
    },
  },
  CSUM_DAG: {
    id: "CSUM_DAG",
    symbol: "⊖₃",
    category: "two",
    arity: 2,
    parametric: false,
    name: { en: "Inverse controlled modular sum", es: "Suma modular controlada inversa" },
    shortTooltip: {
      en: "Inverse controlled addition: |c,t⟩ → |c, (t−c) mod 3⟩.",
      es: "Suma controlada inversa: |c,t⟩ → |c, (t−c) mod 3⟩.",
    },
    matrixTex: P([
      ["1", "0", "0", "0", "0", "0", "0", "0", "0"],
      ["0", "1", "0", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "1", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "1", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "0", "1", "0", "0", "0"],
      ["0", "0", "0", "1", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "0", "0", "0", "0", "1"],
      ["0", "0", "0", "0", "0", "0", "1", "0", "0"],
      ["0", "0", "0", "0", "0", "0", "0", "1", "0"],
    ]),
    effects: {
      en: [
        "$\\mathrm{CSUM}^{\\dagger}|c,t\\rangle = |c,(t-c)\\bmod 3\\rangle$",
        "$\\mathrm{CSUM}^{\\dagger}|1,1\\rangle = |1,0\\rangle$",
        "$\\mathrm{CSUM}^{\\dagger}|2,0\\rangle = |2,1\\rangle$",
      ],
      es: [
        "$\\mathrm{CSUM}^{\\dagger}|c,t\\rangle = |c,(t-c)\\bmod 3\\rangle$",
        "$\\mathrm{CSUM}^{\\dagger}|1,1\\rangle = |1,0\\rangle$",
        "$\\mathrm{CSUM}^{\\dagger}|2,0\\rangle = |2,1\\rangle$",
      ],
    },
    geometry: {
      en: "The control qutrit c shifts the target qutrit t backwards by c steps modulo 3.",
      es: "El qutrit de control c desplaza el qutrit objetivo t hacia atrás en c pasos módulo 3.",
    },
    properties: {
      order: "3",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "The inverse of a mod-3 analogue of CNOT.",
        es: "La inversa de un análogo mód 3 de CNOT.",
      },
    },
    summary: {
      en: "CSUM† is the adjoint and inverse of CSUM, subtracting the control level from the target modulo 3. It is a permutation unitary of order 3.",
      es: "CSUM† es el adjunto y la inversa de CSUM, restando el nivel de control al objetivo módulo 3. Es una permutación unitaria de orden 3.",
    },
    example: {
      en: "$\\mathrm{CSUM}^{\\dagger}(|1\\rangle\\otimes|1\\rangle)=|1\\rangle\\otimes|0\\rangle$ because $(1-1)\\bmod 3=0$.",
      es: "$\\mathrm{CSUM}^{\\dagger}(|1\\rangle\\otimes|1\\rangle)=|1\\rangle\\otimes|0\\rangle$ porque $(1-1)\\bmod 3=0$.",
    },
  },
  CZ3: {
    id: "CZ3",
    symbol: "CZ₃",
    category: "two",
    arity: 2,
    parametric: false,
    name: { en: "Controlled-Z₃ phase gate", es: "Puerta de fase Z₃ controlada" },
    shortTooltip: {
      en: "Controlled phase: |c,t⟩ → ω^{ct}|c,t⟩.",
      es: "Fase controlada: |c,t⟩ → ω^{ct}|c,t⟩.",
    },
    matrixTex: P([
      ["1", "0", "0", "0", "0", "0", "0", "0", "0"],
      ["0", "1", "0", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "1", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "1", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "0", W, "0", "0", "0", "0"],
      ["0", "0", "0", "0", "0", `${W}^2`, "0", "0", "0"],
      ["0", "0", "0", "0", "0", "0", "1", "0", "0"],
      ["0", "0", "0", "0", "0", "0", "0", `${W}^2`, "0"],
      ["0", "0", "0", "0", "0", "0", "0", "0", W],
    ]),
    effects: {
      en: [
        "$\\mathrm{CZ}_3|c,t\\rangle = {\\omega}^{ct}|c,t\\rangle$",
        "$\\mathrm{CZ}_3|1,1\\rangle = \\omega|1,1\\rangle$",
        "$\\mathrm{CZ}_3|2,1\\rangle = \\omega^2|2,1\\rangle$",
      ],
      es: [
        "$\\mathrm{CZ}_3|c,t\\rangle = {\\omega}^{ct}|c,t\\rangle$",
        "$\\mathrm{CZ}_3|1,1\\rangle = \\omega|1,1\\rangle$",
        "$\\mathrm{CZ}_3|2,1\\rangle = \\omega^2|2,1\\rangle$",
      ],
    },
    geometry: {
      en: "Adds the phase $\omega^{ct}$ to the two-qutrit basis state without changing its populations.",
      es: "Añade la fase $\omega^{ct}$ al estado base de dos qutrits sin cambiar sus poblaciones.",
    },
    properties: {
      order: "3",
      unitary: true,
      hermitian: false,
      binaryAnalogy: {
        en: "A mod-3 analogue of the controlled-Z two-qubit gate.",
        es: "Un análogo mód 3 de la puerta controlled-Z de dos qubits.",
      },
    },
    summary: {
      en: "CZ3 is diagonal in the two-qutrit computational basis, multiplying |c,t⟩ by the root-of-unity phase $\omega^{ct}$. It is unitary, non-Hermitian in general, and has order 3.",
      es: "CZ3 es diagonal en la base computacional de dos qutrits y multiplica |c,t⟩ por la fase raíz de la unidad $\omega^{ct}$. Es unitaria, no hermítica en general y tiene orden 3.",
    },
    example: {
      en: "$\\mathrm{CZ}_3(|1\\rangle\\otimes|2\\rangle)=\\omega^2|1\\rangle\\otimes|2\\rangle$ because $1\\cdot 2=2$.",
      es: "$\\mathrm{CZ}_3(|1\\rangle\\otimes|2\\rangle)=\\omega^2|1\\rangle\\otimes|2\\rangle$ porque $1\\cdot 2=2$.",
    },
  },
  SWAP3: {
    id: "SWAP3",
    symbol: "×",
    category: "two",
    arity: 2,
    parametric: false,
    name: { en: "Full two-qutrit swap", es: "Intercambio completo de dos qutrits" },
    shortTooltip: {
      en: "Full swap: |c,t⟩ → |t,c⟩.",
      es: "Intercambio completo: |c,t⟩ → |t,c⟩.",
    },
    matrixTex: P([
      ["1", "0", "0", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "1", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "0", "0", "1", "0", "0"],
      ["0", "1", "0", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "1", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "0", "0", "0", "1", "0"],
      ["0", "0", "1", "0", "0", "0", "0", "0", "0"],
      ["0", "0", "0", "0", "0", "1", "0", "0", "0"],
      ["0", "0", "0", "0", "0", "0", "0", "0", "1"],
    ]),
    effects: {
      en: [
        "$\\mathrm{SWAP}_3|c,t\\rangle = |t,c\\rangle$",
        "$\\mathrm{SWAP}_3|0,2\\rangle = |2,0\\rangle$",
        "$\\mathrm{SWAP}_3|1,2\\rangle = |2,1\\rangle$",
      ],
      es: [
        "$\\mathrm{SWAP}_3|c,t\\rangle = |t,c\\rangle$",
        "$\\mathrm{SWAP}_3|0,2\\rangle = |2,0\\rangle$",
        "$\\mathrm{SWAP}_3|1,2\\rangle = |2,1\\rangle$",
      ],
    },
    geometry: {
      en: "Swaps the two qutrit registers completely, exchanging every level pair (c,t).",
      es: "Intercambia por completo los dos registros de qutrit, intercambiando cada par de niveles (c,t).",
    },
    properties: {
      order: "2",
      unitary: true,
      hermitian: true,
      binaryAnalogy: {
        en: "The two-qubit SWAP gate.",
        es: "La puerta SWAP de dos qubits.",
      },
    },
    summary: {
      en: "SWAP3 exchanges the two qutrit factors of a two-qutrit register. It is a real symmetric permutation, so it is unitary, Hermitian, and self-inverse.",
      es: "SWAP3 intercambia los dos factores de un registro de dos qutrits. Es una permutación real simétrica, por lo que es unitaria, hermítica y autoinversa.",
    },
    example: {
      en: "$\\mathrm{SWAP}_3(\\alpha|0,2\\rangle+\\beta|1,0\\rangle)=\\alpha|2,0\\rangle+\\beta|0,1\\rangle$.",
      es: "$\\mathrm{SWAP}_3(\\alpha|0,2\\rangle+\\beta|1,0\\rangle)=\\alpha|2,0\\rangle+\\beta|0,1\\rangle$.",
    },
  },
};

export const QUTRIT_GATE_DOCS_LIST: readonly QutritGateDoc[] = QUTRIT_GATE_IDS.map(
  (id) => QUTRIT_GATE_DOCS[id],
);

export function getQutritGateDoc(id: QutritGateId): QutritGateDoc {
  return QUTRIT_GATE_DOCS[id];
}
