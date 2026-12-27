# Status · 27 December 2026, 19:26

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: 6.1.179**, since 27 December, 08:20 (nlu-demo tag `webmeet-6.1.179`, build `6f82e64a3ef5757a`; all 378 public files equal to the checked ones at 08:22, and all three models answer there). wireVSS and toolVSS are those of 6.0.178; toolLLM is new. **The review measured 6.0.178 on its hidden sets at 08:10** ([review.md](review.md)): better on most rows, worse on remarks that ask for nothing. toolLLM is not measured there yet. The owner agreed to the publication on 26 December, 23:34.

| Model | File | How it was fitted |
| --- | --- | --- |
| wireVSS | `596a89a0a114…`, also `models/review/candidate.zip` | five layers of attention; the mean of three passes from `v38`, step 0.0002, seed 731 (`gpu-3f83c29e8ab1`) |
| toolVSS | `bab9d03d9ab6…`, `models/toolVSS/weights/starts162.zip` | two layers of attention in place of the sum; third pass, step 0.0003 (`gpu-ee40efa41013`) |
| toolLLM | `runs/compare/gemma-v40.gguf`, 292 MB, on the page in seven parts | FunctionGemma 270M; one pass over the same rows from its second fit (`gpu-1599ca2084cc`) |
| wireVSA | not on the page | its fit on all the rows was stopped at 11:55, after two of three passes (76.2% of 3,000 unseen requests whole; wireVSS ends at 79.4): it chose each argument by attention over the wires, as wireVSS does, and only the tool was predicted as a VSA point. The whole call as one VSA vector works where the policy makes the code of each wire: 71.5 and 71.2 of the unseen requests in small trials, wireVSS 74.4 ([vsa-calls](tools/simulation/vsa-calls/README.md)) |
| textVSA | not on the page | small trials since 12:48: wireVSS that reads the words of a message, with their meaning from DistilBERT, in place of its syntax. With the table of words alone 78.8 of the unseen requests, and 81.3 where the call comes out as one VSA vector; wireVSS 74.4 on the same rows; second fits 80.9 and 73.8. The page can run it (models/textVSA). The big trainer on the small data: 82.1; on all the data, after three passes, 80.7, and 56.2 of the whole drawings: it learns the names of the rows by heart (200 graphs: 49.0 with their own names, 82.5 with names of the rows). With names that change, after one more pass (19:19): whole drawings 62.4 (56.2 before; wireVSS 72.8), changes 93.3, rare operations 84.9, negations 78.7, impossible requests 95.0, a node lost 0.4. The memory guard stopped the fit there; its second pass runs since 19:21 (`gpu-46a75caffcb4`) |

The same for all: 905,390 packed rows, 845,157 trained and the rest kept out; the list of words of the same day (7,232); wires written as TYPE + KEY ⊙ value and read in the order of their references; no table of words; 74 tools, version 20 of execution, tools of `d9d010c`, splitter `cutter-r3.json`.

## Measured, in percent

All played with the tools of the page; toolLLM on 27 December, 07:20 to 07:35.

| | cases | wireVSS 5.0.177 | **wireVSS 6.0.178** | toolVSS 5.0.177 | **toolVSS 6.0.178** | **toolLLM 6.1.179** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| whole drawings right | 1,049 | 69.9 | **72.8** | 57.5 | **67.1** | **77.2** |
| a node that should stay is gone | 1,049 | 0.5 | **0.5** | 0.5 | **0.6** | **0.2** |
| changes to a drawing right | 300 | 93.0 | **94.3** | 88.0 | **93.3** | **92.3** |
| rare operations right | 325 | 68.9 | **77.5** | 54.8 | **79.4** | **90.8** |
| ends of arrows not said by name | 272 | 62.9 | **68.4** | 52.2 | **61.8** | **84.2** |
| requests no tool can serve: said so | 40 | 45.0 | **85.0** | 60.0 | **77.5** | **100** |
| negations exact | 89 | 74.2 | **83.1** | 67.4 | **76.4** | **85.4** |
| a node that was to be left alone is changed | 89 | 5.6 | **2.2** | 14.6 | **9.0** | **3.4** |
| questions of fact right | 202 | 88.6 | **91.1** | 89.6 | **91.6** | **98.5** |
| round 17, kept out, right | 457 | 56.5 | **63.9** | 49.0 | **60.6** | **81.0** |
| written messages kept out of the fits, right | 1,918 | 86.3 | **89.7** | 82.2 | **86.5** | **95.2** |

Twelve of the 202 questions of fact stood word for word in old training rows of every model here (found 27 December, 14:29). Without them: wireVSS 90.5, toolVSS 91.1, toolLLM 98.4. No fit reads them from now on.

- The first four rows are development sets, read many times; the rare and impossible requests were used to compare candidates; the last two are by the writers of the training data, so easier than real use. None is a proof of real use.
- wireVSS: the mean of the passes was taken over the third pass: better on eight of these eleven rows, with 5 nodes lost against 7 in 1,049. The third pass is better on rare operations (79.7), round 17 (65.0) and, by one case, questions of fact.
- toolVSS is some 1 to 8 points under wireVSS, 5.7 on whole drawings and not the 2 to 3 hoped for, and a little above it on the rare operations and the questions of fact.
- **In headless Chromium**, the ten replay stories with each model: no node lost, no page error; 155 nodes and 162 arrows with wireVSS, 156 and 168 with toolVSS. A reply takes some 0.1 to 0.2 s with toolVSS and 0.3 to 0.5 s with wireVSS, syntax included. No phone was tried.
- **toolLLM in the page:** the ten stories, 110 messages, no node lost, no page error. A prediction takes 570 ms, against 78 for wireVSS and 29 for toolVSS; a message 1.7 s on average, against 0.23 and 0.09, slowest 3.1 s. 1.4% of its calls name something that is not there and are refused. Edits fell with this fit, 95.3 to 92.3.
- **Page and trainer score alike:** `exact.sh`, largest difference of a score 1.6e-5. 418 tests pass.

## The tools for 6.2.180, on `main`, not on the page

Tools of `7f7b2ce`; the two published archives, in percent. The rows that are not here did not move.

| | cases | wireVSS | toolVSS |
| --- | ---: | ---: | ---: |
| whole drawings right | 1,049 | 72.8 | 67.1 |
| negations exact | 89 | 84.3 | 77.5 |
| written messages kept out of the fits, right | 1,918 | 89.8 | 86.5 |
| of these, a node that should stay is gone | 1,918 | 0.2 | 0.2 |
| a remark that asks for nothing: drawing untouched | 80 | 67.5 | 58.8 |
| a request in nearly the same words: done | 80 | 91.2 | 90.0 |
| a node told by its place ("the last one on the right") | 45 | 91.1 | 91.1 |
| "delete all but X", 16 ways to say it: X is lost | 16 | 0 | 0 |

- The last four sets are of this morning, written after the review of 08:10, and their failures are read. Before the repairs X was lost in 8 of the 16.
- "Delete all the boxes including X" deleted only X; "hangs off X" passed for a wish to delete. Both repaired. Of 2,308 taught deletions with "off", "out", "away" or "go" none is lost.
- "Keep only X" now means that the others go. No published policy was taught to ask for it.
- Since `c8a9479` the tools hold version 20 of execution only; what older versions and the experiments of December used is in the history. Same rows, same calls, 414 tests pass.
- **Being rebuilt since 11:01 for the next fit:** every written conversation, with rounds 24 and 25 of this morning (4,109 conversations: remarks in words of a request, nodes told by place, exceptions, "connect them"). The list of words is remade: 7,538.

## Known wrong on the page

- "Add two nodes and connect them" connects the whole drawing (plan, problem 9).
- "Clear everything but X", in several wordings, is refused with a hint at the wording that works; nothing is deleted.
- "Regulation you must not erase" still deletes: the reader takes "regulation" for a verb.
- "Give every node a different colour", "delete a random node": said to be impossible, nothing done. "Double the number of nodes" is answered with their number, and "add nodes until there are 10" with a hint about names.
- After Auto-draw is off, "Depot as well." following "Make Orders red." is only acknowledged: the model does not see the message before.
- With an interview question open, some sentences of a story are taken for its answer and not drawn (plan, problem 8).
