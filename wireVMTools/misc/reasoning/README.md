# Neuro-Symbolic Reasoning Engine (`wireVMTools/misc/reasoning/`)

The `reasoning` engine executes **typed**, **read-only**, and **policy-selected** inference inside WebMeet's dialogue pipeline (`runtime.dialog = [reasoning, smallTalk]`, `origin: 'reasoning'`).

## 1. Neural-Symbolic Separation (`AGENTS.md`)

| Layer | Responsibility | Never Does |
| --- | --- | --- |
| **4 MB VSA Policy (`reasoning.zip`)** | Selects which typed tools to call (`tool.reason-*`, `tool.knowledge-find/get`, `tool.frame-lookup/confirm`, assistant `tool.frame-set`), their closed-catalog relations/modalities/weights/ops, their `vm.value` operand pointers (including callable conversational register wires `register.kf.term`, `register.reason.subject`), their order, and when to stop. | Never runs handwritten keyword routing, answer tables, or a second parser. |
| **Symbolic Solver & Tools (`wireVMTools/misc/reasoning/`)** | Executes exact deduction, specificity overrides, belief/temporal/deontic/probabilistic checks, arithmetic/time calculation (`tool.reason-calc`), and concise explanations (`explain.mjs`) strictly on the model's typed arguments and state. | Never selects intent, invents a missing tool call, or edits user diagram nodes. |

## 2. Three-Tier Grounding Hierarchy

Every `tool.reason-query(op, rel, subject, object)` merges facts across three strictly ordered authority tiers (`solver.mjs`):

1. **Tier 3 — Session & Visitor Journal (`session`, highest):** Explicit premises asserted in the current dialogue (`tool.reason-assert`, `Suppose ...`) plus active positive facts from `world.journal` (e.g., `user.city`, `user.work`, `user.hobby`, `user.name`, `assistant.name`).
2. **Tier 2 — Verified VM Knowledge (`knowledge`):** Read-only structured facts retrieved from `wireVMTools/knowledge/` (`places`, `general`, `basics` — e.g., `capital`, `country`, `population`, `legs`, `habitat`, `eats`, `sound`, `baby`).
3. **Tier 1 — Grounded Commonsense Graph (`commonsense`, `42,540` triples):** Sourced, offline-compiled triples (`commonsense-core`, `pubchem-elements`, `wordnet-3.1`, `conceptnet-5.7`, `sop-commons`) shipped in `models/textVSA/weights/commonsense.json.gz`.

## 3. Question-Focused Reasoning Properties

- **Bounded BFS relevance filtering:** Expands strictly from the queried `subject` and `object`, ignoring unrelated world facts and distractor premises.
- **Specificity override by distance:** Closer, higher-tier evidence overrides generic defaults (e.g., *mercury is liquid* overrides *metals are solid*; *penguins cannot fly* overrides *birds can fly*; session *Suppose...* overrides both).
- ***Modus Tollens* & mutual exclusion:** Propagates disjointness (`animal` vs. `plant`, so *terrier cannot photosynthesize*) and missing prerequisites (`fly` requires `wings`).
- **Temporal fluents & agent belief scopes:** Tracks location/state persistence and visibility-gated beliefs (`sees`/`told`, Sally-Anne false-belief separation).
- **Typed calculation (`calc.mjs`):** `tool.reason-calc` computes exact `add`, `sub`, `mul`, `div` (division-by-zero guarded), `compare`, and `time_diff` (clock times & durations) on model-selected `vm.value` operands.
- **Live step-by-step feedback (`models/textVSA/smalltalk.mjs`):** Feeds real outcome/verdict wires (`known`/`unknown`, `added`/`duplicate`, `yes`/`no`/`unknown`/`contradiction`/`conflict`, `knowledge.batch` `total=0`) into the encoder before predicting the next step.

## 4. Epistemic Honesty

- When an entity or relation cannot be derived from **any** of the three tiers, the solver returns **`unknown`** and `explain.mjs` replies concisely: **`"I don’t know."`**
- When `tool.knowledge-find` returns `total = 0` with zero matching records, the host replies: **`"I don’t know — I have nothing on record about “{term}”."`**
- Direct contradictions report **`"That contradicts what you said earlier: ..."`**; known answers give a single concise natural sentence stating briefly why.
- `rout.proof_graph` is strictly disabled unless `mentionsBoardNode === 'no' && sceneEmpty === true`, protecting user diagrams.

## Files

- `commonsense.mjs` — Indexed loader for `commonsense.json.gz` (plus `setDefaultCommonsense` / `emptyCommonsense`).
- `solver.mjs` — 3-tier fact store, bounded inference, specificity override, temporal/epistemic/deontic/probabilistic checks.
- `calc.mjs` — Typed `tool.reason-calc` (`add`, `sub`, `mul`, `div`, `compare`, `time_diff`).
- `explain.mjs` — Concise, intelligible explanations and strict `proof_graph` gating.
- `index.mjs` — Barrel exports.
