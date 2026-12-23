# Which drawings can another grouping recover?

Use the [comparison plan](PROTOCOL.md) before reading outcomes. The source
is the [networks115](../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/README.md)
visible development collection. The join reads real saved policy choices,
receipts and end states. It has no model, author, prompt router or alternate
language parser.

## Why measure this?

The [first sketch129 report](../../../tests/lineage/simulation/sketch129/early/early.json)
covers 25 of 96 packets. The [full report](../../../tests/lineage/simulation/sketch129/final/full.json)
includes those same packets. These inventories used boundary92 on existing
training and development material. They measured which exact names could
be addressed, with no editor model predictions. No name or target was
supplied to the splitter.

| Inventory | Read | Split | Legal names before | Lost after | Intact endpoint pairs | Separated across parts | Requests with a separated pair |
|---|---:|---:|---:|---:|---:|---:|---:|
| Early | 2,486 | 1,164 | 9,750 | 4 | 7,575 | 485 | 279 |
| Full | 9,341 | 4,718 | 36,689 | 19 | 28,548 | 1,732 | 1,081 |

In the early snapshot, fork and join together accounted for 256 of 485
separated pairs on 1,630 of 7,575 intact links. In the full snapshot, the
same two graph shapes account for 829 of 1,732 separations on 6,113 of
28,548 intact links. A separate problem, losing at least one endpoint
entirely from the union of addressable names, affected 30 links in the
full inventory. A real graph editor can still refer to previously committed
node IDs when endpoint names occur in separate parts. This is why the
experiment compares saved proposals with a matched intact run. The two
collections have distinct assignments. Do not pool them.

## Reproduce offline

Check out the four active sibling repositories. Use the registry revision
pinned by the [source check](archive.mjs) and the original scorer. Run
commands from **wireVM-webmeet**. Submit jobs through pworker. Neither
script below invokes a trained policy or syntax reader. A missing output
argument prints a report only. An explicit output directory must be new.

~~~sh
node --test tools/simulation/regions134/study.test.mjs
node tools/simulation/regions134/rehearse.mjs runs/regions134-rehearsal
D=runs/rectangle108/networks115
node tools/simulation/regions134/join.mjs "$D" runs/regions134-a
~~~

For a clean checkout, start a fresh input directory. The assigned case
cache and the control already exist in the archived reports. Unpack the
three alternate arms and their official scores alongside them, maintaining
the root paths listed below.

~~~sh
D=runs/regions134-input
R=../nlu-demo/benchmarks/webmeet/results/context
mkdir "$D"
tar -xzf "$R/networks115/cache.tar.gz" -C "$D"
tar -xzf "$R/decoder123/control/evidence.tar.gz" -C "$D"
~~~

| Input subdirectory | Frozen projection | Flags |
|---|---|---|
| cache | 100 paired input and grade shards | Assignment proof 30ac82a1… |
| paths100-joint93-control123 | B, learned boundary92 | Five enabled |
| paths100-regionwhole134 | I, entire SOP reading | Same five |
| paths100-regionparts134 | C, every structural component | Same five |
| paths100-barelabels135 | N, learned boundary92 | Name completion off |

Each candidate folder also has a sibling named **report-** followed by its
folder name. The join uses the current side of each official report. An
older comparison may be present on a separate side. The original joint93
archive differs on other runtime files, so this comparison uses control123.
The shared menu, settings, archive hash, loader, parameter rules, reader,
runner and grader are checked. Removing exactly four additions in the
variant registry must reproduce the old digest. The two runs bypassing
boundary92 do not import its unused dependencies. Any other signature
change stops the join.

If an alternate run is absent, keep the cache and control fixed. Run
the following from **nlu-demo** through the project worker separately
for each missing variant. Use a fresh path if an earlier experiment
already occupies the requested location. Never merge different workers'
outputs for the same packet. The last three runner arguments are the
first packet, stride and stop. Score only after all 100 packets exist.

~~~sh
D=../wireVM-webmeet/runs/rectangle108/networks115
C=benchmarks/webmeet/scripts/context/networks115
V=regionwhole134
node "$C/run.mjs" "$D/cache" "$D/paths100-$V" paths100 "$V" 0 1 100
node "$C/score.mjs" "$D/cache" "$D/paths100-$V" "$D/report-paths100-$V" 100
~~~

Set V to regionparts134 or barelabels135 for the other two arms. Record
worker IDs with the archived predictions.

## What the join reads

- The scorer already preserved assigned cases without a usable message.
  Keep the 27 missing messages and ten reading errors visible. The observed
  control has 1,776 drawing requests and 494 remarks. All 95 failed whole
  teacher replays remain in their original assigned groups.
- Read the official **completeSemantic**, **strict**, **completeStrict**,
  **unasked**, preservation, requested operations and effect flags. Rebuild
  the original goal from the typed frozen plan, verify its digest, and
  apply the unchanged tolerance93 classifier to the same end states. Its
  looser treatment of uncertain names and reversed edges is additional.
  It cannot change the original outcomes.
- The [existing deterministic address check](../../../../nlu-demo/benchmarks/webmeet/scripts/context/capacity117/offered.mjs)
  reconstructs the grouping from recorded SOP regions. It checks source
  coordinates after projecting, without reevaluating the learned splitter.
  The intact runner has no projection hook. Its only group is the original
  reading. Name exposure here counts distinct required names per request
  in the current value domain. It does not assume a policy picked them,
  validate a particular dynamic pointer position or include existing
  world handles. The earlier sketch129 inventory also checked the original
  encoded addresses on its own blank scenes.
- Pairing for names starts before the first difference in typed calls,
  recorded outcomes or circuit endings. An edit after divergence can be a
  consequence of the first change. Only the first verified correction on a
  shared prefix receives local paired credit. Record other changes as
  whole-result effects. Use the actual receipt to check the committed
  label and exclude a terminal repeated refusal from the proposal counts.
  A note that the rule kept the original hint is not a correction.
- One graph can contribute to multiple error categories. Graph and family
  choices are descriptive post-hoc limits. A usable selector would need
  to learn a prediction from independent training data and the SOP reading
  before seeing any answer or target.

## Evidence files

**pairs.jsonl.gz** contains a record per assigned ID with the input packet
index, offset, program digest, family, setup, shape, execution grades,
effect vectors, grouped address evidence and name decisions. Name indices
follow the first distinct appearance in the assigned new-node list followed
by the flattened directed endpoint list. Arrow indices use the exact plan
order. Partition signatures cover recorded source coordinates, and program
signatures include typed commands grouped by circuit. Result signatures
cover the final board and focus. Inspect the official reports for scores
and the matching original predictions for the full raw calls.

**summary.json** records input digests, status totals, strata and paired
counts. In a pair BI, leftOnly means B succeeded alone and rightOnly
means I succeeded alone for that flag. For harm flags, leftOnly is a
prevented problem. In the NB contrast, the name rule goes from off to on.
The three-bit patterns in the hindsight tables always use B, I, C.
**report.md** gives the main human-readable counts. No selector was fitted.

## Rehearsal on an older panel

The [tolerance93 records](../../../../nlu-demo/benchmarks/webmeet/results/context/tolerance93/paths100/)
are a smaller separate comparison with lookup disabled. The script checks
all 900 graded outcomes, case and reading hashes, grader, shared source
digests and actual scenes. The boundary runner used the same underlying
assembly with an additional wrapper. The 270 edited cases produced 112
clean exact results on B, 93 on I and 102 on C. Changing B to I recovered
14 and lost 33. Changing B to C recovered 14 and lost 24. Of the edits,
139 succeed in at least one saved run and 131 fail in all three. Unasked
changes occur in 46, 61 and 56 cases respectively, including 22 common
to all three. The 30 remarks remain separate in the report.

## What could flatter the result?

These cases are visible. Related authors, structures and phrasing can be
familiar from training. A separately authored goal may fail to match the
assigned plan. A fallback between completed outcomes requires knowledge of
the answer. No hindsight number here is a measured prediction or an
estimate on sealed data. A small ceiling for the observed three choices
does not rule out a better learned decomposition or changes in training.
