import type { LabId } from "./types.ts";

// Plain-data presets for notebook lab cells. Share links were generated offline
// with the labs' own share format (envelope v1, "v1b." base64url) and the
// Axiom-T9 preset programs are copied verbatim, so the notebook never imports
// src/lib/ternary, src/lib/qutrit or src/lib/cpu (ADR-008 isolation, no bundle bloat).

export interface LabPreset {
  id: string;
  lab: LabId;
  title: { en: string; es: string };
  description: { en: string; es: string };
  link: string;
  source: string;
  qutrits: number;
}

export const LAB_PRESETS: readonly LabPreset[] = [
  {
    id: "ternary-min",
    lab: "ternary",
    title: { en: "MIN gate circuit", es: "Circuito con compuerta MIN" },
    description: { en: "Two balanced-ternary inputs A = +1 and B = −1 feed a MIN gate.", es: "Dos entradas ternarias balanceadas A = +1 y B = −1 alimentan una compuerta MIN." },
    link: "/ternary#s=v1b.eyJ2IjoxLCJsYWIiOiJ0ZXJuYXJ5IiwiZGF0YSI6eyJ2ZXJzaW9uIjoxLCJjaXJjdWl0Ijp7InN5c3RlbSI6ImJhbGFuY2VkIiwibm9kZXMiOlt7ImlkIjoiYSIsImtpbmQiOiJpbnB1dCIsImxhYmVsIjoiQSJ9LHsiaWQiOiJiIiwia2luZCI6ImlucHV0IiwibGFiZWwiOiJCIn0seyJpZCI6ImciLCJraW5kIjoiZ2F0ZSIsImdhdGUiOiJNSU4iLCJsYWJlbCI6Ik1JTiJ9LHsiaWQiOiJvIiwia2luZCI6Im91dHB1dCIsImxhYmVsIjoiWSJ9XSwiZWRnZXMiOlt7ImZyb20iOiJhIiwidG8iOiJnIiwicG9ydCI6MH0seyJmcm9tIjoiYiIsInRvIjoiZyIsInBvcnQiOjF9LHsiZnJvbSI6ImciLCJ0byI6Im8iLCJwb3J0IjowfV0sImlucHV0cyI6eyJhIjoxLCJiIjotMX19fX0",
    source: "",
    qutrits: 0,
  },
  {
    id: "qutrit-equal-superposition",
    lab: "qutrit",
    title: { en: "Equal 3-level superposition", es: "Superposición equitativa de 3 niveles" },
    description: { en: "H3 on |0⟩ prepares (|0⟩ + |1⟩ + |2⟩) / √3.", es: "H3 sobre |0⟩ prepara (|0⟩ + |1⟩ + |2⟩) / √3." },
    link: "/qutrit#s=v1b.eyJ2IjoxLCJsYWIiOiJxdXRyaXQiLCJkYXRhIjp7InNjaGVtYVZlcnNpb24iOjEsIm5hbWUiOiJRdXRyaXQgQ2lyY3VpdCIsImluaXRpYWwiOjAsIm1vZGUiOjEsInN0ZXBzIjpbeyJraW5kIjoic2luZ2xlIiwiZ2F0ZSI6IkgzIiwidGFyZ2V0IjowfV19fQ",
    source: "",
    qutrits: 1,
  },
  {
    id: "qutrit-generalized-bell",
    lab: "qutrit",
    title: { en: "Generalized Bell state", es: "Estado de Bell generalizado" },
    description: { en: "H3 on the first qutrit, then CSUM, prepares (|00⟩ + |11⟩ + |22⟩) / √3.", es: "H3 en el primer qutrit y luego CSUM preparan (|00⟩ + |11⟩ + |22⟩) / √3." },
    link: "/qutrit#s=v1b.eyJ2IjoxLCJsYWIiOiJxdXRyaXQiLCJkYXRhIjp7InNjaGVtYVZlcnNpb24iOjEsIm5hbWUiOiJRdXRyaXQgQ2lyY3VpdCIsImluaXRpYWwiOjAsIm1vZGUiOjIsInN0ZXBzIjpbeyJraW5kIjoic2luZ2xlIiwiZ2F0ZSI6IkgzIiwidGFyZ2V0IjowfSx7ImtpbmQiOiJ0d28iLCJnYXRlIjoiQ1NVTSIsImNvbnRyb2wiOjAsInRhcmdldCI6MX1dfX0",
    source: "",
    qutrits: 2,
  },
  {
    id: "qutrit-ghz3",
    lab: "qutrit",
    title: { en: "Three-qutrit GHZ state", es: "Estado GHZ de tres qutrits" },
    description: { en: "H3 followed by two CSUM gates entangles three qutrits.", es: "H3 seguido de dos compuertas CSUM entrelaza tres qutrits." },
    link: "/qutrit#s=v1b.eyJ2IjoxLCJsYWIiOiJxdXRyaXQiLCJkYXRhIjp7InNjaGVtYVZlcnNpb24iOjEsIm5hbWUiOiJRdXRyaXQgQ2lyY3VpdCIsImluaXRpYWwiOjAsIm1vZGUiOjMsInN0ZXBzIjpbeyJraW5kIjoic2luZ2xlIiwiZ2F0ZSI6IkgzIiwidGFyZ2V0IjowfSx7ImtpbmQiOiJ0d28iLCJnYXRlIjoiQ1NVTSIsImNvbnRyb2wiOjAsInRhcmdldCI6MX0seyJraW5kIjoidHdvIiwiZ2F0ZSI6IkNTVU0iLCJjb250cm9sIjoxLCJ0YXJnZXQiOjJ9XX19",
    source: "",
    qutrits: 3,
  },
  {
    id: "cpu-fibonacci",
    lab: "cpu",
    title: { en: "Fibonacci sequence", es: "Sucesión de Fibonacci" },
    description: { en: "Computes F(10) = 55 in R0 and stores the sequence in RAM.", es: "Calcula F(10) = 55 en R0 y guarda la sucesión en RAM." },
    link: "",
    source: "; Fibonacci F(10) = 55\nLDI R1, 10\nLDI R2, 0\nLDI R3, 1\nLDI R4, 2\nLDI R5, 100\nLDI R0, 0\nSTORE R2, R5, R0\nLDI R6, 1\nSTORE R3, R5, R6\n\nfib_loop:\nCMP R4, R1\nJPOS fib_done\nADD R7, R2, R3\nMOV R2, R3\nMOV R3, R7\nSTORE R3, R5, R4\nADDI R4, 1\nJMP fib_loop\n\nfib_done:\nMOV R0, R3\nHALT\n",
    qutrits: 0,
  },
  {
    id: "cpu-array-sum",
    lab: "cpu",
    title: { en: "Balanced ternary array sum", es: "Suma de arreglo ternario balanceado" },
    description: { en: "Sums [10, −5, 3, −2, 20] = 26 into R0.", es: "Suma [10, −5, 3, −2, 20] = 26 en R0." },
    link: "",
    source: "; Array sum of [10, -5, 3, -2, 20] = 26\nLDI R1, 5\nLDI R2, 0\nLDI R3, 0\nLDI R4, data_arr\n\nsum_loop:\nCMP R1, R3\nJZ sum_done\nLOAD R5, R4, R3\nADD R2, R2, R5\nADDI R3, 1\nJMP sum_loop\n\nsum_done:\nMOV R0, R2\nHALT\n\ndata_arr:\n.word 10, -5, 3, -2, 20\n",
    qutrits: 0,
  },
  {
    id: "cpu-sign-classifier",
    lab: "cpu",
    title: { en: "Ternary sign classifier (BR3)", es: "Clasificador de signo ternario (BR3)" },
    description: { en: "Uses the 3-way branch BR3 to count negative, zero and positive values.", es: "Usa el salto ternario de 3 vías BR3 para contar valores negativos, cero y positivos." },
    link: "",
    source: "; Classify [-3, 0, 5, -1, 0, 2, 0]\nLDI R1, 7\nLDI R2, 0\nLDI R3, 0\nLDI R4, 0\nLDI R5, 0\nLDI R6, class_arr\nLDI R7, 0\n\nclassify_loop:\nCMP R1, R2\nJZ classify_done\nLOAD R8, R6, R2\nCMP R8, R7\nBR3 is_neg, is_zero, is_pos\n\nis_neg:\nADDI R3, 1\nJMP classify_next\n\nis_zero:\nADDI R4, 1\nJMP classify_next\n\nis_pos:\nADDI R5, 1\nJMP classify_next\n\nclassify_next:\nADDI R2, 1\nJMP classify_loop\n\nclassify_done:\nLDI R6, 200\nSTORE R3, R6, R7\nLDI R8, 1\nSTORE R4, R6, R8\nLDI R8, 2\nSTORE R5, R6, R8\nMOV R0, R5\nHALT\n\nclass_arr:\n.word -3, 0, 5, -1, 0, 2, 0\n",
    qutrits: 0,
  },
  {
    id: "cpu-factorial",
    lab: "cpu",
    title: { en: "Recursive factorial", es: "Factorial recursivo" },
    description: { en: "CALL, RET, PUSH and POP compute 6! = 720.", es: "CALL, RET, PUSH y POP calculan 6! = 720." },
    link: "",
    source: "; Factorial(6) = 720\nLDI R1, 6\nCALL fact\nHALT\n\nfact:\nLDI R2, 1\nCMP R1, R2\nJNEG fact_base\nJZ fact_base\n\nPUSH R1\nSUB R1, R1, R2\nCALL fact\nPOP R2\nMUL R0, R2, R0\nRET\n\nfact_base:\nLDI R0, 1\nRET\n",
    qutrits: 0,
  },
];

export function presetsForLab(lab: LabId): LabPreset[] {
  return LAB_PRESETS.filter((p) => p.lab === lab);
}

export function findLabPreset(id: string): LabPreset | undefined {
  return LAB_PRESETS.find((p) => p.id === id);
}
