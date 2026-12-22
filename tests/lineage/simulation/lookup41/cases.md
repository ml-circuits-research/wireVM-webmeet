# Single drawing lookup, visible development panel

[The 56 cases](cases.jsonl) test one requested colour change per independent board. This file is public development material. Freeze the cases and retain rejected readings and failed requests. A future revision needs new IDs and its own results.

* The immutable JSONL digest is `97e437be93602c2ca12989399b0665bf3b354c3b5e515161fccd81c4784071ce` (SHA-256).
* I wrote the English requests, boards and expected outcomes independently as a Codex agent. I used the editor vocabulary, palette, shape catalogue, world conventions and agreed collision and ordering rules. I used no training examples, visitor records, evaluation predictions or additional generator.
* The vocabulary sources in sop-llm-dataset are `worlds/diagram/editor/lookup.json` (`f4bb1fa8d864d96ca2530b67e40c9895a9366e3c8dd29ec8c88a94e58463103a`) and its sibling `lookup-extension.json` (`aff1cd5d534fab642b777645ca7b97f2f01cd3510c628b1cf0d534892dd60b3c`).

| Category | Cases | Focus |
|---|---:|---|
| colour | 14 | vermilion, cerulean, chestnut |
| shape | 14 | lozenge, trigon, octangle |
| ordinal | 16 | first-place, second-place, third-place, foremost, rearmost |
| control | 12 | Older aliases, compound colour names, one ordinary label and ambiguity controls |

The expected lookup outcomes are 38 found, 6 missing and 12 ambiguous. The family field distinguishes direct and intersecting descriptions, ten split references, empty and duplicate matches, collisions, ties, ranks beyond the available objects and controls. The panel is intentionally varied. It does not estimate how often these situations occur in production.

## Reading a case

Only the prepared board and the normal SOP reading of the visitor's text belong in policy inference. Every object is a node with explicit label, colour, canonical shape and centre coordinates. The objects are listed in storage order. Matching indices are zero-based and refer to that list.

Use `description` only in an isolated lookup check. In split cases it collects the intended noun phrase across mentions. The lowercase `required` words identify the minimum descriptive evidence in the query selected by the policy. A hyphenated word stays together. The `basis` keys describe the relevant lookup operations. The remaining fields, including `paint`, are grading metadata. A successful isolated lookup gives no credit for a model decision.

Apply property filters before position. From the left, the first item has the smallest x coordinate. From the right, the order reverses. The last item from the right has the smallest x coordinate. A tie at the selected position needs clarification. A bare alias that is also a label is ambiguous even when both readings reach the same object. In that case the matches list contains one unique index. Missing and ambiguous cases require clarification with the board unchanged. A successful edit changes only the target colour.
