# Status · 28 December 2026, 08:10

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: 6.3.181**, since 28 December, 08:10 (nlu-demo tag `webmeet-6.3.181`, build `bdf9b4365868baf1`). textVSA is fitted anew and runs without the syntactic reader: syntacticChunker, 9.1 MB, cuts the message and gives the tools the groups of words, and the page downloads 22.8 MB in place of 56.4. wireVSS, toolVSS and toolLLM keep their weights. wireVSS stays the model a visitor starts with. No sealed table of the review stands behind it: its hidden sets were last run on 6.0.178. The owner agreed to the publication on 26 December, 23:34.

| Model | File | How it was fitted |
| --- | --- | --- |
| wireVSS | `596a89a0a114…`, also `models/review/candidate.zip` | five layers of attention; the mean of three passes from `v38`, step 0.0002, seed 731 (`gpu-3f83c29e8ab1`) |
| textVSA | `3d9a517b4914…`, `models/textVSA/weights/starts162.zip`, 10 MB | words in, the call out as one VSA vector. From the weights of 6.2.180: three passes over 1,261,288 rows made with syntacticChunker, step 0.0005 falling to a tenth, other names in half of them (`gpu-468247029b96`); then one over 610,229 rows, a tenth of them round 28, step 0.0002 (`gpu-d6e4a62be6c9`) |
| syntacticChunker | `cd2d8b473b84…`, `models/textVSA/weights/chunker-i8.sc.gz`, 9.1 MB | words to `syntactic-chunk` wires; third fit; labels in webmeet-dataset, `syntactic-chunk/`, 473,381 rows; code in soplang-nlu |
| toolVSS | `bab9d03d9ab6…`, `models/toolVSS/weights/starts162.zip` | two layers of attention in place of the sum; third pass, step 0.0003 (`gpu-ee40efa41013`) |
| toolLLM | `runs/compare/gemma-v40.gguf`, 292 MB, on the page in seven parts | FunctionGemma 270M; one pass over the same rows from its second fit (`gpu-1599ca2084cc`) |

wireVSS, toolVSS and toolLLM learned from 845,157 rows of 26 December. All have version 20 of execution. wireVSS, toolVSS and toolLLM: splitter `cutter-r3.json`. textVSA: a message of at most 20 words whole, a longer one cut only between sentences (`messageReading`). Left out of the rows of textVSA: 2,145 of `profile-observe`, which needs the syntax.

**smallTalk** (a second small policy for conversation, off by default, not on the page): first fit on 28 December from the final textVSA (`gpu-c85ec2219c34`, 18,189 rows, eight passes; batch `smalltalk181`). On 1,084 turns kept out it chooses the act 58.0% as labelled, the move 64.4%, what the reply is about 54.4%; it finds 36.1% of the facts about the visitor and half of those it writes are right. It learns by heart from the fourth pass on (unseen 362 of 1,308, then no better). Compared blind with today's replies on 300 of them, by three Gemini models: preferred 147 times, today's 114, the same 39; to the point 30% and 0%, beside the point 43% and 26%. Not good enough for the page (plan, "smallTalk, prima antrenare").

## Measured, in percent, with the tools of the page

toolLLM was not run again: its column is with the tools of 6.2.180, like that of textVSA 6.2.180.

| | cases | textVSA 6.2.180 | textVSA 6.3.181 | wireVSS | toolVSS | toolLLM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ordinary requests: whole drawings right | 1,049 | 68.9 | 76.9 | 72.9 | 67.1 | 77.0 |
| a node that should stay is gone | 1,049 | 0.3 | 0.4 | 0.5 | 0.6 | 0.2 |
| changes to a drawing right | 300 | 94.7 | 95.3 | 94.3 | 93.3 | 92.3 |
| rare operations: right | 325 | 86.5 | 85.5 | 77.5 | 79.4 | 90.8 |
| ends of arrows not said by name | 272 | 69.9 | 74.3 | 68.4 | 61.8 | 84.2 |
| no tool can serve it: said so, drawing untouched | 40 | 90.0 | 87.5 | 85.0 | 77.5 | 100.0 |
| negations exact | 89 | 82.0 | 82.0 | 84.3 | 77.5 | 87.6 |
| a node that was to be left alone is changed | 89 | 5.6 | 4.5 | 2.2 | 9.0 | 2.2 |
| questions of fact: answered from a record | 190 | 91.1 | 92.6 | 89.5 | 90.0 | 96.3 |
| messages of round 17 kept out: right | 457 | 70.0 | 76.6 | 63.9 | 60.6 | 80.7 |
| written messages kept out of the fits: right | 1,918 | 92.2 | 93.2 | 89.8 | 86.5 | 95.3 |
| of these, a node that should stay is gone | 1,918 | 0.2 | 0.0 | 0.2 | 0.2 | 0.1 |
| remarks that ask for nothing: drawing untouched | 80 | 83.8 | 82.5 | 67.5 | 58.8 | 81.2 |
| requests in the same words: done | 80 | 87.5 | 91.2 | 91.2 | 90.0 | 82.5 |
| a node told by its place: right | 45 | 88.9 | 95.6 | 91.1 | 91.1 | 88.9 |

- The first four rows are development sets, read many times; the rare and impossible requests were used to compare candidates; round 17 and the written messages are by the writers of the training data, so easier than real use. None is a proof of real use. Twelve of the 202 questions of fact are left out: they stood in old training rows.
- The newest writing round, 573 messages kept out: textVSA 93.5 (before the last pass, which was the first to see that round, 55.5).
- The ten replay stories, 110 messages, in the page: textVSA 162 nodes and 171 arrows (6.2.180: 153 and 158), wireVSS 156 and 165 (155 and 162); no page error, no refused call.
- Speed in the page, 44 messages one after the other on a quiet computer: textVSA 0.13 s a message, 6.2.180 0.14 s, wireVSS 0.15 s.
- The tests: 459 of the tools and models pass, and the audit.

Speed with toolLLM, 6.2.180, measured on 27 December on a busy computer:

- **toolLLM is right most often and is the slowest.** The same 90 messages in headless Chromium, 20:43 to 20:50, the computer busy with other work, seconds to the reply:

| words in the message | cases | toolVSS | textVSA | wireVSS | toolLLM |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 to 5 | 22 | 0.20 | 0.33 | 0.33 | 2.5 |
| 6 to 12 | 16 | 0.27 | 0.41 | 0.37 | 2.4 |
| 13 to 25 | 28 | 0.48 | 0.66 | 0.74 | 4.0 |
| 26 to 45 | 10 | 0.73 | 0.87 | 0.92 | 4.5 |
| 46 to 80 | 8 | 1.5 | 2.2 | 2.9 | 10.2 |
| more than 80 | 6 | 1.8 | 2.6 | 3.9 | 11.0 |
| all | 90 | 0.58 | 0.82 | 1.00 | 4.4 |

- In all of them 0.24 to 0.27 s of the average is the syntax reader. No phone was tried.
- The ten replay stories, 110 messages: no node lost and no page error with wireVSS, textVSA and toolVSS. The tests: 418 of the tools and models pass; in nlu-demo three old ones fail that failed before this release (`stories.test.mjs`, `support.test.mjs`).

## Known wrong on the page

- "Add two nodes and connect them" connects the whole drawing (plan, problem 9).
- "Clear everything but X", in several wordings, is refused with a hint at the wording that works; nothing is deleted.
- "Regulation you must not erase" still deletes: the reader takes "regulation" for a verb.
- "Give every node a different colour", "delete a random node": said to be impossible, nothing done. "Double the number of nodes" is answered with their number, and "add nodes until there are 10" with a hint about names.
- After Auto-draw is off, "Depot as well." following "Make Orders red." is only acknowledged: the model does not see the message before.
- With an interview question open, some sentences of a story are taken for its answer and not drawn (plan, problem 8).
- textVSA only: a sentence between two others is sometimes passed over ("Biscuit barked at the lamp."), so the node is missing later; "I'm Ewan. I keep the lighthouse on Grey Point." keeps the name and draws nothing; it changes the node that was to be left alone in 4 of 89 negations, wireVSS in 2; replies to a feeling or an aside are often empty.
