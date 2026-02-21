// Full Redcode instruction set reference for LLM prompts.
// Derived from the actual VM semantics in @tidepool/vm.

export const REDCODE_REFERENCE = `## Redcode Instruction Set Reference

### Memory Model
- Circular memory of 8000 cells (default). All addresses wrap modulo core size.
- Each cell holds one instruction with: opcode, A-mode, A-value, B-mode, B-value.
- Uninitialized cells are DAT $0, $0 (executing DAT kills the process).

### Addressing Modes
- # (IMMEDIATE): The value itself. #5 means the literal number 5.
- $ (DIRECT): Relative offset from current PC. $3 means the cell 3 positions ahead. This is the default if no prefix is given.
- @ (B-INDIRECT): Read the B-field of the cell at the direct address, then use that as a further offset from that cell.
- * (A-INDIRECT): Read the A-field of the cell at the direct address, then use that as a further offset from that cell.

IMPORTANT: Do NOT combine mode prefixes. Use @2 not @$2. Use *3 not *$3.

### Instructions

**DAT A, B** — Data. Does nothing; executing DAT kills the process. Used as a bomb or data storage.

**MOV A, B** — Move/Copy.
- If A-mode is # (immediate): copies A-value into the B-field of the destination cell.
- Otherwise: copies the entire instruction at the A-address to the B-address.

**ADD A, B** — Add.
- If A-mode is # (immediate): adds A-value to the B-field of the destination cell.
- Otherwise: adds both A-field and B-field of source to destination (pairwise).

**SUB A, B** — Subtract. Same semantics as ADD but subtracts.

**JMP A, B** — Jump. Sets PC to the A-address. B-field is ignored.

**JMZ A, B** — Jump if Zero. If the B-field of the cell at B-address is zero, jump to A-address.

**JMN A, B** — Jump if Not Zero. If the B-field of the cell at B-address is not zero, jump to A-address.

**DJN A, B** — Decrement and Jump if Not Zero. Decrements the B-field of the cell at B-address, then jumps to A-address if the result is not zero.

**CMP A, B** (also SEQ) — Compare / Skip if Equal.
- If A-mode is # (immediate): compares A-value with the B-value of the cell at B-address.
- Otherwise: compares entire instructions at A-address and B-address.
- If equal, skips the next instruction (PC += 2 instead of PC += 1).

**SNE A, B** — Skip if Not Equal. Opposite of CMP — skips if the values are NOT equal.

**SLT A, B** — Skip if Less Than. If the B-value of the cell at A-address is less than the B-value of the cell at B-address, skip the next instruction.

**SPL A, B** — Split. Forks a new process at A-address. The current process continues at PC+1, and the new process starts at the A-address. Max 64 processes per warrior.

**NOP A, B** — No operation. Does nothing, advances PC.

### Warrior File Format
- Comments start with ;
- Directives: ;name <name>, ;author <author>, ;strategy <description>
- Entry point: ORG <offset> (0-indexed from first instruction)
- One instruction per line
- Negative values are allowed (e.g., $-2 means 2 cells behind)

### Example Warriors

Imp (simplest self-replicator):
\`\`\`
MOV $0, $1
\`\`\`

Dwarf (classic bomber):
\`\`\`
ADD #4, $3
MOV $2, @2
JMP $-2, $0
DAT #0, #0
\`\`\``;
