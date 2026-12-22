# Where wireVSS loses a rename

**On the visible properties panel, 14 of the 19 failed order74 renames have no rename call.** A stronger name rule inside the selected tool cannot help those 14. One further request sends a correct new name to the wrong object. In the remaining four failures the model selects the right target but gives the old name twice and an unrelated or incomplete phrase twice.

This is an offline audit of inspected development material. The [properties cases](https://github.com/ml-circuits-research/nlu-demo/blob/f774a887/benchmarks/webmeet/cases/context/parameters79/properties.jsonl) include 33 messages with 34 rename goals. One message requests two renames. In the first three columns below the unit is a requested label on its intended object. The fourth column uses the original exact whole-board grade, including other changes requested in the same message.

| wireVSS | Single, rules off → on, of 20 | In multi-edit messages, on, of 14 | Combined label hits, off → on, of 34 | Whole boards on, of 33 |
|---|---:|---:|---:|---:|
| prefix73 | 9 → 10 | 6 | 15 → 16 | 11 |
| base77 | 9 → 11 | 6 | 15 → 17 | 14 |
| reading77 | 7 → 8 | 3 | 10 → 11 | 10 |
| order74 | 8 → 9 | 6 | 14 → 15 | 14 |

The [saved runs](https://github.com/ml-circuits-research/nlu-demo/tree/f774a887/benchmarks/webmeet/results/context/parameters79) compare each archive with parameter switches off and with name, arrow, property and size enabled in size85. For all 33 messages in each model the audit verifies identical inputs, calls and decoded hints across that pair. Each added hit has a recorded name correction. No correctly named target lost its label. In order74, properties-048 supplied “Bus 17” and the tool expanded it to “Night Bus 17”. The earlier main84 configuration without the size rule has identical rename hits for prefix73 and order74.

## The five losses relative to prefix73

Order74 gains four labels and loses five. The exact desired new label is available as a typed literal in **all five losses**. The old label is also available in four. The fifth uses a selection.

| Properties ID | Wanted | What order74 actually chose |
|---|---|---|
| 046 | Check → Peer Review | Looked up “Peer Review” and asked which object. |
| 053 | Fuse → Fuse B-6 | Looked up “Fuse B-6”, found Fuse and sent “Fuse” as the new label. The unchanged label was rejected. |
| 062 | Selected Staging → Pre-release | Looked up “use that” and asked which object. |
| 081 | Courier → Same-day Pickup | Found Courier but sent a colour change intended for a different object. |
| 085 | Gate → East Entrance | Looked up “East Entrance” and asked which object. |

Of all 14 missing calls, seven ended in clarification. Four of those searched for the requested new label. Four other messages found the correct target but omitted the rename. Six requests targeted the current selection and all six failed. One more message had a selection while targeting another node.

The input projection offers the entire desired label in 32 of 34 goals for order74 and reading77, versus 30 for prefix73 and base77. The two unavailable in both projections are “Soup and Bread” and “Returns and Repairs”. The name hints were “Replace Cooking with Soup” and “broken items” respectively. Check coordinated names separately from multiple actions. Training priorities are selecting a rename, distinguishing the current object from its new label, and keeping later clauses tied to their own object and operation. The tool should preserve the selected subject.

## Second panel

On the [50 public six-node renames](https://github.com/ml-circuits-research/nlu-demo/blob/f774a887/benchmarks/webmeet/cases/context/clutter/requests.jsonl) with corrections off, the original [short control](https://github.com/ml-circuits-research/nlu-demo/tree/f774a887/benchmarks/webmeet/results/context/stories35/controls) passes 34 for prefix73, 26 for base77, 23 for reading77 and 30 for order74. Relative to prefix73, order74 gains five and loses nine. Seven losses omit rename and the other two send the right label to the wrong object. These logs have calls and board deltas but no parameter receipts.

## Reproduce and interpret

Run `node tools/simulation/names86/audit.mjs --check` in wireVM-webmeet with nlu-demo at f774a887 beside it. The script reads the public logs, checks their fixture hashes and model identities, and rebuilds just the literal choices from already recorded SOP readings. It verifies each logged literal hint against that projection. No training, inference or regrading occurs. [Summary and source hashes](../../../tests/lineage/simulation/names86/summary.json) and [per-goal decisions and receipts](../../../tests/lineage/simulation/names86/renames.jsonl.gz) use one-based goal numbers following the slash in a key.

These small, inspected panels cannot explain individual failures on the independent review set. A value available in the input can still be hard to choose or linked to the wrong argument. The counts describe observed calls and outcomes. They do not establish that a different label projection or more examples will improve generalization.
