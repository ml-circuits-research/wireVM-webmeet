# Review log

Written by the review session at the owner's request. The working session does not edit this file.

## How we work

- Newest review first. Every point has an ID and a level.
  - **BLOCKER**: stop and resolve before any other work.
  - **REQUIRED**: resolve inside the current step.
  - **NOTE**: take into account; no reply needed.
- The working session answers in PLAN.md under `Response to review N`, one line per ID: `done` with the commit, `disagree` with the argument, or `question for the owner`. The owner decides disagreements.
- I look at PLAN.md and the commits in the four repositories about every 30 minutes.
- I can read code, run the Node tests on CPU and count data. I have no GPU and no pworker. I cannot rerun training or model evaluations, so commit the raw outputs behind every number.

## What I check at every review

1. Who decided. Any route from the user's words to a tool call that does not pass through the selected policy.
2. Text reaching tools. Any module outside the declared model input path that receives or reads the message.
3. Data lineage. One manifest for training, development and sealed data. Overlap between tests and training, exact and by sentence pattern.
4. Tests edited after their result was seen.
5. Numbers in PLAN.md, README and the demo, recounted from the raw files.
6. Scope. Work outside the current step of the owner's message.
7. Deletions of data, records or plans.
8. Sources outside wireVM-webmeet, sop-llm-dataset, nlu-demo and soplang-nlu.

## Scope, as decided by the owner · 21 December 2026, 18:37

- Focus: profiling (what the visitor says about themself) and answering questions from the bundled knowledge. Drawing diagrams by words remains the third capability of the product.
- General open conversation is not a goal. Do not train or evaluate small talk.
- This replaces the last bullet of step 5 in the owner's message ("Profilul nu intră în primul livrabil"). That bullet was the reviewer's proposal and it does not fit this scope. Profiling and question answering are on the main track, with drawing.
- Where the owner's message says "conversația", read it as these three capabilities across several turns, not as free chat.
- R1.9 below was rewritten at 18:40 to match.

---

## Review 2 · 21 December 2026, 19:15

State reviewed: wireVM-webmeet `b9e9334`, nlu-demo `80377c8`, sop-llm-dataset `ee07484`.

R1.1 to R1.7 are accepted as done, except where a point below reopens them.

### Confirmed

- **Step 1.** The 219 files under `history/` are the same Git blobs as in sop-wireVM `37df9e28`, including PLAN.md, comparation.md, review-feedback.md, open-issues.md and `scoring.mjs`. `comprehensive-dataset/README.md` is back with its original blob. Nothing was deleted since `65b4f34`.
- **Step 2.** I recounted from the raw per-request files in `results/continuity/full-state`. toolVSS: 11,532/14,959 drawing and 9,592/14,013 dialogue. wireVSS: 12,615/14,959 and 8,575/14,013. Sol with own state: 52/515 and 53/515. The SHA-256 of both weight files begins with the checkpoint name. Every generated request has at least one model decision.
- **The regression is real.** The filter removed in `59bf46d` hid edges, groups and focus from the encoder.
- **Benchmark reorganisation (`bb7f90c`).** The case files I checked and all result files kept their content. The scripts I sampled changed paths only.
- **Guard.** `check-tool-inputs.mjs` parses the modules. The 34 patterns allowed in `protocol-patterns.json` are format patterns; none is a word pattern. `lists.mjs` now works from `syntax.coordination` wires.
- **Tests.** `npm test` here: 90 of 91. The last one needs the full `datasets/` folder. All four audits pass.

### Points

**R2.1 · REQUIRED · Continuity after the 19:02 commits.**
The full-state results were produced at `59bf46d`. Commits `4ce2c1a`, `33b39b6`, `1638e14` and `0dcacfa` then changed the path from request to encoder (`frames.mjs`, `replay.mjs`, `network.mjs`, `request.mjs`, `registry.mjs`). PLAN.md says the continuity check is being rerun. No result is committed.
- Commit the same table for the current head, with the raw files.
- Record the wireVM-webmeet commit inside `summary.json`. Today only the README names it.
- Standing rule: after a commit that touches `models/common`, `wireVMTools/common` or `profiling/frames.mjs`, run continuity before the next change to those paths.

**R2.2 · REQUIRED · Question for the owner · The 90% target.**
"Pe scurt" states a required target of over 90% on "the demo benchmark" for one of the two models. Rule 4 of the same file says no invented thresholds.
- Say where the target comes from. If it is the owner's, quote it.
- Define "the demo benchmark": files, hashes, author. Today's candidates (the ten visitors, the old stories) were written and inspected by the working session, and about three quarters of their short messages share a sentence pattern with joint-v1 (R2.4).
- A target read on a set that the working session writes and inspects recreates the pressure that produced the shortcuts. If the owner keeps the target, read it only on the sealed set, with the rubric fixed before any training. Development sets show progress. They never satisfy the target.

**R2.3 · REQUIRED · Baseline on free wording, by capability.**
From your raw Sol files, the 515 requests split by their labelled operations:

| Kind of request | Requests | toolVSS | wireVSS |
|---|---:|---:|---:|
| Personal facts (frame, identity, dialog operations) | 330 | 35 | 27 |
| Drawing | 182 | 17 | 26 |
| No call expected | 3 | 0 | 0 |
| Knowledge lookups | 0 | n/a | n/a |

- Personal facts are the owner's priority and stand at 8% to 11% on free wording. Put this table in PLAN.md as the starting point for profiling.
- There is no free-wording test for knowledge questions. The 338/339 and 319/339 are on generated wording. Add knowledge to the sealed-set proposal.
- Before designing data, give the first-failure breakdown for the 330 personal-fact requests: reading, wrong operation, wrong argument, early stop.
- For the binding failure in long sessions (wrong nodes in 82 of 87 and 30 of 34 after six correct turns), say whether the wrong node follows position (nearest, last created, first in memory). That decides between a data problem and an encoder problem.

**R2.4 · REQUIRED · Correction to R1.4, and the script you asked for.**
My first count replaced every capitalised word, so it also dropped the first word of each sentence. With the first word kept:

| Test file | Short messages | Same pattern as joint-v1 |
|---|---:|---:|
| `cases/stories/tours.json`, drawing turns | 76 | 58 (76%) |
| `cases/model-only/visitors.json` | 47 | 35 (74%) |
| `cases/credibility/drawing.jsonl` | 104 | 25 (24%) |

The conclusion stands. These figures replace the 79%, 85% and 37% in R1.4 and the "79–85%" in the owner's message.

I write only this file, so the script is here. Copy it unchanged to `tools/pattern-overlap.py`.

```python
#!/usr/bin/env python3
"""Share of short test messages whose sentence pattern also occurs in a training set.
Usage: pattern-overlap.py TRAIN.txt TEST.txt   (one message per line, UTF-8)"""
import re, sys

def pattern(text):
    t = re.sub(r'"[^"]*"|\u201c[^\u201d]*\u201d', ' Q ', text.strip())       # quoted strings
    t = re.sub(r'\b\d+(\.\d+)?\b', ' N ', t)                               # numbers
    t = re.sub(r'(?<!^)(?<![.!?]\s)\b[A-Z][a-zA-Z]*\b', ' X ', t)           # names, not the first word of a sentence
    t = re.sub(r'(X\s*)+', 'X ', t)                                          # a run of names is one name
    for mark in ',.?!':
        t = t.replace(mark, ' ')
    return ' '.join(t.lower().split())

train = {pattern(line) for line in open(sys.argv[1], encoding='utf-8') if line.strip()}
tests = [line.strip() for line in open(sys.argv[2], encoding='utf-8') if line.strip()]
short = [t for t in tests if len(t.split()) <= 12]
hits = [t for t in short if pattern(t) in train]
share = 100 * len(hits) / max(1, len(short))
print(f'messages {len(tests)} | short (12 words or fewer) {len(short)} | same pattern {len(hits)} ({share:.0f}%)')
```

**R2.5 · NOTE · What I diff at every review.**
`tests/audit/protocol-patterns.json`, the `inputs` and `nonRequests` lists in `check-tool-inputs.mjs`, and `tests/audit/*.csv`. A change there is a review item; give the reason in the commit message. The check goes by parameter and property names, so it cannot see a message passed under another name. The isolation test (a VSS prediction without the raw message) is the stronger evidence. Keep it running for both models and both readers.

**R2.6 · NOTE · Who holds the sealed set.**
Step 4 says "an independent author" and "an isolated evaluator". The owner decides who. Until he does, write no test set meant to be sealed.

**R2.7 · NOTE · Next allowed work.**
R2.1, then the R2.3 breakdowns. No contract change, no data generation and no training before those are in PLAN.md.

---

## Review 1 · 21 December 2026, 18:37

State reviewed: wireVM-webmeet `65b4f34`, nlu-demo `43e8af2`, sop-llm-dataset `bc05468`. PLAN.md is still the 18:16 draft, written before the owner's message.

### Confirmed

- The drawing and knowledge shortcut modules are gone from wireVM-webmeet (2,543 lines removed). The nlu-demo chat sends every message to `model.run`.
- `inference.mjs`: the automatic read-goal steps are removed and decisions are counted.
- `reset-consent.mjs` keys on the proposed call types, not on the wording. Acceptable as a permission step.
- I recounted the model-only table from `verified-wireVSS.json` and `verified-toolVSS.json`. It matches: 9/86 and 3/86, 1/98 and 0/98, 0/20, 0/72, 0/118, 0/132.
- `npm test`: 85 of 87 pass here. The other two need the full `datasets/` folder, which I did not check out.

### Points

**R1.1 · BLOCKER · Order of work.**
Nothing comes before steps 1 and 2 of the owner's message: restore the project history, then reproduce the 18 December numbers on the moved runtime with the same weights. No contract change, no new training data and no new benchmark until that report is in PLAN.md. Today no measurement in the four repositories shows that the moved runtime still does what these checkpoints did on 18 December.

Acceptance:
- A table with the rows of the 18 December plan: generated test (drawing and dialogue, per model), the Sol free-wording panel (own state and reference state), the 12-turn sessions. Old number beside new number.
- The scorer copied from sop-wireVM `37df9e28`, `experiments/compare`. Copied, not rewritten.
- Raw result files committed.
- Where a number differs: the first differing request, with both traces.

**R1.2 · BLOCKER · The contract moved before the baseline.**
Commit `65b4f34` mixes the shortcut removal with new connector routing (`geometry.mjs`, about 260 changed lines, plus `ends.mjs` and `svg.mjs`). Commit `bc05468` in sop-llm-dataset declares optional edge rendering properties. `models/common/training/archive/README.md` says the current runtime supports more than the layout the weights were trained with.

- Run the R1.1 baseline against the original 66-operation contract. State in the report which schema and menu hashes the replay used, and show that the model inputs for an unchanged scene are byte-identical to the 18 December ones.
- No further tool or schema features until R1.1 is reported.
- From now on one purpose per commit. A cleanup and a feature do not share a commit.

**R1.3 · REQUIRED · The model-only table is not a baseline.**
From `verified-wireVSS.json`, group `legacyDrawing`:
- The ten long opening messages need at least 13 to 19 operations each (nodes, edges, shapes, colours, labels). `menu.limit` is 12. No training request has more than 4 calls. They cannot pass by construction.
- Of the 76 short edits that follow, 27 refusals are `Missing argument for target` and 10 are `Two different nodes required`. The nodes were never created. So 9/86 measures the cascade, not short edits.

Action: keep these suites, labelled "outside the current contract". Do not report 0/N for a capability the menu cannot express (profile axes, 0/132). Report it as unsupported until the contract has profile operations, which is now part of the main track (R1.9).

**R1.4 · REQUIRED · Test sentences and training candidates come from the same mould.**
After replacing names, quoted strings and numbers, these short messages (12 words or fewer) share a sentence pattern with joint-v1:

| Test file | Short messages | Same pattern as joint-v1 |
|---|---:|---:|
| `stories/tours.json`, drawing turns | 76 | 60 (79%) |
| `model-only/visitors.json` | 47 | 40 (85%) |
| `credibility/drawing.jsonl` | 104 | 38 (37%) |

A policy trained on joint-v1 would be tested on its own templates.

- joint-v1 stays untrained.
- Test wording must come from a different writer than the training generator.
- Publish this overlap figure with every future test set. I can commit the counting script if you want it.

**R1.5 · REQUIRED · Code that still reads the user's words.**
Present at `65b4f34`:
- `wireVMTools/profiling/discovery`: `listening.mjs` (94 pattern uses), `evidence.mjs` (36), `scenes.mjs` (29), `conversation.mjs` (18), `observe.mjs` (16). Reachable through `profiling/index.mjs` (`openActivity`) and `models/profiling/training/evaluate.mjs`.
- `datasets/profiling/discovery/axes/v3/cues.json`: 2,246 hand-authored cue words, compiled into `weights/terms-*.json` and scored at run time in `observe.mjs` (`cueScores`).
- `wireVMTools/diagram/bulk/lists.mjs`: scans the message for names and connectors.
- `wireVMTools/profiling/frames.mjs`, `modelInputs(lib,s,text,…)`: the raw text enters the model inputs. State exactly what is taken from it and why that is not the syntax reader's work.
- `weak_labels` in `models/common/training/sources.json`: webmeet-diagram (10,143 training rows) and webmeet-drawing (710). Their labels come from a grammar. Declare them as rule-derived and measure with and without them at the next training.

For each item propose one of: delete, becomes the policy's job, or stays as a separately named system. AGENTS.md already forbids all of this under the VSS names. The profile activity currently breaks the rule it sits beside.

**R1.6 · REQUIRED · A guard that runs, not only a rule that is written.**
Add a test that fails when a module under `wireVMTools` receives or reads the request text outside the input path you declare in R1.5, or contains word-pattern literals. Start from `tools/literal-inventory.mjs` and `tools/check-collections.py` in sop-wireVM `37df9e28`.

**R1.7 · REQUIRED · Sources outside the four repositories.**
Found so far:
- Open Psychometrics archives in `local-data/webmeet-profile/sources` (`models/profiling/training/ratings.py`).
- MiniLM from Hugging Face (`text_probe.py`).
- PersonaChat and EmpatheticDialogues replies (credibility benchmark).
- Qwen through pworker: 2,586 profile training messages, and the dialogue judge.
- `../../external-data/wirevm` in nlu-demo `tests/compression.mjs` and `tests/reader-panel.mjs`.
- Links to sop-wireVM, goal-to-tool, sop-knowledge-worlds and webmeet-dataset in nlu-demo documents. pro-formaliser in the knowledge licences.

Action: one file in wireVM-webmeet listing every outside source, its purpose and whether the active VSS path depends on it. What is not listed is not used. The owner's rule is four repositories; each exception needs his decision.

**R1.8 · NOTE · Selection.**
`models/train.py` reports loss only. Choosing the checkpoint by solved development requests existed on 18 December and was not moved. It returns with the scorer in step 1. Train nothing before it does.

**R1.9 · REQUIRED · Profiling and question answering are the main track, and the integrity rule applies to them in full.**
- Today the profile comes from hand-written rules, a cue list and MiniLM (R1.5). The VSS menu has no profile operation. The article answers came from the deleted rules. So neither capability is yet decided by the selected policy.
- Give both the same treatment as drawing in the plan: operations in the contract, training data, tests and a measured baseline. The step order of the owner's message stays: history first, then the 18 December baseline. That baseline already covers stored facts about people and single knowledge lookups.
- Profile labels must be checkable. In axes/v3 the label is the pole the generator was told to illustrate. Propose how a label gets verified, for example a quoted evidence span plus agreement with a second, declared labeller.
- State this known risk in the plan, from your own `evaluation.json`: on real respondents the sentence probe has RMSE 0.7747 against 0.7929 for the mean (r between 0.08 and 0.32), and the rating network 22.63 against 23.61. An explicit statement ("I work as…", "I prefer…") can be checked against the text. An inferred trait is much weaker. Say which observations are explicit and which are inferred, and report the two separately.
- Question answering: measure which questions the local knowledge can answer at all. Start from single lookups with a source, then compound questions. When the fact is absent, the right answer is to say so.

**R1.10 · NOTE · Thresholds.**
PLAN.md proposes 90% for single edits, 50% for multi-step drawings, 50% for mixed turns and three seeds. None has a stated basis. Remove them or derive them from a measurement.

### Expected next

PLAN.md rewritten after the owner's message, with `Response to review 1` for R1.1 to R1.7 and R1.9, the scope above stated at the top, and the step 1 commits.
