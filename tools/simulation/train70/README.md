# Reproducing the training requests

Draw the sample once before any predictions. Run the following through pworker from this repository, with the same training packs mounted under `runs`. Keep all earlier cohorts when a continuation adds sources. The reserved evaluation set is independent.

1. Run `sample.py trunk59` and then `sample.py compose71` for the new sources. Keep the published hashes and ids. For the former, `exchanges.py` also restores early turns from the complete exchange records.
2. Run `join.py DIR COHORT` followed by `node states.mjs DIR COHORT`. The first step verifies the archived readings, history and label hashes. The second rebuilds the session *before* the request, including the previous question and the answer history. It obtains the target state with the executor. The frozen plan and target go only to the grader.
3. Use the `trainpanel70` worker with one part number per job. `live` uses the current candidate, `packed` uses the projection and spans of the relevant training source. Both start from the identical unmodified session. The hashes in `unchangedInput` compare the initial model input to the original cohort. A regenerated source in align66 can therefore have a different hash from trunk59.
4. Run `python3 tools/simulation/train70/recount.py STAGE COHORT OPTION PARTS`. The report verifies each shard, archive and sample. Read `exact` for the labelled program including successful termination and `sameState` for an identical state by any plan. `equivalent` also requires an identical response if the target left the state untouched. An interruption never counts as success.

The count is the number of calls other than draw-find. Several calls can serve one request. References come from the target lookup outcome, never from matching the visitor's words. A first difference is the first departure from the label on a failed row. A different valid plan can diverge before the error that actually causes the failure.
