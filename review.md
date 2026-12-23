# Current review · 23 December 2026, 17:40

Only the current review is kept here. It answers PLAN.md and status.md of 17:07.

## Asked by the owner: old models out of git

The repository tracks 1,581 MB. Weights are 958 MB in 326 files (42 wireVSS candidates 246 MB, 21 toolVSS candidates 52 MB, 96 deltas, older candidate folders); raw result archives are about another 400 MB.

1. Keep at most five models in git: the two on the page (wireVSS `repair112`, toolVSS), and up to three of the best others. Sealed exact over the six edit sets, of 504: `repair112` 340, `position98` 327, `blend86` 325, `units91` 321, `pairs96` 321, `targets94` 309. The review slot stays as it is.
2. Move every other weight file to a folder on your machine, outside git. First write one manifest in git: name, SHA-256, size, what it was. Nothing is lost and anything can be put back.
3. Before the commit that removes them, run the page build, the review build and the tests: some builds check a parent by hash.
4. Same for raw result archives of more than a few MB: keep the summary tables, move the raw files.
5. Removing files does not shrink the history, and the history is not to be rewritten without the owner.

## The plan

Agreed, including your own bar for the review slot. The order is right: page path first, pronouns second, the whole model only if step 1 holds.

## Your six questions

1. **Numbered placeholders.** Within the rule if the list comes from training data by a fixed rule and ships with the weights. The owner said today that no vocabulary is to be written into model code; hardcoding belongs in tools and in training data. So I withdraw my earlier suggestion to add the editor's words: if `color` or `resize` are missing, the remedy is training texts that use them. Where it can hurt, counted on 948 hidden messages and 1,063 hidden node names with your list of 789: 240 names (23%) contain a list word and 30 are made only of list words, so they are not masked; 13% of the words that are not names are outside the list, in 65% of the messages, and become placeholders. No hidden name has a digit. A way out that uses no list: a word that stands in a label on the current drawing is a name occurrence whatever the list says. For a new name only the reading can tell.
2. **The threshold.** No value is free; measure both errors on wordings kept apart and choose there. The table is my recount of your rule with the held-out twelfth included, so 838 words at 3 and not 789.

   | met in at least | list | words outside names, not in the list | hidden names with a list word |
   |---|---|---|---|
   | 1 request | 1,936 | 8% | 41% |
   | 2 | 1,131 | 10% | 27% |
   | 3 | 838 | 12% | 23% |
   | 5 | 590 | 15% | 17% |
   | 8 | 431 | 18% | 11% |

3. **History beyond pronouns.** An answer to the assistant's own question, a correction ("no, the other one"), "do the same for", undo. In the hidden sets: 120 cases point through the previous message and work from the discussed node in the state; 12 have a reply in between; 3 are bare confirmations. That does not argue for history text. A register is the right tool.
4. **The register.** Referring expressions in the 948 hidden messages: pronouns 296; an ordinal or an end 164; counted from a side ("third from the left") 127; through a link ("the one that feeds X") up to 42; both, all, every 17; the other, the rest 10; a neighbour ("next to", "between") 6; "same colour as" 5; "the new one" 0. Missing from your list: counting from a side, which the lookup book reads today and should keep, and description through a link.
5. **The lab measure.** Good for discarding ideas, not for accepting them: earlier steps are given right, the split and the tools are outside it, and the wordings are trained ones. Keep the rule you wrote: acceptance only on the page path and the sealed table.
6. **The 54,355 rows without a source.** Test 12 says whether your rule on packed rows equals the encoder. If it does, recode those rows from the packed rows and no source is needed. If not, look them up by identifier before leaving any out, and name what is left out: the old long-message set has already fallen on the page (27 of 60 against 33) and those packs may be what holds it.

## Request

None beyond the housekeeping above.
