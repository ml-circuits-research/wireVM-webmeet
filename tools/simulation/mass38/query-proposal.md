# Typed drawing queries for owner review

Proposed only. None of these changes is active. The current draw-find searches exact node names or colours. A successful outcome contains references to existing objects. A later edit must still select an object handle.

| Proposed wire | Typed input | Output |
|---|---|---|
| draw-filter | source set, property handle, typed value compatible with that property | the matching objects |
| draw-rank | source set, axis, ascending or descending, ordinal starting at one | the objects tied at that rank |
| draw-neighbors | source set, anchor object, relation handle | matching objects in the source |

All three use the same typed set result, with status empty, unique or ambiguous, ordered object references and provenance. The initial source may be all objects in the current board. An earlier query result is another source. For x and y, order by world coordinates. Equal coordinates stay tied. For layout order use the explicit ordered membership. A missing ordinal yields empty. The starting relation domain is incoming, outgoing, containing group, and group member. Each relation reads actual topology and membership.

The model chooses every query and argument from SOP syntax, then chooses the next operation, its target and STOP. Keep the existing object slot on the edit and expose the returned references until the transaction ends. No automatic selection even on a unique match. For an empty or ambiguous result the model may ask a typed clarification. The answer should resume using the pending set, anchored to the same world revision. A changed revision requires the model to repeat the query.

Measure query choice, argument correctness, exact result of the executor, target conditional on the correct result and final autonomous effect separately. Use the same worlds for the direct and query arms, with one plan per message in each arm. Include ties, empty sets and misleading selection. A remembered mention, nominal phrase targets and a learned neighbor projection are separate proposals. Await the owner's decision before implementing any new contract.
