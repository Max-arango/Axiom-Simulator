# ADR-009: Axiom-T9 Virtual CPU ISA

## Status
Approved

## Context
We need a balanced ternary virtual CPU to execute low-level qutrit control logic and general-purpose ternary programs.

## Specification

### 1. Word Representation
- **Width:** 9 balanced trits ($t_8, t_7, \dots, t_0$).
- **Range:** $[-9841, +9841]$ (Total $3^9 = 19,683$ values).
- **Layout:** MSB-first. $t_8$ is $3^8$, $t_0$ is $3^0$.
- **Arithmetic:** Modular wrap around $[-9841, +9841]$. Overflow flag (OF) set if the mathematical result exceeds this range.

### 2. Registers
- **General Purpose:** R0 to R8 (9 registers).
  - Encoded using 2 trits in instructions. 2-trit range is $[-4, +4]$.
  - Mapping: `index = value + 4`.
- **Special Purpose:**
  - **PC (Program Counter):** 0 to 728.
  - **SP (Stack Pointer):** 0 to 728. Initialized to 728. Grows downward.
  - **SF (Sign Flag):** $\in \{-1, 0, +1\}$. Updated by most operations.
  - **OF (Overflow Flag):** Boolean.

### 3. Memory Map
- **RAM:** 729 words ($3^6$), addresses $0 \dots 728$.
- **Architecture:** Von Neumann (unified code and data).

### 4. Instruction Encoding
Instructions are 1, 2, or 4 words long.
- **Opcode:** Top 3 trits ($t_8, t_7, t_6$) of the first word. Range $[-13, +13]$.

#### Instruction Formats
- **Format R (1 word):** `[op(3)][rd(2)][ra(2)][rb(2)]`
- **Format I (1 word):** `[op(3)][rd(2)][imm4(4)]` (imm4 range $[-40, +40]$)
- **Format Ext2 (2 words):**
  - Word 0: `[op(3)][rd(2)][0000]`
  - Word 1: `[immediate9(9)]`
- **Format Ext4 (4 words):**
  - Word 0: `[op(3)][000000]`
  - Word 1: `[addr1(9)]`
  - Word 2: `[addr2(9)]`
  - Word 3: `[addr3(9)]`

### 5. Opcode Table

| Opcode | Mnemonic | Format | Description |
| :--- | :--- | :--- | :--- |
| -13 | NOP | R | No operation. |
| -12 | HALT | R | Stop execution. |
| -11 | LDI | Ext2 | `rd = imm9`. Sets SF, OF=false. |
| -10 | ADDI | I | `rd = wrap9(rd + imm4)`. Sets SF, OF. |
| -9 | MOV | R | `rd = ra`. Sets SF, OF=false. |
| -8 | LOAD | R | `addr = ra + rb`. `rd = RAM[addr]`. Sets SF, OF=false. |
| -7 | STORE | R | `addr = ra + rb`. `RAM[addr] = rd`. |
| -6 | PUSH | R | `RAM[SP] = ra; SP--`. |
| -5 | POP | R | `SP++; rd = RAM[SP]`. Sets SF, OF=false. |
| -4 | ADD | R | `rd = wrap9(ra + rb)`. Sets SF, OF. |
| -3 | SUB | R | `rd = wrap9(ra - rb)`. Sets SF, OF. |
| -2 | NEG | R | `rd = -ra`. Sets SF, OF=false. |
| -1 | MUL | R | `rd = wrap9(ra * rb)`. Sets SF, OF. |
| 0 | MIN | R | `rd = tritwise_min(ra, rb)`. Sets SF, OF=false. |
| +1 | MAX | R | `rd = tritwise_max(ra, rb)`. Sets SF, OF=false. |
| +2 | SHL | R | Shift left. `OF = (discarded_msb != 0)`. Sets SF. |
| +3 | SHR | R | Shift right (divide by 3 toward 0). Sets SF, OF=false. |
| +4 | CMP | R | `SF = sign(ra - rb)`. OF=false. |
| +5 | JMP | Ext2 | `PC = imm9`. |
| +6 | JZ | Ext2 | `if SF == 0: PC = imm9`. |
| +7 | JNEG | Ext2 | `if SF == -1: PC = imm9`. |
| +8 | JPOS | Ext2 | `if SF == +1: PC = imm9`. |
| +9 | BR3 | Ext4 | `if SF==-1: PC=imm9_1; elif SF==0: PC=imm9_2; else: PC=imm9_3`. |
| +10 | CALL | Ext2 | `PUSH(PC+2); PC = imm9`. |
| +11 | RET | R | `PC = POP()`. |
| +12 | RESERVED | - | Trap INVALID_OPCODE. |
| +13 | RESERVED | - | Trap INVALID_OPCODE. |

### 6. Trap Semantics
- `OUT_OF_BOUNDS`: Memory access or PC/SP outside $[0, 728]$.
- `STACK_OVERFLOW`: `PUSH` when `SP < 0`.
- `STACK_UNDERFLOW`: `POP` when `SP >= 728`.
- `INVALID_OPCODE`: Reserved opcode or unknown format.
- `MAX_CYCLES`: Execution limit exceeded.
