# Long102 · restoring drawing inputs and actual conversation history

The experiment keeps the pairs96 supervision and changes the training inputs for existing drawing requests. It never generates a new sentence, chooses a replacement action or opens a benchmark. The current portable SOP reader runs through the worker. The editor runs a teacher sequence with policy weights disabled. Only a later fit and independent evaluation can measure prediction quality.

## Initial distribution

The frozen blend86 schedule contains 217,041 rows in 117 source packs. The audit follows every supervised node creation, shape creation and copy in 63 contributing packs. It also follows every scheduled training turn in the long drawing stories. The table counts scheduled rows, independent of loss weight. One row can contain more than one operation.

| Training rows | Total | Same value inventory | Changed inventory |
| --- | ---: | ---: | ---: |
| Named node | 17,026 | 13,768 | 3,258 |
| Automatically named shape | 843 | 19 | 824 |
| Copy an existing object | 10,236 | 9,299 | 937 |
| Named node on empty board | 3,655 | 2,439 | 1,216 |
| Long story openings | 771 | 0 | 771 |
| All scheduled story turns | 2,445 | 1 | 2,444 |
| Distinct selected rows | 29,356 | 23,087 | 6,269 |

These figures compare the **same archived SOP** projected into current values with the actual old input4 tensors. Of 22,828 selected name pointers, all have a current-turn anchor in the old input. Under the new projection, 4,525 move within the ordered candidate list and 11 disappear. Of the 3,248 names in the long openings, 2,952 move and one disappears. The 771 openings have 80,808 additional candidates and lose 4,723. A moved ordinal is a change of input and cannot establish a model failure.

The first pass leaves 575 archived exchange records unresolved. They use space-separated SOP wires. The separate `flat.py` pass parses the typed wires using the historical training decoder, serializes one wire per line and requires an identical typed round trip. All 575 then validate and have changed value lists, including 485 with a name, 37 with an automatic shape and 53 with a copy. The original failures remain in `inventory.jsonl.gz`. These rows are preserved as originally packed in this arm.

## Current reader and transaction replay

The main replay covers the 5,694 identified changes outside the historical exchange pack, plus the one unchanged story turn because its history matters. Each scheduled request retains the same typed calls, complete argument IDs, order and STOP. For all 2,445 story turns, prefix identities are linked by the entire archived trajectory within the family. The source holds 2,488 rows including alternate endings. The 43 unscheduled rows never become training targets. A genuine earlier step without supervision may appear only in the history of an already scheduled request.

The worker recomputes source coordinates, nominal spans and the live board. It verifies every argument address, call, receipt, STOP, scene and focus where recorded. A legacy scene can acquire the current layout wire. Automatic horizontal spacing may change on a fresh row only when the archived placement matches the editor's original row positions and every other object property and the order remain identical. Manual and prepopulated drawings must retain their geometry. A lookup must identify a single object used by a later argument. A failure preserves the original packed row with its original weight. The ledger separates errors on the current request from errors on a prior step.

Each successful exchange records the assistant text produced by the committed transaction, its SOP reading, the actual next scene and the exchange digest. For example, the old response for `story35-8-5-0` was just “arrow.” The current response lists the creation of Research, Drafting and Review and the two arrows. Subsequent requests receive the actual full prior exchange. The joint encoder uses `WEBMEET_COMMITTED_HISTORY=1` to verify these receipts and archived target vectors again. No replay or source label is accessible to a prediction.

### Verified replay on the original distribution

| Group | Submitted | Verified | Original retained on error | Verified with changed prior replies |
| --- | ---: | ---: | ---: | ---: |
| Story openings | 771 | 770 | 1 | 0 |
| Story continuations | 1,674 | 1,660 | 14 | 1,660 |
| Other drawing rows | 2,797 | 2,444 | 353 | 0 |
| Mixed conversation rows | 453 | 32 | 421 | 0 |
| Total | 5,695 | 4,906 | 789 | 1,660 |

All 770 verified opening replies changed. The name “Launch” in `story35-21-5-0` ceased to be an available pointer and blocked that opening plus ten later rows. The three unavailable lookup pointers in `story35-8-4-5`, `story35-8-4-5-alt-2-target` and `story35-7-5-7` blocked those rows and one continuation. Of all verified story rows, 134 have changed request SOP, 2,323 changed assistant text and 488 a different automatic horizontal placement.

Among other drawing rows there were 167 board mismatches, 115 unreachable arguments and 71 failed transaction or lookup checks. Of the 429 mixed return rows, 421 failed after the third context step. The archive's `conversationPlans38/balanced.mjs` placed a second axis ahead of the default bank. Every failure has a different bank ordering from the encoder, which can prioritize only the first axis. All eight return rows with the same ordering passed. No question was substituted. The 421 original examples stay unchanged.

The ledger SHA-256 is `5e56aa911bd7255be73d4692726a7b16c4e8c45d4e171c33a7c6197203630e78`. It includes 4,905 changed inventories with a verified replacement and one equal inventory with refreshed history. Of the 6,269 changed inventories, 789 failed replay and 575 were deferred, leaving 1,364 earlier inputs in place.

## Read-only historical control

`detour.py` joins the 9,150 retained exchange records to their original 9,822 records by requiring identical forward and backward matches of syntax digest, old program digest and speaker order. It checks 279 self-contained requests both with and without the original pending bank question, including any prior drawing commands. The question is selected by the archived assignment. It requires the profile and pending question to remain unchanged. Seventeen nested visitor interruptions are listed separately because the drawing alone cannot establish their prior conversation. This follow-up creates no training examples, and the matched arm does not import its results.

The first strict comparison accepted 266 of 558 rows. It incorrectly flagged 230 calls because the historical parser creates argument objects with a null JavaScript prototype and `structuredClone` produces plain objects. `detour_check.py` rechecks only those controls through the unchanged harness. It first proves that the serialized calls have identical bytes, then requires all earlier targets and receipts to match. Of the 230 rows, 164 then passed and 66 failed the actual drawing comparison. Both the old and the rechecked evidence remain available.

In the combined evidence, 215 of the 279 pairs matched the intended board and focus in both contexts. All 64 failed pairs failed in both contexts. Of 558 rows, 430 passed with unchanged profiles, 116 had different drawings or coordinates and 12 had incomplete transactions. The audit compares forced labels. It does not test whether a learned policy would make different choices when a profile question is pending.

## Reproduction through the worker

Use the root of `wireVM-webmeet`. The original train-only pack archives and the four sibling repositories must be available. The initial register records each physical input digest. Use a new work path for a new run. For each command containing `$lane`, submit one worker job per lane from 0 through 5. Wait for all lanes of the same step before proceeding.

```sh
python3 -B tools/simulation/long102/prepare.py runs/long102/a --lanes 6
python3 -B tools/simulation/long102/flat.py runs/long102/a
node tools/simulation/long102/replay.mjs runs/long102/a "$lane" replay
python3 -B tools/simulation/long102/collect.py runs/long102/a
python3 -B tools/simulation/long102/pack.py runs/long102/a/collected "$lane" 6
python3 -B tools/simulation/long102/schedule.py runs/long102/a/collected
python3 -B tools/simulation/long102/schedule.py runs/long102/a/collected --check
```

The independent historical check can run at any time after `flat.py`.

```sh
python3 -B tools/simulation/long102/detour.py runs/long102/a
python3 -B tools/simulation/long102/detour_check.py runs/long102/a
```

The pack and schedule commands require the worker Python environment with NumPy. The encoder additionally requires PyTorch. The separate recipe preserves the 223,984 rows, source order and control weights of pairs96, including all 6,943 additional contrast rows. It verifies the original typed signatures, adjacent reference identities and masks at each substituted position. The grouped fit must use `refreshed[key].original` to preserve the corresponding pairs96 batch lengths. No command here starts a fit.

## Evidence

The run folder holds `distribution.json`, `sources.json`, `inventory.jsonl.gz`, `flat.json`, `flat.jsonl.gz`, and six indexed `input-*.jsonl.gz` manifests. The `replay/part-*.jsonl.gz` files include successful records and failures. The `collected/ledger.jsonl.gz` file distinguishes verified replacements, unchanged rows, errors and deferred historical exchanges. Its source keys and indices locate the original pack and the corresponding replay lane and offset. The independent historical audits are in `detour/detour.jsonl.gz` and `typed-detour/evidence.jsonl.gz`. The schedule command writes a separate `tests/lineage/simulation/long102` manifest and verifies it against pairs96.

## What could flatter a result

These are training-side replays. The same authors, examples and targets appear in the control. Successful replay proves that an existing annotated sequence remains executable. It says nothing about whether a fitted model can choose that sequence. Changes to the reader, candidate list, layout and assistant receipts occur together. Their individual contributions require separate experiments. Keeping a failed original example preserves its former mismatch and prevents a claim of complete refresh.
