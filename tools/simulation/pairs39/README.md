# Ordered drawing requests

Training data only. Product 38 provides the finite inventory of ordered calls. The learner never receives this inventory, the proposed answers or the target board at prediction time. All counts below concern teacher executions. Training-set acceptance measures whether the prescribed pointers are present and the labelled program reproduces its original outcome. It gives no estimate of a policy's success.

## Source and boundaries

All paths below are relative to wireVM-webmeet unless a second repository is named. Run commands from the workspace root. The raw records are under sop-llm-dataset/datasets/common/simulation/batches/pairs39. The receipts are in the sibling backward31/subscription/pairsauthor39 campaign. The hashed inventories and execution counts are in tests/lineage/simulation/pairs39.

* design.py joins product38/pairs.tsv and product38/plans.tsv.gz against the successful singleton subtypes in drawPlans38/rows.jsonl. The source covers 45 drawing operations, 2,025 ordered operation pairs and 6,080 combinations of argument types and target equality. A signature distinguishes equal and different object handles. Ordinary values are sampled. This is not an enumeration of all values, layouts, lexical references or semantic intents.
* design.jsonl.gz declares the reason for each deferral. An abstract draw.object handle has no concrete wire. A missing single-operation witness refers to the existing sampler. A required earlier transaction, overwritten selection or undelivered first reply falls outside this single-message experiment. They remain in the census. No product operations are removed. The release avoids startcap, endcap and routing subtypes because the archived validator lacked those optional fields when the design froze. Its later repair has its own provenance.
* The 2,288 eligible signatures have eight independent slots each. Each slot permits one draw and up to three fresh draws to replace invalid layouts or arguments, with no replacement after success. All 22,172 actual attempts are in attempts-*.jsonl.gz with deterministic recipe IDs, signature, slot, retry position, board digest and any rejected step. A failed placement is a failure of this sample. It does not prove the signature impossible.
* pair.mjs samples existing nodes, groups and edges from drawPlans38/world.mjs on fresh boards, varying their geometry, relative order, appearances and labels. The requested operations must occur adjacently. Selection arguments can require earlier tool calls, and a fresh selection at the end requires an actual layout operation. The executor checks every call and final render. Calls that repeat an existing directed arrow, leave a drawing unchanged, or visibly overwrite the first change are filtered where the effects can be compared. The omission check compares scene objects and bars after dropping the first edit when the second can stand alone. Selection, query and new-object dependencies have separate checks. This is a bounded test for redundant goals, not a proof of minimality.
* typed-*.jsonl.gz holds 17,230 executable worlds across 2,163 typed signatures and 977 ordered operation pairs. 14,687 transactions use exactly the pair and 2,543 need other selection or layout calls. Of the 2,163 signatures, 2,137 have eight worlds. See coverage.jsonl.gz for every signature, including 26 partial and 125 attempted without a usable witness, and the 3,792 deferred before execution. The remaining orders need separate investigation. They were not treated as training successes.
* Each author receives one visible board, the intended effects and a style hint. The author sees no tool wires. An active object is supplied as part of the starting board. No earlier conversation is invented. A style hint such as positional or colour reference is a request to the writer, not evidence that the wording used that reference. The leading find operation is only used for asking about an ambiguity. A separate training intervention would be needed for find followed by an edit on the result.
* The writer is the Claude Code subscription in pworker, using the exact model recorded in the receipt. All variants of a signature stay together. There is no second model or semantic verifier. Numeric values expressed as words or quantities attached to units can make a pointer unavailable. Replay does not repair them. Even accepted wording can be ambiguous or omit a goal. It is not independent evaluation data.
* During replay, readReply uses the frozen soplang-nlu rVSS reader. The actual current board, selection and visitor syntax go to the joint input4 policy interface. Every labelled call and stop must have a valid pointer. No typed literal controls are supplied at this stage. The real committed scene, focus, question and reply must agree with the typed witness. A turn is complete only if the tool reply also has a matching reading. The scripts never ask a VSS policy to make a prediction.
* pilot.json fixed the packet order and whole-family rule before any receipt arrived. The first 1,000 complete turns finish the current parent at 1,004 accepted messages. This subset includes 131 parents from 1,041 attempts, with 33 unreachable pointers and four failed input readings. It is a prefix of the full training sequence. The two files must not be concatenated. Before fitting, mass38/pack.py separately excludes entire families that overlap the public development text.

## What reached training

All 180 packets returned 17,230 requests. The main file has 16,154 complete teacher replays, including 13,735 two-call plans and 2,419 longer plans. There were 70 input reading failures, 1,005 unreachable pointers and one committed action missing its reply reading. Of the pointer failures, 796 involved distances on stretch, shift or bend. The archive keeps the failed and action-only rows distinct. jobs.json lists each pworker attempt, including two queued reservations that never ran and their replacement CPU jobs.

The main cohort covers 970 of 2,025 ordered operation pairs and 2,150 of 6,080 argument patterns. With the separate revision correction these become 975 orders and 2,155 patterns. In the main set 2,065 patterns have five to eight complete variations, 85 have one to four and 3,930 have none. Table operations.tsv covers every operation order. For the full argument identity join teacher-coverage.jsonl.gz with design.jsonl.gz on parent and id. The offered, failed and action-only counts refer to the original release. The supplement has its own column. The accepted counts precede any public-text exclusions by the training packer.

## First revision correction

The original singleton generator reuses an object for calls whose sole argument is the current revision. In five ordered families the executor saw the correct first revision, then the second step mutated the saved first call from rev to d1. This affected 40 of the 17,230 archived typed witnesses. The ordinary SOP replay rejects these first pointers. All original bytes and all failures stay in place. No such record is eligible for the main or pilot training data.

The generator now copies each call before binding it. The separate revision-audit.json identifies every affected ID, re-executes the two operations on the same initial state and checks the entire output object. The board, prompt, rendered image, answer and every other call argument must equal the original. The corrected supplement uses the exact same writer receipt and syntax, with no new writing or changes to the held-out tests. Its output is separate from the full training file.

The full regeneration in alias-check.json compared all 22,172 attempts. 17,190 of 17,230 stored witnesses were byte-identical. Alongside the 40 affected witnesses, 96 already rejected attempts had also stored the wrong first revision. No other fields differed after accounting for the corrected first pointer and its digest. All 40 correction requests passed the separate SOP replay. The supplement is disjoint from the accepted records in the main cohort and has exactly the same IDs as those 40 failures.

## Rebuild

Run the following from the workspace root to check the frozen inventory and materialize the training streams after the archive is complete. No new author request is needed. scene.jsonl is a link to a content-addressed scratch file in /dev/shm.

    p=wireVM-webmeet/tools/simulation/pairs39
    python3 -B "$p/design.py" --check
    python3 -B "$p/release.py" 3
    python3 -B "$p/restore.py"
    python3 -B "$p/coverage.py"

For a full typed regeneration, run design.py first. Submit generate.mjs through pworker with three lanes, numbered 0 to 2. Its command for each lane is shown below. Supply a fresh alternate output directory for the recount. Reusing earlier lane files is not supported. Run revision-audit.mjs through pworker and compare.py offline. The comparison accounts for each byte difference in both the typed witnesses and the attempt logs. The original generator remains in commit ee934ec.

    node "$p/generate.mjs" "$lane" 3 "$fresh"
    node "$p/revision-audit.mjs"
    python3 -B "$p/compare.py" "$fresh"

After release.py the author input consists of runs/pairs39/briefs.jsonl and system.txt. The author38 campaign uses mode pairs and saved each family in exactly one request. Reuse the existing author receipts. Never resubmit a writing campaign for this recount.

    python3 -B "$p/prepare.py"
    python3 -B "$p/shards.py"

For a new replay, submit all commands in the following block through pworker. There are two original workers, six additional tail workers and two workers assigned to balance the last packets. Each retained packet directory is an exclusive reservation that the original workers skip. A completed packet is immutable. The original launch assigned the additional workers after the earlier indices began. Launch order has no effect on the frozen cohort order. Run the relevant lane again if further archived receipts become available.

    node "$p/replay.mjs" "$lane" 2
    node "$p/replay.mjs" "$lane" 6 --tail
    node "$p/replay.mjs" "$lane" 2 --balance
    node "$p/replay.mjs" 0 1 --revisions

Use archive.py progress to see the consecutive accepted prefix. After enough families complete, run archive.py first, then archive.py all after the last packet. Both stages verify receipt hashes, all packet keys and the typed results. They refuse to replace a mismatched existing report. Run supplement.py to verify the corrected rows against their initial failures.
