# Training factors for review 92.4

This is an offline census of **assigned train rows**. It measures which labelled
situations the policy can see. It cannot establish task accuracy, semantic
correctness of the labels or the diversity of the phrasing beyond the recorded
SOP forms. No reader, policy, executor, LLM, development case or sealed test
is involved.

## Run

Use the existing worker checkout of `wireVM-webmeet`, with the archived
`runs/` packs in place, Python 3.10 or newer, standard library only. Submit
one command per schedule through pworker. Each command needs a fresh output
directory. Use a different path for a repeated run.

```sh
python3 -B tools/simulation/factors94/audit.py --stage blend86 --out runs/factors94/blend86
python3 -B tools/simulation/factors94/audit.py --stage units91 --out runs/factors94/units91
python3 -B tools/simulation/factors94/audit.py --stage endpoints91 --out runs/factors94/endpoints91
```

One process uses one CPU. It streams one pack at a time, or two when
matching a relabel to its parent, and writes compressed tables without
an intermediate copy of the corpus. It never overwrites an output directory.
Only a completed run has `report.json`. Check the reported schedule digest
before comparing runs. Never sum the three schedules.

| Schedule | Rows represented | Relation to the control |
| --- | ---: | --- |
| [blend86](../../../tests/lineage/simulation/blend86/schedule.json) | 217,041 | Whole requests, including earlier training sources |
| [units91](../../../tests/lineage/simulation/units91/schedule.json) | 317,665 | Same whole requests and 100,624 additional views with component history. The split shares the original decision weight |
| [endpoints91](../../../tests/lineage/simulation/endpoints91/schedule.json) | 217,041 | Same assigned requests. Direct endpoint hints replace verified lookup steps in a subset |

These are schedule counts before weighting. A derived view is not a newly
authored request. Compare the `view` rows in `programs.tsv` and
`marginals.tsv.gz` before interpreting increases in units91.

## Start with these tables

| File | Unit and purpose |
| --- | --- |
| `report.json` | Checks, scheduled row and decision totals, missing evidence, output hashes |
| `operations.tsv` | Every registered operation including zeros, masked decisions and STOP |
| `programs.tsv` | Row-level totals by source, goal count, owner combination, writer group, sentence frame, board and control class |
| `marginals.tsv.gz` | Per-operation or per-goal breakdowns, including each reference role, evidence route, prior speaker and previous subject |
| `cells.tsv.gz` | Every observed joint cell by goal, ordered reference roles, value kind, SOP frame, entry board, focus, goal count and owners |
| `coverage.tsv.gz` | Comparison grid with explicit unobserved and unmeasured cells. Additional observed combinations remain visible |
| `twins.tsv.gz` | How many diagram writes have a linked response-only control in the same family and on the same board |
| `writers.tsv` | Original writer tags and their explicit group aliases |
| `packs.json`, `sources.json` | Pack metadata, assignment digests, provenance, parent hashes and portable register |

For the raw evidence, join `rows.tsv.gz`, `goals.tsv.gz`, `lookups.tsv.gz`
and `targets.tsv.gz` on `source,index`. The source is a directory under
`wireVM-webmeet/runs`. Index and call position are zero-based, with call
positions counting any masked prefixes. A goal has zero or more target rows.
A direct hint can have a target row without a current lookup row. The current
row always carries the actual supervised program. No user words are exported.
Use `sceneEffect` in the row table for board outcomes. The auxiliary goal
receipt column records `unknown` for the `unchanged` atom on cancel. The
control classification uses the operation and scene digests independently.

### How to read the counts

- `occurrences` counts the selected unit, such as goals or directed endpoint
  roles. `rows` counts each training input at most once in a cell. Repeated
  requests from a parent remain separate inputs. Distinct parent counts use
  recorded parent IDs. Missing parent and writer metadata have separate columns.
  Parent counts are not additive across cells or sources.
- Writer groups combine explicitly known aliases for the same writer family.
  A writer label can denote a generator or campaign. It does not identify an
  independent person. The schedule's source tag is retained separately.
- `weightedOccurrences` uses the assigned row scale for each occurrence, or
  one when no scale file exists. It excludes profile-specific score bonuses,
  epoch repetition and gradient effects. `weightedPacksOnly` reproduces the
  schedule's check over decisions in packs with explicit scales, including
  their STOPs. The all-decision mass of each source is in `packs.json`.
- `unknown` means evidence was unavailable. A dash denotes an inapplicable
  field. Blank counts in the pronoun comparison mean the distinction is
  unmeasured. A zero counts no recorded examples in that projection.
  No pass threshold or combined score is used.

### Goals and sentence structure

A goal here is an **operational proxy**. Each supervised editor action, read
or clarification counts once. The selection builders `all`, `pair`,
`include` and `find` are supporting calls. A factual answer counts once at
`knowledge-get`. Profile observations, inferences and retractions on one
turn count as one response with their first evidence call as representative.
An isolated profile question counts once. Profile close and a reply to the
visitor add no goal. Frame and dialog lookup helpers are listed in `AUX`
in [audit.py](audit.py). Other supervised actions keep their menu owners.
All helpers remain in the operation census. A single linguistic request can
expand to more than one action. Zero proxy goals do not prove that a visitor
asked for nothing.

Frames are the ordered clause forms on the current `channel.turn`. Mixed
forms, ellipsis, negation, coordination and relation counts come from the
typed syntax. Ellipsis is evidence for an inherited predicate. A coordination
does not prove a leading connective. Neither the transcript nor an intended
answer is used to classify the current turn. Each goal shares the row's
frame. There is no guessed clause-to-goal alignment.

Board state is measured at entry. Node and edge counts, focus, pending issues,
open profile question wires and repeated view attributes are separate.
`priorGoalSubject` compares world pointers of adjacent goals in the same
message. It reports unknown when either side has no comparable pre-existing
object. It does not imply a pronoun or a dependency.

### How a subject was identified

A label, colour, shape, size, rank or focus is counted when an adjacent
`draw-find` receipt uniquely identifies that same object. The basis consists
of the structural field names emitted by the lookup tool. A valid direct
pointer alone carries no evidence about how the author described it.
Guessed and multiple lookups have separate routes. The comparison grid
separates guessed lookups from exact evidence. Secondary attributes are
retained as combinations. A label match does not establish that the name is
unambiguous in every alternative reading.

- `fromEnd` requires the reverse field. `fromStart` requires an ordinal
  without an explicit side or reversal. `sideUnspecified` and
  `rankUnspecified` retain the evidence when the receipt omitted the actual
  end. A relative description is separate.
- `focus` can include pronouns, demonstratives and selection references.
  The nominal syntax does not mark pronouns. The audit never assigns a
  pronoun from the words or assumes the selected object was named by one.
- For compressed endpoints, the audit verifies the parent row identity,
  original labels, call alignment, removed lookups, unique objects and the
  current value pointer and its packed identity. `parentLookup` records
  evidence inherited from the parent. It is not a lookup by the new policy.
- Value kinds retain absolute property, relative size step, new name or
  direction pair. Argument carrier types and scopes remain in the raw table.

### What a missing cell means

The comparison grid covers the named editor factors in review 92.4. It
crosses colour, shape, absolute size, both scale steps, rename, node creation
and each endpoint of an arrow with reference class, sentence form, entry
board and single or multiple goals. Existing-target comparisons use boards
with multiple nodes or edges. Node creation also covers empty and single-node
boards. Ellipsis has its own frame in this projection. The joint table keeps
the original frame and paired endpoint descriptions.

The grid is a published comparison surface. Feasibility depends on the actual
board and lexer-independent SOP evidence. Some crosses may be unreachable.
An empty cell signals a question to investigate before requesting more data.
Every other operation remains in the operation and observed-cell tables.

A control for `twins.tsv.gz` must have an unchanged recorded scene digest
and be a bare STOP or acknowledgement without an identified goal. The
comparison first checks exact parent and board digests. It then compares
multisets of packed literal identities from current SOP wires, excluding
structural form and attachment. This has no vocabulary, word tests or
decoding. Packed hashes may collide. Equal inventory ignores order and
does not prove a human-authored twin. A missing parent, board or inventory
has its own counter. Drawing questions and unrelated profile or knowledge
tasks are never counted as matched remarks.

### Source register and checks

[packs.py](packs.py) pins all three schedules. The exact run register lists
repository-relative paths, byte sizes and SHA-256 digests for the schedules,
parent schedule and archive receipt, menus, schema references, codec,
implementation, packed labels, trace files, weights and applicable origin
proofs. The parent model hash is checked against its archive receipt. No
model archive is loaded. Some older packs have only trace hashes in the
schedule. Their observed pack digests are recorded with `packedPinned=false`.
The reader rejects development rows, mismatched menus, trace counts,
operation totals, weight files or endpoint contractions. No external source
or new training data is required.
