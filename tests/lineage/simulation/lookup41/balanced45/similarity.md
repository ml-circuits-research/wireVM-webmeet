# Why do familiar drawing operations fail?

Both policies made all decisions in the model runs. The reachability check supplies the reference plan separately. All development cases have been seen. No sealed cases were used.

## How close is the training material?

[Per-request matches](similar.jsonl.gz) · [Summary and training digests](similar.json) · [Independent token overlap](overlap.json) · [Matching code](../../../../../tools/simulation/lookup41/neighbours50.py) · [Overlap code](../../../../../tools/simulation/lookup41/overlap50.py)

The search covers 102,086 materialized scene rows from the [129,286-row schedule](schedule.json). It excludes other rehearsal, conversation inputs and any earlier training of the parents. Each scene ID, SOP digest and plan digest is checked against its packed trace. The unit below is a **development request with at least one match**. The criteria are separate.

| Match in training | Short /300 | Transfer /144 |
|---|---:|---:|
| Same ordered actions, property and direction, ignoring lookups, values and targets | 300 | 144 |
| Same actions with all target names explicit in training and the same word counts by role | 294 | 102 |
| Same actions and SOP structure after masking strings and normalizing identifiers | 55 | 9 |
| Same actions and wording after masking labels and literal values | 8 | 3 |
| Same token sequence ignoring case and punctuation across all scene rows | 0 | 0 |

The 144 messages are three variants of 48 visible cases. Remarks have no required name. All 30 three-goal messages and 12 two-goal messages lack a match on the second criterion. Neither policy completed any of these 42 requests. The median number of references sharing just the ordered actions on the three-goal group is nine. Task complexity and coverage vary together. A word count is only a coarse proxy for similarity.

## Where do the names go?

[Availability per request](available.json) · [Replay code](../../../../../tools/simulation/lookup41/available50.mjs) · [Argument counts](selection.json) · [Counting code](../../../../../tools/simulation/lookup41/selection50.py) · [Raw decisions](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/mass38/short-balanced45.jsonl.gz)

On the original cached SOP inputs, 286 of 300 short requests had every target name available as one value, 397 out of 411 roles. All had the component words and required values. The reference operations were encodable and reached the requested effect in 300 of 300 using the real executor. These calls can point directly to objects. This check cannot establish that SOP captured the intended relations or that a policy can infer the pointers. The transfer audit checks value availability only.

For 200 single-object edits, the first non-search call is compared with the expected call. The full name was available for 188. The table counts the correct object independently of the operation or value. The model chose whether to search.

| Policy | Full name searched | Other lookup | No lookup | Name available when skipped | Correct operation and value but wrong target |
|---|---:|---:|---:|---:|---:|
| toolVSS | 37/38 | 0/37 | 31/125 | 118/125 | 86/200 |
| wireVSS | 39/41 | 0/5 | 40/154 | 143/154 | 75/200 |

The last column includes 77 toolVSS and 74 wireVSS cases with no prior lookup. Of the 50 connection requests, toolVSS issued the arrow operation 40 times and got both endpoints once. wireVSS issued it 34 times and got both endpoints nine times. Strong results conditional on searching the full name may reflect easier cases. They give no estimate of the benefit of compelling a search.

## Same wording, different board

The Opus training message b32-multiple-opus-4-86-0 reads “Make Grind Unit one size smaller, and change Grind to purple.” Both policies search for each label and change the right objects. The visible clutter-278 message reads “Make Milk Truck one size smaller and change Whey to green.” Its masked wording and SOP structure match. Both names are available. Both shrink Farm without searching first. toolVSS then colours Whey, wireVSS colours Milk Truck. The text, object inventory and geometry differ, so the pair alone cannot identify a cause.

## What changes on the training boards?

The closest training text per matching short request maximizes Jaccard similarity on masked unigrams and bigrams among examples with the same actions and name lengths. Ties keep the first occurrence. The 294 matches select 241 distinct training scenes. Both policies ran freely with the original SOP. Exact final scene comparison ignores object storage order. A second run reversed storage order only. A third run moved each label to the next named node, leaving IDs, positions, properties, focus and SOP untouched. Seven scenes lack distinct eligible node labels or targets. For one more the first reference action on the new target did not produce a verified object change. All records are retained.

| Policy and raw logs | Full training scene /241 | Reversed order /241 | First tool and target roles on original /233 | After rotating labels /233 | Correct in both /233 | Correct then stayed at old ID |
|---|---:|---:|---:|---:|---:|---:|
| [toolVSS](reuse-toolVSS.jsonl.gz) · [rotated](rotate-toolVSS.jsonl.gz) | 157 | 157 | 167 | 167 | 154 | 2 |
| [wireVSS](reuse-wireVSS.jsonl.gz) · [rotated](rotate-wireVSS.jsonl.gz) | 204 | 204 | 204 | 187 | 187 | 2 |

After reversal wireVSS loses five and gains five. Both models follow Grind Unit to its new ID. The rotation test measures the first tool type and its target roles only. It does not grade the subsequent effects. The results point to inconsistent selection of search and search arguments on new inputs. They do not support attributing most errors to always picking a fixed object slot. Reuse of training inputs and different scoring rules make these results unsuitable as an estimate of demo accuracy.

[Replay method](../../../../../tools/simulation/lookup41/reuse50.mjs) · [Rotation method](../../../../../tools/simulation/lookup41/rotate50.mjs) · [Worker ledger](jobs.json) · [Rotation jobs](rotate-jobs.json) · [Transfer and comparison](README.md)
