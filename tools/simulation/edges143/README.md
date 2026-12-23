# Mention and endpoint experiments inside wireVSS

We are testing whether the policy can create the intended nodes and pick both ends of an arrow. Direction is one possible mistake. A missing node, an unrequested endpoint, a loop and a missing arrow are different problems.

## Controlled fits

All arms use the complete [sketch127 schedule](../../../tests/lineage/simulation/sketch127/schedule.json), including its upstream parent, operation labels, masks, row order, slot targets and STOPs. The control is the original sketch127 fit. All three additional fits use the same learned features, parameter initialization and exported architecture. Compare each teaching experiment with mentions151 to isolate its contribution.

| Arm | What changes in wireVSS | Extra training labels |
| --- | --- | --- |
| sketch127 | Original training and release inputs | None |
| mentions151 | Learn a contextual key for each mention, aggregate by address and incorporate the completed prefix | None |
| edges143 | Same policy as mentions151 | Remaining directed relations between observed addresses in a verified execution |
| names152 | Same policy as mentions151 | Membership in the remaining verified new titles and conditional order of their creation |

The frozen parent is used before optimization. The three initial residual projections are zero. A CPU probe checks equality of all operation and argument scores at initialization. No arm adds an inference branch for a particular word, action or graph. Every call and stop uses the same policy. The learned circuit boundary policy and the parameter corrections inside selected tools must be disclosed in the comparison. Only the regular common score-slot calibration follows training.

## Inputs and targets

* `prepare.py`, `cache.mjs` and `features.mjs` encode observed SOP source positions. All current candidates are offered, including overlapping and repeated phrases. An absent mapping contributes no address features. The initial arms do not use restored legacy mappings.
* `inputs.py` builds the mini-batch from that table and past choices. Empty tables are supported. `layers.py` learns representations, evaluates all ordered pairs and adds a residual to operation and pointer logits. The browser runs the matching `runtime.mjs` with the exported quantized tensors.
* `labels.py` and `loss.py` use only the separate [binding audit](../bindings141) during fitting. Incomplete labels can reward positive evidence without penalizing unobserved pairs. A complete empty set permits the null outcome.
* `titles.py` uses [verified new names](../nodes146). When the remaining set is complete and positive, a uniform soft target rewards all known titles among current addresses. The order loss compares the next verified title with other known positives when it is unambiguous. Unknown or inactive steps and empty sets receive no creation-intent loss. No auxiliary score is supplied to the deployed policy. The temporary two-output projection is outside the policy optimizer state saved for deployment.
* `schedule.py` binds hashes of sources, methods, targets, unmodified schedule and reference weights. `validate_loss.py` independently checks repeated-prefix addressing, including STOP. `validate_titles.py` compares dense and sparse loss values and derivatives on real repeated rows and checks that the extra objective reaches the shared policy.

## Read the results

Compare real execution on the same open boards and the same empty-board descriptions, with and without repeated names. Count complete drawings, missing titles, extra mutations, correct and incorrect endpoints, omissions and refusals separately. Conditional endpoint results can improve just because a model creates fewer nodes. Keep every requested arrow in the primary denominator and report unobserved outcomes. Count score changes on control messages that should leave the board alone.

The creation signal has a known confound. Every new node in the additional sketch examples participates in an arrow, and there are no verified negative creation intentions on empty boards in that source. This experiment tests name choice only. It does not establish when drawing is appropriate. Keep all architecture experiments off Pages until the open comparisons and independent review are complete.
