# The same policy and 56 requests before and after source spelling preservation

Each reader run used the same rVSS weights, optional vocabulary and original test. The only substitution was the portable module from soplang-nlu d04bb33. Module SHA-256 ddde3b428b091194184831e08c8bc114fccc3c7b48f0b3c2f07bbb3812999b77. [Reproduction](../../../../../tools/simulation/lookup41/reader44.sh) · [Jobs](jobs.json) · [Original description cases](../cases.md). The fullHint flag requires inclusion of every required term. Retrieval also checks the object IDs and basis. The final pass includes appropriate clarification requests.

| Policy | Reader | Available /56 | Whole hint sent | Exact retrieval | Pass |
|---|---|---:|---:|---:|---:|
| toolVSS names | [before](../toolVSS-names-cases.json) | 34 | 12 | 12 | 9 |
| toolVSS names | [after](toolVSS-names-cases.json) | 44 | 12 | 12 | 9 |
| wireVSS names | [before](../wireVSS-names-cases.json) | 34 | 8 | 8 | 11 |
| wireVSS names | [after](wireVSS-names-cases.json) | 44 | 8 | 8 | 12 |
| toolVSS lookup | [before](../toolVSS-lookup-cases.json) | 34 | 19 | 21 | 21 |
| toolVSS lookup | [after](toolVSS-lookup-cases.json) | 44 | 26 | 25 | 25 |
| wireVSS lookup | [before](../wireVSS-lookup-cases.json) | 34 | 21 | 19 | 20 |
| wireVSS lookup | [after](wireVSS-lookup-cases.json) | 44 | 27 | 24 | 25 |

The 56 requests were inspected before the fix. [Ten misses](../splits.json) were attributable to a hyphen missing in the available values. Four others had the words split across connected wires, eight across disconnected parts. This diagnosis does not guarantee the correct grammatical analysis. Do not use it to estimate transfer to unseen wording.

The direct tests of nominal spellings, separate from the above panel, used 32 messages for each reader. On the 24 label uses (add, edit and connect), rVSS offered the intended label in 19 before and 24 after. BrainVSS went from 15 to 24. The remaining eight ask about an ordinal modifier. An isolated two-word literal is not always the expected result for such a modifier. For instance, rVSS still labels node as a verb in one quoted ordinal construction.

[Original rVSS](../rvss-punctuation.json) · [Original brainVSS](../brainvss-punctuation.json) · [New rVSS](../rvss-preserved-ddde3b428b09.json) · [New brainVSS](../brainvss-preserved-ddde3b428b09.json) · [Job history](../punctuation-jobs.json)

The first two unit runs exposed a repeated-word alignment problem. The fixed reader passed all 17 focused tests. The full syntax repository suite still reported one failure in the existing no-external-repos.test.mjs path audit of sibling directories, four skips and one TODO.
