# How many two-edit drawing programs are represented in training?

The exchange training table contains **4 of 66** distinct ordered two-edit structures in this bounded exercise. Adding 2,488 story rows brings that to **15 of 66**. Adding the same number of rehearsal rows brings it to **8 of 66**. The training table already contains all six individual edit structures.

This is a training inventory. The executor received typed calls on a prepared board. No model selected them. No evaluation sentence, visitor request or model prediction was used. The selected plans are available for training and must be treated as seen.

## Finite domain

Start every transaction with two unconnected grey nodes named Harbour and Beacon. Each can receive any of these eight actions.

| Family | Permitted values per node |
|---|---|
| Colour | red, blue |
| Shape | circle, diamond |
| Rename | Flint, Maple Ridge |
| Grow | one step up |
| Shrink | one step down |

The sixth family connects one node to the other with a directed arrow. Both directions are included. This gives 18 choices for the first action and 18 for the second, with replacement. Repetitions, overwrites, opposite directions and references to the same target are all included. This exhausts the specified domain, with a small selection of literal values. The editor also supports other operations, arguments, boards and longer sequences.

## From 342 transactions to 165 goals

The real transactional executor ran in pworker job `gpu-4fce517d1380`, with no model weights. It checked argument types, applied each action, rendered the board and verified the resulting SVG on accepted transactions. The control input contained only typed literal values.

| Outcome | Count |
|---|---:|
| Successful single actions | 18 |
| Pairs rejected on step two | 16 |
| Pairs returning to the original visible state | 4 |
| Pairs matching the effect of one of their own actions | 14 |
| Alternative orders of an already retained pair | 143 |
| Distinct goals requiring both actions | 147 |
| Total | 342 |

The 16 rejections were 12 repetitions of a value already set and 4 duplicate names. Cancellations grew and shrank the same node in either order. Redundant writes and coincident same-direction arrows need only one action. Every retained pair was checked against both single-action executions. Removing either action changes the goal.

A goal keeps every node and its fields, layout, bars and the set of directed edges with their attributes. Revision, focus, edge IDs and edge insertion order do not count. Two coincident arrows with identical attributes and direction count once for this exercise. Opposite directions count separately. This definition concerns board content, with no claim of pixel equality. All alternative valid orders remain in the evidence.

## What matches in training?

Every match requires a complete turn of the same length. A structural match has the same operations and properties, including growth direction, existing node references and the same relations between targets. Object handles are numbered in order of first use. This permits swapping both object identities consistently. A single arrow has one structure and two different effects on the named board. An edit at the arrow source and one at its destination have different structures.

A lexical match additionally requires the same literal arguments, including case. It does not require the same names for the two existing nodes. The `reuse` level preserves equality between literal values without requiring their spelling. The two-node restriction additionally requires exactly two prior node handles and no edge or group handles. It leaves coordinates, names, history and other fields unrestricted.

The 9,822 exchange rows include 4,655 drawing turns. Each additional training table contains 2,488 drawing turns. Counts refer to recorded rows before repeated training passes. Initial weights can carry earlier training outside these tables.

### Ordered programs and outcomes

| Denominator | Exchange | Stories alone | Rehearsal alone | Exchange + stories | Exchange + rehearsal |
|---|---:|---:|---:|---:|---:|
| 6 individual structures | 6 | 3 | 3 | 6 | 6 |
| 18 single goals, structural | 18 | 8 | 8 | 18 | 18 |
| 18 single goals, lexical | 16 | 8 | 8 | 16 | 16 |
| 66 distinct ordered pair structures | 4 | 12 | 5 | 15 | 8 |
| 290 essential ordered pairs, structural | 20 | 62 | 26 | 78 | 42 |
| 147 pair goals, tools alone | 57 | 96 | 96 | 97 | 97 |
| 147 pair goals, tools and properties | 21 | 56 | 50 | 61 | 55 |
| 147 pair goals, structural | 12 | 54 | 26 | 58 | 30 |
| 147 pair goals, structural and value reuse | 10 | 54 | 26 | 56 | 28 |
| 147 pair goals, lexical | 3 | 32 | 16 | 33 | 17 |
| 147 pair goals, structural on a two-node board | 8 | 0 | 0 | 8 | 8 |
| 147 pair goals, lexical on a two-node board | 2 | 0 | 0 | 2 | 2 |

The 290 ordered pairs keep the 147 selected witnesses and their 143 alternative orders. Goal coverage accepts any shortest observed order reaching that effect. For example, colouring and then growing one node and growing then colouring it can yield a single goal. Each ordered structure counts once in the structure denominator. The additional story and rehearsal tables contain no initial two-node board without edges or groups. The two absent single literal matches are both renames to Maple Ridge.

### Two-edit goals by target relationship

| Relationship | Goals | Exchange | Exchange + stories | Exchange + rehearsal |
|---|---:|---:|---:|---:|
| Two edits on one node | 52 | 8 | 28 | 16 |
| Edits on different nodes | 62 | 4 | 30 | 14 |
| Arrow and edit at source | 16 | 0 | 0 | 0 |
| Arrow and edit at destination | 16 | 0 | 0 | 0 |
| Opposite arrows | 1 | 0 | 0 | 0 |

All three tables lack a complete matching turn for each of the 33 pair goals involving arrows. Arrows in larger programs can still teach a policy how to connect nodes.

### All ordered pair structures with at least one training row

A and B denote distinct nodes. Counts use each training table separately. The [full pattern ledger](patterns.jsonl) includes all 51 missing pair structures and the singles.

| Ordered structure | Exchange | Stories | Rehearsal |
|---|---:|---:|---:|
| Colour A, shape A | 0 | 112 | 0 |
| Colour A, grow A | 15 | 74 | 147 |
| Colour A, shrink A | 0 | 75 | 150 |
| Colour A, colour B | 28 | 0 | 0 |
| Colour A, grow B | 0 | 73 | 0 |
| Colour A, shrink B | 0 | 75 | 0 |
| Shape A, colour A | 0 | 157 | 211 |
| Shape A, colour B | 0 | 54 | 0 |
| Rename A, shape A | 0 | 141 | 0 |
| Rename A, shape B | 0 | 149 | 290 |
| Grow A, colour A | 35 | 0 | 0 |
| Grow A, grow A | 0 | 10 | 0 |
| Grow A, shrink B | 0 | 30 | 54 |
| Shrink A, colour A | 37 | 0 | 0 |
| Shrink A, shrink A | 0 | 14 | 0 |

## What could flatter this result

One matching structural pattern can cover multiple goals through exchanging identities and ignoring literal values. This does not demonstrate name grounding, understanding a sentence, executing a learned sequence, or reaching the same final board from unfamiliar contexts. The results describe which programs appear in these tables. The literal choices and absence of longer programs from the count also limit interpretation.

## Evidence and verification

- [enumerate.mjs](../../../../tools/simulation/editPairs36/enumerate.mjs) produced [all executor records](witnesses.json.gz), including failures and SVG digests, in a single pworker job.
- [selection.json](selection.json) records the job, witness checksum, rejections and equivalent orders. [plans.jsonl](plans.jsonl) contains one shortest executable witness per distinct nonempty effect. The paraphrase writer received an identical copy under `runs/editPairs36`.
- [orders.jsonl](orders.jsonl) records matches for each accepted sequence. [effects.jsonl](effects.jsonl) records the shortest matching alternatives and counts for each goal. [summary.json](summary.json) includes each denominator and training-table combination.
- [coverage.py](../../../../tools/simulation/editPairs36/coverage.py) reads only the training projection `nlu-demo/benchmarks/webmeet/results/context/boardSupport36/programs.jsonl` at commit `5a778f5`, pinned by SHA-256. That projection comes from packed input4 training actions, object classes and typed arguments. No benchmark messages or test results enter this census.

To verify the recorded outputs offline, place the two repositories side by side and run from `wireVM-webmeet`.

```sh
python3 -B tools/simulation/editPairs36/goals.py
python3 -B tools/simulation/editPairs36/coverage.py
python3 -B tools/simulation/editPairs36/patterns.py
```

These checks use the stored typed executions. They do not run any model or executor. The enumeration script uses exclusive file creation to protect the original witness file. Add `--publish` to the first check to create or verify the training copy in `runs/editPairs36`.
