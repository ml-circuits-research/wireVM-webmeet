# Additive proposals for review

These proposals do not change the deployed menu, training labels or scoring. The selected model still chooses every action and argument. The browser receives its syntax from soplang-nlu. No tool gets a visitor message.

## V1. Keep a usable part of a nominal

In the visible request about Town Gate the reader keeps the ordered components of one nominal as “the”, “Town”, “Gate”, “node”. The current value projection offers the components and the whole group. The exact two-word label is unavailable. The issue is present after tokenization.

Offer a vm.value for each contiguous subsequence inside the ordered nominal slots. Preserve the original values. Store source wire and start and end slots as provenance. Do not combine different sentences or depend on board labels. This offers alternatives to every tool, including rename, knowledge-find and draw-find. The model can still choose a shorter, longer or unrelated argument. No automatic longest-match rule.

The [offline audit](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/mass38/strict54/spans55.json) used stored readings and case-insensitive comparisons. Available full names across all requested targets go from 286 to 300 of 300 visible short edits. It adds 379 distinct choices to 3,852 existing choices summed per request, with at most seven added on one request. For the 144 transfer requests exact target names are present in 141 before and 144 after. A successful description need not be a name. For the 215 single knowledge questions there are 156 extra choices. No knowledge answer or board was predicted by this audit.

Long nominals can produce quadratically many candidates. Count this on whole training conversations before fitting. An alternative representation would keep one typed occurrence with boundaries on its parent wire. That would require the model to learn two boundary pointers. The simpler first comparison uses ordinary values with original provenance. Use the same live world, reader, split, parent, order, update count and tool revisions in both arms. Report available, selected and correct final effect separately. Check false matches on a short label with a longer sibling sharing its beginning or end. Keep the drawing and knowledge controls and the profile regressions.

## D7. Select a path, then let the model choose what to do with it

A request such as “Make the arrows along the shortest route from Intake to Billing blue, but leave the boxes alone” refers to a relationship that might involve many objects. The endpoints can be named without naming intermediate edges. A direct-neighbour selector alone has no operation for the entire route.

Add one read-only tool.draw-path with from and to bound to previously found nodes, and kind set to a typed node or edge choice. Start with shortest directed paths by edge count. Its draw.path result records the revision, endpoints and found, missing or ambiguous status. Emit a draw.selection only for a unique path, preserving order. Never guess a route in a tie. A broken link or a tie can lead to a model-selected clarification. A changed board invalidates the selection. No edit, formatting or dialogue is implicit in the path tool.

For the example the policy must choose two draw-find calls, draw-path for edges, and a separate draw-many-set for colour. The existing bulk extension has draw-near, draw-filter, draw-except, draw-chain and draw-many-set. They are absent from the fitted relabel54 menu. Enable and train the typed selection consumers explicitly before evaluating the path proposal. Reuse the existing tools. Leave any free-text list interpretation out. The path operation adds a relation over the graph, without creating another name lookup or a separate tool for each edit.

Generate training plans before wording. Vary node names, drawing order, positions, route length, reverse edges, unrelated branches, cycles, duplicate shortest paths and missing connections. Compare node versus edge selection on the same graph. Have an authorized writer phrase the requests, replay the plans on the real executor and keep families in one split. Score exact selection, exact resulting board, extra mutations, clarification and successful follow-up separately. Hold out graph families independent of the wording. There is no estimate of the resulting accuracy yet.
