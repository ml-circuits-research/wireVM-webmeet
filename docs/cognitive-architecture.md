# Cognitive Architecture & Component Reference

**29 December 2026** · Applies to `wireVM-webmeet` (`wt-cognitive-arch`)

The central question is what a learned policy and a tool need to know about **one part of a message**. They share a reading of that part and the information gathered for it. The model decides what to do. The selected tool resolves its arguments and reports what happened.

## 1. Four kinds of information (the four stores)

| Store | Question it answers | Exact files / APIs | What it holds & lifetime |
| --- | --- | --- | --- |
| **`knowledgeBase`** | What is known about the world? | `wireVMTools/common/knowledge-base/{index,entities,lexical,queries,grammar,util}.mjs` · `openKnowledgeBase(runtime, {domains, tokens, lazy})` | Shared facts, relations, taxonomy, biographies, geography, units, durations, comparatives, and lexicon with sources (`places-2`, `biography-0`, `general-0`, `taxonomy-0`, `basics-0`, `design-0`, `language-0`). Lazy per-domain loading via indexed SQLite `term` probes ensures cold start only loads domains relevant to the current tokens. |
| **`sessionState`** | How do things stand now? | `wireVMTools/common/state.mjs` · `sessionStateView(state)` | Current drawing (`scene`), `focus`, `pending` clarification, active estimated profile (`world.journal` resolved to latest facts), current topic, waiting question, `knowledgeFocus`, `story` (`speaker`), and pointer to any open unanswered exchange in `history`. |
| **`history`** | What happened, and in what order? | `wireVMTools/common/state.mjs` · `recordExchange(history, exchange)`, `previousLabelOf(history, objectId)` | Bounded ordered log of exchanges linking exchange ID, request reading, assistant question + offered options/objects in order, tool outcomes (including rejected/held attempts), and previous node labels before rename — **without copying `scene` per message**. |
| **`workingMemory`** | What is needed for this part of the message? | `wireVMTools/common/working-memory/{index,schema,session-retrieval,fact-retrieval,deduction,replies}.mjs` · `buildWorkingMemory(runtime, state, reading)` | Frozen, part-scoped referents, facts (with quantifiers, polarity, origin, source), sets, conclusions (with explicit premises), nothings, doubts, unresolved bounds, and session graph. Cached per `(reading, state)` via `WeakMap`. Rebuilt per message part against the latest committed `sessionState`. |

### Provenance rules

- **Keep the source of each claim.** What the visitor says (`told` / `profile`) belongs to this session. Shared `knowledgeBase` facts (`public` / `commonsense`) never overwrite what the visitor stated about their own life or drawing.
- **Corrections preserve history.** Saying *"My sister works in Oslo"* then *"Actually, she works in Bergen"* updates `sessionState` to Bergen while `history` retains both exchanges.
- **Renames preserve old names.** Renaming `"Paris"` to `"Lyon"` leaves one node `"Lyon"` in `sessionState` while `history` keeps `{id, from: 'Paris', to: 'Lyon'}` for `"Give it back its previous name"`.
- **Literal names stay literal.** Bare nouns (`"City"`, `"Village"`, `"Hotel"`), quoted text (`"Hotel"`), and names after `"called"` / `"named"` / `"titled"` / `"labelled"` are always literal labels — never expanded into `knowledgeBase` sets and never turned into `nothing-found`.

## 2. The six-step path of a message

| Step | What happens | Owner |
| --- | --- | --- |
| 1. **Reading** | Message becomes `syntactic-chunk` wires (`sourceOrder`, `chunks`, `meta`). | `syntacticChunker` in `soplang-nlu` |
| 2. **Retrieval** | Search `sessionState`, `history`, and `knowledgeBase` for relevant referents, facts, sets, and alternatives with sources. | `retrieveFromSession` + `retrieveFacts` inside `buildWorkingMemory` |
| 3. **Deduction** | Derive conclusions supported by available facts, preserving quantifiers, unit compatibility, ties, and explicit premises. | `deriveConclusions` inside `buildWorkingMemory` |
| 4. **Decision** | Choose operations, subjects, argument hints, order, and when to stop. | Selected model (`smallBrains`) |
| 5. **Execution** | Resolve chosen arguments against `workingMemory` and live `sessionState`. Apply the operation or report why it failed. | Selected tool |
| 6. **Update** | Commit actual result to `sessionState` and record request, outcome, and reply in `history`. | Session runtime (`circuit-policy.mjs` / `dialog.mjs`) |

`buildWorkingMemory` alternates **Retrieval ↔ Deduction** rounds until a fixed point is reached (bounded by `MAX_ROUNDS = 3`). If the round limit interrupts convergence, the unresolved bound is recorded on `workingMemory.unresolved`; an interrupted search never establishes that a fact is false.

**Retrieval and Deduction never select a tool or add a call.** They fill `workingMemory` before Decision.

## 3. `smallBrains` (our three specialized neural VSA policies)

In Chat, three compact learned VSA policies cooperate over the shared `workingMemory` and committed `sessionState`:

| Brain | Owns | Calls |
| --- | --- | --- |
| **`textVSA`** | Drawing requests & board edits | `tool.draw-*` (runs **first** in Chat; delegates non-drawing parts) |
| **`reasoning`** | Knowledge lookup, factual Q&A, multi-hop deduction, calculations | `tool.reason-*`, `tool.knowledge-*`, `tool.frame-lookup`, `tool.frame-confirm` |
| **`smallTalk`** | Conversation, visitor profile/facts, and narrative sketching | `tool.dialog-say`, `tool.frame-set`, `tool.profile-infer`, `tool.draw-sketch` |

### Delegation order

1. **`textVSA`** runs first for every part of a message. Drawing requests and edits to board nodes stay strictly with `textVSA`.
2. For a delegated part (nothing drawn, no protected reply), enabled dialogue modules run in order: **`reasoning`** first, then **`smallTalk`** if needed.
3. When enabled, **`ack-fallback`** speaks last under its own name (`origin: 'ack-fallback'`), strictly scoped to bare nods / abstentions / unmet explanations.
4. Every call records its exact `origin` (`textVSA`, `reasoning`, `smallTalk`, or `ack-fallback`). No module is credited for work selected by another module.

### How all three `smallBrains` and their tools consume `workingMemory`

- **Per-part scoping:** `models/common/circuit-policy.mjs` calls `buildWorkingMemory(runtime, current, input)` for **each part** against the latest committed `sessionState` (`current`). `wireVMTools/common/dialog.mjs` reads that part's cached `workingMemory` and never overwrites it with whole-message context.
- **Tools** receive the full frozen `workingMemory` object (`tx.workingMemory` / `tx.inferred` / `scope.workingMemory` / `scope.inferred`), including referents, facts, sets, pairs, `keptUnknown`, conclusions, and graph.
- **Models** may optionally receive compact closed-enum summary wires produced by `summarizeWorkingMemory(wm)` (serialized type `'inferred.summary'`, 0–6 wires, zero raw names or solution strings) when `inferredSummary === true`.

## 4. Key design invariants & guards

1. **Five compositional operations (`find`, `get`, `keep`, `rank`, `count`)** over `(kind, relation, value, polarity)` driven by `knowledgeBase` (`k.kinds.relation`, `k.words.sense`, `k.commonsense.lives`, `k.animals.animal`, `k.geo.*`, `k.biographies.person`) — zero open-class noun/verb lists or hardcoded sentence patterns.
2. **Literal-name guard (Opus §1):** Bare nouns, quoted text, and names after `"called"` / `"named"` / `"titled"` / `"labelled"` stay literal labels. Set expansion on `draw-node` is hard-capped at `<= 12` nodes unless the visitor explicitly specifies a higher limit.
3. **Explicit-negative-only filtering (Astra #1):** `isAStatus`, `hasHabitat`, and `eats` return `'no'` only on explicit negative evidence or declared disjoint categories; missing entries return `'unknown'`, leaving uncertain board nodes untouched in `keptUnknown`.
4. **Quantifier preservation (Astra #2):** Non-universal quantifiers (`some`, `most`, `many`, `few`, `several`) are preserved and excluded from universal solver rules (`"Some otters are shy. Toby is an otter."` → `unknown`, never `Yes`).
5. **Separate person relations (Astra #3):** `occupation` (`works as`), `workplace_loc` (`works in`), `residence` (`lives in`), `born_in`, and `grew_up_in` stay distinct.
6. **Compatible units & explicit ties (Astra #4):** Comparisons require matching units or physical scales, ignore negated historical quantities, report explicit ties (`verdict: 'tie'`), and rank countries by `area` (`scale=size`) vs `population` (`scale=amount`).
7. **Proper-name surname guard (Opus §4.2):** Single-token surname lookup runs only when capitalized and not preceded by an article/determiner (`"The baker"` never matches Chet Baker).
8. **Sound negation (Opus §4.1):** Disjointness-based capability negation fires only when the property is explicitly marked `exclusive` to the other kind in data (`"Can a dog swim?"` never returns an unsound `No` from fish swimming).
9. **Decoupled dialogue (cognitive architecture §4):** Shared `groundedReply`, `lookupInferredKnowledge`, and `lookupInferredFrame` live in `wireVMTools/common/working-memory/replies.mjs`, so `wireVMTools/common/dialog.mjs` has **zero imports from `wireVMTools/diagram/`**. Graphic board properties (`shape`, `colour`, `background`, `size`, `style`) are filtered out of `kb.other`.
10. **Unified speaker node (Opus §4.4):** `party.user` unifies with `story.speaker` (`"Me"`); no lone `"user"` node is drawn when nothing was told; edge labels render in human words (`"works in"`, `"7 days"`).

## 5. Evaluation & attribution rules

- **`groundedContext` (`workingMemory` ON vs OFF):** Measures what preparing `workingMemory` adds to tools. Never credited to a model.
- **`inferredSummary` (ON vs OFF):** Measures separately whether giving the model compact `'inferred.summary'` wires changes its tool selection.
- **Module parity:** `tools/reasoning/eval-coherence.mjs` supports `--ack-fallback` so full-page evaluation uses the exact same module stack as the browser page while still measuring extensions-off separately.
- **Identical-board gate:** On every literal drawing case without knowledge requests, the board with `workingMemory` ON must be identical to `workingMemory` OFF.
- **Migration compatibility:** On this pass, the serialized wire type `'inferred.summary'` and host options `groundedContext` / `inferredSummary` remain unchanged, and thin re-export wrappers remain in `wireVMTools/common/grounded-context/`.
