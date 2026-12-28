# Status · 28 December 2026, 11:42

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Live on the public page: 6.4.183** (tag `webmeet-6.4.183`, commit `994d26a5`, build `1b3edf8d277cbe63`, digest `f49e7d1ffba1dcadc0429c8969ecf7b74726251b0551a756e5d7c15a990fdb91`, published 28 December 11:38, verified live 11:40:26 across 390 public files with 0 differences; `wireVM-webmeet` `2b51c11`, `soplang-nlu` `49557314`, `sop-llm-dataset` `da02b8c5`). Changes in 6.4.183 (on top of 6.4.182):
- **Diagram arrow & endpoint-node protection (`wireVM-webmeet` `66a57c1`, `2b51c11`, `sop-llm-dataset` `da02b8c5`):**
  - Conservative 1-edit Damerau-Levenshtein edge-noun typo matching (`described.mjs`, `delete.mjs`, `references.mjs`, `arrow.mjs`) requiring matching first letter and target length ≥ 5 (`arraw`, `arow`, `arrrow`, `arro`, `arorw`, `conection`, `connecion`; rejects `narrow`, `marrow`, `barrow`, `allow`, `array`).
  - Syntactic non-node object-vs-endpoint deletion guard (`delete.mjs`): refuses deleting endpoint nodes `Leo` and `Fog` on `"remove the arraw between leo and Fog"` (even for an unknown non-node object followed by `between`/`from`/`to` endpoints) and names the arrow short ID (`Say “delete a32” to remove the arrow.`).
  - Direction-reversal guard (`parameters/index.mjs`, `scene.mjs`): `draw-arrow` refuses adding a duplicate opposite arrow when an opposite arrow exists and the request asks to reverse/change direction without an arrow-creation verb (`Say “reverse a32” to change its direction.`); `reverse`/`redirect`/`reconnect` forbid duplicate parallel arrows when `reuseArrows` is enabled.
  - Ambiguous arrow prompt (`arrow-phrase.mjs`, `draw.mjs`): when two opposite arrows connect the same pair, singular lookup returns both as ambiguous and `draw-ask` asks `"Which arrow, a4 (Leo → Fog) or a5 (Fog → Leo)?"`.
  - **`anchorWires` gerund crash fix (`chunker-reading.mjs`):** restricts `subject`/`complement` ref attachment on `syntax.clause` to `c.kind === 'nominal'`, fixing `Bad reference subject=$u0.x0 (syntax.clause)` on sentences such as `"Grouping Stock and Checkout shows they share the same cabinet while Bakery stands outside."`.
- **`smallTalk` plain varied replies & real-page evaluation (`wireVM-webmeet` `66a57c1`, `sop-llm-dataset` `da02b8c5`):**
  - Rewrote 111 florid similes, metaphors and melodramatic sympathy entries in `talk.json` into short, plain everyday wording (0 duplicates, coverage and sensitive-tone rules preserved).
  - Fixed the `seed = 0` repetition bug (`talk.mjs`, `smalltalk.mjs`, `stage.mjs`): each conversation initializes its seed from its opening words, a counter, and a random browser `seedOffset` (8/9 greetings unique on the 12-conversation suite).
  - Enabled `requireAbout = true` (`directTalkActs` in `smalltalk.mjs`) so non-direct, non-sensitive acts without a concrete `{about}` template pass instead of overwriting today's concrete reflection (`c2-converse.json`: `replyReplaced: 22`, down from 27; `drawingDiffTurns: 0`; 0 florid similes).
  - Upgraded `measure-talk.mjs --today-archive --rollout --gated` and `judge-pairs.py` (`--prepare-only`, no direct `agy` CLI subprocess) to run real `textVSA` page circuits with `installCircuits` and include turn/board/fact context. On `c-holdout.jsonl` (1,084 turns), real `textVSA` replies differed from bare `acknowledgement()` on **`795/1,084` turns (`73.3%`)**; 5 blind `pworker` packets (`217` differing pairs) are prepared in `runs/v42/talk/judge-c2/packets/`.
- **6.4.182 foundations kept intact:** `textVSA` is the default engine (**23.3 MB** total download: `textVSA` 10.0 MB + `syntacticChunker` 9.1 MB + `smallTalk` 4.2 MB; zero `rvss.zip`, `brainvss.zip` or `cutter-r3.json`); `smallTalk` (`origin: 'smallTalk'`) and `ack-fallback` (`origin: 'ack-fallback'`) run via `dialog-start`/`dialog-reply` (both off in Compare models and evaluations); `toolLLM` and `apiLLM` use `syntacticChunker`; Settings hides controls that do not apply to the selected engine.

No sealed table of the review stands behind 6.3.181–6.4.183 (last run on 6.0.178).

| Model | File | How it was fitted |
| --- | --- | --- |
| textVSA (default in 6.4.183) | `3d9a517b4914…`, `models/textVSA/weights/starts162.zip`, 10.0 MB | words in, call out as one VSA vector (`gpu-468247029b96` + `gpu-d6e4a62be6c9`, `syntacticChunker`, `WHOLE=20`, `noLiveSource`); unchanged weights from 6.4.182 |
| syntacticChunker | `cd2d8b473b84…`, `models/textVSA/weights/chunker-i8.sc.gz`, 9.1 MB | words to `syntactic-chunk` wires; third fit (`soplang-nlu`) |
| smallTalk (in 6.4.183 chat) | `c78d51cbdecc…`, `models/textVSA/weights/smalltalk.zip`, 4.2 MB | `talk-c1-pass6` from `starts162.zip`, shared `said` table, `HELD=0`, `19,497` rows, 6 passes, lr `0.0005` (`gpu-b646e36d6c46`, 123 s, `peakGiB: 2.1`); unified `askedQuestion`/`askedField` state; thresholds `sure=0.112, sureTopic=0.10, sureAbout=0.15`; unchanged weights from 6.4.182 |
| wireVSS | `596a89a0a114…`, `models/review/candidate.zip`, 3.7 MB | five attention layers, mean of 3 passes from `v38`, lr `0.0002`, seed 731 (`gpu-3f83c29e8ab1`) |
| toolVSS | `bab9d03d9ab6…`, `models/toolVSS/weights/starts162.zip`, 2.4 MB | two attention layers, pass 3, lr `0.0003` (`gpu-ee40efa41013`) |
| toolLLM | `runs/compare/gemma-v40.gguf`, 291.6 MB (7 parts) | FunctionGemma 270M (`gpu-1599ca2084cc`), served with `syntacticChunker` |

## Measured, in percent, with the tools of the page

`textVSA 6.4.182` weights (unchanged in `6.4.183`) verified on all 15 sets via pworker (`job-96aee6ae6f34`, `HOOKS=chunker-hooks.mjs`, `chunker-i8.sc.gz`). `toolLLM (chunker)` is `gemma-181-chunker` (same weights, `syntacticChunker`, no retraining).

| | cases | textVSA 6.3.181 | textVSA 6.4.182 | wireVSS | toolVSS | toolLLM (rVSS) | toolLLM (chunker) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| ordinary requests: whole drawings right | 1,049 | 76.9 | 76.7 | 72.9 | 67.1 | 77.1 | 78.6 |
| a node that should stay is gone | 1,049 | 0.4 | 0.4 | 0.5 | 0.6 | 0.2 | 0.3 |
| changes to a drawing right | 300 | 95.3 | 95.3 | 94.3 | 93.3 | 92.3 | 92.7 |
| rare operations: right | 325 | 85.5 | 85.5 | 77.5 | 79.4 | 90.5 | 90.8 |
| ends of arrows not said by name | 272 | 74.3 | 74.3 | 68.4 | 61.8 | 83.8 | 82.7 |
| no tool can serve it: said so, drawing untouched | 40 | 87.5 | 87.5 | 85.0 | 77.5 | 100.0 | 100.0 |
| negations exact | 89 | 82.0 | 82.0 | 84.3 | 77.5 | 87.6 | 88.8 |
| a node that was to be left alone is changed | 89 | 4.5 | 4.5 | 2.2 | 9.0 | 2.2 | 1.1 |
| questions of fact: answered from a record | 202 (190*) | 92.6* | 93.1 | 89.5* | 90.0* | 96.5 | 96.5 |
| messages of round 17 kept out: right | 457 | 76.6 | 75.9 | 63.9 | 60.6 | 81.0 | 86.2 |
| written messages kept out of the fits: right | 1,918 | 93.2 | 93.2 | 89.8 | 86.5 | 95.2 | 95.2 |
| of these, a node that should stay is gone | 1,918 | 0.0 | 0.0 | 0.2 | 0.2 | 0.1 | — |
| remarks that ask for nothing: drawing untouched | 80 | 82.5 | 82.5 | 67.5 | 58.8 | 81.2 | — |
| requests in the same words: done | 80 | 91.2 | 91.2 | 91.2 | 90.0 | 82.5 | — |
| a node told by its place: right | 45 | 95.6 | 95.6 | 91.1 | 91.1 | 88.9 | — |

`*` 6.3.181/wireVSS/toolVSS rows counted 190 of 202 questions of fact (leaving out 12 in old training rows); `textVSA 6.4.182` and `toolLLM` report all 202 (`188/202` = 93.1%, `195/202` = 96.5%).

**Why 2 whole drawings (`807 -> 805/1049`) and 3 round-17 rows (`350 -> 347/457`) shifted in `textVSA 6.4.182`:** `anchorWires` now emits `syntax.relation`/`syntax.coordination` wires; `takenOut` hides `syntax.*` wires, but `channel.turn` still encodes `COUNT(member)` (e.g. `12 -> 13` on `t100`), slightly shifting `textVSA`'s `channel.turn` embedding without retraining. All other 13 sets are identical (`all-but-one` exception deletions: `0/16` lost, `15/16` done).

## smallTalk (`c-holdout`, 1,084 turns, gold-state & `--rollout`)

| Model | act | topic | tone | move | kind | about | field | factR | factP | traitP | kAsk |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `talk-b-pass8` (old) | 58.03 | 58.12 | 57.47 | 64.39 | 63.10 | 54.36 | 11.29 | 36.11 | 50.00 | 10.00 | 0.09 |
| `talk-c1-pass5` | 59.41 | 59.32 | 57.93 | 65.77 | 65.96 | 53.09 | 16.13 | 35.42 | 38.64 | 6.25 | 0.18 |
| **`talk-c1-pass6` (shipped)** | **59.04** | **59.78** | **57.38** | **65.50** | **64.58** | **55.15** | **8.06** | **32.64** | **46.53** | **7.14** | **0.09** |
| `talk-c1-pass6` (`--rollout`) | 57.93 | 49.63 | 56.73 | 64.39 | 65.04 | 55.15 | 9.68 | 29.86 | 47.25 | 11.11 | 0.09 |

- **Balanced 50/50 split calibration at `sure=0.112, sureTopic=0.10, sureAbout=0.15`:** `even`: spoke `178/536` (`33.2%`), act **`86.5%`**, `sensFP=0`; `odd`: spoke `179/548` (`32.7%`), act **`92.2%`**, `sensFP=0` (combined `357/1084` = `32.9%`, act **`89.4%`**, `top 11/15`).
- **`converse-talk.mjs` (`c2-converse.json`, 12 convs, 117 turns):** `drawingDiffTurns: 0`, `unexpectedDiffTurns: 0`, `startPrepare: 0`, `replyAppended: 0`, `replyReplaced: 22` (down from 27), `doubtCount: 41`, 0 florid similes, **8/9 greetings unique**.
- **Real-page comparison baseline (`c2-holdout-metrics.json`, `--today-archive --rollout --gated`):** real `textVSA` replies differed from bare `acknowledgement()` on **`795/1,084` turns (`73.3%`)**; 5 blind `pworker` packets (`217` differing pairs with context) are staged in `runs/v42/talk/judge-c2/packets/`.
- **Two real conversations (`c2-converse.json`):**
  - `conv-01` (Harbour bakery): `"Hi there!"` → `"Now that is a proper hello. Quick question for you: what is your first name?"` (`smallTalk`); `"My name is Nora and I live in Bergen."` → `"Your name is Nora.\nYou live in Bergen."`; `"Honestly the oven broke twice last Tuesday and I nearly cried."` → `"Sorry to hear about the oven."` (`smallTalk`, was `"Hmm."`).
  - `conv-04` (Mixed fact & drawing): `"Hey, I am Toma."` → `"Hi!\nYour name is Toma."`; `"I work as a watchmaker in Graz."` → `"You work as a watchmaker.\nYou live in Graz."`; `"Thanks a lot!"` → `"Happy to help with that. Say what needs adding, cutting, or colour."` (`smallTalk`).

## Verification & Known Issues

- **Headless Chromium on `release-183/docs` (via pworker):**
  - `job-796fe9ffafa2` (`browser-183-textvsa`): **10 demos, 110 messages, 162 nodes, 171 arrows, 0 refused, 0 empty, 0 errors, `185.5 ms/msg`**.
  - `job-8222feaacb26` (`browser-183-wirevss`): **10 demos, 110 messages, 156 nodes, 165 arrows, 0 refused, 0 empty, 0 errors, `179.3 ms/msg`**.
- **Owner's 4-turn `ferry` (`Leo`/`Fog`) replay on `release-183/docs/session.mjs`:** both `arraw` and `arrow` pass with `0` nodes lost and at most `1` edge between `Leo` and `Fog` (with `arraw`, turn 3 refuses adding a duplicate opposite arrow and suggests `reverse a32`, turn 4 refuses deleting `Leo`/`Fog` and suggests `delete a32`; with `arrow`, turn 3 reverses and turn 4 deletes only the arrow).
- **Tests:** `wireVM-webmeet` `npm test` **479/479 pass** + full audit + catalog (95 tools); `soplang-nlu` `syntactic-chunk*.test.mjs` **15/15 pass**; `nlu-demo` `release182` + `apillm-chunker` + `toolllm-chunker` **3/3 pass**.
- **Known wrong:** "Add two nodes and connect them" connects the whole drawing; "Clear everything but X" refused with hint; "Regulation you must not erase" still deletes; `textVSA` skips a middle sentence in rare stories / keeps name without drawing on `"I'm Ewan. I keep..."`; `WHOLE = 20` kept provisionally and scheduled next to be replaced by semantic/syntactic independence-based splitting (owner decision, 28 Dec 10:42); `syntactic-chunk` flat schema limits documented in `soplang-nlu/strategies/syntactic-chunk/README.md`; `smallTalk` `profile-infer` stays off (10% precision) and needs balanced data (`plain` 5,012 vs `greeting` 221, `answered`/`refused` 0, `sketch` 34) before any retrain; demo title rename `"WebMeet Support"` → `"AI Agents without LLMs"` queued for the next release (owner decision, 28 Dec 11:38).
