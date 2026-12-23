# SOP title coordinates in drawing training

Can the existing input distinguish a full title from a shorter option, recover
the order of names, and identify a literal used by a previous call?

This is a **training-only structural measurement**. There are no model scores,
fresh readings, development rows or visitor grades here. All counts are physical
rows or occurrences. The five curricula overlap, so do not add their totals.

## Findings

The original packed order is a poor proxy for the order of names in the SOP
reading. Complete source intervals give the model a better distinction than a
source pointer alone. They still leave the choice of title and operation open.

| Training measurement | Original 732 whole openings from paths100 | Additional 6,731 sketch127 openings |
|---|---:|---:|
| All titles created in increasing physical address order | 131 | 1,044 |
| All titles created in increasing first mention order | 728 | 6,506 |
| Third title first mentioned after the second | 580 / 580 | 5,243 / 5,299 |
| Current literal options | 34,653 | 416,805 |
| Nominal source wires supporting multiple options | 6,542 / 7,755 | 61,352 / 67,433 |
| Chosen titles | 2,692 | 26,466 |
| Chosen title unique by the set of syntax sources | 1,008 | 6,782 |
| Unique by first start alone | 895 | 9,458 |
| Unique by full first interval | 2,692 | 26,466 |
| Title appears in multiple places | 2,002 | 11,360 |
| Title contains a shorter first interval | 1,720 | 16,207 |
| Title sits inside a longer first interval | 1,142 | 16,090 |

The underlying title workflow is important. The first mention order of 4,055
of 4,059 pairs agrees with the creation label on the 732 openings. In the new
openings it agrees for 45,111 of 45,482 pairs. A single increasing order rule
would violate some labels. The count of 6,506 refers to complete requests, so
one inversion suffices to exclude a request. Shared-start and nested options
still compete at the first step.

A different position signal is available on the linked graph. On the original
pairs, the earliest syntax member among all supporting wires orders 4,002 pairs
correctly, ties 50 and reverses 7. On the new openings it orders 40,976, ties
4,143 and reverses 363. The immediate evidence address gives only 25,869
correct pairs on the new arm. A composite evidence wire is allocated among
alphabetically sorted values. Its address does not identify its first syntax
member. Neither graph statistic recovers the length of a title.

## Source availability

| Curriculum | Ordered rows / all rows | Current options located on ordered rows | Titles located / draw-node labels |
|---|---:|---:|---:|
| blend86 | 162,340 / 217,041 | 7,028,013 | 16,995 / 22,828 |
| pairs96 | 169,283 / 223,984 | 7,305,732 | 17,122 / 22,955 |
| paths100 | 188,814 / 243,515 | 7,810,132 | 29,992 / 35,825 |
| repair112 | 183,333 / 233,128 | 7,936,218 | 21,738 / 22,955 |
| sketch127 | 195,545 / 250,246 | 8,226,937 | 56,458 / 62,291 |

Every offered current value on those ordered rows matched an interval. No
bucket mismatch or ambiguous join occurred. For paths100 and sketch127,
54,355 rows in 38 complete legacy packs lack order, including name39 and
drawPlans38. Another 346 rows in 29 partially ordered packs lack order.
The repair112 schedule retains 29,586 missing rows across 20 entire packs and
20,209 across 47 partial packs. The per-pack breakdown is in the report.

For sketches, the cumulative 77,181 drawing rows examined contain 335,543
selected drawing calls. Their first execution event and typed role links
reproduce all 501,517 argument addresses, including 265,523 current literals.
Every one of the 62,291 draw-node labels matches a published node label in
its block. No node title reuses an earlier input literal address. In contrast,
8,309 of 165,244 non-name current literal arguments reuse an address, including
2,964 that refer to a previous title. Address and value-atom reuse agree on
those observations. An emission carries no proof that a selected word will
always remain a valid name after a future rename or deletion.

There are also 49 publicly available name choices in the 239-entry catalogue
on every nonempty pack. They have no current SOP interval. The domain stays
unchanged. None was used as a node title on these schedules.

## Representation

Browser calls use `literalSpans(sentences, optionalSetOfOfferedIds)` and
`tokenCoordinates(sentences)` from `literals.mjs`. The optional set should
contain the actual offered current IDs. Without it, the helper returns all
structurally contiguous source spellings for matching, including spellings
that the current syntax graph may never offer. The helper adds no candidate.

Coordinates are zero-based, half-open indices over concatenated SOP
`sourceOrder` entries. One quoted entry occupies one index even if it contains
spaces. A symbol stands alone. Boundary flags and sentence changes prevent
joining across a break. The browser and the offline bridge preserve case
and all exact contiguous occurrences. Each supplied SOP group defines one
sentence. The archived ordered training reader supplies one such group per
current request.

Numeric files have one JSON line per original physical training row, in order.
The fields are `length`, `tokens`, `flags`, and
`spans = [[absoluteAddress, [[start, end], ...]], ...]`.
Tokens carry the unsigned 32-bit value atom used by the existing encoder.
Flags use bits 1 for symbol, 2 for boundary, 4 for literal, 8 for sentence
start and 16 for sentence end. Missing order has zero length and empty arrays.
There is no visitor text in these files. The hashes are deterministic numeric
features and should be treated as potentially identifying.

The offline join reads each selected training line by its signed syntax hash
and original file position. Only the current SOP coordinates cross into the JS
bridge. The packed input supplies its value atom and learned bucket before
the first decision. Both must match a single SOP spelling. Ambiguous keys are
omitted and counted separately. The 32-bit atom and bucket do not give a
general collision guarantee. The live browser can join directly by literal ID.

## Measurement boundaries

* The entire current input is measured for availability on every schedule.
  The separate detailed drawing measurement includes every positive-weight
  draw-node or draw-rename row and the remaining drawing rows in paths100
  whole and pieces, contrasts96 and sketch127. Other actions are not sampled
  from unrelated packs. Active operation totals reconcile to each schedule.
* The original 732 situations are pinned by the blank126 training archive.
  The other paths100 whole rows, pieces, contrasts, sketches and remaining
  name rows have separate aggregates. The training measurement does not read
  the development side of prefix128.
* A support set expands direct and composite source links into the current
  turn's ordered syntax members. A title is unique under a feature when no
  other current option in the request shares its feature value.
* History is read only from earlier execution blocks. The first event gives
  actual argument links and the later events give published node labels.
  Supervised addresses measure the correspondence after the fact. A fixture
  deliberately disagrees with its label to test this distinction.
* First-interval containment uses other candidates' first intervals. The
  separate full-overlap test includes all occurrences. A repeated string has
  one address. No occurrence is selected to resolve a reference.

## Why these numbers can look flattering

Complete first intervals identify distinct strings almost by construction.
They cannot determine which of dozens of strings a person means. These were
verified training programs, many written around first mentions. The address
comparison uses their correct earlier calls. A model could still execute
incorrect calls or stop early. These figures establish availability of a
signal and cannot estimate success on fresh messages.

Use normalized start and end, widths, repetition counts, competing starts
and ends, immediate neighboring token features, board matches, previous
references, published labels and distance to the preceding label as learned
inputs. Distinguish missing positions explicitly. Never exclude a legal
choice or select a title by order. Measure a matched fit separately.

## Reproduction

Run commands from wireVM-webmeet through the existing CPU worker workflow.
The training packs, their archived SOP scenes and the signed blank126
training joins under `runs/blank126/b/words` must be present. The baseline
pack list and its two disjoint additions cover 160 physical packs. Each
scope has five independent indices, 0 through 4. Collect it after all five.

```bash
tool=tools/simulation/spans132
python="$HOME/nlp-venv/bin/python"
for scope in paths100 repair112 sketch127
do
  for i in 0 1 2 3 4
  do
    "$python" -B "$tool/prepare.py" a "$i" 5 "$scope"
  done
  "$python" -B "$tool/prepare.py" a collect 5 "$scope"
done
for i in 0 1 2 3 4
do
  "$python" -B "$tool/audit.py" a "$i" 5
done
"$python" -B "$tool/summarize.py" a 5
node --test "$tool"/*.test.mjs
"$python" -B -m unittest discover -s "$tool"
```

The run directory `runs/spans132/a/` contains three signed selection
manifests and the numeric files under each pack key. It also contains
`workers/`, per-pack measurements in `audit/*.json.gz`, and the aggregate
`summary.json`. The recorded report SHA-256 is
`ed1e9c4c42eeae74819b09bd8890b78c267db0944b753fe0228e8b8ae1c91869`.
Existing output is accepted only when byte identical.
