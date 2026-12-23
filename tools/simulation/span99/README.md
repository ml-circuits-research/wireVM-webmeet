# Projecting supplied boundaries onto a SOP reading

`projectCuts(reading, cuts, {mode: 'tight'})` accepts an existing SOP
reading in the format used by `installCircuits`, or a single row array
with `sourceOrder`. The caller chooses every boundary. This module has no
reader, model, editor menu or textual matching.

Each cut is the zero-based entry index starting a new part. Multiple source
arrays are concatenated for indexing while their wire IDs stay local. An
entry can contain an entire quotation, compound or symbol. Never use its
word offset as a cut. `cutMask(reading, options)` gives one boolean per
entry. `admissibleCuts(reading, options)` lists the permitted indices.
These are necessary conditions only. Validate the entire proposed vector.

The result has `parts` and `original` for the circuit runner, plus `cuts`,
`accepted`, `reason` and `spans`. Empty cuts leave the reading intact.
An invalid vector, unresolved dependency or part with no exclusive lexical
evidence returns the full input once. No alternative split is tried.

- **Tight** keeps closed local graphs without copying lexical support.
- **Shared** also permits adjacent support from genuine governors, ellipsis,
  ambiguous relations and joint coordinates. An entire supporting wire is
  carried, including all its original lexical slots. Broader context can
  repeat a modifier or verb in the next part.

Each span covers `[start, end)`. Its `primary` and `joins` indices together
account for the entire interval. `support` indices identify copies. Every
omitted gap creates a source boundary so separated words cannot become a
new contiguous value. Each cross-branch coordinator or separating relation
keeps its original wire and coordinates in `original[i].joins`. Such words
remain in the record but are unavailable to the local policy. A path through
a coordinating wire may contract to its one local nominal. The record
includes each contraction and any detached optional peer complement.

## Structural checks

Run `node --test tools/simulation/span99/*.test.mjs` and
`node tools/simulation/span99/audit.mjs`. The audit uses the five
[contrasts96 training shards](../../../tests/lineage/simulation/pairs96/collection.json)
and checks all 91,436 single interior gaps, with lexical redaction controls.

| Representation | Messages permitting a split out of 6,943 | Single cuts represented | With copied support |
| --- | ---: | ---: | ---: |
| Existing syntaxCircuits proposal | 2,182 | Independent proposal | Independent proposal |
| Tight | 4,373 | 9,978 | 0 |
| Shared | 5,854 | 32,418 | 22,424 |

Against the old proposal, tight admits splits in 2,210 additional messages
and loses 19. Shared adds 3,675 and loses 3. All messages are seen training
material. Many are single requests or remarks. A structurally valid split
can be undesirable. Only a separate boundary model and subsequent policy
evaluation can measure intent, unnecessary cuts and repeated edits.
