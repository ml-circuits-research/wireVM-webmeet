# Empty drawing openings in the training data

This is a read-only count of teacher decisions for Review 98. There are no model predictions, generated examples, evaluation cases or runtime filters here. The four schedules overlap. Do not add their counts together.

## Findings

[Compact archive](../../../tests/lineage/simulation/blank126/b/manifest.json) · [Default layout and distinct situations](../../../tests/lineage/simulation/blank126/b/default/check.json) · [Source matrix](../../../tests/lineage/simulation/blank126/b/report/matrix.jsonl.gz)

Each entry in the middle columns counts **distinct intact texts / distinct recorded situations**. All the graph openings below start with an empty board, zero revision and undo/redo, the default row layout, no preceding user or assistant turn, and emit at least one new edge. Every intact opening graph in each schedule had a distinct raw text. Distinct situations count the recorded task, so several phrasings of one story count once.

| Schedule | Scheduled rows | All graph openings | Without four exact words | Also without inflections | Of those, ≥3 nodes |
| --- | ---: | ---: | ---: | ---: | ---: |
| [blend86](../../../tests/lineage/simulation/blank126/b/report/blend86.json) | 217,041 | 1,758 / 1,148 | 350 / 321 | 232 / 231 | 30 / 29 |
| [repair112](../../../tests/lineage/simulation/blank126/b/report/repair112.json) | 233,128 | 1,758 / 1,148 | 350 / 321 | 232 / 231 | 30 / 29 |
| [paths100](../../../tests/lineage/simulation/blank126/b/report/paths100.json) | 243,515 | 2,490 / 1,880 | 1,045 / 1,016 | 893 / 892 | 552 / 551 |
| [relation107](../../../tests/lineage/simulation/blank126/b/report/relation107.json) | 243,515 | 2,490 / 1,880 | 1,045 / 1,016 | 893 / 892 | 552 / 551 |

With no exact words, the ≥3-node counts are 134 / 105 for the first two schedules and 686 / 657 for the last two. Across all wordings they are 771 / 161 and 1,351 / 741 respectively. The first 771 originate from stories35. Source-order evidence is absent in 771 of these opening graph records in blend86, paths100 and relation107, and in one in repair112. An absent sourceOrder field says nothing about correctness by itself.

For the first three schedules every intact graph in this table starts with `tool.draw-node`. In relation107, the 1,045 without the four exact words start with 808 `tool.draw-node` and 237 `tool.draw-arrow`. After excluding inflections too the 893 start with 663 and 230 respectively. A relation107 arrow can introduce both nodes. Only 298 of its 552 three-plus-node texts in this last set have three explicit `draw-node` calls. All 552 emit at least three node handles.

All four schedules contain **zero** opening graphs with a third node created before or after a lookup. Every opening graph reaching three nodes does so with no lookup anywhere in its program. In the first two schedules, 202 of 232 graph openings without the words or their inflections have two nodes and come from contrasts74 F. Of those, 89 begin with two node calls followed by two finds. The other 30 come from stories35 through the openings86 packs. The same 89 two-node prefixes remain in the last two schedules.

The contrast is large. Of 3,723 / 3,751 / 5,015 / 5,015 empty openings without the words or inflections, 2,323 in each schedule start with `tool.profile-ask`. Zero of those emit an edge, including after later operations. A non-drawing label alone cannot tell us whether a graph was missed in the annotation. No intent has been inferred from the text.

The paths100 and relation107 schedules each also include 268 **pieces** of opening graph messages without these words or inflections. Of those, 249 share a situation with an intact text in the same subset. The table excludes pieces. Situation IDs describe recorded scenarios and can share a topic or topology. The audit measures supervision coverage and cannot establish which input caused a prediction failure.

## How the evidence is counted

- `typed.py` checks the four pinned input4 schedules and the 165 distinct physical training packs. It reads the actual operation indices through STOP and the emitted objects between consecutive decision positions. Positive masks reproduce the scheduled operation histograms. Each schedule has 477 masked decisions and no zero-weight rows. Opening graph rows have no masked decisions or removals. The original relation107 overlay preserves the first 122 packs' operations and typed outputs, verified by the signed original labels, pack hashes and masked histograms. The ten native packs use their own labels.
- The first extraction attempt failed in a list counting helper before publishing a complete worker receipt. Its original source is `typed_v0.py`. The successful run uses tag `b`. The initial assumption that the serialized document's `draw.canvas` was a live input was wrong. Keep `typed/*.jsonl.gz` for initial handle counts and decisions only. **Use the board field from the joined report**, which independently verifies the live representation.
- `board.py` checks the packed state prefix against `vm.context`. Empty requires no node, edge, group or bar with matching views, one revision and one history. `opening` also excludes any recorded previous turn, including an assistant-only turn. The stricter exploratory `pristineOpening` excludes even a layout wire and gives zero. `default.py` checks the actual default board with an empty row layout, manual false, no members, focus or pending question, revision and undo/redo zero. All 6,276 / 6,339 / 7,702 / 7,702 empty openings meet this check. The two layout definitions are both retained.
- `wording.py` joins only training rows. It uses the retained source indices, accepted file hashes, training split, row identities, exact SOP syntax hashes and message hashes when available. Competing texts that cannot be resolved are unknown. All author texts and boards were recovered. No new SOP reading is generated. Available archived sourceOrder values give a separate word count and no different lexical stratum.
- The four exact English words are **arrow, connect, draw, node**. Case-folded Unicode letters and digits form runs, with punctuation and underscores as boundaries. The stricter count also excludes arrows, arrowed, arrowing, connects, connecting, connected, draws, drawing, drew, drawn and nodes. There is no stemming or semantic classification. For example, connection and drawings are outside these enumerated forms. Missing sourceOrder is reported separately from missing original wording.
- `report.py` keeps first teacher decisions, first positive-mask decisions, source packs, emitted nodes and edges, explicit node and arrow calls, and the third node's position relative to the first `tool.draw-find`. On general editing rows, emitted handles can include restorations. Read opening graphs separately. The archive retains the matrix as one JSON array per line, with pack key, ordered dimensions from `report/receipt.json`, row count, distinct text count and count of situations supplied in the whole/pieces metadata. For complete situation counts use `default/check.json`. It joins the original situation IDs, using the parent storyboard in stories35 and its long102 replacements. `default/graph.jsonl.gz` contains pack, zero-based row, default flag, identity source, situation, parent, raw text SHA-256.
- Within each stage JSON use `cells["opening/withoutExact/intactGraph"]` for the literal four-word question and `cells["opening/neither/intactGraphThreePlus"]` for the stricter subset. The scopes `empty`, `afterAssistant`, `later` and `scheduled` answer different questions. The group `graph` includes pieces. The groups `drawing` and `nonDrawing` separate typed labels. The field `uniqueSituationsWhereRecorded` in this first report counts only the explicit whole/pieces metadata. Use the supplementary `default/check.json` for the other named sources as well.

## Reproduction

Run from wireVM-webmeet on the host holding the original pinned packs and local training source receipts. Submit each worker command through pworker. For each of the first two commands use four workers with `i` set to 0, 1, 2 and 3. Wait for all four structural workers before the wording workers. The board check may run alongside the latter. Finish each subsequent step before the next.

```sh
python="$HOME/nlp-venv/bin/python"
folder=tools/simulation/blank126
"$python" -B "$folder/typed.py" b "$i" 4
"$python" -B "$folder/wording.py" b "$i" 4
"$python" -B "$folder/board.py" b 4
"$python" -B "$folder/report.py" b 4
"$python" -B "$folder/default.py" b 4
"$python" -B "$folder/archive.py" b 4
```

The supplementary check pins the completed report. All writers reject changed bytes at an existing path. The compact archive retains SHA-256 digests for each of the 330 local per-row files in `runs/blank126/b`. The source files remain in place. Run `"$HOME/nlp-venv/bin/python" -B tools/simulation/blank126/test_blank126.py` for eight synthetic accounting checks without a model or pack.
