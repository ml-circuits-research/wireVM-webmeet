# Status · 23 December 2026, 14:50

Rewritten each time. Next steps are in [PLAN.md](PLAN.md), the other session's answer in [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the morning release. Splitter `boundary92`, lookup `place111`, tool rules `name`, `arrow`, `property`, `size`. The new tool rules (whole names, arrow pairs, reuse of an existing node) are in the code and off.

## Models

`models/review/candidate.zip` is empty: nothing is proposed for checking. Rounds 1 to 4 of `starts162` are rejected and not in git. Round 3 draws more (108 of 200 new drawing requests against 62) and changes what nobody asked for in 35 to 40 of 100 messages of the earlier suites, against 11 to 14 for `repair112`. [Earlier suites](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/regression162), [results per request](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/starts162).

## Does a taught wording work with other names?

Not a page measurement. Start from `repair112`, train on three name versions of each of about 2,450 written drawing requests until 97 of 100 trained rows are right, then test 3,000 rows of the same written requests with other names. A row is right when every step is right given the correct steps before it. One run each. [Code](tools/simulation/starts162/memorise.py), [kinds of mistakes](tools/simulation/starts162/errors.py).

| Names used in training and test | Trained rows right | Same wording, other names | Wording never trained |
| --- | ---: | ---: | ---: |
| as in the batch: several words, numbers, a quarter without capitals | 484 of 500 | **1,651 of 3,000** | 370 of 1,131 |
| one capitalised word, 585 different ones | 484 of 500 | **2,389 of 3,000** | 581 of 1,152 |
| the same 16 standard names | 486 of 500 | **2,565 of 3,000** | 686 of 1,159 |

With the names of the batch, by the names in the request: a name with a number 574 of 1,296, a name without a capital 747 of 1,244, capitalised names of several words 200 of 301, one capitalised word each 58 of 71.

Wrong name of a new node, tool right, in steps:

| Names | part of a name or extra words | not a name | another requested name | same name, other mention |
| --- | ---: | ---: | ---: | ---: |
| as in the batch | 501 | 207 | 369 | 36 |
| one capitalised word | 27 | 24 | 253 | 29 |
| 16 standard names | 0 | 3 | 172 | 32 |

Counting a different order of the new nodes as right changes little: 1,735, 2,488 and 2,630 of 3,000.

Also measured: the policy learns 500 rows by heart (500 of 500). Training longer on the same rows does not help wordings never trained. The syntax reading of one sentence is the same for every name version in 106 of 2,337 sentences with the names of the batch and in 1,759 of 2,926 with standard names.

## What this means

A taught wording does not carry over to other names today: 55 of 100. The shape of the name is the main obstacle, 25 points; that the name is always the same adds 6. The two last tests know the names in advance, so they show the best case.

Not tested on any round: profile conversations, long stories, browser.
