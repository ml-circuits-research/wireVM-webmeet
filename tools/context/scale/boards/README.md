# R18.5 training board pilot

The [registration](PILOT.md) precedes the first replay. The [generator](prepare.py) streams only the verified train split through the original recipe. It checks the source edition, excludes weak sessions, and uses historical setup turns solely to restore original state. No development or sealed rows enter sampling. Node opens both 66-operation runtimes with weights disabled. The pilot tests label validity and preparation costs. It measures no model performance.

## Reproduction

From the wireVM-webmeet root, use a fresh output directory for each run.

```sh
python3 -B tools/context/scale/boards/prepare.py runs/board-pilot-reproduction --pilot --pack 2
python3 -B tools/context/scale/boards/prepare.py runs/board-cost-reproduction --pilot --pack all
```

[Source metadata](pilot-a/source.json) records the seed, pool digest, source hashes and split counts. [Row events](pilot-a/events.jsonl) record accepted and dropped ordinals, projected board hashes, call hashes, object locations, world and encoder lengths, codec digests and timing. [Summary](pilot-a/summary.json) includes all loss categories. The frozen first pilot retained just two compressed examples per strategy. A second replay in `runs/board-cost-v1` stored all 115 accepted pairs. Both produced the same row events excluding timing and the same schedule SHA-256, `21d880f485743602adc7b4b15668405d5755119cb2e0063eb37a16ca62a7464a`.

The full-stream CLI accepts `--full --shard I/N` for zero-based whole-session partitioning. The seed uses the verified train ordinal before sharding. Merge by ascending `index`, which is a target ordinal independent of strategy and excludes context-only turns. Each process scans the complete canonical train split for donors and sharding. There was no full run.

## Validation

[Mixer](mix.mjs) uses other verified sessions' original nodes, edges and complete boards. Node names, colours, shapes and edge endpoints come from their source boards. Each fragment is translated to a disjoint tile. A shared random permutation assigns object IDs, including those of the original board. Storage order follows the resulting IDs. The mixer remaps endpoints, memberships, focus, pending choices, history and operation arguments. All nodes participate in the manual grid layout and share the same revision.

[Replay](replay.mjs) executes the archived program on the original training state and checks the translated trace against it. An enlarged example forks from that original prefix. Global and property searches, ambiguous quantities, history operations and unsupported selections are excluded. An explicit existing label in the typed reading is required for retained object operations, or both named endpoints for an unnamed edge. Both enlarged transactions must produce the projected original scene, unchanged extra objects, matching session fields and the same response. Every argument pointer and stop position is checked by the real editor contract before packing.

| Cohort | Kept / attempted | Extra objects on retained boards | Added real edges on retained boards | Object references early / middle / late |
|---|---:|---:|---:|---:|
| Uniform | 99 / 128 | 1–1,899 | 446 | 14 / 20 / 17 |
| Stress | 16 / 24 | 1–1,993 | 85 | 5 / 4 / 7 |

Of the 99 retained uniform cases, 85 had added edges and 60 did not require an existing drawing object. At successively larger upper bounds of 1, 8, 32, 128, 512, 1,024 and 1,993 extra objects, the uniform retention counts were 11/14, 17/22, 18/20, 23/30, 16/20, 7/8 and 7/14. These are disjoint bins. All three stress requests for a set, arrow or knowledge lookup at 1,993 additional objects survived both executors. All six global stress selections were omitted. The maximum encoder length was 4,026 and the longest layout wire had 3,985 triples.

| Loss category | Uniform | Stress |
|---|---:|---:|
| Unproved operation | 9 | 0 |
| Creation or quantity | 7 | 0 |
| History action | 6 | 0 |
| Implicit or property target | 3 | 2 |
| Changed response or status | 3 | 0 |
| Global or property query | 1 | 6 |

## Storage and time

Gzip level 1 sizes below are re-compressed JSONL bodies for the 99 survivors of the random 128 only. Header, diagnostics and stress rows are excluded. The projected size multiplies each by 672,557 / 128.

| Stream | Uniform bytes |
|---|---:|
| wireVSS | 2,282,676 |
| toolVSS | 2,311,414 |
| Combined with shared board | 2,361,056 |

The two separate files project to 22.48 GiB. Shared boards project to 11.55 GiB. Both compressed estimates fit the 98 GiB available at measurement time. The uncompressed pair projects to approximately 255 GB. These extrapolations have sampling uncertainty and exclude any temporary tensor representation. Avoid globally padding all symbols to the largest layout length.

Each gzip file starts with the encoder's `{constants,config}` header, followed by `{index,worldCount,symbols,ids,gold,lens}` rows with local batch index zero. The compressed cost run verified exact board sharing for all 115 pairs. Read the first `worldCount` entries of `ids`, and let `n` be one greater than their maximum. Store those entries and `symbols.slice(0,n)` once. Keep each strategy's remaining IDs, remaining symbols, gold targets and lengths separately. Reattaching the prefix without renumbering recovered every packed row byte for byte. Only 15 pairs shared the entire row. The current generator emits separate files.

The first pilot took 31.63 seconds total. Full pilot packing took 35.15 seconds, including 10.81 seconds of source selection, 8.36 seconds of runtime and donor preparation and 15.78 seconds of VM replay. The 128 random rows alone took 9.15 seconds with packing, projecting to about 13.35 hours on one worker. This estimate includes repeated prefixes for sampled turns and omits concurrency, full-shard I/O and training. A larger isolated timing run would reduce uncertainty.

## Limits before scaling

- The pilot checks post-edit labels as well as existing labels and current input values when excluding donor names. The four introduced labels in accepted rows were already explicit user literals. Remove the redundant post-edit guard for a strict input-only donor selection boundary before a full fit.
- The sampled donor pool had 3,385 distinct real node names. All 26 explicit node references examined in uniform first-turn cases were in that pool. One of three stress first-turn references was outside it. Broaden donor coverage before drawing conclusions about unseen labels.
- The donor pool contains nodes and edges. It excludes complete boards containing groups, so a lone existing group can remain conspicuous. Matching explicit targets and executor effects does not establish the meaning of every possible utterance. The three coordinate-dependent replies that changed were dropped. Coverage should be reported alongside any subsequent fit.


## Full training preparation

The pilot implementation and exact pilot reproduction instructions are frozen at commit 6d6aca2. The full preparation increases both reservoirs by a factor of four to 65,536 donor boards and never looks at the post-edit board when excluding donor names. The post-edit board is used only for validation. Run 32 whole-session shards, passing `--full --pack all --shard I/32` with I from 0 through 31, and distinct output directories. Both policy formats retain exactly the same accepted ordinals. Any drop stays in the audit log. The schedule for fitting is established separately before optimization.

## Matched optimizer schedule

The GPU smoke test used the complete cost pilot outputs from 6d6aca2. The parent weights and the verified preparation manifests are pinned in [the original trainer](../train.py). Reblock the completed shards for random access, retaining all event ledgers. The order-independent checks first cover every split ordinal, then check both compressed rows against the two VM event hashes. The combination step requires the same editor menu across all shards.

Shuffle the surviving ordinals with seed 731. In each chunk of 128, group by the larger of the two encoded lengths, with a budget of 24,576 padded decision positions per update or a single turn if larger. Shuffle updates inside each chunk. The three wireVSS optimizers share inputs only. The separate toolVSS run must end on the same order hash. Flat term lists avoid multiplying the longest layout size by the number of symbols. Initialize only the additional layout role vectors from the seed and preserve the original parameter rows. Use one additional pass and the [previously registered optimizer](../protocol.md). The full run writes recovery snapshots every 512 chunks. A resume must match the same training recipe and continue from the next chunk. Only the last update is exported.

From the repository root in a registered pworker GPU job with the existing Python environment, after generating the 32 training shards:

```sh
python -B tools/context/scale/boards/reblock.py runs/boards-v1 runs/board-blocks-v1
python -B tools/context/scale/boards/stream.py wireVSS runs/board-blocks-v1 runs/board-fit-v1/wireVSS
python -B tools/context/scale/boards/stream.py toolVSS runs/board-blocks-v1 runs/board-fit-v1/toolVSS
```

For the [smoke records](smoke/) add `--pilot` in both stages, start with runs/board-cost-v1, use separate destinations and pass `--workers 1` to the trainer. The smoke check runs updates to measure feasibility, then exports no weights. It uses no development or sealed rows. The packed pilot parity test in test_codec.py uses the saved full cost pilot and the two parent manifest role tables. Floating point reductions may differ slightly while all discrete inputs match.

The full wireVSS exports declare the [verified attention cache](../../../../tests/lineage/context/cache/README.md) for inference. This metadata changes neither training nor candidate ordering. The 115-row technical pilot used no exported weights.

## Full pass and matched starting points

The [full preparation ledger](../../../../tests/lineage/context/boards) supersedes the earlier pilot status. For the untrained controls export the actual initial tensors from the same parent and role expansion as the training job. The three wireVSS conditions have identical initial tensor values. They differ in their context computation. The script asserts this before recording the archives.

```sh
python -Bu tools/context/scale/boards/baseline.py runs/board-blocks-v1 runs/board-baseline-v1
```

Use pworker for this export and for inference. Compare all 300 fixed development requests, all placements and every level with the same rVSS cache, handling the 16,000 and 64,000 object-wire levels as unsupported. Report counts for the untouched initialization and the entire predeclared pass independently. No partial checkpoint selection. The drawing-only editor has no profile action menu. Its scores cannot establish performance when switching modules in chat.
