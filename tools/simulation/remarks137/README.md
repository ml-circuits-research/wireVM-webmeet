# What the visible remarks cover

Codex read the full visitor wording once per available message in the two
open development panels. The baseline question came from review 100.3.
This is one agent's interpretation. There was no blind second reader,
visitor vote, scoring run, external model or comparison with model decisions.

**The missing coverage is specific.** There are no clear what-if edits.
Only two remarks clearly cancel a change, both in the network panel.
Current opinions occur there, but 57 of 60 are on drawings with the
mentioned link already present. Only 3 come from the 248 drawings without
that link. This gives little evidence about a visitor admiring a different
colour or asking about a change without authorizing it.

## One primary reading per assignment

Numbers in parentheses are uncertain readings **included** in the count.
An absent number in parentheses means no marked uncertainty. Alternatives
and secondary readings do not add rows.

| Manual primary category | networks115 | order108 |
|---|---:|---:|
| Earlier design | 9 (4) | 72 (1) |
| Choice considered and dropped | 0 | 11 (2) |
| Reported choice, preference or reaction | 2 (1) | 11 (9) |
| Opinion about the current depiction | 60 (7) | 4 (1) |
| Hypothetical edit or question about changing it | 0 | 0 |
| Explicit cancellation or refusal | 4 (2) | 0 |
| Description of the existing drawing | 149 (21) | 0 |
| Subject matter or workflow | 218 (13) | 0 |
| Earlier event outside the drawing | 55 (3) | 0 |
| Another project or personal association | 0 | 14 |
| No defensible reading | 0 | 0 |
| Text missing | 2 | 0 |
| **All assigned** | **499 (51)** | **112 (13)** |

Two messages, paths100-02580 and paths100-02597, have no wording.
Three further messages had wording even though a reader failed. All three
were read. The denominator is 499, with 497 available, and 112, all available.

## Assignment versus wording

The networks115 assignments were for observations about two already
present labels on 499 different drawings. On 251 the connection was
present and on 248 the endpoints were separate. Eight optional background
ideas included a deadline, a handover or a past mix-up. An assignment
mentioning a colleague's question does not establish a hypothetical edit.
The order108 assignments were for 112 different boards with both a subject
and a possible editing value or endpoint. Twelve optional ideas included
a past experiment, an earlier screenshot or an unused idea. Both briefs
discouraged questions and requests. Neither assigned the six review classes
directly. See the original [network brief](../paths100/assign.mjs) and
[edit brief](../rectangle108/assign.mjs).

Codex saw the review categories, the published aggregates and the writer
briefs before reading. The reading pass displayed only the ordinal and the
whole message. The per-row idea, board, author and topic were joined after
the manual codes were fixed. No per-row policy result was used. No statement
about an individual author is warranted.

## Codebook

The codes in [codes.tsv](codes.tsv) follow increasing packet and in-packet
order among assigned remarks. The second letter, if present, marks another
aspect. A trailing question mark marks a borderline interpretation. For
example, a previously tried and reverted choice can be both D and B.
The primary reading is always the first letter.

| Code | Meaning |
|---|---|
| B | A past draft, old chart, previous board or printed copy is the main subject. |
| D | An option was considered or tried and then rejected, dropped or reversed. |
| R | Somebody else's judgment or reported agreement about the depiction is central. A past team agreement can be unclear about whose preference it was. |
| O | A judgment about the present depiction, including a link judged right or helpful. Evaluating a past draft alone belongs with B. |
| H | A contemplated edit or question about making a change without asking for execution. A conditional fact about the underlying workflow does not establish H. |
| N | The speaker declines, cancels or asks to leave the drawing alone. A factual negative elsewhere in a statement does not establish N. |
| C | A factual account of an existing connection, position or absence on the drawing. |
| F | An observation about the subject matter or ordinary operation of the process. |
| E | A past event in the world being discussed, distinct from an earlier drawing. |
| P | An analogy to another project, separate drawing or personal memory. |
| U | Present but insufficient evidence to pick a main reading. |
| X | No message in the visible source. |

In order108, 9 of the 11 primary reports are borderline, often collective
decisions or remembered discussions. The two clear reports are
rectangle108-00031 and rectangle108-04695. In networks115 the two clear
refusals are paths100-05448 and paths100-09082. A broad category such as
a cancelled plan need not be a negative about a specific proposed value.

## Assigned topics in training

A separate pass counted program IDs in the physical training traces.
It read the assignment metadata and trace IDs only. The authored training
wording was not classified.

| Source | Assigned remarks before splits and replay | Distinct remarks present in these training packs | What the author was given |
|---|---:|---:|---|
| contrasts96 | 3,500 | 3,493 | Same-board twin of a change, with 12 possible context ideas |
| paths100 | 2,000 | 1,481 | Pair of labels, 740 linked and 741 separate among accepted rows |
| rectangle108 | 480 | 368 | Subject and edit value or endpoint, with 12 possible context ideas |

For these three sources the paths100 and sketch127 curricula include
contrasts96 and paths100. The repair112 curriculum includes contrasts96
and rectangle108. [summary.json](summary.json) retains counts per specific
idea, operation, writer, family coverage and source. The counts do not
prove which review classes are present in the authored training language.

## Fresh training pairs

None of these 611 development drawings is a candidate for new training.
Use the 230 training family keys shared by the five pinned pack inventories
for paths100, clauses99, count104, rectangle108 and sketch127. These are 74
creative, 79 places and 77 work families. Apply the latest exclusion locks
again before allocation. The exact allowlist is the keys of the
[sketch127 family map](../../../tests/lineage/simulation/sketch127/packs.json).
The earlier contrasts96 pool used 299 families. Its training records include
805 remarks from families subsequently reserved for development. This limits
any claim of topic independence.

For each new pair use fresh drawings and labels, preserve the intended edit,
reference method, direction and comparable board complexity, and assign one
command and one unambiguous non-command on separate drawings. Keep both in
one preassigned family split. Check the program, scene and family locks
before writing. Rotate the three authors without writing any plan twice.
These are design recommendations. No new drawings or training examples were
created here.

## Reproducibility

[reading.jsonl](reading.jsonl) contains every original ID, packet and line,
the source scene hash, message digest or null, assignment idea, author,
family, subject and manual labels. No visitor messages are copied into this
directory. These development labels must never feed inference or training.
The natural language is in the original visible cache files under
`runs/rectangle108/{networks115,order108-full}/cache/part-*.grade.jsonl.gz`.
The grade line and packet positions are zero-based.

Run `python3 -B tools/simulation/remarks137/census.py` from wireVM-webmeet
to verify the two reports byte for byte. The script pins the hand-entered
codes, all grade header roots, compressed and raw packet checksums, original
typed plans and family inventories. It checks all 611 assignments before
combining them with the manual reading. The program does not classify text.
The optional `--write` flag creates missing reports only.
