# Status · 28 December 2026, 05:40

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: 6.2.180**, since 27 December, 20:54 (nlu-demo tag `webmeet-6.2.180`, build `28a67e27f4e93ab5`; all 375 public files equal to the checked ones, and wireVSS, textVSA and toolVSS answer there). textVSA is new; wireVSS, toolVSS and toolLLM keep their weights, with the repaired tools of `0f556ea`. wireVSS stays the model a visitor starts with. No sealed table of the review stands behind it yet: its hidden sets were last run on 6.0.178, at 08:10. The owner agreed to the publication on 26 December, 23:34.

| Model | File | How it was fitted |
| --- | --- | --- |
| wireVSS | `596a89a0a114…`, also `models/review/candidate.zip` | five layers of attention; the mean of three passes from `v38`, step 0.0002, seed 731 (`gpu-3f83c29e8ab1`) |
| textVSA | `4a231ed61b4a…`, `models/textVSA/weights/starts162.zip`, 10 MB | words in, with their meaning from the word table of DistilBERT; the call out as one VSA vector. From nothing, 884,559 rows, five passes, the last two with other names in half of the rows, steps 0.0008, 0.0004, 0.00022 (`gpu-dcc92179fbc0`, `gpu-ff0769d9f762`, `gpu-c2ec9e80270e`, `gpu-46a75caffcb4`) |
| toolVSS | `bab9d03d9ab6…`, `models/toolVSS/weights/starts162.zip` | two layers of attention in place of the sum; third pass, step 0.0003 (`gpu-ee40efa41013`) |
| toolLLM | `runs/compare/gemma-v40.gguf`, 292 MB, on the page in seven parts | FunctionGemma 270M; one pass over the same rows from its second fit (`gpu-1599ca2084cc`) |

wireVSS, toolVSS and toolLLM learned from 845,157 rows of 26 December and went on from earlier fits. All have 74 tools, version 20 of execution, splitter `cutter-r3.json`.

**wireVSS from nothing on the 884,559 rows of textVSA** (four passes, `runs/v41/fits/wirenew`, measured 28 December, 00:22): with the same data textVSA, which needs no syntax, is as good or better almost everywhere (wireVSS new / textVSA, percent): whole drawings 69.0 / 68.9, changes 92.7 / 94.7, rare operations 78.2 / 86.5, ends of arrows not said by name 64.3 / 69.9, impossible requests 75.0 / 90.0, round 17 65.6 / 70.0, messages kept out 88.9 / 92.2, negations 83.1 / 82.0. textVSA had five passes and other names in the last two. The new wireVSS does not replace the published one (whole drawings 72.8).

**syntacticChunker** (soplang-nlu, words to `syntactic-chunk` wires), 28 December. Three fits: 94.2%, 94.3% and 94.3% of the drawings of 4,714 taught calls kept out, executed by the same tools; with the reader 95.1%, but the drawings expected were made with the reader and carry its mistakes. The labels that Codex and Hydrogen settled at night added five drawings, so no more are asked for in bulk. The third fit knows that a courtesy or remark that is a whole sentence is an act of its own; it divides 78.5% of 8,625 messages kept out exactly as their writers did, the cutter of the page 61.6% (messages with one request left whole: 87.6% and 94.2%).

**textVSA without a syntactic reader** (`WEBMEET_CHUNKER`, off by default; the published weights, which were fitted with the reader; first fit of syntacticChunker, i8, 9.1 MB), reader / syntacticChunker, percent: messages kept out 92.2 / 89.9, changes 94.7 / 92.3, rare operations 86.5 / 82.2, ends of arrows 69.5 / 67.6, round 17 69.8 / 65.6 (destroyed 1 / 4), impossible requests 90.0 / 90.0, negations 82.0 / 83.1. Reading 25 ms instead of 109 ms a message on one thread. With the third fit: messages kept out 90.4 (destroyed 2), round 17 69.6 (destroyed 4). Nine losses in ten come from messages divided elsewhere, so textVSA is to be fitted on rows made with syntacticChunker.

**Small trials of textVSA** (four passes, 3,000 messages kept out; with other names): as published 81.4 (80.9); two layers 80.2 (80.1); the syntax beside the words, names not changed 83.5 (79.2); a word seen only as a name is one common hole 81.0 (74.4). The architecture stays.

**textVSA fitted without a reader** (going on, `gpu-468247029b96`: from the published weights, 1,261,288 rows of `runs/v42` made with the third syntacticChunker, courtesies taught, three passes, step 0.0005 falling to a tenth, other names in half of the rows). First pass, no reader: 90.4 of the 1,918 messages kept out (published with the reader 92.2), 70.7 of round 17 (69.8). A message of at most 20 words is no longer divided, a longer one only between sentences: on both sets together 86.6 to 88.2 (`messageReading`).

**Being made:** smallTalk (a second small policy for conversation, off by default): lines, labels and templates written, not fitted yet. Left out of the rows without a reader: 2,145 of `profile-observe`, which needs the syntax. The third reading by brainVSS for syntacticChunker's labels is stopped at about nine tenths.

## Measured, in percent, with the tools of the page

| | cases | wireVSS | textVSA | toolVSS | toolLLM |
| --- | ---: | ---: | ---: | ---: | ---: |
| ordinary requests: whole drawings right | 1,049 | 72.8 | 68.9 | 67.1 | 77.0 |
| a node that should stay is gone | 1,049 | 0.5 | 0.3 | 0.6 | 0.2 |
| changes to a drawing right | 300 | 94.3 | 94.7 | 93.3 | 92.3 |
| rare operations: right | 325 | 77.5 | 86.5 | 79.4 | 90.8 |
| ends of arrows not said by name | 272 | 68.4 | 69.9 | 61.8 | 84.2 |
| no tool can serve it: said so, drawing untouched | 40 | 85.0 | 90.0 | 77.5 | 100.0 |
| negations exact | 89 | 84.3 | 82.0 | 77.5 | 87.6 |
| a node that was to be left alone is changed | 89 | 2.2 | 5.6 | 9.0 | 2.2 |
| questions of fact: answered from a record | 190 | 89.5 | 91.1 | 90.0 | 96.3 |
| messages of round 17 kept out: right | 457 | 63.9 | 70.0 | 60.8 | 80.7 |
| written messages kept out of the fits: right | 1,918 | 89.8 | 92.2 | 86.5 | 95.3 |
| of these, a node that should stay is gone | 1,918 | 0.2 | 0.2 | 0.2 | 0.1 |
| remarks that ask for nothing: drawing untouched | 80 | 67.5 | 83.8 | 58.8 | 81.2 |
| requests in the same words: done | 80 | 91.2 | 87.5 | 90.0 | 82.5 |
| a node told by its place: right | 45 | 91.1 | 88.9 | 91.1 | 88.9 |

- The first four rows are development sets, read many times; the rare and impossible requests were used to compare candidates; round 17 and the written messages are by the writers of the training data, so easier than real use. None is a proof of real use. Twelve of the 202 questions of fact are left out: they stood in old training rows.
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
- textVSA only: "Turn Nora into a hexagon" takes "Turn Nora" for a name and changes nothing (wireVSS does it); it changes the node that was to be left alone in 5 of 89 negations, wireVSS in 2; it fills a profile in six of the ten stories, the others in ten.
