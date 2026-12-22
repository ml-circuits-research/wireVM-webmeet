# R33.5 literal addresses

Each row preserves the exact case and address. Counts are typed action occurrences before epoch repetition. L means an explicit node label, P a standalone shape primitive, N a shape edit on a just-created node and E a shape edit on a pre-existing one. Relabelling is recorded separately in the JSON. The last column counts the expanded story input, including retained originals.

| Literal | Editor L | P | N | E | Exchange L | P | N | E | Order32 E | Balanced supplement L | E | Stories E |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| literal.arrow | 0 | 0 | 212 | 197 | 0 | 0 | 4 | 4 | 0 | 0 | 0 | 0 |
| literal.box | 0 | 165 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| literal.callout | 0 | 0 | 196 | 184 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| literal.chevron | 0 | 0 | 174 | 169 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 |
| literal.circle | 0 | 158 | 3010 | 363 | 0 | 8 | 41 | 6 | 58 | 29 | 29 | 88 |
| literal.Cloud | 359 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| literal.cloud | 0 | 0 | 172 | 172 | 0 | 0 | 0 | 8 | 61 | 18 | 18 | 103 |
| literal.cross | 0 | 0 | 180 | 175 | 0 | 0 | 2 | 4 | 0 | 0 | 0 | 0 |
| literal.Database | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| literal.database | 0 | 0 | 174 | 183 | 0 | 0 | 2 | 6 | 0 | 0 | 0 | 0 |
| literal.diamond | 0 | 154 | 3119 | 357 | 0 | 2 | 36 | 3 | 64 | 22 | 22 | 110 |
| literal.document | 0 | 0 | 179 | 179 | 0 | 0 | 2 | 0 | 70 | 17 | 17 | 115 |
| literal.ellipse | 0 | 159 | 2768 | 385 | 0 | 0 | 26 | 4 | 53 | 29 | 29 | 108 |
| literal.hexagon | 0 | 154 | 2591 | 329 | 0 | 2 | 21 | 2 | 53 | 18 | 18 | 100 |
| literal.node | 0 | 156 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| literal.Note | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| literal.note | 0 | 0 | 170 | 181 | 0 | 0 | 2 | 5 | 0 | 0 | 0 | 0 |
| literal.octagon | 0 | 0 | 449 | 211 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| literal.oval | 0 | 156 | 2297 | 204 | 0 | 7 | 35 | 8 | 0 | 0 | 0 | 0 |
| literal.parallelogram | 0 | 0 | 174 | 180 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 |
| literal.pentagon | 0 | 0 | 471 | 175 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 |
| literal.rectangle | 0 | 227 | 2865 | 352 | 0 | 4 | 30 | 4 | 0 | 0 | 0 | 0 |
| literal.rounded | 0 | 130 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| literal.shield | 0 | 0 | 171 | 176 | 0 | 0 | 2 | 4 | 0 | 0 | 0 | 0 |
| literal.square | 0 | 143 | 2356 | 372 | 0 | 0 | 26 | 2 | 52 | 29 | 29 | 89 |
| literal.Star | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| literal.star | 0 | 172 | 2827 | 395 | 0 | 6 | 15 | 11 | 71 | 26 | 26 | 114 |
| literal.terminator | 0 | 0 | 185 | 166 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| literal.trapezoid | 0 | 0 | 180 | 185 | 0 | 0 | 4 | 4 | 0 | 0 | 0 | 0 |
| literal.triangle | 0 | 137 | 2904 | 342 | 0 | 0 | 29 | 2 | 64 | 27 | 27 | 105 |

## Supervised action occurrences across three passes

Each row combines the full continuation data repeated three times with the recorded rehearsal sample for that seed. Both policies used the same sample. Order32 uses scene order. Order33 uses request order. The repeated controls have their own counts in training.json. The exchange parent and the argument-only fit are separate stages.

| Continuation | Seed | Turns presented | L | P | N | E | Existing edits recorded as named |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| order32 | 731 | 10824 | 0 | 23 | 199 | 1677 | 1512 |
| order32 | 732 | 10824 | 0 | 21 | 179 | 1680 | 1512 |
| order32 | 733 | 10824 | 2 | 22 | 170 | 1679 | 1512 |
| order33 | 731 | 14820 | 0 | 32 | 240 | 2580 | 2370 |
| order33 | 732 | 14820 | 4 | 38 | 249 | 2564 | 2370 |
| order33 | 733 | 14820 | 1 | 33 | 236 | 2564 | 2370 |
| balanced34 | 731 | 19854 | 647 | 46 | 324 | 2373 | 1728 |
| balanced34 | 732 | 19854 | 649 | 43 | 295 | 2367 | 1728 |
| balanced34 | 733 | 19854 | 649 | 48 | 328 | 2374 | 1728 |
