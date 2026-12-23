# Where a blank graph opening first goes wrong

This is a diagnostic of two frozen **wireVSS** policies, pairs96 and paths100. Both models continued from order74. They differ in the additional training examples, so the comparison does not isolate any single property of those examples. [Archive and checksums](../../../tests/lineage/simulation/prefix128/b/manifest.json) · [Teacher-prefix comparison](../../../tests/lineage/simulation/prefix128/b/pairs96-paths100.json) · [Names and mention order](../../../tests/lineage/simulation/prefix128/b/mentions/pairs96-paths100/report.json) · [Existing browser runs](../../../tests/lineage/simulation/prefix128/b/unsplit/report.json)

## What changed at the third node

At each decision the network receives the **correct preceding calls and their real results** from a verified program. A failure stays in the ledger. At the next decision the reference prefix resumes. The last two columns require every decision from the start to be correct and expose failures that the restored prefixes would hide.

| Data and frozen policy | ≥3 nodes | Chooses node at the third creation | Also chooses the correct title | Correct until just before node 3 | Correct through node 3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Training, pairs96 | 580 | 5 | 0 | 15 | 0 |
| Training, paths100 | 580 | 548 | 323 | 117 | 66 |
| Visible development, pairs96 | 182 | 0 | 0 | 4 | 0 |
| Visible development, paths100 | 182 | 161 | 87 | 23 | 11 |

For the third development creation, pairs96 chose STOP 89 times, find 79 and arrow 14. For paths100 the alternatives were STOP 10, set 8, arrow 2 and find 1. The one find selected the name of a node already created in the reference prefix.

Immediately after the second node, the reference actually requires another node in only 81 of the 182 development cases. In those 81 paths100 chose node 71 times, set 8, find 1 and arrow 1. In the other cases the reference first requires an arrow 78 times or a style change 23 times. The report keeps the immediate next call separate from the next node creation.

## Which names were chosen

Each count below uses all development requests containing that node number. A wrong operation stays in its own column. Each literal comes from the typed menu at the evaluated prefix. A shorter or longer phrase is a strict contiguous SOP span of **any** requested title. A full later requested title takes precedence over this span classification.

| paths100 | Cases | Exact | Another required name still to come | Already created | Shorter | Longer | Disjoint | Other operation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| First node | 225 | 129 | 48 | 0 | 27 | 9 | 10 | 2 |
| Second node | 225 | 106 | 71 | 0 | 29 | 3 | 1 | 15 |
| Third node | 182 | 87 | 49 | 0 | 20 | 2 | 3 | 21 |

- The first-mention order agrees with the assigned creation order on 223/225 development and 728/732 training messages. Of the 48, 71 and 49 later names above, only 1, 0 and 0 are the first still-unintroduced name in visitor order.
- Against the intended title alone there are 14, 6 and 5 strict subspans and 4, 1 and 1 strict supersets among wrong title choices. A name can be a fragment of a different requested title.
- On 18/182 development requests the third title was absent at its intended step but selected at a different reference node step. Across all 225 development openings, all requested titles appeared at the reference node steps in just 37 cases, all 37 already in the assigned order. No third title had an equivalent current typed address. These are separate predictions at restored prefixes. They cannot establish which later calls the browser would select after a different ordering.

## First divergence and edge orientation

Of 225 verified development programs, the first failure for paths100 was a wrong title on 162, a different operation on 43, early STOP on 7, or a wrong edge on 2. Eleven were exact through STOP, including two of the 182 with three or more nodes. On the 732 training programs 50 were exact through STOP.

The 225 development programs require 615 directed edges. At those reference positions paths100 chose arrow 409 times. With its own first endpoint fed to the second slot, 125 pairs matched, 79 were reversed, 14 were intended later edges, and 191 were other pairs. Of the 24 positions with an exact preceding prefix and a selected arrow, 22 endpoint pairs matched. That subset is small and selected by earlier success.

## What the existing browser traces show

The offline [unsplit check](unsplit.py) joins only the previously published networks115 joint93 results with exactly the same reading, board, weights and cohort. Of the 225 verified inputs, 141 had multiple projected regions. The remaining 84 each had one intact region on both runs. The deployed tool configuration includes symbolic lookup. Its outcomes must stay separate from the raw logits.

| Browser result on those 84 | pairs96 | paths100 |
| --- | ---: | ---: |
| First divergence position matches the diagnostic | 82/82 observable | 84/84 |
| All requested nodes present | 9 | 42 |
| All requested directed edges present | 7 | 17 |
| Exact board | 5 | 14 |
| Original networks115 hit | 5 | 15 |
| Third requested title present, among 47 requesting ≥3 | 16 | 34 |

Two pairs96 traces stopped before a first divergence could be observed. Of the 14 paths100 exact boards, five used a different sequence from the teacher. Of the 34 with the third requested title present, only five followed the exact prefix through its creation. Presence of that one title does not establish that the complete graph was drawn.

## Method and limitations

- The training scope is all 732 intact blank graph requests across the five original paths100 whole packs, 218 families. Paths100 saw these examples during training. The two-node cases provide a separate control. The [training inventory](../blank126/README.md) pins the exact physical indices. No pieces enter this study.
- The visible development scope is the 69-family [networks115](../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/README.md) fold. Of 235 assigned blank requests, 225 had a complete recorded teaching transaction. Ten unavailable rows, with reasons, remain in the [development receipt](../../../tests/lineage/simulation/prefix128/b/development/proof.json). No policy score is claimed for those rows. Separate diagnostic arrays have every development bit set and have no training schedule entry.
- The first development preparation failed the full menu check. The archived replay installed the exchange projection after constructing the policy, omitting the input4 fingerprint used during packing. The corrected wrapper declares input4 before policy construction. The original failed source is in [failed-a](failed-a). The successful wrapper checks the unchanged full menu, initial feature and handle digest, ordered typed targets, STOP, and the final drawing. It reuses archived syntax. It does not invoke a new reader.
- [probe.py](probe.py) uses evidence114's CPU loader, the released quantized weights, original role remapping and causal Batches. It checks that the optional gain is zero on the inspected drawing calls. Operations are unconditional. Each recorded slot is scored given the reference operation and earlier reference slots. Only a correctly selected operation can receive pointer credit. For arrows, a second diagnostic feeds the selected first endpoint back into the same frozen pointer decoder. The conditional implementation must reproduce every original pointer logit exactly before that check. A first mismatch cannot be hidden by later recovery.
- [mentions.py](mentions.py) uses exact contiguous sourceOrder intervals from the existing alignment helper. The join uses the packed 32-bit value code and checks the supplied literal handle for reference names. Ambiguous or missing joins remain uncertain. There is no fuzzy matching. A position in the teacher plan, an exact spelling, a valid alternate construction and a browser board hit are different measures.
- [collect.py](collect.py) verifies that both probes use the same ordered input hashes, positions and targets. Paired transition keys use the listed stage order, pairs96 then paths100. For example, `01` means only paths100 met that condition. Neither a schedule change nor a runtime rule is proposed by this report. The development messages are visible, and share authoring conventions with training. Forced previous calls remove error propagation, while an exact reference program can penalize an equally valid graph order. The unsplit subset is easier to isolate and cannot stand in for all intact requests.

## Reproduction

Run the worker payloads from wireVM-webmeet via pworker on a host with the signed source packs, frozen candidate archives and the original active repositories. Run the preparation once. Launch 12 independent CPU probes, with `stage` set to pairs96 and paths100 and `part` set to each of dev, 0, 1, 2, 3 and 4. The three analysis commands can then run in parallel. The compact archive command verifies the frozen results and leaves the local development tensors and scenes intact.

```sh
py="$HOME/nlp-venv/bin/python"
dir=tools/simulation/prefix128
"$py" -B "$dir/development.py" b
"$py" -B "$dir/probe.py" b "$stage" "$part"
"$py" -B "$dir/collect.py" b pairs96 paths100
"$py" -B "$dir/mentions.py" b pairs96 paths100
"$py" -B "$dir/unsplit.py" b
"$py" -B "$dir/archive.py" b
```

Eight synthetic accounting checks run with `"$HOME/nlp-venv/bin/python" -B tools/simulation/prefix128/test_prefix128.py` and require no weights.
