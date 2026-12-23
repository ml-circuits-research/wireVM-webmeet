# Training coverage and the missing contrasts

23 December 2026 · Review 92.4

**The largest gap is the kind of fragment used for training.** All 100,624
added component rows in `units91` teach an editor write. Only one has an SOP
ellipsis link to an inherited predicate. None teaches the choice between an
edit, a remark, a factual question and a personal answer. More examples of
the same kind would leave these distinctions untouched.

The counts below come from the three archived training schedules. No model
made a prediction in this audit. I inspected training metadata and structured
training evidence. For the sealed evaluation I read the reviewer's published
aggregates only.

## What changes between schedules

| Measure | blend86 | units91 | endpoints91 |
| --- | ---: | ---: | ---: |
| Assigned inputs | 217,041 | 317,665 | 217,041 |
| Supervised decisions including STOP | 1,044,053 | 1,354,852 | 948,359 |
| Inputs with exactly one goal proxy | 107,670 | 208,294 | 107,670 |
| Inputs with at least one editor write | 148,499 | 249,123 | 148,499 |
| Knowledge-only inputs | 1,265 | 1,265 | 1,265 |
| Knowledge, drawing and profile in one input | 1,885 | 1,885 | 1,885 |
| Inputs with SOP ellipsis | 4,030 | 4,031 | 4,030 |
| Comparison cells with evidence | 933 | 999 | 933 |
| Comparison cells with no evidence | 1,139 | 1,073 | 1,139 |

The comparison has 2,072 measurable cells and another 224 pronoun cells
without a reliable marker. Both the 933 and the 999 include cells whose
examples have no recorded parent. The grid measures a specific set of
crosses. Some may be impossible on a given drawing. The table is unsuitable
as a pass percentage. Full counts and factor definitions are in
[the audit guide](README.md), `programs.tsv`, `operations.tsv` and
`coverage.tsv.gz` in each run.

The added units represent **34,651 original requests from 3,404 recorded
parents**. Of those units, 82,213 have an imperative frame, 89,461 start on
multiple nodes without edges, 11,161 already have edges, one starts empty
and one starts with a single node. There are 65,973 later units with
assistant history and 62,266 units with a starting focus. A selected object
does not mean the visitor referred to it. The count of successful
focus-based lookup receipts stays at 11,034. The units add no such receipt.

Writer tags also concentrate. Of the 100,624 units, 45,798 carry
`codex-grammar` and 40,497 carry an Opus-family tag. These are provenance
labels. They cannot establish the number of people or distinct phrasings.
The unit schedule splits the original decision weight. More rows can give
a goal less total weight while increasing weight on its isolated form.
For scale, single-goal weighted occurrences rise from 4,679.4 to 9,781.2
while all weighted occurrences fall from 23,225.4 to 21,865.9.

The endpoint variant replaces 95,694 verified lookups in 47,847 arrows with
value hints to the same arrow tool. It contributes no new visitor situations.
Its reference cells include parent receipts linked by the audit. A reduction
in raw `draw-find` calls here is expected. It provides no evidence of better
or worse object resolution.

## Where counts are misleading

| Goal | blend86 occurrences | Recorded parents | Isolated in blend86 | Isolated in units91 | Explicit reverse-count references in either |
| --- | ---: | ---: | ---: | ---: | ---: |
| Colour | 31,146 | 7,126 | 5,233 | 16,329 | 101 |
| Shape | 29,364 | 5,819 | 4,955 | 16,434 | 98 |
| Absolute size | 24,170 | 4,104 | 3,049 | 12,968 | 59 |
| Grow or shrink by a step | 30,017 | 3,259 | 4,104 | 23,143 | 34 |
| Rename | 37,229 | 7,233 | 10,256 | 22,043 | 103 |
| Directed arrow | 53,442 | 6,117 | 15,797 | 27,474 | 0 |

Read `marginals.tsv.gz` using the goal, number and reference axes. The
recorded parent counts for each of these goals are identical before and
after adding units. They exclude rows with no parent. Isolated means one
operational goal in the input, including any lookup steps. Explicit reverse
count means a successful reference receipt carrying the reverse field.
A position with a side or rank and no recorded direction stays separate.
Zero on arrows cannot rule out wording such as an unspecified rank from one
end. The audit has no access to that distinction.

- **Arrows.** Among 15,797 isolated arrows in `blend86`, 14,587 have at
  least one endpoint identified by name alone and 5,034 have two. Only 49
  have two endpoints each identified just by colour or shape. Including
  compound descriptions containing either attribute raises that count to
  449. In `units91` the corresponding counts are 23,107, 8,943, 306 and
  2,108 out of 27,474. Count both roles jointly in `cells.tsv.gz`. Two
  marginal role totals cannot identify this gap.
- **Position.** There are 7,692 start-ordinal and 395 explicit reverse
  lookup receipts in `blend86`. Another 12,129 are side-only and 863
  rank-only. The start-ordinal count rises to 13,121 in `units91`.
  Explicit reverse stays at 395. Both kinds of counting need independent
  annotations of the actual end, axis and ordinal.
- **Size and rename.** Scale already has 15,269 grow and 14,748 shrink
  labels in `blend86`. Yet just 34 scales have reverse-count evidence
  across 25 parents. No isolated scale has a recorded ellipsis link.
  For rename, the isolated name-only examples rise from 4,951 to 10,845
  while isolated focus references stay at 2,280. In the original whole
  messages a rename following a comparable editor goal shares its prior
  subject 158 times and switches 13,736 times. Another 4,378 have no
  comparable pair. This is a strong incentive to switch, even without an
  explicit rule.
- **Knowledge on a live board.** The 6,816 factual answers occupy 6,022
  inputs in each pack. Of these, 4,815 start on several nodes without
  edges, seven start with edges, one starts on a single node and 1,199
  start empty. Only 557 of the 1,265 knowledge-only inputs have a nonempty
  board. The campaign needs both questions asked while an existing drawing
  remains untouched and questions embedded in actual edits.
- **Responses without a write.** In `blend86`, 9,492 fully supervised
  inputs have zero operational goals. Their programs are 7,240 reply-only,
  2,220 lookup plus reply and 32 lookup-only. None is an isolated STOP.
  A STOP at the end of a plan is a different example from deciding to
  stop immediately. Some remarks are supposed to update conversational
  focus. They cannot all share a no-action label.

[Review 92.1–92.4](https://github.com/ml-circuits-research/wireVM-webmeet/blob/09eab52/review.md) reports the reviewer's fresh sealed
`order74` runs, including 25 lookup misses or clarifications among 58
single-request failures. Their reported weak groups include arrows at 6/18,
rename at 8/18, scale at 10/18, place at 19/39 and colour or shape at 15/30.
The reviewer holds the raw runs. Those figures are for a different training
stage. The groups can overlap and the scoring tasks differ. **Raw counts
alone cannot explain the failures.** The largest action count belongs to
arrows, the weakest reported action group. This rules out a simple absence
of arrow labels in the audited schedules. It leaves open target binding,
role reversal, reading quality, clause boundaries and the number of
decisions per goal. A causal comparison needs the same policy, budget,
reader and held-out situations with one changed training factor.

## Why unequal digests can leave a drawing unchanged

The frozen audit marks 52,229 `blend86` inputs as `unexpectedChange`.
This label meant unequal serialized digests without an editor write. It
cannot be interpreted as an observed edit. The same inherited rows occur
in the three schedules. The checks below use the control once.

1. [conversationPlans38](../conversationPlans38/encode.mjs) hashes the
   full session, including profile and turn state. An answered question
   can change that digest while every drawing property stays equal.
2. Editor archival representations differ in key order. In
   `runs/order74-refresh-lookup41-controls45-opus-1/scene.jsonl` row 0,
   the before and after scene hashes start with `1e3853ef9` and
   `5eef0f2f9`. They parse to identical objects. The first serialization
   puts tail and tip before the route. The
   [world reader](../../../wireVMTools/common/state.mjs) emits them after
   the geometry.

Run the following checks through pworker after the frozen control audit.
Each writes to a fresh directory. Neither changes the original row classes.

```sh
python3 -B tools/simulation/factors94/scene_check.py --out runs/factors94/scene-check
python3 -B tools/simulation/factors94/scene_order.py --out runs/factors94/scene-order
```

| Evidence on the same 52,229 rows | Equal | Different | Unresolved |
| --- | ---: | ---: | ---: |
| Strict comparison of full scenes | 34,772 | 0 | 17,457 |
| Full scenes after adding verified history snapshots | 42,612 | 0 | 9,617 |
| Focus after adding verified history snapshots | 9,297 | 8,028 | 34,904 |

The strict comparison verifies both original hashes before comparing the
parsed snapshots. The supplemental check recovers 7,840 archived post
snapshots from later history. It checks parent, turn, syntax, labels,
before and after digests and the next entry scene. An alternative order of
object keys is accepted only if it retains every key and value and yields
the exact recorded hash. Both checks separately compare object IDs and
kinds, directed endpoints, geometry, bars, full scenes and focus. The four
drawing component comparisons agree with the full-scene counts.

The 9,617 unresolved rows comprise 4,304 without the scene archive, 3,745
with incompatible archived session digests and 1,568 with a matching
lossless serialization but no second full scene. They receive no equality
credit. Among the 8,028 observed focus changes, 6,200 follow lookup plus
inspection and 1,640 follow lookup plus reply. This is evidence that a
read-only turn can carry useful state into the next turn.

For the 9,492 fully supervised zero-goal inputs, 639 passed the initial
digest check and 8,273 more have verified equal scenes. The remaining 580
are unresolved. The original `twins.tsv.gz` links only controls that passed
the original check. Its 941 linked writes and zero identical SOP literal
multisets **do not measure the full supply of twins**. A new census should
label the intended task and twin ID at authoring time. Equal boards alone
do not make two requests a matched pair.

## Proposed data campaign

1. **Declare the plan and family once.** Start with the whole menu. For
   each feasible goal, assign target role, reference family, count end and
   ordinal where applicable, value kind, initial board, prior focus,
   previous question and intended state change. For an arrow keep both
   endpoints and direction in the same cell. Record why an impossible
   combination cannot be executed and give the owner the full list.
   Keep one split per family before introducing variants.
2. **Use different situations for the missing distinctions.** Pair a
   count from either end on the same asymmetric board. Contrast equivalent
   appearance descriptions with one distractor sharing each attribute.
   Alternate arrow direction, object mention order and which endpoint is
   selected independently. Contrast growth by a step with an absolute
   size, and the old name with the new name in either order. Include
   duplicate names, tied positions and conflicting cues with a real
   clarification and follow-up when the tool permits it.
3. **Train the fragments the policy actually receives.** Preserve a
   complete message and its real SOP projection, the previous action,
   its actual reply, the resulting world and the next focus. Include
   fragments with a shared verb, topic continuation, topic switch,
   selection and an answer to an earlier question. Verify the expected
   ellipsis, coordination or attachment in the archived syntax before
   crediting the example to that cell. Count reading failures separately.
4. **Match controls by design.** For each selected situation pair the
   action with an authored remark using the same entities and values.
   Record the expected focus separately. Include an unrelated factual
   question with the drawing visible, an explicit question about the
   drawing and a personal reply with and without an edit. Keep the same
   family across the contrast. Select STOP only if the contract permits
   no action for that fragment. Require the intended response when the
   user asked a question.
5. **Spend authoring effort once.** Allocate unique plan IDs in batches
   of 100 through the approved pworker subscriptions. Give each plan to
   one writer. Rotate writer groups across cells and avoid tying one
   form, direction, vocabulary or board size to a writer. Reuse existing
   structured controls when the evidence is complete. A second wording
   is justified by a distinct annotated contrast. Count variants and
   parents separately. Reject duplicate normalized plans, identical
   initial states with identical effects and duplicate SOP graphs from
   the new allocation before spending another writer call.
6. **Verify and compare before increasing volume.** Run the exact
   executor on the plan, then again on the independently authored
   wording and its real reader output. Validate object IDs, endpoints,
   geometry, focus, answers, write permissions and STOP. Preserve all
   attempted rows and reasons. Fill the agreed cells with equal parent
   counts and keep the family weight fixed across its variants. Compare
   the unchanged baseline, reweighting of existing rows alone and new
   contrast families at equal decision budgets. Freeze family-count
   checkpoints before training. Have the independent reviewer return
   aggregate outcomes by factor, with unchanged sealed prompts. Report
   boundaries, goal choice, subject, value, answer, stop, unintended
   operations and exact final boards separately.

## Evidence and possible overstatement

All filenames in this note are relative to `wireVM-webmeet/runs/factors94`
unless stated otherwise. Each run has a portable `sources.json` with parent
hashes and repository paths. The row-level joins use `source,index`.
The scene supplement replaces only rows listed in its `additional.tsv.gz`.
No percentages in the public demo or training artifacts were changed.

| Run | SHA-256 of report.json |
| --- | --- |
| blend86 | `b162b41a9234ec7d40774ff66232e25c892c1b25e9cef188e43f1a27bfcb9bd7` |
| units91 | `c760ee3561faf37af71abe091d3176f55387676e42612b917d8791a7f7c18c19` |
| endpoints91 | `48c9924ed7187affa9a612b02dce31ae4e1150d9db5dd4905d8e65ab1ec312e6` |
| scene-check | `3e3e857c388c34a223ec94b7fb8e312fc1c6068a152267b3c64cf325801ba44c` |
| scene-order | `e341e839006e3b23b0be5a131c35ec59224edc804cf1950d6431d1d939a2faea` |

**What could flatter this result?** The same plans recur in multiple views,
parent labels vary in granularity, writer tags can cover many authors,
and an executed lookup can succeed accidentally on an easy board. An
imperative frame says little about fluency. A scene with no observed change
can still be a bad answer. A high count is a reason to inspect the spread
of the evidence before claiming that the skill was learned.
