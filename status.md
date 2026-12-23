# Status · 23 December 2026, 17:00

Rewritten each time. Next steps are in [PLAN.md](PLAN.md), the other session's answer in [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the morning release. Splitter `boundary92`, lookup `place111`, tool rules `name`, `arrow`, `property`, `size`. In the code and off: whole names, arrow pairs, reuse of an existing node, numbered placeholders in the encoder.

## Models

`models/review/candidate.zip` is empty: nothing is proposed for checking. Rounds 1 to 4 of `starts162` are rejected and not in git. Round 3 draws more (108 of 200 new drawing requests against 62) and changes what nobody asked for in 35 to 40 of 100 messages of the earlier suites, against 11 to 14 for `repair112`. [Earlier suites](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/regression162).

## Does a taught wording work with other names?

Not a page measurement. Start from `repair112`, train on some name versions of each of about 2,450 written drawing requests until 97 of 100 trained rows are right, then test 3,000 rows of the same written requests with other names. A row is right when every step is right given the correct steps before it. One run each; two runs of one setting differ by about 2 in 100. [Code](tools/simulation/starts162/memorise.py), [kinds of mistakes](tools/simulation/starts162/errors.py).

| Change, one at a time | Same wording, other names |
| --- | ---: |
| nothing: names of the batch, 3 name versions | **55 of 100** (1,651 of 3,000) |
| 1 name version · 6 name versions | 34 · 65 |
| **numbered placeholders in the wires**, 3 versions | **66** (1,992) |
| numbered placeholders, 6 versions | **76** (2,290) |
| three more layers, eight in all | 57 (1,698) |
| no history, the board and the request only | 55 (1,658) |
| best case, names known in advance: one capitalised word · the same 16 names | 80 · 86 |

Numbered placeholders ([encoder](models/common/encoder.mjs), [test](tests/common/placeholders.test.mjs)): a word outside the 789 structure words, which are the words met in at least three written requests outside the name slots, is encoded as placeholder 1, 2 and so on. A name keeps its number in the request, on the board and in later results. The wire keeps its text, so the tool reads the real name. Measured so far with the same rule applied to the packed rows; the encoder version is being packed now.

By the names in the request, as they are and then with placeholders at 3 and at 6 versions: one capitalised word 81, 91, 92; capitalised, several words 66, 78, 89; no capital 60, 72, 81; with a number 44, 55, 67. The mistake left is the extent of a name: a part of it or extra words, 501 steps as they are, 218 with placeholders and 6 versions.

Also measured: the policy learns 500 rows by heart. Training longer on the same rows does not help wordings never trained. Doubling the number of wordings adds about 5 in 100 on wordings never trained.

## Found in my data

The builder dropped every text that asks for nothing: 435 parts of conversations and 50 remarks. It now teaches them as a plain acknowledgement, as the earlier batches do. Names with a number are 25 of 100 labels of the batch and 43 of 100 test requests, far more than a visitor would type.

Not tested on any round: profile conversations, long stories, browser.
