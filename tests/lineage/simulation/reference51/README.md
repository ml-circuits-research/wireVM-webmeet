# Search before editing a named node

These are development runs. Use the files in [reference51](../../../../tools/simulation/reference51) through pworker. The four combinations of architecture and training arm have identical example order, base checkpoint per architecture, seed, learning rate, three passes and 1,248 batches per pass. The appended calls change supervised decisions and prefix lengths. Only the target sequence is varied on the paired rows.

* Run count.py to audit single edits in balanced45. Unknown descriptions stay unknown. The count excludes edits of multiple objects, changes to arrows, and newly created objects.
* Run pack.sh with a shared scratch directory, worker index and worker count of four. Each ledger lists the source, id, parent, original object, offered value and digests of the paired rows. match.mjs keeps only plans for which strict whole names resolve to the annotated node and execution reproduces the assigned result. A role without a complete name may still be direct. This is a partial comparison predating review 54.
* Run schedule.py before submitting the four jobs defined in mass38/pworker/reference51.md. Each arm contains 29,781 requests, including 7,290 paired scenes and 4,801 live interview examples. The parents are the lookup runs. The supplements cover a subset of the menu, shown by the missing list in each manifest. The parent has seen the broader menu.
* Run mass38/report.py for each arm. The fitted weights are in models under each architecture. [Frozen development calls](../lookup41) use the default lookup and, for cases only, also an optional book. The isolated diagnostic in the archived scorer is strict. Final boards use the live fallback. No comparison to older strict scores should be treated as a controlled contrast.
* Use nlu-demo replies41/run.mjs and score.py on the unchanged profile fixtures. The additional entry.mjs probe uses training-side inputs, one voice per greeting and invitation parent, the first accepted knowledge example per parent and the first scene per story parent. Success at entry does not establish a correct score or a correct diagram.

## World prefixes

Run live.mjs and worlds.py. [Eight real executor states](live.json) use declared calls, without policy inference. [Packed counts](worlds.json) decode the world prefix before the first decision. The source of the type is its full structural atom, or its unambiguous learned bucket for the older exchanges-v1 pack. This includes types absent from the argument classes. Hits count requests containing a wire. Wires count occurrences. Exact counts require the same multiset as the probe. Earlier exchanges and the current request are outside the prefix.

Groups overlap. Empty excludes history and other state. Nodes includes any board with a node. Selection requires focus. Question requires an unanswered question. Answer means a previous close and an answer wire, which can include a declined reply. Edit covers set, at, move, shift, scale, rename, stretch and dimensions. Lookup and undo require that operation last in the previous plan. A link requires consecutive records with the same document or parent and matching state digests, or the consecutive transcript length in the older archive. Skipped earlier turns are not inferred. Absence of a linked example does not prove absence from the source conversations. Extra types may be legitimate state in richer training scenes.

### balanced45

| Situation | Rows | Layout present | Exact counts | Live counts | Missing in training | Additional training types |
|---|---:|---:|---:|---|---|---|
| empty | 1369 | 74 | 74 | draw.revision × 1, draw.history × 1, draw.layout × 1 | None | None |
| nodes | 117136 | 98777 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | None | dialog.claim, dialog.clarify, dialog.entity, dialog.mention, dialog.question, dialog.topic, draw.bar, draw.edge, draw.focus, draw.group, draw.pending, profile.answer, profile.observation, profile.question, profile.retraction, profile.source |
| selection | 16998 | 8326 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.focus × 1, draw.history × 1, draw.layout × 1 | None | dialog.claim, dialog.clarify, dialog.entity, dialog.mention, dialog.question, dialog.topic, draw.bar, draw.edge, draw.group, draw.pending, profile.answer, profile.observation, profile.question, profile.retraction, profile.source |
| edit | 850 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.focus × 1, draw.history × 1, draw.layout × 1 | draw.layout | dialog.claim, dialog.entity, dialog.mention, dialog.topic, draw.edge, draw.group, profile.answer, profile.observation, profile.question, profile.retraction, profile.source |
| undo | 120 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | draw.layout | dialog.claim, dialog.entity, dialog.mention, dialog.topic, draw.focus, profile.question |
| lookup | 0 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | No linked rows | No linked rows |
| question | 19786 | 1123 | 240 | draw.revision × 1, draw.history × 1, draw.layout × 1, profile.question × 1 | None | dialog.claim, dialog.clarify, dialog.entity, dialog.mention, dialog.question, dialog.topic, draw.bar, draw.edge, draw.focus, draw.group, draw.node, draw.pending, draw.view, profile.answer, profile.observation, profile.retraction, profile.source |
| answer | 1381 | 677 | 11 | draw.revision × 1, draw.history × 1, draw.layout × 1, profile.question × 2, profile.answer × 1, profile.observation × 1 | None | dialog.claim, dialog.entity, dialog.mention, dialog.topic, draw.edge, draw.focus, draw.group, draw.node, draw.pending, draw.view, profile.retraction, profile.source |

### mixed51

| Situation | Rows | Layout present | Exact counts | Live counts | Missing in training | Additional training types |
|---|---:|---:|---:|---|---|---|
| empty | 1945 | 1056 | 1056 | draw.revision × 1, draw.history × 1, draw.layout × 1 | None | None |
| nodes | 22102 | 16009 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | None | draw.bar, draw.edge, draw.focus, draw.group, profile.question |
| selection | 6757 | 770 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.focus × 1, draw.history × 1, draw.layout × 1 | None | draw.bar, draw.edge, draw.group, profile.question |
| edit | 589 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.focus × 1, draw.history × 1, draw.layout × 1 | draw.layout | draw.edge |
| undo | 0 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | No linked rows | No linked rows |
| lookup | 0 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | No linked rows | No linked rows |
| question | 10004 | 3745 | 3745 | draw.revision × 1, draw.history × 1, draw.layout × 1, profile.question × 1 | None | draw.focus, draw.node, draw.view |
| answer | 0 | 0 | 0 | draw.revision × 1, draw.history × 1, draw.layout × 1, profile.question × 2, profile.answer × 1, profile.observation × 1 | No linked rows | No linked rows |

### named51

| Situation | Rows | Layout present | Exact counts | Live counts | Missing in training | Additional training types |
|---|---:|---:|---:|---|---|---|
| empty | 1945 | 1056 | 1056 | draw.revision × 1, draw.history × 1, draw.layout × 1 | None | None |
| nodes | 22102 | 16009 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | None | draw.bar, draw.edge, draw.focus, draw.group, profile.question |
| selection | 6757 | 770 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.focus × 1, draw.history × 1, draw.layout × 1 | None | draw.bar, draw.edge, draw.group, profile.question |
| edit | 589 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.focus × 1, draw.history × 1, draw.layout × 1 | draw.layout | draw.edge |
| undo | 0 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | No linked rows | No linked rows |
| lookup | 0 | 0 | 0 | draw.revision × 1, draw.node × 2, draw.view × 2, draw.history × 1, draw.layout × 1 | No linked rows | No linked rows |
| question | 10004 | 3745 | 3745 | draw.revision × 1, draw.history × 1, draw.layout × 1, profile.question × 1 | None | draw.focus, draw.node, draw.view |
| answer | 0 | 0 | 0 | draw.revision × 1, draw.history × 1, draw.layout × 1, profile.question × 2, profile.answer × 1, profile.observation × 1 | No linked rows | No linked rows |
