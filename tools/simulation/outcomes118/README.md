# Learning which earlier result a pointer refers to

This is a supervised wireVSS experiment. It keeps the current operation menu,
the selected model, its existing argument domains and its executor. The comparison
for `outcomes118` is `pairs96`. The optional second comparison for `paths118`
is `paths100`. Each comparison uses the same parent, input4 examples, masks,
training weights, order of batches and three passes as its own control.

## Why measure this

In the [paths100 training census](../../../tests/lineage/simulation/outcomes118/train-paths100.json),
66,881 of 78,719 supervised arrows immediately follow two lookups with a
single result each. Of those, 66,261 connect the results in order, 136 in
reverse order, 93 follow two lookups of the same object and 391 use another
pair. None of the 78,719 labels connects an object to itself. Two adjacent
node additions reuse a name pointer zero times in 9,490 cases. A lookup
after an addition reuses its literal in 741 of 9,066 cases. These are raw
counts of positive-mass training decisions. The identities come from typed
edges, without reading any visitor wording.

The [separate open observation](../../../tests/lineage/simulation/outcomes118/open-paths100.json)
uses all 84 turns of the 14 public development stories in the paths100
wireVSS recording. There were 57 proposed arrows. The 30 self-links comprise
15 failed calls and 15 immediate repeat choices skipped by the host. Six
first failures came on turns with no link goal, three on turns whose links
were all satisfied by the end, five lacked the names needed for any missing
link, and one still had a missing link with both names present. One of the
15 had only one available node. Suppressing an equal endpoint could easily
create an unwanted edge. The story reader is isolated from all training code.

## What the model already sees

[The training objective](../fit.py) passes the earlier supervised arguments
to [conditioned_roles](../../../models/common/training/policy.py). The
[portable decoder](../../../models/common/network.mjs) uses its own earlier
choices. In both, the source of an arrow can change the second query through
the learned previous-key matrix. The input and results are typed and the
executor appends actual wires after each operation. A failed selection adds a
[rejection](../../../wireVMTools/common/receipts.mjs) with literal argument
records. They supply no live reference edges.

The [linked representation](../../../models/common/space.mjs) uses physical
addresses for the graph gather and replaces reference arguments by generic
embeddings. The two synchronous graph passes precede causal position
embeddings. A node connected to a lookup result can see the result and
the shape of its generating call through those two passes. The queried
literal is a third hop away. Two matching lookups with the same attributes
can therefore contribute indistinguishable updates to an earlier node when
only lookup order changes. The global decision state can still distinguish
their order. Neither a disconnected gradient nor a broken shift of the
earlier argument was established by this inspection.

## Intervention

For each visible address the model learns additive key vectors for

* publication of that address in a previous operation,
* each reference to it in an already published wire, indexed by the
  inherited numeric role,
* the same two signals indexed by distance in completed operations,
* equality to each strictly earlier argument of this call.

An earlier use contributes both its role count and its observed distance.
A distance absent from training keeps only the count. Roles missing from
the inherited graph table share its ordinary unknown bucket. An entirely
unseen coordinate adds zero. The first choice has no prior events. This
memory ends at a request boundary. A reused literal can be reinforced for
one role and discouraged for another.

The original operation and slot query scores each vector by its inner
product divided by the square root of key width. This contribution joins
the original pointer logit before the unchanged legality mask. All new
vectors start at zero. The fit trains them jointly with the usual trainable
parameters. The operation head and STOP do not receive a direct extra
score. Their learned representations and the results of earlier operations
can still change. The later profile calibration applies only to the
original keys and sees the exact additional frozen logits.

Python derives previous events between consecutive one-feature choose
markers in the ordinary packed wires. It verifies each marker against the
original boundaries. The JavaScript implementation independently walks
the visible prefix in reverse order. Neither needs the identities of any
future operation or result. No target equality becomes a mandatory rule.

## Reproduction

Run the counts from the repository root through pworker. The destination
files must be new. The open recording and the previous graph113 report
must already exist for the second command.

```sh
P="$HOME/nlp-venv/bin/python"
D=tools/simulation/outcomes118
A=tests/lineage/simulation/outcomes118
mkdir -p "$A"
"$P" -B "$D/census.py" paths100 "$A/train-paths100.json"
"$P" -B "$D/stories.py" ../nlu-demo/benchmarks/webmeet/results/context/graph113/paths100.json "$A/open-paths100.json"
```

The original integration is reproducible with `stage.py DESTINATION BASE
[OVERLAY ...]`. Later overlays take priority. The script checks the separate
baseline digest of every source and emits only changed files in a fresh
directory. Apply it to a separate checkout of the corresponding baseline.
Include `runtime.mjs` in that checkout and browser experiment. Production
archives without the experiment metadata do not import this extension.

For the first control prepare the matched schedule and run the standard
whole-menu coverage and CPU checks through pworker.

```sh
export OPENBLAS_NUM_THREADS=1 PYTHONPATH=tools/simulation
"$P" -B "$D/schedule.py" outcomes118
"$P" -B tools/simulation/contrasts74/coverage.py outcomes118
"$P" -B "$D/probe.py" outcomes118 "$A/probe.json"
```

The probe checks unchanged first logits, gradient flow, the domain mask,
strict earlier-slot visibility, sparse coordinates and nonzero JavaScript
contributions on a training batch. The [initial CPU receipt](../../../tests/lineage/simulation/outcomes118/probe.json)
records 119 supervised choices from 24 `connections86-0` training requests.
At initialization the original logits are equal. All three feature groups
receive nonzero gradients. On 2,568 occurrences the largest absolute
JavaScript versus Python contribution difference using fixed nonzero test
vectors is 8.03 × 10⁻⁹. This checks the new contribution in isolation.
The trained quantized browser archive still needs its own evaluation.

Submit the order74 pworker profile for the registered stage to train and
refit, then run the shared
trunk59 audit and export. Keep each candidate and its raw results separate.

## Interpreting outcomes

The projection cannot supply a missed call, resolve a missing node or
restore wording outside the current SOP reading. It treats publication
as an event, with no claim that the referenced object still exists. Current
validation remains authoritative. A repeated failed call has no new typed
result link to learn from. For fixed backbone weights the first operation
and its first slot retain their original logits. Later slots can already
use the new equality signal in that first call.

The lookup order in the training set is very regular. A large gain on
teacher-forced pointers could reflect that regularity alone. Compare actual
free-running directed pairs, duplicate attempts, unrequested links, exact
boards, missing or extraneous names and subsequent edits on unchanged
drawing panels. Separate cases with both names from those requiring new
nodes. Training and visible development results do not estimate performance
on independent visitor descriptions.
