# First-turn replay

This is an input audit. No predicted operation or answer is scored here. The reference is the training part of the wireVSS order74 schedule. The same typed calls are replayed with source coordinates enabled. The world consists of exactly the same three opening wires. There is no previous message.

| Previously trained examples | Rows | New syntax | Different world | Different input before action 1 | Different number of input wires | Changed step or pointer address |
|---|---:|---:|---:|---:|---:|---:|
| Greeting | 448 | 0 | 0 | 308 | 307 | 307 |
| Invitation | 521 | 0 | 0 | 501 | 495 | 495 |
| Factual question | 118 | 0 | 0 | 110 | 107 | 109 |
| Total | 1,087 | 0 | 0 | 919 | 909 | 911 |

[Raw pairs](pairs.jsonl.gz) and [digests](comparison.json) compare the original records by ID. The computation compares the exact types, the atom, term, link and vector arrays expanded from the local dictionaries, and every supervised index including STOP. A different address can point to the same logical value. The comparison includes operation positions. A difference in position does not imply a change of operation. The actual reply matches in every case.

The additional catalog batch comes from the three training files of editor-capabilities-v1, selected by operation and training split only. Two questions repeat earlier training messages. The other 1,488 executed successfully with their expected answer and a citation. The selection program compares normalized hashes against public case files. The original questions use 14 wording patterns. They are training material.

[Worker receipts](jobs.json) identify the sample, full reader replays and both encodings. Run select.py first, run read.mjs with lanes 0, 1 and 2 of stride 3 through pworker, assemble with pack.py assemble, then submit pack.py earlier and pack.py catalog through pworker. The earlier pack is a replacement source. Never add it to its originals. Compare with compare.py. Machine-readable selections are in [selection.json](selection.json). Complete accepted and rejected replays live in sop-llm-dataset under datasets/common/simulation/batches/openings86.
