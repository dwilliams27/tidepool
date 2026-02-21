;redcode
;name Mice
;author Chip Wendell
;strategy Classic replicator — copies itself and forks to the copy
DAT #0, #0
SPL $0, $0
MOV #12, $-1
DJN $3, $-1
SPL @-3, $0
ADD #653, $-4
JMZ $-5, $-4
MOV #0, $-6
ORG 1
