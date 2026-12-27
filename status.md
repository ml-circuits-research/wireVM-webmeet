# Status · 27 December 2026, 03:52

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: 6.0.178**, since 27 December, 03:49 (nlu-demo tag `webmeet-6.0.178`, build `9a81f738710e4caf`; all 375 public files equal to the checked ones at 03:50). Both local models are new. **No sealed table of the review stands behind it**: its session was not open. The owner left the choices and the publication of the night to this session on 26 December, 23:34, to try the models by hand.

| Model | File | How it was fitted |
| --- | --- | --- |
| wireVSS | `596a89a0a114…`, also `models/review/candidate.zip` | five layers of attention; the mean of three passes from `v38`, step 0.0002, seed 731 (`gpu-3f83c29e8ab1`) |
| toolVSS | `bab9d03d9ab6…`, `models/toolVSS/weights/starts162.zip` | two layers of attention in place of the sum; third pass, step 0.0003 (`gpu-ee40efa41013`) |
| toolLLM | not on the page | **being fitted** (`gpu-1599ca2084cc`): one pass over the same rows from its second fit; step 950 of 13,187 at 03:51, so it ends about 07:40, then it is measured |

The same for all: 905,390 packed rows, 845,157 trained and the rest kept out; the list of words of the same day (7,232); wires written as TYPE + KEY ⊙ value and read in the order of their references; no table of words; 74 tools, version 20 of execution, tools of `d9d010c`, splitter `cutter-r3.json`.

## Measured, in percent

The four VSS models were played with the tools of the page. toolLLM's column is that of 26 December, 18:17, with older tools; it is measured again after its fit.

| | cases | wireVSS 5.0.177 | **wireVSS 6.0.178** | toolVSS 5.0.177 | **toolVSS 6.0.178** | toolLLM, second fit |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| whole drawings right | 1,049 | 69.9 | **72.8** | 57.5 | **67.1** | 76 |
| a node that should stay is gone | 1,049 | 0.5 | **0.5** | 0.5 | **0.6** | |
| changes to a drawing right | 300 | 93.0 | **94.3** | 88.0 | **93.3** | 95 |
| rare operations right | 325 | 68.9 | **77.5** | 54.8 | **79.4** | 88 |
| ends of arrows not said by name | 272 | 62.9 | **68.4** | 52.2 | **61.8** | 83 |
| requests no tool can serve: said so | 40 | 45.0 | **85.0** | 60.0 | **77.5** | 100 |
| negations exact | 89 | 74.2 | **83.1** | 67.4 | **76.4** | 87 |
| a node that was to be left alone is changed | 89 | 5.6 | **2.2** | 14.6 | **9.0** | |
| questions of fact right | 202 | 88.6 | **91.1** | 89.6 | **91.6** | 98 |
| round 17, kept out, right | 457 | 56.5 | **63.9** | 49.0 | **60.6** | 78 |
| written messages kept out of the fits, right | 1,918 | 86.3 | **89.7** | 82.2 | **86.5** | |

- The first four rows are development sets, read many times; the rare and impossible requests were used to compare candidates; the last two are by the writers of the training data, so easier than real use. None is a proof of real use.
- wireVSS: the mean of the passes was taken over the third pass: better on eight of these eleven rows, with 5 nodes lost against 7 in 1,049. The third pass is better on rare operations (79.7), round 17 (65.0) and, by one case, questions of fact.
- toolVSS is some 1 to 8 points under wireVSS, 5.7 on whole drawings and not the 2 to 3 hoped for, and a little above it on the rare operations and the questions of fact.
- **In headless Chromium**, the ten replay stories with each model: no node lost, no page error; 155 nodes and 162 arrows with wireVSS, 156 and 168 with toolVSS. A reply takes some 0.1 to 0.2 s with toolVSS and 0.3 to 0.5 s with wireVSS, syntax included. No phone was tried.
- **Page and trainer score alike:** `exact.sh`, largest difference of a score 1.6e-5. 418 tests pass.

## Known wrong on the page

- "Add two nodes and connect them" connects the whole drawing (plan, problem 9).
- "Clear everything but X", in several wordings, is refused with a hint at the wording that works; nothing is deleted.
- "Regulation you must not erase" still deletes: the reader takes "regulation" for a verb.
- "Give every node a different colour", "delete a random node": said to be impossible, nothing done. "Double the number of nodes" is answered with their number, and "add nodes until there are 10" with a hint about names.
- After Auto-draw is off, "Depot as well." following "Make Orders red." is only acknowledged: the model does not see the message before.
- With an interview question open, some sentences of a story are taken for its answer and not drawn (plan, problem 8).
