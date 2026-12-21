# Lexical evidence in the joint policy

The [sampling record](../../tests/lineage/lexical-v1/rehearsal.json) pins a reservoir sample of 2,048 complete sessions from the verified base. Generate the sample with `python -B tools/simulation/rehearsal.py runs/lexical-v1`. The procedure checks the eligible population and the trainer requires the exact archived digest.

Via pworker run `python -Bu tools/simulation/fit.py runs/lexical-v1 MODE frozen copy categories` for each strategy, using the same parent paths as [simulation-v1](README.md). The original jobs are gpu-85e07e0651bc for wireVSS and gpu-8f14e8d97e2e for toolVSS. Each arm receives the same 510 interview turns and 4,035 historical targets for five passes. The final exported rows, training parameters and archive hashes are in each model's `weights/candidates/lexical-v1` directory.

* Frozen uses the typed value observations and immutable word and lexical projection weights.
* Copy adds a trainable copy of those weights while retaining the frozen originals. Its only switch is the presence of a public open-question reading in the initial wire memory, fixed throughout a transaction. This affects the embeddings of the whole transaction, including any drawing request made during an interview. No input text, answer label, intended tool or future operation chooses a path. All 71 operations remain available at every decision. Other learned parameters are shared, so continuity can still regress.
* Categories retains the original frozen layer and adds role candidates from the same versioned k.words observation pack for both policies. The published toolVSS originally used this evidence and the published wireVSS did not. Parent histories therefore differ across strategies.

The action and STOP loss, argument masks, axis weighting, order of turns and current question placement are held fixed. Per-epoch groups are independent of lengths so extra category markers cannot change the optimizer batch schedule. The category arm can consume more space. An imposed question schedule is a controlled test of reading responses, not free conversation.
