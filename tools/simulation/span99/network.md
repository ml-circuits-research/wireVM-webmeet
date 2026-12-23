# Learning where to divide one request

The `span99.bigru.v1` experiment predicts gaps in one existing soplang-nlu
reading. It has no editor menu, board state, response history or tool
arguments. A run using it must identify both the boundary model and the
selected tool policy. Only the latter may select and execute actions, bind
their subjects and arguments, and stop. There is no live demo change here.

## Reproduction

Use fresh directories and register the model runs through pworker. These
are the commands inside the jobs, relative to `wireVM-webmeet`. Set
`SAMPLES` to the author-labelled gzip JSONL file and `RUN` to an unused
run root. `PYTHON` is the project interpreter with NumPy and PyTorch.

```sh
code=tools/simulation/span99
node "$code/prepare.mjs" "$SAMPLES" "$RUN/inputs"
"$PYTHON" -B "$code/train.py" "$RUN/inputs" "$RUN/structural" --structural-only
"$PYTHON" -B "$code/train.py" "$RUN/inputs" "$RUN/lexical"
node "$code/verify.mjs" "$SAMPLES" "$RUN/structural"
node "$code/verify.mjs" "$SAMPLES" "$RUN/lexical"
```

Each input record has a unique `id`, a plan `parent`, `fold` set to
`train` or `development`, an intact `reading` with serialized `syntax`
and `sourceOrder`, and sorted `cuts`. A cut is the zero-based index of
the first source entry in a new part. A compound or quoted phrase may
occupy a single entry. Neither `reading.say` nor the author's cut marks
are used to construct features. All variants of one parent must be in the
same fold. Preparation fails if a family crosses folds.

Preparation saves `features.jsonl.gz` and `inputs.json` with file hashes,
fold counts and structural feasibility by projection mode. Identical
sequences of NFKC-normalized lowercase source entries in both folds are
reported by SHA-256 and all IDs in `crossFold.groups`. The compact
`crossFoldOccurrences` lists each affected development ID once and the
first training ID in stable sorted order. All rows remain in the primary
score. `withoutRepeatedInputs` reports raw predictions after omitting these
development occurrences separately. Within-fold repeats still count.
This comparison cannot detect unseen paraphrases of the same instruction.

## What the network sees

Both variants read the same 100 numeric columns from [features.mjs](features.mjs).
They cover positions, SOP roles, links, signed direction of dependencies,
component membership, grammatical forms, and structural cut masks. Exact
equality to an existing SOP string slot ties an entry to its role. The
lexical variant adds a learned 12-dimensional entry vector and the mean
of learned 8-dimensional character trigram vectors within that entry.
Opaque 32-bit IDs can collide. The training fold alone supplies both
vocabularies. Unseen words map to zero and unknown trigrams are omitted
from the mean. Neither variant uses command lists or text patterns.

Each entry projects to 48 units, followed by a bidirectional GRU with
32 units per direction. A 32-unit hidden layer reads the left and right
states and their adjacent projected entries. The higher of two logits
selects keep or cut, with a tie retaining the gap. Training uses cross
entropy on real gaps, excludes padding, and logs the training loss.
Single-entry rows have no trainable gaps. They remain in the counts.

The default comparison uses seed 731, 16 epochs, batch size 64, AdamW
at 0.003, dropout 0.1 and four CPU threads. Use the same settings, including
device, for both runs. The final weights are exported before a single
development diagnostic. Development labels never select an epoch.
`fit.json` records provenance, parameters and the curve.
`development.jsonl.gz` retains the Python logits and decisions.

## Portable inference and diagnostics

```js
import {spanModel} from './scorer.mjs'

const boundary = spanModel(weights, {mode: 'shared'})
const result = boundary.project(reading)
```

Use the parsed `weights.json` and an array of typed SOP wire arrays with
their existing `sourceOrder`. The portable files are [scorer.mjs](scorer.mjs),
[features.mjs](features.mjs) and [project.mjs](project.mjs).
`boundary.score(reading)` returns only the pairs of logits on valid input.
`project` also returns `decisions`, predicted `cuts`, `effectiveCuts`,
`accepted`, `reason`, `spans`, `parts`, `original` and `boundary` metadata.
Retain the receipt on unsplit messages too. A failed input check records
`ran: false`. Both [projection modes](README.md) receive the exact same
predictions. If the complete vector cannot be represented, the whole
reading is returned with an explicit reason. The model never tries an
alternative cut to obtain a better board.

Verification recomputes each development prediction from its original
reading and compares JavaScript and Python at every gap. It writes
`receipts.jsonl.gz` and `parity.json`, including the largest numerical
difference, and fails on any differing decision. It reports model bytes
as JSON, gzip and decoded floats. Alternating mode order reduces timing
bias. Median and p95 cover JS feature extraction through graph projection
in Node. Parsing and weight decoding are separate. Reader, policy,
executor, network transfer and browser rendering need their own timings.

Compare the intact request, the existing boundary92 proposal, and both
learned variants under each projection using the same frozen tool policy
and initial worlds. The no-cut baseline, raw and effective exact boundary
vectors, extra and missed cuts, and feasibility of author-assigned cuts
are diagnostic counts. They give no credit for tool outcomes. Following
review 93, separately report exact drawings, acceptable drawings, ignored
requests and unasked edits from final state, including all failed or
rejected splits. A different but valid boundary can produce the intended
drawing. Shared supporting words can also trigger a repeated action.

## Controls without a model

Run `node --test tools/simulation/span99/*.test.mjs` for the graph,
feature and diagnostic-counter fixtures. The development duplicate ledger
was also checked in memory across all 720 orders of six synthetic records.
Two training entries matched three development entries after Unicode and
case normalization. A single joined entry stayed distinct from the same
characters across two entries. All orders produced the same three matches.
