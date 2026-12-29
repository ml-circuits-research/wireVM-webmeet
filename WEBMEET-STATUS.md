# WebMeet Frozen Baseline Status (`WebMeet 6.15.194` — 29 December 2026)

This document records the **frozen, verified baseline of `wireVM-webmeet` (`WebMeet 6.15.194`)** as active research pivots to the standalone single-brain dialogue and reasoning experiment **`vsaLLM`** ([`vsaLLM-proposal.md`](../vsaLLM-proposal.md)). All repositories (`wireVM-webmeet`, `sop-llm-dataset`, `nlu-demo`, `soplang-nlu`), active weights, measured tables, honest regressions, and queued training assets are preserved cleanly so WebMeet stays reproducible and live while `vsaLLM` develops independently.

---

## 1. Current Frozen Baseline (`WebMeet 6.15.194`, 29 December 2026)

### 1.1 Cognitive Architecture & Six-Step Execution Loop

Every message part in `textVSA` Chat executes the six-step **Cognitive Architecture** (`AGENTS.md`, 29 Dec 2026):

1. **Reading (`syntacticChunker`):** segments the visitor message into independent parts and emits `syntactic-chunk` wires (zero raw-text regex routing downstream; zero `rVSS` / `brainVSS` download in `textVSA` Chat).
2. **Retrieval (`retrieveFromSession` + `retrieveFacts`):** gathers referents, quantities, units, named third-party people/possessions/events, prior labels/deletions, and sourced public records from:
   - **`sessionState`** (live drawing, current visitor account with corrections applied, current focus, awaiting question),
   - **`history`** (ordered sequence of exchanges up to 48 kept with monotonic `exchangeSeq`, actual replies, offered options, tool outcomes including refusals, and prior values before renames/deletions), and
   - **`knowledgeBase`** (lazy semantic APIs over sourced public shards, commonsense triple graph, taxonomy, units, and closed-class grammar).
3. **Deduction (`deriveConclusions`, alternating with Retrieval to fixed point):** derives evidence-backed conclusions with explicit premises, unit conversions across compatible scales (`basics-0`), taxonomic set filters, and explicit doubts / `nothing-found` items inside per-part **`workingMemory`**. Never selects a tool or action.
4. **Decision / Inference (`smallBrains`):** three specialized learned VSA policies sharing one 30,522-piece DistilBERT word table (`said` SHA-256 `d97c1cc87148…`):
   - **`textVSA`** (drawing `smallBrain`, runs first on every part with compact `summarizeWorkingMemory` wires `inf.sum.graph` / `inf.sum.turn` when `inferredSummary: true` and `groundedContext !== false`; owns all diagram operations and delegates non-drawing parts),
   - **`reasoning`** (reasoning `smallBrain`, runs on delegated parts to select `tool.reason-*`, `tool.knowledge-*`, and `tool.frame-*` calls),
   - **`smallTalk`** (dialogue `smallBrain`, runs on remaining delegated parts for social replies, visitor facts, profile updates, and optional story sketches; `ack-fallback` speaks last under its own origin when all policies pass).
5. **Execution:** the policy-selected tool resolves and validates parameters against full sourced `workingMemory` and committed `sessionState` within Review 79 boundaries (preserving original hints, resolution provenance, and refusal guards; never inventing unrequested operations).
6. **Update:** commits the updated `sessionState` and appends the exchange record to `history`, closing or cancelling only the matching open question kind (`diagram`, `memory`, `interview`, `talk`).

Per `AGENTS.md`, `workingMemory` preparation is **ON** by default in `textVSA` Chat (`limits?.groundedContext !== false`) and **OFF** in Compare Models (`groundedContext: false`). All evaluations report `workingMemory` **OFF vs ON** side by side, and `workingMemory` gains are never credited to a `smallBrain`.

### 1.2 Active Released Archives & Provenance Hashes (`WebMeet 6.15.194`)

| Component / `smallBrain` | Tracked Path | Bytes | SHA-256 | Notes |
| --- | --- | ---: | --- | --- |
| **`textVSA`** (drawing `smallBrain` + shared lexical table) | `models/textVSA/weights/starts162.zip` | `10,035,604` | `91d91d95399bd1f04995a79f1e87539f405b60bc20c2946b6540c19c9c84b615` | **PROMOTED (`textvsa-v52-soup-p50-pass2`)**: 50/50 weight soup of `v50-soup-p50` + `v52-pass2`; `inferredSummary: true`, `quoteParity: 1`, `shown.words = 11,594`, menu `81581fa9…`, `said` `d97c1cc87148…` |
| **`reasoning`** (reasoning & `knowledgeBase` `smallBrain`) | `models/textVSA/weights/reasoning.zip` | `4,228,830` | `7459bcfca93b58bea74fdcad92bbd5c148c8d56b7c82cfef6a4a9957ffc2c2d3` | `reason-s16-soup678` (uniform soup of passes 6, 7, 8; `smalltalk-v10` menu `15840971…`, `shared: true` on `said` `d97c1cc87148…`, `legacyFindOutcome: true` auto-gated) |
| **`smallTalk`** (dialogue & story-sketch `smallBrain`) | `models/textVSA/weights/smalltalk.zip` | `4,204,025` | `ae3ef9dbfd8218aeb1944afa6dfe84616886b3b583c0a7798a05785c5da30ff7` | `smalltalk-p189-pass8` (menu `78eb0c31…`, `shared: true` on `said` `d97c1cc87148…`) |
| **`syntacticChunker`** (**Step 1 Reading**) | `models/textVSA/weights/chunker-i8.sc.gz` | `9,108,662` | `cd2d8b473b8488cc2bf675a1673be5f37fc82f92ca3d7edfc22f5471896ff2cf` | Pinned to `soplang-nlu` `b7f2f6e9fdd2ab8bf94da8ec60aad025d4a1e4c0` |
| **`commonsense`** (`knowledgeBase` triple graph) | `models/textVSA/weights/commonsense.json.gz` | `417,839` | `d8e69ea03d674131d9e4b7a45b41b2f47467c3adf6cbfdb5cfb4959639c64026` | Taxonomic & everyday relations for Retrieval/Deduction & `reason-kb` |
| **`wireVSS`** (standalone comparison baseline) | `models/review/candidate.zip` | `4,468,782` | `596a89a0a11468824915410b1b29bd84b4a35633be88fd56728f1d6d024d9643` | Standalone `starts162` baseline (execution `20`, menu `81581fa9…`) |
| **`toolVSS`** (standalone comparison baseline) | `models/toolVSS/weights/starts162.zip` | `4,218,179` | `bab9d03d9ab6b1360772a9318b685aa159adcde603eba039e1ef1a54251f4e9e` | Standalone `starts162` baseline |
| **`toolLLM`** (FunctionGemma 270M comparison baseline) | `runs/compare/gemma-v40` (staged to `build/gemma`) | — | `6c3f2c22b4ce…` | Standalone 270M comparison baseline |

**Pinned sibling commits:** `sop-llm-dataset` `a23e9fd5b6c93ddd78944624a3cce6bebdc4ce69`, `soplang-nlu` `b7f2f6e9fdd2ab8bf94da8ec60aad025d4a1e4c0`, `symbolic-spell` `f2c2304`.  
**Verification gates on merged `main`:** `npm run audit` **`9/9` pass**, `npm test` **`656/656` pass (`0` failures)**, `scripts/catalog.mjs --check` **`95` tools in `4` modules**.

### 1.3 Candidate Checkpoint Comparison (`textvsa-v52` Evaluation Matrix)

`textvsa-v52` was trained for 2 passes (`26,168` steps, `lr=8e-5`, `seed=731`, `inferredSummary: true`, `quoteParity: 1`) continuing from `v50-soup-p50` across all 36 de-noised `v52-draw` pack directories (`drawing-topology-v52` Slices 1–6, `step3-grounded-v51` Slices A–G, `d50`, `p189`, `v48`, `d186`, `v46`, `v42`). All candidates were evaluated both with `workingMemory` summary wires **OFF** (`chunker-hooks-ungrounded.mjs`) and **ON** (`chunker-hooks.mjs`), paired with `reason-s16-soup678` (`7459bcfca93b…`):

| Benchmark / Metric | `v50-base` (`6.14.193`, OFF / ON*) | `v52-pass2` (standalone, OFF / ON) | `v52-soup-p33-p12` (`0.33·v50 + 0.67·p12`, OFF / ON) | `v52-soup-p50-p1` (`0.50·v50 + 0.50·p1`, OFF / ON) | **`v52-soup-p50-p2` (PROMOTED, OFF / ON)** |
| --- | ---: | ---: | ---: | ---: | ---: |
| **SHA-256 prefix** | `aae3c58968ae…` | `4c06d5d2abe0…` | `894c5e3d1d8e…` | `4e7ae20043ac…` | **`91d91d95399b…`** |
| `compare3` **Whole drawings** (`1,049`) | `825 (78.6%)` / `822 (78.4%)` | `822 (78.4%)` / `822 (78.4%)` | `839 (80.0%)` / `826 (78.7%)` | `833 (79.4%)` / `820 (78.2%)` | **`830 (79.1%)` / `817 (77.9%)`** |
| `compare3` **Edits** (`300`) | `279 (93.0%)` / `279 (93.0%)` | `289 (96.3%)` / `291 (97.0%)` | `288 (96.0%)` / `289 (96.3%)` | `287 (95.7%)` / `287 (95.7%)` | **`287 (95.7%)` / `287 (95.7%)`** |
| `compare3` **Rare operations** (`325`) | `280 (86.2%)` / `281 (86.5%)` | `279 (85.8%)` / `277 (85.2%)` | `281 (86.5%)` / `281 (86.5%)` | `279 (85.8%)` / `279 (85.8%)` | **`279 (85.8%)` / `278 (85.5%)`** |
| `compare3` **Ordinary beside rare** (`116`) | `109 (94.0%)` / `110 (94.8%)` | `107 (92.2%)` / `107 (92.2%)` | `109 (94.0%)` / `108 (93.1%)` | `110 (94.8%)` / `109 (94.0%)` | **`109 (94.0%)` / `108 (93.1%)`** |
| `compare3` **Kept-out (arrow ends)** (`272`) | `219 (80.5%)` / `204 (75.0%)` | `205 (75.4%)` / `192 (70.6%)` | `214 (78.7%)` / `199 (73.2%)` | `212 (77.9%)` / `196 (72.1%)` | **`217 (79.8%)` / `196 (72.1%)`** |
| `compare3` **Impossible requests** (`40`) | `35 (87.5%)` / `35 (87.5%)` | `33 (82.5%)` / `33 (82.5%)` | `34 (85.0%)` / `34 (85.0%)` | `34 (85.0%)` / `34 (85.0%)` | **`33 (82.5%)` / `34 (85.0%)`** |
| `compare3` **Negations** (`89`) | `80 (89.9%)` / `79 (88.8%)` | `78 (87.6%)` / `77 (86.5%)` | `80 (89.9%)` / `78 (87.6%)` | `80 (89.9%)` / `78 (87.6%)` | **`80 (89.9%)` / `78 (87.6%)`** |
| `compare3` **Heldout-wordings** (`261`) | `191 (73.2%)` / `189 (72.4%)` | `187 (71.6%)` / `184 (70.5%)` | `190 (72.8%)` / `185 (70.9%)` | `186 (71.3%)` / `179 (68.6%)` | **`191 (73.2%)` / `182 (69.7%)`** |
| `probes` **Remark / Request** (`80` / `80`) | `64/80` / `73/80` | `64/80` / `73/80` | — | `63/80` / `74/80` | **`64/80 (80.0%)` / `74/80 (92.5%)`** |
| `probes` **Exception del (`16`) / Place (`45`)** | `14 (0 lost)` / `43/45` | `14 (0 lost)` / `42/45` | — | `14 (0 lost)` / `42/45` | **`14/16 (0 lost)` / `43/45 (95.6%)`** |
| `kept` **Round 17 (`457`) / Pre-R14 (`1,918`)** | `337` / `1729` | `341 (0 dest)` / `1729 (1709 ex)` | — | `339 (2 dest)` / `1723 (1708 ex)` | **`335 (2 dest)` / `1726 (1710 ex)`** |
| `kept` **Questions of fact (`202` no-board)** | `0` changed | `3` changed | — | `0` changed | **`0` changed (`6` ref, `196` pass)** |
| `probe-drawing-v50` **Same-again (`16`) / Large (`12`)** | `15/16` / `6/12` | `16/16` / `5/12` | `16/16` / `5/12` | `15/16` / `6/12` | **`15/16` / `6/12`** |
| `coherence-308` (`full-page`, pre-merge `47ff9ce`) | `183` / `186 (60.4%)` | `187` / `188 (61.0%)` | `182` / `187 (60.7%)` | `182` / `192 (62.3%)` | **`185 (60.1%)` / `194 (63.0%)`** |
| `coherence-wide-600` (`full-page`, pre-merge `47ff9ce`) | `426` / `429 (71.5%)` | `418` / `420 (70.0%)` | `428` / `445 (74.2%)` | `428` / `447 (74.5%)` | **`429 (71.5%)` / `447 (74.5%)`** |

*\*Why `v52-soup-p50-pass2` was selected:* compared against `pass2-standalone` (which over-triggers drawing on `coherence-wide-600` ON, dropping `447 → 420/600` and mutating `3` of `202` pure fact questions) and `soup-p50-pass1`, `v52-soup-p50-pass2` delivers the **highest full-page `coherence-308` ON (`194/308` pre-merge, `196/308 = 63.6%` merged) and `coherence-wide-600` ON (`447/600` pre-merge, `448/600 = 74.7%` merged)**, **`95.7%` on `edits` (`>95%` target crossed)**, the **highest `kept-out` (`217/272 = 79.8%`) and `heldout-wordings` (`191/261 = 73.2%`)** among all `v52` soups, **`43/45 (95.6%)` told-by-place**, and **`0` unwanted board changes** on the `202` pure fact questions. (`v52-soup-p33-pass12` `894c5e3d…` and `v52-soup-p50-pass1` `4e7ae200…` are retained on disk in `runs/v54/bundled/` for reference.)

### 1.4 Merged `WebMeet 6.15.194` Benchmarks: With vs Without `workingMemory`

Measured on the merged `WebMeet 6.15.194` codebase (all three Review #11 branches `rev11-exec` + `rev11-wm` + `rev11-data` + promoted `starts162.zip` `91d91d95…` + `reasoning.zip` `7459bcfc…` + `smalltalk.zip` `ae3ef9db…`):

| Suite & Exact Mode | Metric | `6.13.192` OFF / ON (`v50` + `s13`) | `6.14.193` OFF / ON (`v50` + `s16`) | **`6.15.194` OFF (`v52` + `s16`)** | **`6.15.194` ON (`v52` + `s16`)** |
| --- | --- | ---: | ---: | ---: | ---: |
| `measure-10x-wordings.mjs` (`100` dev cases) | `WM` (`78`) · Safe (`30`) · Reply (`100`) · Board (`36`) · **Strict Page (`100`)** | `0/78` · `30` · `33` · `17` · **`27`** / `73/78` · `30` · `79` · `25` · **`78`** | `0/78` · `30` · `31` · `17` · **`25`** / `73/78` · `30` · `80` · `25` · **`79`** | `0/78 (0%)` · `30/30 (100%)` · `30/100` · `17/36` · **`25/100 (25%)`** | `73/78 (94%)` · `30/30 (100%)` · **`83/100 (83%)`** · `25/36 (69%)` · **`82/100 (82%)`** |
| `measure-10x-wordings.mjs` **Honest Split (Astra #11 §2)** | **All Seen (`20` = `2` ex + `18` tpl)** vs **Strictly UNSEEN (`80`)** | — | — | Seen: **`8/20 (40%)`** (`0/2` ex, `8/18` tpl) · **Unseen: `17/80 (21%)`** | Seen: **`15/20 (75%)`** (`1/2` ex, `14/18` tpl) · **Unseen: `67/80 (84%)`** |
| `coherence-308` (`--mode full-page --ack-fallback`) | Right / wrong (`B` · `D` · `F` · `G`) | `174 (56.5%)` / `28` · `178 (57.8%)` / `28` | `183 (59.4%)` / `21` · `186 (60.4%)` / `21` | **`185/308 (60.1%)` / `22`** (`28/44` · `56/58` · `10/38` · `21/32`) | **`196/308 (63.6%)` / `27`** (`30/44` · **`56/58 = 96.6%`** · `17/38` · `23/32`) |
| `coherence-308` **Final-turn board mutations** | `proposed` / `refusedNoMutation` / **`effective` (`objects`, `bars`)** | — | — / `2` effective ON | `2` / `0` / **`2` (`2` obj, `0` bars)** | **`1` / `0` / `1` (`1` obj, `0` bars = `0.32%`)** (`dlg-C-unk-105`) |
| `coherence-wide-600` (`--mode full-page --ack-fallback`) | Right / wrong (`A` · `B` · `C` · `E` · `F`) | `410 (68.3%)` / `34` · `413 (68.8%)` / `32` | `426 (71.0%)` / `31` · `429 (71.5%)` / `29` | **`429/600 (71.5%)` / `25`** (`78` · `46` · `29, w=0` · `75` · `41`) | **`448/600 (74.7%)` / `25`** (`78` · `49` · **`30, w=0`** · **`75/80 = 93.8%`** · **`56/70 = 80.0%, w=0`**) |
| `coherence-wide-600` **Final-turn board mutations** | `proposed` / `refusedNoMutation` / **`effective` (`objects`, `bars`)** | — | — / `12` effective ON | `11` / `0` / **`11` (`0` obj, `11` bars)** | **`10` / `0` / `10` (`0` obj, `10` bars)** (`dlw-C-unk-213..267`) |
| `compare3` (`starts162.zip` `v52-soup-p50-pass2`) | Whole (`1,049`) · **Edits (`300`)** · Rare (`325`) · Ends (`272`) · Neg (`89`) | `825` · `279 (93.0%)` · `280` · `219` · `80` (OFF) | `825` · `279 (93.0%)` · `280` · `219` · `80` (OFF) | **`830 (79.1%)` · `287 (95.7%)` · `279 (85.8%)` · `217 (79.8%)` · `80 (89.9%)`** | **`817 (77.9%)` · `287 (95.7%)` · `278 (85.5%)` · `196 (72.1%)` · `78 (87.6%)`** |

---

## 2. What Improved & What Got Worse (Honest Provenance)

### 2.1 What Improved Across Review #10 & Review #11 (`6.13.192` → `6.15.194`)

- **Full-page dialogue & reasoning coherence jumped `+5.8 pp` (`+18` on `coherence-308`: `178 → 196/308 = 63.6%`; `+35` on `coherence-wide-600`: `413 → 448/600 = 74.7%`):**
  - Promoting `textvsa-v52-soup-p50-pass2` (`inferredSummary: true`) alongside `reason-s16-soup678` stops `textVSA` from intercepting arithmetic/time/comparison questions (`F_calc_time_compare` full-page rises `28/70 → 40/70 → 56/70 = 80.0%` with `wrong = 0`, matching delegated `reasoning`!), lifts `B_followon_register` to `30/44 (68.2%)` on `coherence-308` and `49/90 (54.4%)` on `coherence-wide-600`, holds `D_deductive_chains` at `56/58 (96.6%, wrong = 0)` (`50/50 = 100%` across steps 1–5), and cuts `c-holdout` casual-turn hijacks by 44% (`77 → 43/1,084 = 3.97%`).
- **Diagram `edits` crossed the `95%` quality target (`279/300 = 93.0% → 287/300 = 95.7%` in both `wmoff` and `wmon`), and `whole drawings` rose `825 → 830/1,049 (79.1%)` `wmoff`:**
  - Multi-node bare-conjunction deletions (`"Delete Heron and Bridge."`, `"Remove Reed, Heron and Bridge."`), repeated multi-word capitalized names (`"Add Small Island and Great Island"`), and speaker-alias edits (`"Make Ana teal."` → `"Me"`, `4/4` in Chromium) work reliably.
- **Step 5 Execution clearing & destructive-fallback safety (Opus #11 §2, Astra #11 §4):**
  - Pronominal whole-drawing clears (`"Please clear it."`, `"Can you clear that?"`, `"Clear this, please."`, `"Wipe it."`) and explicit `"Clean the board."` clear the board cleanly, while conversational `"I will clear it with my boss"`, `"Clear this up for me please"`, and `"Is that clear?"` leave the board untouched, and a pronoun after a single-node focus turn (`"Colour Bank red."` → `"Wipe it."`) asks for clarification.
  - Restricted/partial targets (`"Clear the arrows."`, `"Reset the layout."`, `"Clear the colours."`) are refused by `draw-clear` / `draw-reset` instead of wiping all nodes and bars.
  - After a refused `clear`, destructive `delete`/`remove`/`undo`/`redo`/`reset` calls in the same part are blocked (`clearedRefused`), eliminating the `"Please clear it."` → refuses clear, then deletes `"Office"` bug.
- **Step 2 Retrieval & Step 5 Execution for named third-party people, possessions & events (Opus #11 §4.1):**
  - `session-retrieval.mjs`, `replies.mjs`, and `dialog.mjs` surface facts stored in `workingMemory` / `sessionState` about named third-party people, roles, possessions, and scheduled events (`"My aunt Greta is a nurse."` → `"What is Greta's job?"` → `"Greta works as nurse."`; `"The dentist is on Thursday."` / `"The party is on Saturday at Rita's place."` answered directly instead of `"nothing on record"`), plus legacy `rVSS` copular `"My name is Alex."` and appositive role nominal lookup.
- **Step 3 Deduction & `tool.reason-calc` unit conversions via `knowledgeBase` (Opus #11 §4.2):**
  - Direct and multi-entity comparisons convert compatible units through `basics-0` (`"Is 3 km longer than 2500 m?"` → `"Yes — 3 km (3000 m) is more than 2500 m."`, never `"3 is less than 2500"`), and explicitly reject incompatible dimensions (`km` vs `kg`).
- **Explanatory Coverage Guard on `tool.knowledge-get` (Astra #11 §7):**
  - `isGroundedKnowledgeGetSubject` verifies that the queried subject is grounded in the question's main target (not buried inside an oblique modifier like `"under the vole's/quail's perch"`) or active anaphoric/elliptical `knowledgeFocus`. On `coherence-wide-600` `C_unanswerable`, **all `5/5` false-subject wrong answers (`"A perch has 0 legs."`) are eliminated (`wrong: 5 → 0`)** while valid follow-up ellipsis (`"And of Greece?"` → Athens) and pronoun anaphora (`"What is its population?"`) remain 100% intact.
- **Real `tool.knowledge-find` intermediate step outcomes & `history` open-question lifecycle (Astra #11 §6, §8):**
  - `computeTalkStepOutcome` probes active `knowledgeBase` / `workingMemory` to emit `{status: 'found', total}`, `{status: 'empty', total: 0}`, or `{status: 'unavailable'}` (default in `pack-talk.mjs` for `reason-s17`, gated via `legacyFindOutcome: true` for `reason-s16` compatibility).
  - `withExchangeHistory` closes or cancels only the open question matching the resolved tool domain (`diagram`, `memory`, `interview`, `talk`), so an unrelated trivia question no longer prematurely closes an open diagram clarification.
- **Search vs selection separation & versioned per-part drawing encoder preserving `history` (Astra #11 §2, §3):**
  - `tool.draw-select` reports when multiple objects matched (`"Matched “goat”, “camel”; only one object can be selected at a time..."`), `tool.draw-inspect` describes all matched objects, `gen-step3-v51.mjs` separates multi-object inspection from single-object selection, and `tools/simulation/starts162/encode-drawing-parts.mjs` commits the canonical per-part encoder preserving real `session.history` (renames, deletions, open questions) across turns.

### 2.2 What Got Worse or Remains Below 95% (Transparent Disclosure)

1. **`reason-s16` temporal moved-object drop (`probe-review6` `movement`: `16/20 → 10/20`; Opus #11 §3 fresh stories: `10/10 → 2/10`; `coherence-308` `E_property_contrast`: `7/32 → 2/32`; `eval-s3` `heldout`: `289 → 272/316` delegated):**
   - **Exact mechanistic root cause (uncovered during `7153337b` audit):** in addition to corpus mix shift (public `knowledgeBase` lookup turns doubled from `9%` to `20.06%` in `reason-s16`, with 450× repeated `"Now share its capital city."` / `"Now check its population size."` follow-ups while moved-object stories stayed at `600`), `pack-talk.mjs --per-sentence` splits every multi-sentence `reason-*` turn into single-sentence sub-turns and executes `continue` (`pack-talk.mjs:611`), leaving **zero whole-turn multi-sentence `reason-*` examples** in training while keeping `knowledge-find` turns whole-turn. At inference time, `smalltalk.mjs:1327–1352` runs whole-turn `predictReading` **before** the `sentenceReadings` loop (`line 1383`) and short-circuits immediately on `if (kbCalls.length) return ...` (e.g., answering `"Eva moves the bike to the yard… Where is the bike?"` via `knowledge-find("Yard")` → `"I know Yard, but I don't have that detail"`).
2. **`compare3` `kept-out messages` (unnamed arrow ends) `workingMemory` summary-wire sensitivity (`217/272 = 79.8%` `wmoff` vs `196/272 = 72.1%` `wmon`):**
   - Injecting `inf.sum.graph` / `inf.sum.turn` summary wires shifts borderline unnamed-endpoint arrow predictions in `textVSA` by `-21` cases (`-7.7 pp`). Furthermore, `tools/simulation/load.mjs:49–51` auto-enables `active.host.groundedContext = true` inside model-only `compare3` whenever `manifest.said.inferredSummary === true`; even on untouched `v50` weights (`measure-v50-base-wmon.txt`), turning `groundedContext` ON inside `compare3` shifts `kept-out messages` by `-15` (`219 → 204/272 = 75.0%`). Reporting both `wmoff` (Compare Models path) and `wmon` (Chat path) keeps this completely transparent.
3. **`C_unanswerable` evaluator wording gap (`30/60 = 50.0%`, `wrong = 0` on `coherence-wide-600`) & 10 remaining `draw-bar` mutations on date-weather prompts:**
   - While all 5 false-subject wrong answers on `coherence-wide-600` `C_unanswerable` are now eliminated (`wrong: 5 → 0`), 10 justified abstentions emit `"I'm not sure — I don't have enough information to answer that."` / `"I don't know — I don't have enough information to answer that."`, whereas the frozen evaluator regex `UNK_RE` in `nlu-demo/benchmarks/webmeet/cases/dialogue/evaluate.mjs:24–26` matches `"not enough information"` without `"don't have"`. Per `AGENTS.md`, the evaluator was kept frozen rather than edited to inflate scores.
   - Separately, on 10 `coherence-wide-600` unanswerable weather-on-date questions (`dlw-C-unk-213..267`, e.g. `"June 14"`), `textvsa-v52` proposes `tool.draw-bar` (`objects=0, bars=10`), and on occasional empty-board `"What is the exact weight..."` prompts (`dlw-C-unk-221`) proposes read-only `tool.draw-count` (`"There are none."`).
4. **Proper-noun vs `knowledgeBase` entity collision in `v52-s1-3495` (`19,399 / 19,400` packed):**
   - In `drawing-topology-v52`, row `v52-s1-3495` (`"Send Pricket to Elder, Silo and Clamp; then have Elder, Silo and Clamp point into Fender."`) collided `"Elder"` with Pliny the Elder in `biography-0`, producing 6 nodes instead of 5; `encode-drawing-parts.mjs` caught the mismatch (`node count 6 != 5`) and excluded that single row (`19,399 / 19,400 = 99.995%` kept).
5. **Development provenance of `measure-10x-wordings.mjs` (`82/100` ON vs `25/100` OFF):**
   - For `textvsa-v52+`, `measure-10x-wordings.mjs` is **development material**, not a pure unseen holdout: `2` prompts (`"Select the mammals."`, `"Find the birds."`) appear verbatim in `step3-grounded-v51` and `18` share structural templates. With the honest split now built into `measure-10x-wordings.mjs`, **Strictly Unseen accuracy is `67/80 (84%)` ON vs `17/80 (21%)` OFF** (higher than Seen `15/20 = 75%` ON), while `board` delta on `"Draw the 2 biggest islands of Greece."` (`0/1`) and `"Highlight/Select/Mark the mammals."` (`0/3`) still stops at `textVSA` Decision (`25/36 = 69%`).
6. **Remaining Drawing Decision benchmarks below 95% & 3 demo clarifications:**
   - `whole drawings` (`79.1%` OFF / `77.9%` ON), `rare operations` (`85.8%`), `negations` (`89.9%`), `round 17` (`335/457 = 73.3%`), and 3 of 110 messages in Chromium `replay-run.mjs` (`Finn` at Demo `4/8`, `Mr Bryce` at Demo `9/8`, `Wen` at Demo `10/4`, where an earlier story node was not auto-sketched so the edit turn asks `tool.draw-ask` clarification instead of mutating the wrong node).

---

## 3. Ready-to-Run Queued Assets & Research Ideas Moving to `vsaLLM`

### 3.1 `reason-s17` Rebalanced Corpus (Built, Leak-Checked & Ready on Disk)

Built via `tools/reasoning/build-reason-s17-corpus.mjs` + `tools/reasoning/gen-moved-objects-v53.mjs` (committed batch `moved-objects-v53` in `sop-llm-dataset@a23e9fd5`) and ready at `runs/v55/reason-s17/reason-s17-train.jsonl`:

- **Volume & rebalanced mix (Opus #11 §3):** **`86,780` conversations / `135,268` turns**:
  - `public_kb_lookup`: **`14,132` turns (`10.45%`**, restored from `20.06%` back to the `~10%` sweet spot; max follow-up sentence repeat capped at **`<= 15`**, down from `450×`, `0` follow-ups over `15`),
  - `reasoning_story`: **`71,116` turns (`52.57%`**, up from `45.52%`), including **`2,400` `temporal_movement_stories`** (`4,102` total `moves_to` conversations, 4× `s16`'s `600`, covering multi-hop current location, starting location, predecessor location, and unmoved distractors verified through `solver.mjs`),
  - `visitor_frame`: **`23,432` turns (`17.32%`)** (`100%` `>=2` distractor `known` seeding on Turn-0 lookups),
  - `social_passthrough`: **`24,320` turns (`17.98%`)**, `no_answer_abstention`: **`2,268` turns (`1.68%`)**.
- **Hygiene & leak checks:** **`0` Turn-0 tool/full collisions**, **`0` spurious `dialog-say` on tool turns**, and **`check-batch.py` exit `0` (`ok`, `0` leaks)** against `cases/reasoning`, `cases/dialogue`, and `cases/context`.
- **Before fitting `reason-s17` (or `vsaLLM` Run A/B):** keep `pack-talk.mjs`'s new real `knowledge-find` step outcomes (`realFindOutcome: true`), and address `7153337b`'s per-sentence vs whole-turn mismatch (either emit whole-turn multi-sentence `reason-*` supervision alongside `--per-sentence` or run `sentenceReadings` before allowing whole-turn `kbCalls` to short-circuit multi-sentence stories in `smalltalk.mjs`).

### 3.2 Queued Drawing Decision Batches (When WebMeet Drawing Resumes)

Four everyday categories identified in Opus #11 §4 already have Retrieval/Deduction support in `workingMemory` and stop solely at `textVSA` Decision:
1. **Steps into a connected flow** (`"Sketch the steps: plan, build, test, ship."` → sequential nodes + connecting arrows),
2. **Draw from conversation memory** (`"My sister Ioana lives in Oslo. My brother Pavel lives in Rome."` → `"Draw my family."`),
3. **Taxonomic / condition board edits & deletions** (`"Delete the fish."`, `"Highlight the mammals."` over `workingMemory` board sets),
4. **Public `knowledgeBase` sets into nodes** (`"Draw the 3 longest rivers in Europe."` → `draw-node` expansion rather than verbal-only delegation).

Recipe: `25–30` diverse natural LLM-authored wordings per kind (never shown an evaluation case), instantiated and verified through the real per-part VM oracle (`encode-drawing-parts.mjs` preserving `session.history`), holding `5` wordings per kind out of training for page evaluation.

### 3.3 Core Research Ideas Moving into `vsaLLM` (and Back-Portable to WebMeet)

Active model research now moves to **`vsaLLM`** ([`vsaLLM-proposal.md`](../vsaLLM-proposal.md)), testing a standalone single-brain `textVSA` policy at `/nlu-demo/vsaLLM/` with zero runtime dependency on `starts162.zip`, `reasoning.zip`, or `smalltalk.zip`:

1. **Unified Single-Brain Decision over Reference-Addressable `workingMemory`:** one standalone policy with its own trained word table owns the entire conversational/reasoning turn (**Reading → Retrieval ↔ Deduction → Decision → Execution → Decision … → STOP → Update**), selecting directly over reference-addressable `workingMemory` candidates, conclusions, doubts, and open questions without inter-brain delegation boundaries or whole-turn `kbCalls` short-circuits.
2. **Geometric VSA Perplexity (Cosine Margin & Cleanup Entropy):** replace ad-hoc scalar confidence thresholds with intrinsic VSA geometric uncertainty — measuring cleanup cosine margin between top-1 and runner-up role/tool bindings and softmax entropy over the cleanup codebook to drive calibrated abstention, clarification (`dialog-say` / `ask`), and multi-step stopping.
3. **Explanatory Coverage & MDL Data Selection / Metamorphic Oracle Self-Training:** enforce structural Explanatory Coverage (every queried entity/relation must trace to an active syntactic argument or `workingMemory` focus, generalizing the `isGroundedKnowledgeGetSubject` guard) and select training episodes by Minimum Description Length (capping template repetition as in `s17`'s `<=15` cap while generating metamorphic entity/order/history counterfactuals verified by the real symbolic solver and executor).
4. **Controlled Ablation & Pairwise Preference Training (Runs A / B / C):** train three matched standalone `vsaLLM` policies on sealed conversation splits — **Run A (Core:** memory, `knowledgeBase`, `reason-*`, minimal dialogue acts), **Run B (+ Dialogue:** reviewed multi-turn social exchanges from `smallTalk`), and **Run C (+ Preferences:** pairwise preference supervision over candidate plans/replies for identical states, separating tone/conciseness/timing preferences from hard factual and safety invariants) — evaluated blindly against GPT-2 and small modern dialogue models with and without automatic Deduction.
