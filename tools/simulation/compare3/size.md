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

Not run yet.
