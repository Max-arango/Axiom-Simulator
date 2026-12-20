export interface CpuPreset {
  id: string;
  name: string;
  description: string;
  source: string;
  expectedNotes: string;
}

export const CPU_PRESETS: CpuPreset[] = [
  {
    id: 'fibonacci',
    name: 'Fibonacci Sequence',
    description: 'Computes Fibonacci numbers up to F(10) = 55 in R0 and stores sequence in RAM.',
    source: `
; Fibonacci F(10) = 55
LDI R1, 10
LDI R2, 0
LDI R3, 1
LDI R4, 2
LDI R5, 100
LDI R0, 0
STORE R2, R5, R0
LDI R6, 1
STORE R3, R5, R6

fib_loop:
CMP R4, R1
JPOS fib_done
ADD R7, R2, R3
MOV R2, R3
MOV R3, R7
STORE R3, R5, R4
ADDI R4, 1
JMP fib_loop

fib_done:
MOV R0, R3
HALT
`,
    expectedNotes: 'R0 should equal 55 (F(10)), RAM[100..110] contains Fibonacci sequence.',
  },
  {
    id: 'array-sum',
    name: 'Balanced Ternary Array Sum',
    description: 'Sums an array of balanced ternary numbers including negative and positive values stored via .word in RAM, result in R0.',
    source: `
; Array sum of [10, -5, 3, -2, 20] = 26
LDI R1, 5
LDI R2, 0
LDI R3, 0
LDI R4, data_arr

sum_loop:
CMP R1, R3
JZ sum_done
LOAD R5, R4, R3
ADD R2, R2, R5
ADDI R3, 1
JMP sum_loop

sum_done:
MOV R0, R2
HALT

data_arr:
.word 10, -5, 3, -2, 20
`,
    expectedNotes: 'R0 should equal 26.',
  },
  {
    id: 'ternary-sign-classifier',
    name: 'Ternary Sign Classifier (BR3)',
    description: 'Uses CMP and 3-way ternary branch (BR3) to classify negative, zero, and positive numbers into counters.',
    source: `
; Classify [-3, 0, 5, -1, 0, 2, 0]
LDI R1, 7
LDI R2, 0
LDI R3, 0
LDI R4, 0
LDI R5, 0
LDI R6, class_arr
LDI R7, 0

classify_loop:
CMP R1, R2
JZ classify_done
LOAD R8, R6, R2
CMP R8, R7
BR3 is_neg, is_zero, is_pos

is_neg:
ADDI R3, 1
JMP classify_next

is_zero:
ADDI R4, 1
JMP classify_next

is_pos:
ADDI R5, 1
JMP classify_next

classify_next:
ADDI R2, 1
JMP classify_loop

classify_done:
LDI R6, 200
STORE R3, R6, R7
LDI R8, 1
STORE R4, R6, R8
LDI R8, 2
STORE R5, R6, R8
MOV R0, R5
HALT

class_arr:
.word -3, 0, 5, -1, 0, 2, 0
`,
    expectedNotes: 'RAM[200]=2 (neg), RAM[201]=3 (zero), RAM[202]=2 (pos), R0=2.',
  },
  {
    id: 'recursive-factorial',
    name: 'Recursive Factorial',
    description: 'Uses CALL, RET, PUSH, POP to compute factorial(6) = 720 via recursion.',
    source: `
; Factorial(6) = 720
LDI R1, 6
CALL fact
HALT

fact:
LDI R2, 1
CMP R1, R2
JNEG fact_base
JZ fact_base

PUSH R1
SUB R1, R1, R2
CALL fact
POP R2
MUL R0, R2, R0
RET

fact_base:
LDI R0, 1
RET
`,
    expectedNotes: 'R0 should equal 720.',
  },
];

export function getPreset(id: string): CpuPreset | undefined {
  return CPU_PRESETS.find((p) => p.id === id);
}
