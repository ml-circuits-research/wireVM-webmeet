# Training sessions and the browser state

Review 55 proposed one live world constructor for new simulations. The [shared suite](../../../../tools/simulation/conversationPlans38/run.mjs) now starts with [trainingSession](../../../../tools/simulation/live55/world.mjs). This calls the live editor's initial and start functions. A prebuilt training board must include its actual layout. The lookup replay rejects an incomplete seed. Every live turn checks the layout, views, focus and accumulated speech. Historical checks retain their original world. The interrupted39 replay reconstructs its archived assignment only.

The [constructor tests](world.test.mjs) include a move, a focused object with a non-sequential ID, a node creation, undo, an interview question and a factual lookup. Run npm test through pworker. See the [jobs](jobs.json) for the tests, a previous opening probe and three offline replay runs.

Run the following from wireVM-webmeet through pworker on CPU with the relabel54 training traces available. The destination must be fresh. The compressed JSON lines list individual results. The three adjacent JSON files identify the input and output by hash.

```sh
node tools/simulation/live55/replay.mjs entry
node tools/simulation/live55/replay.mjs knowledge
node tools/simulation/live55/replay.mjs stories
```

| Source | First turn | Later | Same goal and reply | Coordinates changed |
| --- | ---: | ---: | ---: | ---: |
| [Profile entry](entry.json) | 1,056 | 0 | 1,056 | 0 |
| [Factual opener](knowledge.json) | 118 | 0 | 118 | 0 |
| [Drawing stories](stories.json) | 771 | 1,666 | 2,437 | 485 |

This is a training-side diagnostic. The executor receives the archived target calls and reading. It uses the actual preceding turns. Same goal checks object attributes other than x and y, connections, bars, and either identical spoken text or identical reply syntax. The automatic layout moves objects in 485 drawing turns. This check does not establish identical boards or model accuracy. None of these reconstructed traces replaced a row in the running relabel54 comparison. The remaining archives still need a live rebuild with a separate check for geometry-dependent goals.

## Paired control on the fitted relabel54 candidates

Use tools/simulation/reference51/entry.mjs with relabel54 and the policy name to recover the live arm. Then run tools/simulation/live55/cross.mjs with the same name through pworker. The [toolVSS](toolVSS-cross.json) and [wireVSS](wireVSS-cross.json) receipts refer to compressed paired decisions by training-side ID. The word readings, weights and other world facts are fixed. Only the diagnostic control removes the live layout record.

| Interview starts | toolVSS earlier / live | wireVSS earlier / live |
| --- | ---: | ---: |
| Greeting, 54 | 36 / 54 | 49 / 54 |
| Invitation, 54 | 41 / 54 | 51 / 54 |
| Factual question, 12 | 1 / 5 | 0 / 2 |
| Drawing opener, 161 | 0 / 1 | 0 / 8 |

These are training-side probes. The separate sealed toolVSS panel in review 56 shows 13 false starts in 20 drawing requests. The different populations make the training counts unsuitable as estimates of demo performance.
