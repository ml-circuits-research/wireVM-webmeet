# Is toolVSS too small, or is it the sum?

Asked by the owner on 26 December 2026. Of the rows it was trained on toolVSS gets 69 in 100 right, wireVSS 96, so toolVSS is not short of data. Two causes were left, and they foretell different things:

- **size**: 2.5 million numbers against 5.1; what it remembers of a request is one row of 192 numbers;
- **the reading**: it adds up the wires of a request and decides from the sum, where wireVSS goes back to any wire at every step.

Three fits on the same rows (15 in 100 of the written conversations under version 19), in the same order, with 8 passes and the same step. What the two policies share starts from the same weights, those of toolVSS on the rows of `v37`; the part between the wires and the decision is made new.

| Fit | `FORM` | Numbers | Reads |
| --- | --- | ---: | --- |
| small sum, as today | `sum:192:384:384` | 2.5 M | one sum |
| large sum, its memory four times as wide | `sum:768:1024:1408` | 4.7 M | one sum |
| one block of attention | `blocks:1:2048` | 3.0 M | any wire at every step |

Looked at first: rows right among 20,000 trained ones, then among conversations never trained.

- The large sum comes near the wireVSS of today: it was too small.
- The large sum stays and one block rises: the sum is the cause, and more of it does not help.
- Both rise: both count, and the distance between them says how much.

The shared part was trained around a sum, which favours the first two fits. A difference of two or three points is within what two fits of one kind differ by.

## Result

Run on 26 December, 14:43 to 15:33 (jobs `gpu-fe47eeac5019`, `gpu-861dd64d61f7`, `gpu-c237ed6f2afe`), 77,429 rows, eight passes each.

| Fit | Numbers | Trained rows right, of 20,000 | Never trained, of 3,000 |
| --- | ---: | ---: | ---: |
| small sum, as today | 2,486,219 | 15,544 (78%) | 1,592 (53%) |
| large sum | 4,726,027 | 15,704 (79%) | 1,584 (53%) |
| one block of attention | 2,953,739 | 18,311 (92%) | 1,773 (59%) |

The second case: **the sum is the cause.** Almost twice the numbers change nothing; one block that can go back to any wire, with fewer numbers than the large sum and a start that favoured the other two, learns 13 to 14 in 100 more of what it is taught and 6 in 100 more of what it is not. One fit of each kind.

What follows: toolVSS is not made larger. It stays as the reference in the comparison. A small policy for a phone is to be sought as a wireVSS with fewer blocks, not as a larger sum.
