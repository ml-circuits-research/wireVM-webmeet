# Which instruction was visible to wireVSS?

[Original protocol](PROTOCOL.md) · [Additional outcome rules](omissions.md) · [Results and raw traces](../../../tests/lineage/simulation/continuation160)

The development policy is wireVSS sketch127 joint93, not the public repair112.
The 2,215 known sketch139 assignments include 59 without both outputs.
For all 1,062 originally intact requests the new steps and scenes match exactly.
The other 1,094 were divided by boundary92. Only these can change.

| On those 1,094 requests | Split | Whole |
|---|---:|---:|
| Strict, including internal order and focus | 12 | 55 |
| Clean semantic completion | 17 | 59 |
| Usable, also allowing omitted appearance | 17 | 61 |
| At least one unrequested reverse link | 49 | 119 |
| Extra node | 649 | 855 |
| No requested effect | 275 | 12 |

On the same requests 53 became usable and nine lost that status. The reverse
count is per request. It includes 54 and 140 missing directed edges with a
visible opposite edge. Counts overlap. Starting empty cannot test protection
of an existing drawing. These results do not measure natural chat accuracy.

## Data and execution

The local inputs are the signed training packs and the original sketch139
archives in nlu-demo at 234b4423. Restore cache, paths100, sketch127 and
report under runs/sketch139. Restore predictions.tar.gz under runs/continuation160.
Use the measurement commit before subsequent tool changes. From the repository
root run node tools/simulation/continuation160/score.mjs and then locate.mjs.
They read archived outputs without model calls. Direction.py uses the seen
development source messages from the sketch127 replay. Under Linux the command
is python3 tools/simulation/continuation160/direction.py.

The weights, source hashes, input4 projection and reader are pinned in control.json.
run.mjs was dispatched via pworker with witness 3 96 and whole i 6 for i from
0 through 5. Only the witness enables the split. Predictions do not see targets.
training.py takes a fresh output path. masked.py and published.py take that
inventory followed by their own fresh paths. jobs.json includes the failed
first audit and first-attempt.log records its error. published.json counts
every scheduled row including partial masks. training.json separates them.
Counts omit upstream pretraining and sampling weights.

## Attribution after scoring

The second-step table is restricted to successful first steps with one created
node and optional property changes. Node-name corrections count receipts,
not finished diagrams. The tool changed a requested name to an unrequested one
eight times and did the opposite 171 times on the original sketch127 run.

readings.tsv contains my post-hoc reading of every reversed goal on the 151
affected divided messages. A and B denote the first two reference labels in
direction.jsonl.gz. AB means the expected direction A to B. Each pair appears
once even if both variants got it wrong. These are qualitative assessments
by the coding assistant after seeing the outcomes. No independent judge was
used. No grade was changed. The file is never read by the model or tools.

| Direction evidence | Split edges | Whole edges |
|---|---:|---:|
| D — explicit connector, directional notation or a list of directed pairs | 18 | 44 |
| F — a described flow, e.g. sends to or receives from | 20 | 58 |
| I — inferred from sequence, cause or context | 15 | 32 |
| U — unclear | 1 | 5 |
| X — wording supports the opposite of the reference | 0 | 1 |

Of the 54 reversed split edges, 51 retained a reversed proposal and three
overrode a correct proposal. Among 140 on whole input these counts were 131
and nine. The analysis uses a surviving matching directed edge identity
as represented in the final scene. It cannot attribute all earlier choices.

## Parameter-only replay after the measurement

Replay keeps every recorded tool decision, lookup and node identity fixed.
The revised direction goes only into the comparison. It cannot change later
model decisions. These counts describe selected arrow calls, not successful
requests. A requested edge may occur more than once. More correct calls do
not guarantee a better conversation.

| Known development archive | Different IDs | Correct before | Correct after | Gained | Lost |
|---|---:|---:|---:|---:|---:|
| sketch139, sketch127, original splits | 4,152 | 1,222 | 1,269 | 49 | 2 |
| sketch139, sketch127, entire input | 6,324 | 1,586 | 1,651 | 69 | 4 |
| networks115, repair112 joint93 | 1,280 | 969 | 986 | 17 | 0 |

The earlier paired prototype gained 36 and lost eight on the first row.
The scoped prototype gained 37 and lost one. The selected version adds SOP
subject and agent roles. Of the 54 reversed split goals, 18 now have at least
one matching proposed link, nine D and nine F. This is a post-hoc count,
without re-executing the conversation. In networks115 two other changes
still missed their intended pair. Thirty-six repeated IDs stayed outside
this comparison. The weights there match Pages. The lookup settings differ.

Run replay.mjs with the argument roles on the restored inputs. For transfer,
extract the networks115 cache and repair112-joint93-base145/actual tarballs
from nlu-demo at 234b4423 under runs/continuation160/networks. Run transfer.mjs.
To verify the old resolver, use the following from the repository root.

```sh
out=runs/continuation160/control
mkdir -p "$out"
git archive 7275434 wireVMTools | tar xf - -C "$out"
node --import ./tools/simulation/continuation160/control.mjs tools/simulation/continuation160/transfer.mjs before
```

All 1,280 old orientations matched. Compressed action receipts and counts in
the results directory have stems original, paired, scoped, roles, transfer
and transfer-before. The incomplete first collection audit is retained.
The vocabulary now declares the new fields in both provider inventories.
