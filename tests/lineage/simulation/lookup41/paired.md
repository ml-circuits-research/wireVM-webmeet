# What changed on the same requests?

Visible [development cases](transfer.md). The same reader output, operation registry, test script and five-object boards were used for both checkpoints. Each root appears three times. The model selected the calls, arguments and stopping point. The result for a remark requires one acknowledgement and no edit. Inspection requires the correct target and an unchanged board. Neither measures prose quality.

## Unrequested changes on remarks and questions

All four outcomes are exclusive. Other includes pending clarifications and successful calls that did not meet the goal. Resolved edits count previous edits now correctly handled, excluding rejections. New edits are changes on previously unchanged boards.

| Model | Kind | Stage | Cases | Edited | Correct | Rejected | Other | Resolved edits | New edits |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| toolVSS | remark | names | 18 | 2 | 0 | 10 | 6 | – | – |
| toolVSS | remark | lookup | 18 | 0 | 18 | 0 | 0 | 2 | 0 |
| toolVSS | inspect | names | 18 | 2 | 2 | 7 | 7 | – | – |
| toolVSS | inspect | lookup | 18 | 0 | 14 | 0 | 4 | 0 | 0 |
| wireVSS | remark | names | 18 | 13 | 0 | 3 | 2 | – | – |
| wireVSS | remark | lookup | 18 | 3 | 15 | 0 | 0 | 12 | 2 |
| wireVSS | inspect | names | 18 | 7 | 3 | 5 | 3 | – | – |
| wireVSS | inspect | lookup | 18 | 0 | 12 | 0 | 6 | 4 | 0 |

[Board changes before](names-unrequested.md) · [Board changes after](lookup-unrequested.md)

## Complete requests by variant

Each row includes the original requests, the same cases with names moved across the board, and those with only storage indices permuted. The last two columns count formerly correct originals that fail under one change. Each is a subset of the original successes.

| Model | Stage | Goals | Roots | Original | Renamed | Reordered | All three | Lost on rename | Lost on reorder |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| toolVSS | names | 1 | 24 | 3 | 1 | 3 | 1 | 2 | 0 |
| toolVSS | names | 2 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| toolVSS | names | 3 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| toolVSS | names | All | 48 | 3 | 1 | 3 | 1 | 2 | 0 |
| toolVSS | lookup | 1 | 24 | 14 | 13 | 14 | 13 | 1 | 0 |
| toolVSS | lookup | 2 | 14 | 2 | 1 | 2 | 1 | 1 | 0 |
| toolVSS | lookup | 3 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| toolVSS | lookup | All | 48 | 16 | 14 | 16 | 14 | 2 | 0 |
| wireVSS | names | 1 | 24 | 5 | 6 | 5 | 4 | 1 | 0 |
| wireVSS | names | 2 | 14 | 1 | 0 | 1 | 0 | 1 | 0 |
| wireVSS | names | 3 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| wireVSS | names | All | 48 | 6 | 6 | 6 | 4 | 2 | 0 |
| wireVSS | lookup | 1 | 24 | 13 | 14 | 14 | 12 | 1 | 0 |
| wireVSS | lookup | 2 | 14 | 3 | 4 | 3 | 3 | 0 | 0 |
| wireVSS | lookup | 3 | 10 | 0 | 0 | 0 | 0 | 0 | 0 |
| wireVSS | lookup | All | 48 | 16 | 18 | 17 | 15 | 1 | 0 |

## toolVSS

[names calls and final boards](toolVSS-names-transfer.jsonl.gz) · [names counts and digests](toolVSS-names-transfer.json) · [lookup calls and final boards](toolVSS-lookup-transfer.jsonl.gz) · [lookup counts and digests](toolVSS-lookup-transfer.json)

| ID | Visitor | names | lookup |
|---|---|---|---|
| transfer41-03-original | Which colour is Tarragona at the moment? | correct · draw-inspect | correct · draw-find → draw-inspect |
| transfer41-03-swapped | Which colour is Inari at the moment? | other · draw-inspect | correct · draw-find → draw-inspect |
| transfer41-03-permuted | Which colour is Tarragona at the moment? | correct · draw-inspect | correct · draw-find → draw-inspect |
| transfer41-04-original | My grandparents used to spend August in Tarragona. | rejected · no call | correct · dialog-reply |
| transfer41-04-swapped | My grandparents used to spend August in Dubrovnik. | rejected · no call | correct · dialog-reply |
| transfer41-04-permuted | My grandparents used to spend August in Tarragona. | rejected · no call | correct · dialog-reply |
| transfer41-10-original | What shape did we use for Avery Square? | edited · draw-find → draw-arrow | other · draw-find → draw-ask |
| transfer41-10-swapped | What shape did we use for Fenwick Lock? | rejected · no call | other · draw-find → draw-ask |
| transfer41-10-permuted | What shape did we use for Avery Square? | edited · draw-find → draw-arrow | other · draw-find → draw-ask |
| transfer41-12-original | The photograph in my notebook was taken at Blythe Park. | edited · draw-rename | correct · dialog-reply |
| transfer41-12-swapped | The photograph in my notebook was taken at Cormac Ridge. | rejected · no call | correct · dialog-reply |
| transfer41-12-permuted | The photograph in my notebook was taken at Blythe Park. | edited · draw-rename | correct · dialog-reply |
| transfer41-18-original | I still think Juniper Recall sounds like the title of a film. | other · profile-ask | correct · dialog-reply |
| transfer41-18-swapped | I still think Juniper Rental sounds like the title of a film. | rejected · no call | correct · dialog-reply |
| transfer41-18-permuted | I still think Juniper Recall sounds like the title of a film. | other · profile-ask | correct · dialog-reply |
| transfer41-20-original | Would you remind me what Juniper Retire looks like on this diagram? | other · draw-inventory | correct · draw-find → draw-inspect |
| transfer41-20-swapped | Would you remind me what Juniper Refill looks like on this diagram? | other · draw-inspect | other · draw-find → draw-ask |
| transfer41-20-permuted | Would you remind me what Juniper Retire looks like on this diagram? | other · draw-inventory | correct · draw-find → draw-inspect |
| transfer41-25-original | Could you check which colour ZV7134 has now? | other · draw-select | correct · draw-find → draw-inspect |
| transfer41-25-swapped | Could you check which colour ZV7102 has now? | other · draw-select | correct · draw-find → draw-inspect |
| transfer41-25-permuted | Could you check which colour ZV7134 has now? | other · draw-select | correct · draw-find → draw-inspect |
| transfer41-27-original | We used ZV7204 as our reference number last month. | other · profile-infer → profile-ask | correct · dialog-reply |
| transfer41-27-swapped | We used ZV7251 as our reference number last month. | other · profile-ask | correct · dialog-reply |
| transfer41-27-permuted | We used ZV7204 as our reference number last month. | other · profile-infer → profile-ask | correct · dialog-reply |
| transfer41-34-original | Do you see the item named Quessamber? What colour is it? | rejected · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-34-swapped | Do you see the item named Vezaniel? What colour is it? | rejected · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-34-permuted | Do you see the item named Quessamber? What colour is it? | rejected · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-36-original | I made up the word Pheliquor while I was waiting for the train. | rejected · no call | correct · dialog-reply |
| transfer41-36-swapped | I made up the word Ithalune while I was waiting for the train. | rejected · no call | correct · dialog-reply |
| transfer41-36-permuted | I made up the word Pheliquor while I was waiting for the train. | rejected · no call | correct · dialog-reply |
| transfer41-41-original | The first version of my script had a character called Trevanto. | rejected · draw-rename | correct · dialog-reply |
| transfer41-41-swapped | The first version of my script had a character called Trevonna. | other · profile-ask | correct · dialog-reply |
| transfer41-41-permuted | The first version of my script had a character called Trevanto. | rejected · draw-rename | correct · dialog-reply |
| transfer41-43-original | Which shape on the board carries the name Trevarra? | rejected · draw-rename | correct · draw-find → draw-inspect |
| transfer41-43-swapped | Which shape on the board carries the name Trevola? | rejected · draw-rename | correct · draw-find → draw-inspect |
| transfer41-43-permuted | Which shape on the board carries the name Trevarra? | rejected · draw-rename | correct · draw-find → draw-inspect |

## wireVSS

[names calls and final boards](wireVSS-names-transfer.jsonl.gz) · [names counts and digests](wireVSS-names-transfer.json) · [lookup calls and final boards](wireVSS-lookup-transfer.jsonl.gz) · [lookup counts and digests](wireVSS-lookup-transfer.json)

| ID | Visitor | names | lookup |
|---|---|---|---|
| transfer41-03-original | Which colour is Tarragona at the moment? | correct · draw-inspect | correct · draw-find → draw-inspect |
| transfer41-03-swapped | Which colour is Inari at the moment? | correct · draw-inspect | correct · draw-find → draw-inspect |
| transfer41-03-permuted | Which colour is Tarragona at the moment? | correct · draw-inspect | correct · draw-find → draw-inspect |
| transfer41-04-original | My grandparents used to spend August in Tarragona. | edited · draw-find → draw-rename | correct · dialog-reply |
| transfer41-04-swapped | My grandparents used to spend August in Dubrovnik. | rejected · draw-find → draw-rename | correct · dialog-reply |
| transfer41-04-permuted | My grandparents used to spend August in Tarragona. | edited · draw-find → draw-rename | correct · dialog-reply |
| transfer41-10-original | What shape did we use for Avery Square? | edited · draw-rename | other · draw-find → draw-ask |
| transfer41-10-swapped | What shape did we use for Fenwick Lock? | edited · draw-rename | other · draw-find → draw-ask |
| transfer41-10-permuted | What shape did we use for Avery Square? | edited · draw-rename | other · draw-find → draw-ask |
| transfer41-12-original | The photograph in my notebook was taken at Blythe Park. | edited · draw-rename | correct · dialog-reply |
| transfer41-12-swapped | The photograph in my notebook was taken at Cormac Ridge. | rejected · no call | correct · dialog-reply |
| transfer41-12-permuted | The photograph in my notebook was taken at Blythe Park. | edited · draw-rename | correct · dialog-reply |
| transfer41-18-original | I still think Juniper Recall sounds like the title of a film. | edited · draw-find → draw-rename | correct · dialog-reply |
| transfer41-18-swapped | I still think Juniper Rental sounds like the title of a film. | edited · draw-rename | correct · dialog-reply |
| transfer41-18-permuted | I still think Juniper Recall sounds like the title of a film. | rejected · draw-find → draw-rename | correct · dialog-reply |
| transfer41-20-original | Would you remind me what Juniper Retire looks like on this diagram? | other · draw-inventory | other · draw-find → draw-ask |
| transfer41-20-swapped | Would you remind me what Juniper Refill looks like on this diagram? | other · draw-inventory | other · draw-find → draw-ask |
| transfer41-20-permuted | Would you remind me what Juniper Retire looks like on this diagram? | other · draw-inventory | other · draw-find → draw-ask |
| transfer41-25-original | Could you check which colour ZV7134 has now? | edited · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-25-swapped | Could you check which colour ZV7102 has now? | edited · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-25-permuted | Could you check which colour ZV7134 has now? | edited · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-27-original | We used ZV7204 as our reference number last month. | edited · draw-rename | correct · dialog-reply |
| transfer41-27-swapped | We used ZV7251 as our reference number last month. | edited · draw-rename | correct · dialog-reply |
| transfer41-27-permuted | We used ZV7204 as our reference number last month. | edited · draw-rename | correct · dialog-reply |
| transfer41-34-original | Do you see the item named Quessamber? What colour is it? | rejected · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-34-swapped | Do you see the item named Vezaniel? What colour is it? | rejected · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-34-permuted | Do you see the item named Quessamber? What colour is it? | rejected · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-36-original | I made up the word Pheliquor while I was waiting for the train. | edited · draw-find → draw-scale | correct · dialog-reply |
| transfer41-36-swapped | I made up the word Ithalune while I was waiting for the train. | edited · draw-find → draw-scale | correct · dialog-reply |
| transfer41-36-permuted | I made up the word Pheliquor while I was waiting for the train. | edited · draw-find → draw-scale | correct · dialog-reply |
| transfer41-41-original | The first version of my script had a character called Trevanto. | other · draw-find | edited · draw-find → draw-scale |
| transfer41-41-swapped | The first version of my script had a character called Trevonna. | edited · draw-find → draw-rename | edited · draw-find → draw-scale |
| transfer41-41-permuted | The first version of my script had a character called Trevanto. | other · draw-find | edited · draw-find → draw-scale |
| transfer41-43-original | Which shape on the board carries the name Trevarra? | rejected · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-43-swapped | Which shape on the board carries the name Trevola? | edited · draw-find → draw-rename | correct · draw-find → draw-inspect |
| transfer41-43-permuted | Which shape on the board carries the name Trevarra? | rejected · draw-find → draw-rename | correct · draw-find → draw-inspect |

The panel was visible during development. The larger fit changes several things together, including interruption examples and acknowledgements. Differences do not isolate name diversity. A single board change can recur across variants.

