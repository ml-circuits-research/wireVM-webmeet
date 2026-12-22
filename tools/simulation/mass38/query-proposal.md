# One drawing lookup for every existing object

## Implemented decision, 22 December

The owner approved a single flexible lookup. [Implementation](../../../wireVMTools/diagram/lookup.mjs) in 17d6186 retains the original single query slot. [SOP projection](../../../wireVMTools/common/wires.mjs) offers a compound value for a linked nominal or a complement linked by a clause relation. The model can choose that value or any shorter available literal. Additional pointers change the encoded positions, so a frozen-weight comparison uses the same projection on both sides. The original two-slot proposal below remains for the record.

Lookup uses the [editor vocabulary](https://github.com/ml-circuits-research/sop-llm-dataset/blob/main/worlds/diagram/editor/lookup.json) and a live board. It considers labels, kind, colour, shape, scale, ordinal, side, and an anchor given by a description or the selected node. More than one eligible anchor remains ambiguous. A relative search covers the indicated half-plane. It does not imply nearest neighbour. Size extrema use the editor scale. The additional optional draw.outcome.basis strings follow object order. There is one space-separated set of basis keys for each returned reference.

An absent phrase, an unreliable attachment, or an unresolved pronoun can still fail. [The new training and evaluation suite](../lookup41) measures phrase availability, handoff, lookup with isolated correct arguments, and the final result separately. A query is always a policy decision.

## Earlier two-slot proposal, superseded

## What the model would learn

Keep one operation, `tool.draw-find`. Train the policy to look up an existing node before an edit. To connect two nodes, look up the source and then the destination. The policy chooses the query, every subsequent pointer, the action and STOP. No query is inserted automatically. Creating an object does not require a lookup. Use the creation result to refer to a new object within the same plan.

| Argument | What the model chooses |
|---|---|
| query | A value pointer to the full noun phrase from the current SOP reading. A literal pointer also works for a bare name, adjective or numeral. |
| qualifier | A second value pointer if the description is split, such as the origin of an ordinal. Otherwise a typed constant for absence. |

Both slots are required `vm.value` references in the new contract. The model must explicitly select the absence constant. [The menu compiler](../../../wireVMTools/common/policy-contract.mjs) requires a single typed target and fixed slot count. Rebuild the contract and retrain for this slot change. A later vocabulary-only update should preserve the operation, slots, candidate construction and weights. Arbitrary relations to a second object need a way to address a prior result. Defer that extension until the owner decides the anchor semantics. Do not add a second lookup operation.

## What soplang-nlu provides today

The [current value projection](../../../wireVMTools/common/wires.mjs) exposes individual strings and the joined dependents plus head of a nominal. It does not join all nouns in a clause. Below are actual rVSS training readings. The IDs are in the [matched streams](../find39/README.md). These examples were inspected and cannot be independent tests.

| Training ID | Input fragments | Pointers the model can select |
|---|---|---|
| b31-opus-4-1-0 | The rightmost node | One nominal with dependents The and rightmost, head node. The full description is present. |
| find39-940bc183509c284f-7 | the first shape on the left | The first nominal ends at shape. A relation connects it to a second nominal with head left. Select the two values separately. |
| b31-opus-4-10-0 | the third node from the left | The reader attached the relation to the verb turn. The third node and the left remain separate pointers. Following just the first nominal misses the side. |
| b31-opus-4-19-0 | the third box from the left orange | The second nominal also contains orange. The model must choose the individual left pointer. It must independently supply orange to the edit. |

This is why a single noun phrase is preferable when present, yet insufficient for all requests. The executor sees only the selected typed values. It never walks the whole message looking for an alternative if those choices fail.

## How the drawing book resolves a description

1. Preserve both the spelling and the normalized form used by the current board. Whole-label equality has to work for names with several words. Collect exact label and current colour matches on the actual board. Never take the first hit and never turn a partial name into a whole one.
2. Consult one versioned book under `sop-llm-dataset/worlds/diagram/editor`. Reuse the existing palette, shape aliases and scale entries. Add descriptions for size, coordinate sides, ordinal values and structural terms used inside node descriptions. Keep aliases in data. The table contains no commands, intent cues or profile vocabulary. An unknown or contradictory qualifier cannot be silently ignored. A shape and a colour in the same description constrain the same object.
3. Evaluate properties before rank. Order x left to right or right to left, y top to bottom or bottom to top in board coordinates. A boundary tie returns all candidates at that position. Do not break ties by object ID or creation order. An ordinal outside the available range returns missing. If the direction is underspecified and the board supplies no unambiguous order, return ambiguous. Never use incidental screen pan or zoom.
4. Keep `draw.outcome` with its call, revision, object references and existing status values `missing`, `found` and `ambiguous`. Add typed provenance describing the matched attributes and the rank basis, associated with each candidate. Preserve conflicting readings. A label that is also a colour word produces ambiguity even when both interpretations happen to point to one node. An exact label must not hide a different property match. Return candidates only. The model decides whether to ask a question, choose a handle or stop. A pending clarification must use the same board revision.
5. For an edge or group, use the same operation once the object kind and the relevant endpoint or membership arguments can be represented. Existing draw-find only returns nodes. Keep these gaps in the inventory. Do not claim support for topology, pronouns or fuzzy spelling from the initial node extension.

## Test adding vocabulary without a fit

Before training, register disjoint held-out words and whole parent families outside the four visible panels. Include colour synonyms, shape names and ordinal forms, both single and split mentions, collisions, empty matches and ties. An independent author holds the cases. Keep the existing visible cases for development. Audit **all** supervised inputs, tool replies, earlier history, board labels, values, inherited training corpora and available vocabulary. If an inherited checkpoint has unknown exposure, report new-to-this-fit only. A claim about a never-trained word requires a clean lineage. The rVSS reader is separate and its exposure must be stated.

Run identical texts on identical worlds twice with frozen weights, menu, syntax and decision inputs. In the second run add only the held-out aliases to the executor book. Keep book contents out of the pre-call features, verify identical first decisions and record the two book digests. Measure each category separately.

- Is the full value or are both needed parts available in the SOP reading?
- Did the policy call find, and pass the exact intended description before seeing any result?
- Did the book return the exact set, reason and status? Include an isolated correct-argument probe separately.
- Did the model use the right node, achieve the requested edit and stop, or request clarification on an ambiguous result?

Keep failures and paired gains and losses. A vocabulary change can help only when the model already hands over the required words. If handover fails, try a learned phrase pointer on the same utterances. Do not solve the message in the tool. Report the independent test separately from the 300 named edits and 194 colour references.

## Earlier three-operation proposal, retained for history

Proposed only. None of these changes is active. The current draw-find searches exact node names or colours. A successful outcome contains references to existing objects. A later edit must still select an object handle.

| Proposed wire | Typed input | Output |
|---|---|---|
| draw-filter | source set, property handle, typed value compatible with that property | the matching objects |
| draw-rank | source set, axis, ascending or descending, ordinal starting at one | the objects tied at that rank |
| draw-neighbors | source set, anchor object, relation handle | matching objects in the source |

All three use the same typed set result, with status empty, unique or ambiguous, ordered object references and provenance. The initial source may be all objects in the current board. An earlier query result is another source. For x and y, order by world coordinates. Equal coordinates stay tied. For layout order use the explicit ordered membership. A missing ordinal yields empty. The starting relation domain is incoming, outgoing, containing group, and group member. Each relation reads actual topology and membership.

The model chooses every query and argument from SOP syntax, then chooses the next operation, its target and STOP. Keep the existing object slot on the edit and expose the returned references until the transaction ends. No automatic selection even on a unique match. For an empty or ambiguous result the model may ask a typed clarification. The answer should resume using the pending set, anchored to the same world revision. A changed revision requires the model to repeat the query.

Measure query choice, argument correctness, exact result of the executor, target conditional on the correct result and final autonomous effect separately. Use the same worlds for the direct and query arms, with one plan per message in each arm. Include ties, empty sets and misleading selection. A remembered mention, nominal phrase targets and a learned neighbor projection are separate proposals. Await the owner's decision before implementing any new contract.
