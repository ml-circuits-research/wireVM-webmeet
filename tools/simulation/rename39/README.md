# Multiword drawing labels

This training study asks whether the existing rVSS reading makes an entire new label available to the standard rename tool. The model still has to select the tool, object and complete literal at inference. No inference or menu code changes.

## Allocation

[100 plan families](../../../tests/lineage/simulation/rename39/fresh-plans.jsonl) cover boards of 4, 5, 6, 8 or 10 nodes, five ways to identify an existing target and four label topics. Each family contains eight independent worlds. The existing target is identified by its short name, longer name, colour, shape or position. Each board has distinct colours and shapes, and the object order is shuffled separately from left-to-right position. There are six two-word labels, one three-word label and one four-word label per family. Four requests invite quotes and four invite plain text. These are instructions to the author. No text classifier verifies the style.

Pworker job `gpu-0187529cee93` generated 800 [typed plans and results](../../../tests/lineage/simulation/rename39/fresh-witnesses.jsonl.gz). The generator checks rendered boards, executes the typed rename and verifies the resulting label before assembling the writing briefs. The label vocabulary in the generator only constructs offline training worlds. [The manifest](../../../tests/lineage/simulation/rename39/fresh.json) hashes the uncompressed records and the exact author inputs.

## Reproduction

Use pworker for execution. The first command recreates the original briefs under `runs/rename39`. The reader and merge use the archived `subscription/renameauthor39` Opus subscription receipts in sop-llm-dataset, with no author call required for replay. The saved author records were collected with `tools/simulation/author38/collect.mjs rename`.

```sh
node tools/simulation/rename39/prepare.mjs
DRAW_TEXT_STUDY=rename39 node tools/simulation/find39/read.mjs 0 1 --check
node tools/simulation/rename39/merge.mjs
```

Pworker job `gpu-08ce88314060` ran the reader on two lanes. The real rVSS reading and regular transaction must expose the assigned name, accept its exact pointer and produce the same scene and reply as the original witness. A failure stays a failure. Availability of each individual word is measured from the assigned label for diagnosis only. The accepted requests include the actual assistant response and its SOP reading. The resulting `runs/rename39/scene.jsonl` is identical to `subscription/rename39/accepted.jsonl`.

## Limits

The author returned 700 of 800 planned messages. The eighth packet hit the subscription limit. Of 700 readings, 659 exposed the correct complete name through a nominal and passed the executor. For 41 readings each word was available individually but the exact phrase was unavailable. This tests reachability of typed supervision. There was no autonomous tool selection or independent semantic grading. The data are all visible training material. The full breakdown, failures and receipts are under `sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription/rename39`.

## Empty packet supplement

The independent Codex packet in backward31/rename39-codex covers the 100 missing briefs. The supplementary reader verifies that the original packet returned no items and checks every ID in order. It writes a separate trace, retains all failures and does not replace a single Opus message. Reproduce in pworker from wireVM-webmeet with the following commands.

```sh
DRAW_TEXT_STUDY=rename39 node tools/simulation/find39/read.mjs 7 8 --codex-missing --check
node tools/simulation/rename39/merge.mjs --codex-missing
```

The combined count is 751 executable labels across 800 authored requests. Only the original 659 were scheduled for mass38 pairs. A future training run can pack the supplemental 92 separately with mass38/pack.py rename39-codex. Keep their parent assignments.
