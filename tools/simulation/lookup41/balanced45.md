# Control the influence of repeated training requests

The owner asked to keep the programmatic material, measure repeated language and balance it against new writing. Both training sources stay in the archive. There are no additional scripted sentences.

## Allocation

The three new Claude Code campaigns use the Opus subscription via pworker in packets of up to 100. Each packet has an immutable assignment and its own response receipt. The generator provides only the desired typed actions, target descriptions and literal values. The writer chooses the visitor's words. The controls supply the target label and visible properties for either an inspection or a personal remark.

- [controls45](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/lookup41) has 737 training families, each with five different boards, one remark and one inspection per board.
- [variants45](variants45.mjs) supplements 4,200 families from plans, compound and relative. Previously accepted Opus replays count toward five. No new attempts were assigned for the 480 families with twelve prior attempts. Some have fewer than five useful examples. Measure them explicitly.
- [neighbours45](neighbours45.mjs) supplies five fresh worlds per source ID. Keep the two sides of each name swap distinct for the purpose of counting worlds and related for split assignment.

## Reproduction

Use the same four repositories. Restore the lookup packs before performing the new replay. For each of controls45, plans45, relative45, compound45 and neighbours45, run [replay45.sh](replay45.sh) from the workspace root through pworker. The second argument is a new temporary directory and the third is the number of CPU lanes. Reuse all published Opus receipts. To restore without a reader call, run the existing prepare.py with SOURCE opus 3 WORK --restore. The visitor's first SOP reading must contain the complete assigned values. The executor must match each lookup status and object set, every scene effect and the expected focus. The assistant's own reply must also be readable. A replay checks the assigned program, not the quality of the writing.

## Weighting fixed before the next runs

[balance45.py](balance45.py) checks the installed menu, selected traces and complete data identifiers. It uses every accepted row from lookup plus all admitted new rows. It assigns equal total training weight to each represented plan, distinguishing remark from inspection and the arms of near-name pairs. Inside a plan, split its weight equally between authored and programmatic writing when both exist. Within a source, divide equally across wording patterns. Each repetition divides that pattern's share again. For this training calculation use case and punctuation normalization and mask board labels, provided hints and assigned values. Distribute a row's share across its actual decisions, including STOP. Keep the total decision weight unchanged. No inference code reads these patterns. The separate repetition audit uses its own more detailed masks and reports paired comparisons on the same boards.

The base rehearsal, interruptions and profile balancing stay unchanged. Train both architectures starting at their respective names parent, seed 731, with the same optimizer and three passes. Use the full menu and report zero-count operations. The earlier lookup fit and the authored-only fit are independent comparators. The new replay uses the corrected reader while previous tensors retain their original spelling. More rows, changed sampling weights and reader differences preclude a causal claim about a single component.

The scoring panels are visible development examples. Frozen prepared story inputs use an earlier projection. Record any check failure. Do not count such an interruption as either success or failure of the predictions.

## Missing packet

Opus provided 35,003 usable writing responses before replay. The archived response for closeauthor45 packet 120 failed the single-turn requirement. An independent Codex agent supplied 100 replacement texts in free45/close120.jsonl. Run replay.mjs neighbours45 agent45 WORK 0 1 followed by prepare.py neighbours45 agent45 1 WORK. Restore with the same lane count via --restore. Admitted replacements share the authored half where the programmatic source is present. Their author counts are recorded separately. No additional programmatic text was used.
