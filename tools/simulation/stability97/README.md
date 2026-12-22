# Did the old splitter get lucky?

23 December 2026 · paired, seen development data

**The old splitter usually preserved the boundaries the author intended.**
For 21 of the 23 complete results lost by moving from `boundary92` to
`goals95`, the old cuts agree with the authored pieces and the new ones
disagree. The two remaining cases show that an editor can solve a request
even with a different grouping. The logs cannot establish how often the
same result would survive new names or a different object order.

The internal test and the editor test measure different things. The gate
learned from verified drawing programs labelled either keep all or split
all. On the internal family fold, correct boundary decisions rose from
12,864 to 13,501 of 13,547 and the family-weighted cross entropy fell from
0.20066 to 0.04257. On the 300 authored development messages here, exact
boundary alignment fell from 196 to 188. Missed boundaries rose from 127
to 140 of 374. Extra cuts fell from 16 to 12. The improved internal result
did not carry over to these inputs.

## Observations from the archived editor runs

Every row uses the same `wireVSS` editor weights, `blend86`, and the same
frozen SOP readings. The whole-message variant is called `intact`. Exact
means full reference scene equality in the archived grader. Clean requires
an invocation and no error, partial result or interruption. Complete requires
both exact and clean. Extra counts messages with any unexpected effect.

| Variant | Exact | Clean | Complete | Extra | Effects met out of 644 |
| --- | ---: | ---: | ---: | ---: | ---: |
| intact | 126 | 262 | 122 | 64 | 331 |
| boundary92 | 172 | 268 | 167 | 37 | 463 |
| goals95 | 156 | 259 | 150 | 35 | 443 |
| joint93 | 177 | 264 | 172 | 38 | 472 |
| overlap95 | 151 | 256 | 145 | 36 | 444 |

| Paired change | Retained | Lost | Gained | Neither | Two-sided exact p |
| --- | ---: | ---: | ---: | ---: | ---: |
| [intact → boundary92](../../../tests/lineage/simulation/stability97/blend86/intact-boundary92.json) | 116 | 6 | 51 | 127 | 5.68e-10 |
| [boundary92 → goals95](../../../tests/lineage/simulation/stability97/blend86/boundary92-goals95.json) | 144 | 23 | 6 | 127 | 0.002316 |
| [boundary92 → joint93](../../../tests/lineage/simulation/stability97/blend86/boundary92-joint93.json) | 167 | 0 | 5 | 128 | 0.0625 |
| [boundary92 → overlap95](../../../tests/lineage/simulation/stability97/blend86/boundary92-overlap95.json) | 139 | 28 | 6 | 127 | 0.000195 |

The sign test conditions on discordant complete messages and uses both tails
of a fair binomial. The primary comparison is boundary92 against goals95.
The other tests and subgroup results are exploratory. There is no correction
for model selection, repeated inspection, correlated examples or multiple
comparisons. No independent sign test is applied to effects within a message.
All inputs are visible development cases. These numbers cannot be reported
as unseen accuracy.

## Where boundary92 and goals95 disagree

| Projection change | Messages | Complete before | Complete after | Lost | Gained |
| --- | ---: | ---: | ---: | ---: | ---: |
| Identical ordered SOP groups | 222 | 127 | 127 | 0 | 0 |
| Fewer groups | 42 | 27 | 11 | 17 | 1 |
| More groups | 33 | 11 | 10 | 5 | 4 |
| Same count, moved cut | 3 | 2 | 2 | 1 | 1 |

The 222 identical projections also have the same flattened sequence of
operations and argument hints. All 29 flips are on different projections.
A cut counts as aligned when the annotated boundary lands in the gap
between adjacent anchored units. The interval preserves the archived
treatment of joining words. Two messages have inconsistent source widths
between whole and isolated readings. Excluding those two leaves the same
23 losses and six gains.

Independent messages have five losses and five gains. Dependent messages
have 15 losses and one gain. The 70 single-action controls have three losses
and zero gains. The 30 no-action controls keep the same 21 complete outcomes.
This comparison credits the frozen board criterion, which cannot tell
whether an unrelated chat reply was appropriate.

| Requested effect | Total | Met before | Met after | Lost | Gained |
| --- | ---: | ---: | ---: | ---: | ---: |
| Arrow | 169 | 127 | 120 | 10 | 3 |
| Colour | 143 | 108 | 102 | 9 | 3 |
| Node | 107 | 96 | 95 | 4 | 3 |
| Rename | 108 | 65 | 63 | 6 | 4 |
| Size | 117 | 67 | 63 | 5 | 1 |

The 23 lost messages include 17 that missed a previously correct cut, four
with a newly added extra cut, one with a corrected cut and one with a
different missed cut. The first recorded call divergence is a different
typed argument on the same operation in 12, another operation in five,
earlier termination in two and additional calls in three. One has the
same flattened calls and an extra failing group. In the failed runs,
nine have an unresolved lookup, six have a partial group and one has a
group rollback. No entire message rolled back. These observations overlap.
Four still satisfy every requested effect. Two even reproduce the exact
scene, but the run is unclean.

Examples are identified by the public case ID. The compact paired trace is
[here](../../../tests/lineage/simulation/stability97/blend86/boundary92-goals95.jsonl.gz).

- `dependent-016` had two successful groups for a new node and a colour.
  After the join, the node is created, the lookup fails and the colour
  edit is absent.
- `independent-028` is the counterexample. The old grouping put an arrow
  and a colour together and achieved both. With the aligned new grouping
  the editor tries an arrow where the earlier successful trace set a
  property. The colour is lost.
- `dependent-045` has three groups both times. Which pair of effects was
  grouped changes. The old version completes four effects, the new one
  loses an arrow.
- `controls-042` has the right arrow in both runs. A second, empty failed
  group in the new run makes the exact board unclean.

### What would support an accidental win?

All 23 old wins have one changed receipt per expected effect in aggregate.
One reports a tool override and two report a guessed resolution. A receipt
count alone cannot prove which command fulfilled which intention. All 23
also succeed under `joint93`, 16 under `components`, 15 under `shared93`
and five under `intact`. Many variants present the same underlying groups.
Only three wins have a second success on a genuinely different projected
input among the archived alternatives. Two of those keep the same typed
write sequence. The checks do not establish stability under counterfactual
boards, renamed subjects or independent paraphrases.

`joint93` keeps the boundary92 cuts and enables the extra lookup parameter
rule. It gains five completions with one additional message containing an
unwanted effect. The comparison with `goals95` also spans different archived
hashes for `wireVMTools/diagram/draw.mjs` and different harnesses. The
222 identical-input outcomes limit the observed scope of this confound.
A matched rerun with one executor version is needed for causal attribution.

## Reproduce

Run these commands from `wireVM-webmeet`. The stored
[cut map](../../../tests/lineage/simulation/stability97/cuts.json)
was reconstructed through pworker. The worker script accepts an optional
fresh destination and optional frozen reader directory. It runs the gate
projectors on the whole SOP reading only. No target cuts or editor action
is available to a projector. It stores candidate gap coordinates and a
digest for each ordered input graph including source order. If there is
only one group, the input is the original reading, as in the editor.
The `joint93` projector is also the boundary92 projector. Its lookup flag
has no role in the mapping step.

```sh
node tools/simulation/stability97/map.mjs runs/stability97/check-cuts
```

The offline comparison uses Python 3.10 or newer with no dependencies or
model calls. The default run reads the archived map. To use a different
map, pass `--maps` and a fresh `--output-root`.

```sh
python3 -B tools/simulation/stability97/paired.py
python3 -B tools/simulation/stability97/paired.py --stage blend86 --pair boundary92:goals95
```

Repeat `--stage` and `--pair` as needed for available variants. The optional
`--input-root` is the directory containing the stage directories and
`structure/`. Use `--lineage` for the directory containing the internal
gate fit reports. Each summary lists the exact input hashes. The paired
files are created once and subsequent runs must be byte-identical.
An explicit `--witness` replaces the default alternative list. A restricted
list changes the supporting evidence, so use a separate destination.

Source records are in
[nlu-demo/benchmarks/webmeet/results/context/decomposition90](../../../../nlu-demo/benchmarks/webmeet/results/context/decomposition90).
The comparison checks weights, reader, cases, grader, input IDs, effects,
entry state and target scene. It reuses the recorded grades. It records
raw tool and hint divergences against a successful trace without treating
that trace as the only correct program. Rollback is counted from a rejected
group, separately from interrupted or partial groups. The per-effect flags
are final-board observations. They cannot attribute a result to a specific
intermediate command.
