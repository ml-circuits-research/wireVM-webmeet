# Estimating remaining graph work from a verified prefix

Can the structure of one SOP reading, its initial board and the calls
already made predict what remains? This study uses only the ten **training**
shards added by paths100. It creates no editor, production route, new teacher
or exported model. It never reads a benchmark. Graph completion must be
measured separately with the selected wireVSS policy making its own mistakes.

## Evidence and reproduction

From `wireVM-webmeet`, run each command with the registered worker. Use a
fresh run directory. No external service or network access is required.

```sh
D=runs/remaining120-a
node --test tools/simulation/remaining120/features.test.mjs
node tools/simulation/remaining120/capture.mjs "$D"
node tools/simulation/remaining120/differences.mjs "$D" "$D/differences.json"
python -B tools/simulation/remaining120/fit.py "$D"
```

`capture.json` registers all inputs, source hashes and the existing
boundary92 weights. The pinned paths100 schedule links to the pack selection
and all ten verified scene, proof, trace and matrix digests. Family and
parent IDs must match the original training roster. Development and excluded
families are disallowed. The raw files are `turns.jsonl.gz` and
`alignment.jsonl.gz`. Each row carries the original ID, fold and trajectory.
No message wording or object names enter the fit file. The supplementary
comparison reconstructs the archived one-to-one ownership using original
SOP units and checks the exact match count against the first capture.

The fitted results are `fit/fit.json` and `fit/held.npz`. The array
`turn` indexes the captured turns from zero. `prefix` gives the number
of preceding calls. `target` indexes the report's labels and `residual`
contains the remaining goals in calls, nodes and directed arrows.
Each arm has aligned probability and mean count arrays. Paired arrays
cover only the internal examples flagged by `matched`. Code, fit and held
file hashes are recorded. The initial capture SHA-256 was
`e71721e2f421dfe7d75db52f8b489cd3edb568947f43f9a3e428a2f094de90a9`.
The fit summary SHA-256 was
`710f1239af956f5821154e6229e00d343339e8ec94ba371dd531f16c4e51bfe0`.
The compressed held predictions SHA-256 was
`169b9ba519d8e89a123a071754e20e37c9fc29edf38f40ef674cf7fd0c1b3c77`.

The first development fixture, preserved in `features.fixture-v1.mjs`,
failed before the assertions because its mock host omitted `book.issue`.
`features.fixture-v2.mjs` supplied the missing book and exposed a
second fixture error, `undefined !== 0`. The feature extractor stores
nonzero counts only. The final fixture uses the same zero-filled feature
columns as the fit before checking the original assertions. All three
checks pass. No capture, training example, inference or score changed.

## Inputs and objectives

The original suffix105 auxiliary fit was on pairs96. It used the relative
frequencies of the remaining operations, including STOP. That distribution
implicitly carries a length signal through STOP mass. Its loss does not
directly penalize the number of omitted nodes, edges or calls. Here we
estimate each of these absolute counts, including the current operation
and excluding STOP. Every position through the true terminal decision
also gets a categorical next-step label. The six classes observed in the
training packs are STOP, acknowledgement, find, node, arrow and set.

The five original paths100 parent shards are already distinct from the
public and development split. Shard zero supplies the internal comparison,
with 45 parent families, 3,893 turns and 18,973 decisions. Shards one through
four supply 185 families and 76,090 decisions. All representations of a
situation remain on one side. Each training family has equal mass, shared
across its situations, then representations, turns and prefixes. A separate
whole-only control has 37,209 fitting decisions. Its retained families
are weighted again on this smaller pool.

The structural vocabulary follows boundary92 and goal98. Feature columns
are fitted on the training folds. The feature blocks are cumulative.

- `prefix` counts only earlier operation types, consecutive pairs, prefix
  length and the previous operation within this transaction.
- `syntax` adds current SOP node types, clause forms, slot and typed link
  counts, position markers and first and last coordinate types.
- `world` adds starting board object and focus types and structural counts
  of the committed user and assistant syntax in the preceding history.
- `match` adds numbers of current value pointers, exact equality between
  offered values and starting board labels, repeated coordinates and
  overlap with earlier visitor coordinates. Equality is measured without
  exposing token identity. Some indicators can reflect author conventions.
- `whole` uses the same feature blocks as `match` with supervision limited
  to intact messages. This also changes the number of steps per epoch.

The probe uses boundary92's 24 tanh units, seed 731, 16 epochs, batches of
1,024 and AdamW at 0.005. A single hidden layer feeds categorical
cross-entropy for next operation and the mean Poisson loss for three
positive softplus estimates. We report each measure separately at the
fixed final epoch. A predicted STOP is the highest-scoring operation.
Early means another operation was required. Late means the correct next
operation was STOP. No threshold adjusts the predicted action.

## Initial results

The columns count individual decisions on the internal split. The
15,080 nonterminal decisions can produce early stops. The other 3,893
can produce late stops. MAE is mean absolute error in the stated unit.

| Fit | Correct next | Early | Late | Calls MAE | Nodes MAE | Arrows MAE | STOP Brier |
|---|---:|---:|---:|---:|---:|---:|---:|
| Prefix | 14,524 | 746 | 494 | 1.525 | 0.327 | 0.651 | 0.0491 |
| Add SOP | 16,334 | 215 | 358 | 0.750 | 0.211 | 0.323 | 0.0221 |
| Add world and history | 16,686 | 186 | 426 | 0.785 | 0.166 | 0.326 | 0.0231 |
| Add equality counts | 17,692 | 164 | 142 | 0.621 | 0.120 | 0.269 | 0.0118 |
| Whole-only control | 16,668 | 104 | 310 | 0.807 | 0.156 | 0.327 | 0.0196 |

On the 6,743 decisions within whole multi-goal requests the early counts were
746, 167, 135, 62 and 101 respectively. On the 9,822 decisions in separately
read pieces the whole-only control got 8,472 next operations right, versus
9,438 for the same input blocks fitted on both lanes. The mixed fit reduced
late stops there from 278 to 73 but increased premature stops from 3 to 100.
World and history alone improved the next operation while worsening the
total count error relative to syntax. The measurements support trying a
learned horizon on the causal policy state with explicit structural counts.
They do not establish an improvement on a full drawing.

## How often the training fragments matched the actual projector

The verified sources contain 7,412 whole turns and 12,119 separately read
parts, 8,532 with prior exchanges. On 3,434 comparable multi-goal situations
the frozen boundary92 projector matched all boundaries in 462. It missed
one or more in 2,618, made only extra cuts in 106 and did both in 248.
Another 121 had noncomparable readings. The remaining situations had only
a whole (81) or only a pieces representation (32). The 3,776 single-goal
messages were kept intact in 3,558 cases and split in 218.

The 462 aligned situations have 1,420 comparable parts. Local wire IDs are
canonicalized before comparison. Only 178 parts match exactly. Ignoring
renumbered offsets alone gives the same 178. Ignoring just the leading source
boundary flag gives 969. Entire messages rise from zero to 120 exact out
of 462 when that flag is ignored. The other 451 parts have a grouping or
typed slot difference. Only one part loses a teacher literal pointer.
The 1,035 internally held aligned decisions allow a paired substitution of
the projected **current reading only**, holding the teacher state, previous
exchanges and labels fixed. The equality-count probe fell from 1,005 to
993 correct next actions, with five wins and 17 losses. No unavailable
literal was in this internal subset.

The follow-on [refragment121](../refragment121/README.md) constructs real
contiguous grouped transactions and real committed histories. It records
every non-replaceable case. The paired feature substitution above is an
isolated diagnostic that cannot establish validity of an alternate action
sequence.

## What could flatter these results

The authoring protocol repeats every needed label. The plans also have
regular local sequences and only six observed operations. A probe can exploit
length, counts and exact overlap without correctly binding either endpoint.
All prior calls and starting worlds are verified by the teacher, and a
mistake never changes the following input here. On-policy prompts, ambiguous
references, mistakes and the full mixed menu remain untested by this probe.
All observations are developer-visible.
