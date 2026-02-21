;redcode
;name Dwarf
;author A.K. Dewdney
;strategy Classic bomber — drops DAT bombs every 4 cells
ADD #4, $3
MOV $2, @2
JMP $-2, $0
DAT #0, #0
