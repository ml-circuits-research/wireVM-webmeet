# Do the policies attempt both arrow endpoints?

Run from the repository root. The script reads only the existing compressed decision and colour-exchange ledgers under [find39](../../../tests/lineage/simulation/find39/). It prints JSON to standard output. No model, editor or reader runs. It does not open a visitor message.

```sh
node tools/simulation/find39/endpoints.mjs --before
node tools/simulation/find39/endpoints.mjs
```

The first command reads the pairs baseline alone. The second needs both `second-development-{mode}-arrows` summaries and gzip ledgers from [candidate.mjs](candidates.md), plus their pairs counterparts. Run it after both architectures finish. The only outcome is the original `flags.autonomousEffect` from the frozen grader. Each `correct` count uses that flag, and `changes` pairs the same case IDs to count gained and lost boards. The lookup and argument counts explain decisions without changing the grade.

## Raw pairs baseline

| Policy | All boards | Other edits | Arrow boards | Colour first | Name first | Any two lookups |
|---|---:|---:|---:|---:|---:|---:|
| [toolVSS](../../../tests/lineage/simulation/find39/second-development-toolVSS-pairs.jsonl.gz) | 140/194 | 124/154 | 16/40 | 35 | 0 | 0 |
| [wireVSS](../../../tests/lineage/simulation/find39/second-development-wireVSS-pairs.jsonl.gz) | 162/194 | 134/154 | 28/40 | 37 | 1 | 0 |

| Policy | Endpoint identified by colour | Arrow boards | Colour first | Name first | Both in either order |
|---|---|---:|---:|---:|---:|
| toolVSS | Source | 10/20 | 18 | 0 | 0 |
| toolVSS | Destination | 6/20 | 17 | 0 | 0 |
| wireVSS | Source | 13/20 | 18 | 0 | 0 |
| wireVSS | Destination | 15/20 | 19 | 1 | 0 |

## Interpreting the attempts

Each of the 40 arrows has one endpoint identified by colour and the other by its name. `colourSource` and `colourDestination` keep the two groups of twenty separate. `anyTwo` counts requests with at least two searches anywhere. `two` requires calls one and two to be searches. `both` requires both exact endpoint query handles in these two calls. `otherTwo` counts opening search pairs missing one or both intended handles.

- `cn` counts colour then name. `nc` counts name then colour. Each section has its own number of requests and correct final boards. `sourceFirst` and `destinationFirst` give the equivalent order by direction.
- Within each order, `arrow` counts an immediate third call to draw the arrow. `colourRole` and `nameRole` require the expected object in its assigned argument. `exact` requires both, while `reversed` counts the right objects in the wrong direction.
- `suppliedName` is a separate conditional check. After the diagnostic supplies the colour lookup and its verified result, how often does the model choose the other endpoint by name? `suppliedExact` counts those followed by a choice of the intended arrow. The conditional ledger stops at this choice. It cannot establish execution of that arrow or a subsequent stop.

The script checks the uncompressed hashes, the frozen menu, corpus and ordered ID digests, the original pairs ledgers and the launch summaries. It undoes the two-colour exchange in the saved ledger and checks the original scene hash for each request. The exact expected typed handles must each occur on a unique endpoint. The autonomous ledger contains selected calls, errors and grades. It omits the intermediate search results. A correct subsequent pointer is consistent with following a lookup, but cannot prove which input caused the choice.

## What could flatter the result

The 194 eligible development requests exclude six without reachable colour queries. These are exposed cases, from the same writing campaign as training. There are only 40 arrows with distinct colours and names and a single seed per architecture. Extra lookups by themselves earn no credit.
