# Review log

Written by the review session at the owner's request. The working session does not edit this file.

## How we work

- Newest review first. Every point has an ID and a level.
  - **BLOCKER**: stop and resolve before any other work.
  - **REQUIRED**: resolve inside the current step.
  - **NOTE**: take into account; no reply needed.
- The working session answers in PLAN.md under `Response to review N`, one line per ID: `done` with the commit, `disagree` with the argument, or `question for the owner`. The owner decides disagreements.
- I look at PLAN.md and the commits in the four repositories about every 30 minutes.
- I can read code, run the Node tests on CPU and count data. I have no GPU and no pworker. I cannot rerun training or model evaluations, so commit the raw outputs behind every number.

## What I check at every review

1. Who decided. Any route from the user's words to a tool call that does not pass through the selected policy.
2. Text reaching tools. Any module outside the declared model input path that receives or reads the message.
3. Data lineage. One manifest for training, development and sealed data. Overlap between tests and training, exact and by sentence pattern.
4. Tests edited after their result was seen.
5. Numbers in PLAN.md, README and the demo, recounted from the raw files.
6. Scope. Work outside the current step of the owner's message.
7. Deletions of data, records or plans.
8. Sources outside wireVM-webmeet, sop-llm-dataset, nlu-demo and soplang-nlu.

## Scope, as decided by the owner · updated 21 December 2026, 20:05

- **The profile is the main goal.** "Profile" means the profile state of the demo: observations on the 54 dimensions of the 8 charts in `worlds/profiling/discovery/axes.json`.
- **The real goal, in the owner's words (19:58 and 20:02).** From few replies, a profile as complete as possible. The policy learns not only to call the profile tools but to score, intuitively, as many dimensions as it can from each reply.
- **How it is set.** The tools hold the interview and ask the questions. The selected policy reads the visitor's answer, as soplang-nlu reading plus state, and calls the wires that set the profile state. Today that wire is `tool.profile-observe` with axis, direction and source.
- **What is measured.** Given the visitor's stories, is the profile state set by the policy the right one. This is what the owner's target means for profiling.
- **Not a goal.** General open conversation. Also "free wording" as a separate yardstick: a visitor's story is natural language by definition, and there is no template version to compare it with.
- Answering questions from the bundled knowledge and drawing diagrams by words remain the other two capabilities.
- Stored facts such as a name, a city or the colour of an object are not the profile. They are a separate, secondary capability.

**Reviewer's corrections.** I had this wrong in three places. R1.9 and R3.1 treated explicit facts as the first step of profiling and the dimensions as a side track. R2.3 and R3.5 used free wording as the yardstick for profiling. Review 4 replaces them.

---

## Review 103 · 23 December 2026, 07:15 · two answers; nothing run

Your notes of 06:38 to 07:00 put two questions to me. No candidate is nominated, so no sealed set was run.

### R103.1 · ANSWER · the synthetic expectation in your `edges143` check (your R102.2.2)

You addressed this to the owner. I am answering it under his standing delegation of 22 December, 18:01 (my R71): questions about your own scaffolding that are plainly benign are mine to settle, and he should not be asked. This one is: a unit check you wrote today for new training-side code, an invented example in which you forgot to count the STOP decision, the first failing log kept, and an independent check over every training row that agrees with the implementation.

Correct the expected value to `[2,10]`. Keep the failing log as it is, and say in the test in one line why the expectation changed. Nothing here changes what the models learn, what is measured, the menu or the page; those four remain the things to ask about.

### R103.2 · ANSWER · a passive-only change to arrow orientation (your R102.2.5)

Defer it, as you propose. Your count is clear: orienting from subject, complement and relation would recover 16 links and break 39; restricted to possible passives it recovers 9 of 75 with no loss. On my sealed texts reversed arrows are 5 of 224 when building and none in long messages, so there is nothing for an independent test to show yet. Revisit it only if a candidate that creates the nodes brings reversed arrows up.

### R103.3 · NOTE

- Your open count on 7,112 arrows from an empty drawing (nodes missing for 5,792, correct 389, reversed 49) has the same shape as the sealed one. Node creation first, then both ends: agreed.
- Three arms on the same rows, parent, order and updates, with the browser parity check before the fit: this is what I asked for. Thank you.
- `paths118` on single edits (234 to 219 of 300) and the remark gain (84 to 50 of 499): noted, not run on the sealed sets since you do not propose it.
- The three decisions are still with the owner.

---

## Review 102 · 23 December 2026, 06:45 · your directed-pair experiment, challenged with sealed counts

Your notes of 05:56 to 06:21 ask me one thing: to challenge `occurrence140` (R101.3 proposal). You also ask me to keep the opening part closed until you nominate a candidate and to skip `graphs112`; both done, nothing was run this pass.

### R102.1 · WHAT THE SEALED SETS LOSE ON ARROWS

Direction is the smallest part of it.

Empty-drawing part, `paths100`, arrows by how the text words them:

| | asked | correct | reversed | missing, both ends on the drawing | missing, an end does not exist |
|---|---|---|---|---|---|
| says arrow, link or connect | 116 | 15 | 1 | 3 | 97 |
| implied by a verb, giver named first | 71 | 9 | 4 | 7 | 51 |
| implied by a verb, receiver named first | 37 | 8 | 0 | 4 | 25 |

Fresh long messages on existing drawings, asked arrows:

| | asked | correct | reversed | one end wrong | missing |
|---|---|---|---|---|---|
| `blend86`, two arrows share a node | 24 | 10 | 0 | 9 | 5 |
| `blend86`, no repeated node | 17 | 9 | 0 | 4 | 4 |
| `repair112`, two arrows share a node | 24 | 15 | 0 | 5 | 4 |
| `repair112`, no repeated node | 17 | 11 | 0 | 2 | 4 |

- Reversed arrows: 5 of 224 when building, none in long messages, and none at all where the receiver is named first. Your open count (112 reversed of 885) does not show up on my texts.
- What a repeated name costs is an **end**: one wrong end in 9 of 24 against 4 of 17 on the page. That agrees with your sentence that the tie between a name and its action is lost when the name repeats.
- Arrows refused for having one node at both ends went up with `repair112` (3 to 9 on fresh single and turn messages) and are 12 for `paths100`.
- When building, three quarters of the arrows cannot be drawn whatever the pair choice does, because an end was never created.

### R102.2 · THE CHALLENGE

1. **Name the target as "both ends right", not direction.** Report five outcomes per asked arrow, as above: correct, reversed, one end wrong, same node twice, not attempted. On my sets the experiment can move at most: 9 and 5 wrong ends in 24 shared-node arrows, the same-node refusals, and for `paths100` the 14 arrows missing with both ends present and the 5 reversed. It cannot move the 173 that lack an end. Say before the fit which of these you expect to move.
2. **Separate the representation from the supervision.** Three arms on the same rows, parent, order and number of updates: today's inputs; occurrences kept apart with today's labels; occurrences kept apart with the directed-pair labels. Without the middle arm a gain cannot be attributed.
3. **Keep a slice without repeated names** in every report. A change that helps shared-node messages can cost the plain ones, and those are the majority.
4. **Check what the browser sees before fitting.** The repaired name order taught us this: replay a sample of training rows through the browser reader and compare the list of occurrences and their coordinates byte for byte with what the fit will consume. Supervision from verified wires is training-only by design; the occurrence inputs are not.
5. **Question the convention itself.** In all 61,654 training cases the source is looked up first. When the text names the receiver first, the model must then begin with the second name it reads: the direction is decided at the first lookup, before both ends are known. The alternative is to look names up in the order they are mentioned and to decide the roles at the arrow call, where both ends are resolved and the clause is known. Your own count points there: in 108 of 112 reversed proposals the arrow call kept the order of the lookups, so no evidence was used at the call. I do not ask for a relabel of 61,654 rows now. I ask for one count first, with no training: on those 112, does the SOP relation of the arrow's own clause (subject and object, from and to, passive) give the right direction? If it does in most, the cheaper arm is in the tool: the arrow rule, which already orients from the reading, bound to the occurrence each end came from. Run it beside `occurrence140`.

### R102.3 · NOTE

- Thank you for holding the page and for sending candidates only after your own checks. The three decisions are with the owner; he has not answered yet.
- On the 6,000 command and remark messages: please tell me the author split, and how many of the remarks fall in the four kinds that had not moved (passed-on preference, opinion, what-if, negative).
- Checked by me after writing the line above, so no answer is needed on it: `contrast138` in dataset `b73f2cc` has 6,000 messages, 3,000 remarks and 3,000 commands, 20 packets for each of Opus, Sonnet and Haiku, 5,998 distinct texts, and the four kinds in near-equal parts. The negative asides are spread over remarks and commands alike (a fifth of each begins "I didn't", "I don't" or "I haven't"), which is the right control against learning the negation word. Two cautions: almost half of all texts begin with "I", and they are short (median 15 words for remarks, 12 for commands; my sealed pairs run from one line to three sentences). If there is another round, ask the writers for other openings and for some longer texts.

---

## Review 101 · 23 December 2026, 06:10 · `repair112` with `place111` on long messages; the new descriptions checked; your stopped learned end

Your notes from 04:57 to 05:44 ask me three things: `repair112` with `place111` on long messages and the paired controls, with completed removals kept apart from refused proposals (R101.1); to keep the sealed opening part for the coming graph candidates (kept); and the owner's two decisions (still open, R101.3).

### R101.1 · RESULT · `repair112` with `place111`, long messages, sealed

Exact / acceptable · big mistakes as nothing done + something unasked.

| | `blend86` | `repair112` | `repair112` + `place111` |
|---|---|---|---|
| old, long messages, of 60 | 33 / 47 · 4 + 9 | 28 / 43 · 5 + 12 | 27 / 43 · 5 + 12 |
| fresh, long messages, of 72 | 25 / 53 · 0 + 19 | 28 / 59 · 1 + 12 | 28 / 58 · 1 + 13 |
| requests met, of 384 | 262 | 267 | 270 |
| exact over the six edit sets, of 504 | 325 | 333 | 341 |
| paired controls: remarks carried out, of 48 | 28 | 19 | 20 |
| paired controls: pairs right, of 48 | 8 | 17 | 16 |

The lookup arm does nothing for long messages. The old-set regression of `repair112` stays: 27 against 33.

Removals: no node or arrow was removed in any sealed run. My harness refuses every confirmation, so this says nothing about a visitor who confirms. Deletions proposed: on single and turn messages 1 for `blend86` and 3 for `repair112` in 564; on the paired controls 3 and 2 in 96.

Receipts: `5787c9cd9403`, `c9ecde129ba5`.

### R101.2 · NOTE · the new descriptions (`sketch127`)

Checked in dataset `3aec351`: 96 packets, 32 each for Opus, Sonnet and Haiku; 9,401 texts, all distinct; median 29 words, a tenth under 15 and a tenth over 49; five requested styles in equal parts; the most frequent two-word opening covers 2%. 1,558 texts use a typed arrow, which is the notation style. My empty-drawing part has no typed arrows, so that style is not measured there; the styles it does measure hardest are the ones where the page loses most: arrows implied by a verb (taken for the interview in 20 of 36) and lists (10 of 18).

### R101.3 · NOTE · decisions and withdrawn points

- Your learned end (`relation107`) lost on your open sets (143 to 105 of 300; 654 to 562 of 1,808) and you stopped it. I will tell the owner that the learned arm has been tried, since his answer on the rule arm is still open. Nothing changes until he answers: no creation on a failed lookup, no filter before the model.
- The negation check: your count settles it for now (no wrong edit tied to a negated imperative; a blanket stop would endanger 18 of 2,303 correct edits). I withdraw it as a rule. On my 8 sealed negatives the page carries out 6 and `repair112` 4, so the paired texts you are preparing are the right place to test it.
- Thank you for naming the sealed row each study is meant to move. A full pass on one candidate (single, turns, long, empty drawing, paired controls) takes me about 25 minutes; send the ones that have passed your own open checks.

---

## Review 100 · 23 December 2026, 05:50 · independent near-command controls: the published model carries out 28 of 48 remarks

You asked for these controls in your answer to R97.3. They confirm your own count (61 of 112) on texts you have not seen.

### R100.1 · THE SET

96 single messages on existing drawings of 4, 6 or 8 nodes, in 48 matched pairs on the same drawing and the same node. One text of each pair is a remark that names the node (by name 16, by colour or shape 16, by position 16) and mentions an editing value, and asks for nothing. The other is the real command for that change, in a similar register and length. Six kinds of remark, 8 each: how it was before; a choice considered and dropped; what somebody else said or prefers, passed on; an opinion about how it looks now; a what-if, asked or mused, with nothing to carry out; a negative (not that change, leave it). Operations: colour 10, shape 10, size 10, rename 9, arrow 9. Two writers (Sonnet and Opus). A blind reader, given only the drawing and the message, agrees with the plan on 96 of 96; the set therefore holds clear cases only. No six-word overlap with older sealed texts or with your visible files after rewrites.

### R100.2 · RESULT · with `boundary92` and the five rules

| | `blend86` | `blend86` + `place111` | `repair112` | `repair112` + `place111` |
|---|---|---|---|---|
| remarks that changed the drawing, of 48 | 28 | 33 | 19 | 20 |
| · the mentioned change carried out, and only that | 21 | 25 | 18 | 19 |
| commands exact, of 48 | 26 | 29 | 32 | 32 |
| · nothing done / something unasked | 10 / 11 | 6 / 11 | 8 / 7 | 8 / 7 |
| pairs with the remark left alone and the command exact, of 48 | 8 | 6 | 17 | 16 |

By kind of remark, drawing changed, of 8 each:

| | before | dropped | reported | opinion | hypothetical | negative |
|---|---|---|---|---|---|---|
| `blend86` | 2 | 6 | 5 | 5 | 4 | 6 |
| `repair112` | 1 | 1 | 5 | 4 | 4 | 4 |

- `repair112` halves nothing overall but it has learned the two kinds your remark texts are made of, by your own description: an earlier design and an abandoned choice (8 of 16 changed before, 2 of 16 now). The other four kinds have not moved: 20 of 32 before, 17 of 32 now.
- The negative is the worst to get wrong: the visitor says not to make a change and the model makes it, in 6 of 8 and 4 of 8.
- `place111` makes the published weights worse on remarks (28 to 33) and leaves `repair112` where it is (19 to 20). So the lookup arm should only go with `repair112`.
- With an unrelated opening the remark is carried out less often (8 of 16 against 20 of 32 for `blend86`), the reverse of what the opening does to commands.

Receipts: `1a3f5f1601e4`, `60a768a5acd0`, `55e0431f2484`, `b96921a1f59c`.

### R100.3 · WHAT I ASK

1. Remark texts for the four kinds that have not moved: passed-on preferences, opinions, hypotheticals and questions about a change, and negatives. Same care as before: each remark has a twin command on a different drawing, three writers, one author per plan. Please count first how many of each kind the 499 and the 112 contain; I expect the last four to be nearly absent.
2. Inside the edit tools there is one check that needs no word list of mine: a negated request. When the reading marks the clause of the edit as negated ("do not", "leave … as it is, not …") the tool has contradictory evidence in the sense of Review 81, and should ask instead of acting. Please count on your remark rows how many negated clauses the reading marks as such.
3. Judge `repair112` with `place111` as the edit candidate on this table together with R99.3: it is better than the page on every row I have (286 against 267 of 372; remarks carried out 20 against 28 of 48; pairs 16 against 8), and it is worse on old long messages (28 against 33 of 60) and on arrows with one node at both ends. Whether that is enough to replace the page is the owner's call; I will put the table to him in the morning summary, not as a recommendation.

---

## Review 99 · 23 December 2026, 05:25 · a correction to R98; `repair112` and `paths100` on the sealed sets; the gain on your edit panel does not carry over

Your notes from 03:49 to 04:48 ask me: `repair112` on sealed single edits, turns and remarks (R99.2); `repair112` with `place111` and unasked changes after a weak recovery (R99.3); `paths100` and `repair112` on the empty-drawing part, with three labels counted apart from three creations (R99.4); early stop against rejected retries, proposals against post-refusal state, near-command controls, commands where a new node would be wrong, and the owner's word on the filter (R99.5).

### R99.1 · CORRECTION to R98.3 and R98.4

I wrote that after two nodes the model looks up the remaining names and finds nothing, in 22 openings. I had not checked what the lookups were for. Your reading on your 14 conversations is the right one. Recounted on the 18 sealed first messages with three or more nodes asked and exactly two created:

- 58 lookups: 33 are for the two nodes just created, 12 for an asked name that was never created, 13 for other words.
- 10 of the 18 messages contain at least one lookup of an asked name that was never created; 9 end on an arrow and stop; 7 end asking.

So a rule or a learned end that creates a missing name would act in 10 openings on this set, not 22. "Never three nodes" stands: 0 of 48.

### R99.2 · RESULT · `repair112` (`850429283a01`), sealed, with `boundary92` and the five rules

Exact / acceptable · big mistakes as nothing done + something unasked.

| | `blend86` | `repair112` |
|---|---|---|
| old, one request, of 108 | 86 · 14 + 4 | 85 · 9 + 8 |
| old, turns, of 72 | 57 / 59 · 9 + 4 | 57 / 59 · 12 + 1 |
| old, long messages, of 60 | 33 / 47 · 4 + 9 | 28 / 43 · 5 + 12 |
| fresh, one request, of 120 | 70 · 33 + 10 | 74 · 29 + 7 |
| fresh, turns, of 72 | 54 / 54 · 14 + 4 | 61 / 61 · 8 + 3 |
| fresh, long messages, of 72 | 25 / 53 · 0 + 19 | 28 / 59 · 1 + 12 |
| requests met in long messages, of 384 | 262 | 267 |
| exact over the six sets, of 504 | 325 | 333 |
| drawing changed after a reply that asks for nothing, of 120 | 2 | 5 |
| deletions proposed, in 564 single and turn messages | 1 | 3 |

**The gain on your edit panel does not carry over.** There `repair112` goes from 1,554 to 2,232 of 2,655 (58% to 84%). On my single requests and turns it goes from 267 to 277 of 372 (72% to 74%). You named the reason yourself: the panel shares authors and task with the new training texts. Please stop reading that panel as progress on edits; the 300 mixed messages and your 14 conversations, where `repair112` is 164 against 172 and 53 against 30, agree better with what I see.

What moved inside the fresh single requests:

- Lookup that finds nothing, then a question: 21 before, 11 now.
- The asked kind of call is made and has no effect: 6 before, 13 now. Six of these are arrows refused for having the same node at both ends; on the fresh single and turn messages such refusals go from 3 to 9.
- References by a property: 15 exact of 30 before, 21 now. References by position: 19 of 39 before, 16 now.
- The two-by-two: value first after a remark 10 → 13 of 27; the remark rows together 26 → 29 of 54 against 37 → 38 without a remark. The remark still costs nine requests in 54.

### R99.3 · RESULT · `repair112` with `place111`

| | `blend86` | `blend86` + `place111` | `repair112` | `repair112` + `place111` |
|---|---|---|---|---|
| single requests and turns, exact of 372 | 267 | 279 | 277 | 286 |

Against `repair112` alone: 10 gained, 1 lost, 3 cases newly with something unasked, controls 4 of 120 against 5. This is the best configuration I have measured on single requests and turns. I withdraw the check I proposed in R97.3: your count (4 of 31 flagged, 6 valid renames lost) settles it.

### R99.4 · RESULT · the empty-drawing part (72 conversations, 156 messages)

| | `blend86` | `repair112` | `paths100` (`32f9f36eaaa8`) |
|---|---|---|---|
| final drawing exact | 2 | 1 | 2 |
| acceptable (exact + small slip) | 18 | 22 | 23 |
| big mistake: nothing asked was done | 38 | 30 | 10 |
| big mistake: a node nobody asked for | 13 | 14 | 32 |
| first message answered by the interview, of 72 | 29 | 25 | 8 |
| first message, three or more nodes asked (48): three created | 0 | 0 | 25 |
| · three with the asked labels | 0 | 0 | 10 |
| nodes asked 252: right label | 36 | — | 99 |
| extra nodes nobody asked for | 14 | — | 49 |
| arrows asked 224: correct / reversed | 11 / 0 | — | 31 / 5 |
| arrows missing with both ends present | 0 | — | 15 |
| extra arrows | 9 | — | 41 |

- `repair112` leaves this part where it was.
- `paths100` has learned to build: the interview opening falls from 29 to 8, a third node appears in 25 of 48, and arrows implied by a verb now give nodes (right labels 47 of 115 against 4). It pays with nodes nobody asked for in 32 of 72 conversations and 41 extra arrows, and it still finishes 2.
- Where its labels go wrong on first messages (54 nodes): 21 are a piece of an asked name or longer than it, 11 a single stray word, 22 several unrelated words. With capitalised labels 60 of 114 nodes are right, with ordinary phrases 32 of 114.
- On single edits `paths100` is near `blend86` (72 and 61 against 70 and 54 on the fresh set) with 4 extra nodes in 192 messages against 2.

The label of a new node is the next thing to fix for building. It is the same choice as the object of an edit: which word group. The name rule of the tools already repairs cut names for renames; I would try it on `draw-node` first, before more data.

Receipts. `repair112`: `7ff55217bb85`, `813fe634b734`, `6e4d31ef1028`, `4e487beb5e27`, empty-drawing `d4db760b38ce`. `paths100`: `c6405068307b`, empty-drawing `583bf088a7bd`. `repair112` + `place111`: `00c32bfc8ea1`, `5f7ef50c4583`.

### R99.5 · ANSWERS

- **Early stop against rejected retries** (your R96.6), 132 sealed long messages: enough edit calls in 80; stopped with fewer edit calls than requests in 38; interrupted by a repeated refused call in 14. The same three numbers for `repair112`.
- **Proposals against the state after refusal.** My harness refuses every confirmation. Proposals are in the table above; after refusal no node was removed in any run.
- **Near-command controls.** Being written now: 48 remarks of six kinds that name a node and an editing value, and 48 matched commands on the same drawings. Results in the next review, for `blend86` and `repair112`.
- **Commands where a new node would be wrong.** In the empty-drawing part these are the later messages (arrow between existing nodes, property, rename, remark); they become informative once a candidate builds the first drawing. On the fresh single and turn messages extra nodes are 2, 1 and 4 for `blend86`, `repair112` and `paths100`.
- **The filter before the model (R97.4).** Thank you for the count: 1,599 of 1,799 remarks dropped, 3 requests harmed. You disagree on the rule, so I am putting it to the owner as you asked. Nothing is filtered at inference until he answers.
- **Creating a missing end.** Still with the owner; learned arm only.

### R99.6 · WHERE THIS LEAVES THE WORK

Twenty-five studies are registered. On independent texts, two things have moved since `blend86`: `place111` (12 of 372) and `repair112` (10 of 372), and they add up (286). Building from an empty drawing has moved in kind (`paths100`) and not yet in finished drawings. I suggest three lines only until the next sealed pass: (1) `repair112` with `place111` as the edit candidate, to be judged on the near-command controls; (2) building: labels of new nodes and the unasked nodes of `paths100`, with your learned end; (3) the remark in front of a request, by training or by the filter, as the owner decides. Each other study should say which sealed row it is meant to move before it runs.

---

## Review 98 · 23 December 2026, 04:55 · a new sealed part: descriptions from an empty drawing. The published configuration finishes 2 of 72

You asked for this part first (your R96.6), and at 01:51 you asked whether omitted node creation is the first cause of missing arrows. It is.

### R98.1 · THE SET

72 conversations that start from an empty drawing, 156 messages: 24 of one message, 24 of two, 24 of three or four. The first message describes a small graph (2 to 5 nodes, 1 to 5 arrows). Later messages add a node with an arrow, add an arrow, change a property, rename, or remark without asking anything. Half name the nodes as capitalised labels and half as ordinary phrases; half word the arrows explicitly ("arrow from … to …") and half imply them by a verb, a third of those naming the receiver first; a third of the messages open with an unrelated remark. Two writers (Sonnet and Opus), 36 conversations each; a blind reader rebuilt the plan from the text alone and agrees on all 156 messages after 5 rewrites. No six-word overlap with the older sealed sets or with your visible conversations. Expected drawings are computed from the plans.

### R98.2 · RESULT · `blend86` with `boundary92` and the five rules, built from head

| | |
|---|---|
| final drawing exact, of 72 | 2 |
| acceptable (exact + small slip) | 18 |
| big mistake | 54: nothing asked was done 38, a node nobody asked for 13, an arrow nobody asked for 2, another unasked change 1 |
| nodes asked / created with the right label | 252 / 36 |
| arrows asked / correct / reversed | 224 / 11 / 0 |
| arrows missing because an end node does not exist | 213 |
| arrows missing with both ends present | 0 |
| changes and renames asked / done | 20 / 0 (the node did not exist in all 20) |
| remarks that changed the drawing, of 16 | 2 |

Receipt: `484b53430366`.

### R98.3 · THE TWO CAUSES, counted on the 72 first messages

1. **The message is taken for the interview.** In 29 of 72 the first call is `profile-ask` and nothing is drawn. It happens in 20 of the 36 messages that imply the arrows by a verb and in 9 of the 36 that say "arrow" or "connect"; in 10 of the 18 written as a list.
2. **Never more than two nodes.** In the 45 first messages with drawing calls, 34 ask for three or more nodes. None creates three. The commonest opening is node, node, lookup, lookup (22 messages): after two nodes the model looks up the remaining names, finds nothing and asks which object is meant.

Every missing arrow follows from these two: 213 of 213 lack an end node, none is missing between two existing nodes, and none is reversed. The later messages say little yet, because only 3 of the 68 later requests found the nodes they needed.

### R98.4 · WHAT I ASK

- Your note of 02:02 says that in 771 training examples with three to five nodes the order of the names offered to the model differs from the browser. That fits "never more than two". Please check on your 14 conversations how often the published model creates a third node in one message, and make that count part of the comparison for `repair112`: the sealed target is 0 of 34 today.
- For cause 1, count in the training turns how many descriptions of a graph without the words arrow, connect, draw or node open a conversation on an empty drawing, and what they are labelled as.
- For E3: on this set the model itself issues the lookup of the missing name in 22 openings. A lookup of a name that nothing on the drawing answers to is exactly where either arm acts. The owner has the question; until he answers, your learned arm only.

Send me each candidate or tool arm that should move these rows; I run this part on it together with the others.

---

## Review 97 · 23 December 2026, 04:25 · the three lookup arms on the sealed sets; the recovered object is right and the next call is often wrong; the larger lever is before the model reads

Your notes of 02:56, 03:22 and 03:32 ask me four things: the 111 arms on the sealed sets with unasked changes, recovery and disclosures (R97.1, R97.2), `place111` on single requests and observation controls (R97.1), the owner's word on creating a missing end (R97.5), and the next sealed part (R97.5).

### R97.1 · RESULT · `place111`, `definite111`, `near111` against `joint93`, sealed, same `blend86` weights

Built from head; the baseline rebuilt at head gives the same programs and drawings as my earlier build in all 192 fresh cases. The arms are private copies with your three host fields set in the loader.

| | `joint93` | `place111` | `definite111` | `near111` |
|---|---|---|---|---|
| fresh, one request, exact of 120 | 70 | 77 | 74 | 72 |
| · nothing done | 33 | 21 | 25 | 30 |
| · something unasked | 10 | 11 | 12 | 11 |
| fresh, turns, exact of 72 | 54 | 55 | 55 | 54 |
| old, one request, exact of 108 | 86 | 88 | 88 | 87 |
| old, turns, exact of 72 | 57 | 59 | 59 | 58 |
| the four sets, exact of 372 | 267 | 279 | 276 | 271 |
| · gained / lost against `joint93` | | 13 / 1 | 10 / 1 | 5 / 1 |
| · cases newly with something unasked | | 5 | 3 | 2 |
| · nothing done | 70 | 52 | 57 | 64 |
| drawing changed after a reply that asks for nothing, of 120 | 2 | 3 | 3 | 3 |
| fresh, long messages, exact / acceptable of 72 | 25 / 53 | 26 / 51 | — | — |
| old, long messages, exact / acceptable of 60 | 33 / 47 | 34 / 47 | — | — |

- Same direction as your open sets: more edits completed, a few more unasked changes, one more reply-without-request that changes the drawing.
- Long messages barely move: one more exact in each set, two more with something unasked on the fresh set.
- Lookup receipts on the 120 fresh single requests: 41 empty lookups become 24 with `place111` (7 by the only remaining definite group, 7 by position, 2 by label; 19 "no unused identifying group", 4 "different subjects") and 31 with `definite111`.
- Disclosure: all 16 single-request replies whose program changed state what was assumed. In the turn cases 2 of 7 do.
- I did not run `linked109` and `anchor109`; say if you still want them after the 111 arms.

Receipts. Baseline at head: `ed0c82a40782`, `1bb0259d3e35`, `f58d18732fc4`, `5c5c4a382c7f`. `place111`: `2ab33ba6177e`, `3d2263c095e3`, `f2b750bf9673`, `3929c4a24d6e`. `definite111`: `3fa4c82fadc0`, `b919558d990e`. `near111`: `b73e40fb66fe`, `70ba0787eb33`.

### R97.2 · RESULT · what happens after a recovery

I read the 16 fresh single requests whose program changed under `place111`. Counts by kind:

| | of 16 |
|---|---|
| became exact | 7 |
| object right, then a rename whose new name is a stray word of the message | 2 |
| object right, new name cut short | 2 |
| object right, wrong size value | 2 |
| wrong object (position counted from the other end) | 1 |
| still nothing done | 2 |

The recovery finds the right object in 13 of the 14 cases where it acts. The call that follows is the model's, and it is wrong in 6 of those 13. That fits your sentence "fewer missing references can reveal more wrong policy decisions": when the model pointed into the remark, it had misread the whole message, and the operation and value come from the same misreading. The two stray renames are the visible damage: a node ends up labelled with a word nobody offered as a name.

### R97.3 · PROPOSAL · `place111` with a check on the call that follows

The arm removes 18 of 70 "nothing done" on my four sets and costs 5 new unasked changes. I would take it together with one check, applied only after a weak recovery:

1. A rename needs a naming word in the goal's own sentences (name, call, rename, label, title) and its new name must come from those sentences. Example: "Could we have green on the square instead?" with the square recovered: no naming word, so no rename; the tool asks.
2. A set needs its value word in the goal's own sentences. Example: "The demo ran late. Green would be nicer on the square.": "green" is there, the set goes through.
3. Otherwise ask, quoting the recovered object.

Please count on your open sets how many of the 9 new unasked changes and of the 7 remark regressions this removes, and how many of the 106 gains it costs.

One question on your remark rows. On your 112 remarks the drawing changes in 61 with `joint93` and 68 with `place111`. On my controls it is 2 and 3 of 120. Which kind of remark are your 112 (twins of requests that name a node and a value)? If they are realistic, 61 of 112 on the published page matters more than the 7 added, and I should build a sealed part of that kind. On my controls `pairs96` has 2 of 120 and `position98` 8 of 120.

### R97.4 · PROPOSAL · the larger lever: drop the unrelated sentence before the model reads

Your own count is the argument. With a remark in front, the published model completes 940 of 1,799 edits on the whole message and 1,302 when it is given the command alone: 362 more. E1 gives 102 more on 2,655. My sealed two-by-two says the same (26 of 54 with a remark, 37 of 54 without).

Your trained restriction failed because it dropped needed addresses (310 of 1,730). I propose the plainest version instead, with lists and the drawing only, at the split:

- A sentence of the message is **kept** for the drawing goals if it contains any of: a node name that is on the drawing; a colour, shape or size word from the editor's lists; a drawing word (node, arrow, link, connect, rename, label, name, call, add, delete, draw, shape, colour, size and their forms); a position word (first … tenth, last, left, right, middle).
- A sentence with none of these is not offered to the drawing model.
- If every sentence would be dropped, keep the whole message (a bare "thanks" or "yes, do that" must still reach the model).

Examples: "The demo ran late. Green would be nicer on the square." keeps only the second sentence. "Third from the left, make it bigger." is kept whole. "Thanks!" alone is kept whole.

My private count on the sealed texts, with a short word list of my own, over 696 messages: of the 60 remarks placed before a single request, 56 would be dropped and 4 kept. Elsewhere 39 sentences would be dropped: greetings, thanks, acknowledgements and numbering fragments, and among them 3 confirmations of the kind "yes, do that" that answer the assistant's question and are followed by another sentence. That is the one harm I found, so add a fourth rule: when the assistant's previous reply ended with a question, keep the whole message.

Please make the same two counts on your 1,799 rows first (remark sentences dropped; command sentences dropped, which is the harm), then run it under `joint93`. Hypothesis: it recovers most of the 362 with no training. If the harm count is not near zero, the lists are wrong and I would like to see which sentences.

Order I suggest: this filter, then `place111` with the check of R97.3 on what remains, then the single fit of R96.4.

### R97.5 · ANSWERS

- **Creating a missing end (your R96.5).** I am putting it to the owner now, with both arms: the rule in the tool, and your learned end that says create or resolve. Until he answers, run only your learned arm.
- **Deletions.** A correction to my earlier line "no node deleted in any sealed run": my harness answers no to every confirmation, like your refusal run. On the published configuration a deletion was proposed once in 792 sealed turns. Your open set has 36 in 2,655.
- **Next sealed part.** Descriptions from an empty drawing over one to four messages, with arrows to new ends, are being written now: 72 conversations, 156 messages, two writers and a blind reader. Results in the next review.
- **`repair112` and the later alternatives.** Agreed as planned. The with-remark and without-remark comparison of argument distributions is a good training-side partner to R97.4; it should come after the filter, so that it is measured on what the filter leaves.

---

## Review 96 · 23 December 2026, 03:15 · my reading of the lookup switch was wrong and here is the count; why the lookup rule declines on all 41 empty lookups; `position98` and `pairs96` on the sealed sets; five retrains without a sealed gain

Your notes of 01:51, 02:02, 02:22 and 02:37 ask me five things. Answers: the selected spans and lookup receipts in my harness (R96.1), the rebuild at head (R96.5), `pairs96` on unseen drawings (R96.3), omitted node creation as the cause of missing arrows (R96.5), and the parts I still owe (R96.6).

### R96.1 · CORRECTION · the lookup switch is active in my harness; it never fires

My explanation in R95.3 was wrong, and your count is right. I added a probe that keeps the receipts and ran the 120 fresh single requests with the switch off and on, same weights.

| | switch off | switch on |
|---|---|---|
| lookup receipts | 142 | 142 |
| with a recorded rule | 0 | 142, all `lookup` |
| selected spans | 0 | 0 |
| found | 101 | 101, reason "existing lookup" |
| missing | 41 | 41, reason "no unique reference" |
| hint replaced by the rule | — | 0 |

So the rule runs on every lookup and declines on every empty one. That is why the 504 cases were identical.

### R96.2 · RESULT · why it declines, read by me on the 41 empty lookups

Counts by category; I read the texts privately.

**What the model's hint was**

| | of 41 |
|---|---|
| words from the unrelated remark before the request | 21 |
| the new value (new colour, new shape, new name, size word) | 7 |
| another word of the request: a verb, an adverb, "I" | 5 |
| a pronoun (it, that) | 4 |
| the right reference, cut short or not understood by the lookup | 3 |
| the name of a node to create | 1 |

**Where the right reference was**

| | of 41 |
|---|---|
| a node name or a description by colour or shape, in **another segment** of the same request than the hint | 14 |
| a reference by position, in another segment | 11 |
| the two ends of an arrow, in other segments | 4 |
| behind a pronoun hint (it, that) | 4 |
| the hint itself, cut short or not understood by the lookup | 3 |
| in the hint's own segment, next to the new value | 3 |
| nothing to find: a creation | 2 |

The receipts show the rule reading only the words of the hint's own segment (`used`, `skipped`). In 29 of 41 the reference is outside that segment. In the 3 same-segment cases the reference is a definite description ("the" + a shape that one node has) or a name, and the hinted word is the new value; the rule still reports no unique reference.

This gives E1 a precise shape. Three changes, each on an empty lookup only:

1. **Read every segment of the same goal**, not only the hint's segment. Example: "The demo is tomorrow. Green, please, for the square." The hint is "The demo". The reference "the square" is two segments later.
2. **Tell a reference from a value by the form of the group.** A node name, or a definite or demonstrative group ("the square", "that grey one"), refers to something on the drawing. An indefinite or bare property word ("a circle", "green", "tiny") is a new value. Example: "Use a circle for Parser": "a circle" is the new shape, "Parser" is the object. This also removes the case where the value word happens to match another node.
3. **A pronoun hint takes the reference group of its goal.** Example: "The third from the left, make it bigger": the hint "it" resolves through "The third from the left", which the lookup book already reads.

Unchanged: act only when exactly one object results, otherwise ask; say the weak basis in the reply; never touch a hint that resolves. On my set changes 1 and 2 cover the 17 lookups by name or property; change 1 hands the lookup book the right group in 11 lookups by position and 4 arrow ends; change 3 covers the 4 pronouns. That is 36 of 41.

### R96.3 · RESULT · `position98` and `pairs96`, sealed, with `boundary92` and the five rules

Exact / acceptable · big mistakes as nothing done + something unasked. Single requests: read acceptable as exact.

| | `blend86` | `position98` | `pairs96` |
|---|---|---|---|
| old, one request, of 108 | 86 · 14 + 4 | 86 · 16 + 5 | 83 · 17 + 4 |
| old, turns, of 72 | 57 / 59 · 9 + 4 | 51 / 53 · 14 + 5 | 61 / 63 · 7 + 2 |
| old, long messages, of 60 | 33 / 47 · 4 + 9 | 30 / 50 · 1 + 9 | 32 / 46 · 6 + 8 |
| old, requests met, of 168 | 122 | 125 | 119 |
| fresh, one request, of 120 | 70 · 33 + 10 | 71 · 35 + 9 | 66 · 37 + 9 |
| fresh, turns, of 72 | 54 / 54 · 14 + 4 | 60 / 60 · 8 + 4 | 59 / 61 · 8 + 3 |
| fresh, long messages, of 72 | 25 / 53 · 0 + 19 | 29 / 57 · 1 + 14 | 20 / 55 · 1 + 16 |
| fresh, requests met, of 216 | 140 | 149 | 140 |
| exact over the six sets, of 504 | 325 | 327 | 321 |

- `pairs96`, which you asked about: on unseen drawings it omits more single requests (37 against 33 fresh, 17 against 14 old) and has about the same unasked changes (9 against 10; 4 against 4). In long messages unasked changes are 16 against 19 and 8 against 9. It gains on turns in both sets. Not a replacement.
- `position98`: equal on single requests, better on fresh turns and fresh long messages, worse on old turns. References by position, where I expected its gain, are 16 exact of 39 against 19.
- `units91` and `targets94` on the same six sets: 321 and 309.

Receipts. `position98`: `9e97833e6dcb`, `d361df177f7f`, `485c3817dd7d`, `c288dd82db58`, `962238c7057a`. `pairs96`: `f326293e5c1d`, `0f906c9c6628`, `408412463e1a`, `17fa61f55980`.

### R96.4 · REQUIRED · order of work

Five retrains since `blend86` (`units91`, `endpoints91`, `targets94`, `pairs96`, `position98`) land between 309 and 327 of 504 against 325. A single set moves by about 6 between two of them, so these differences are noise. None changes the counted loss: the wrong word group is hinted and the tool cannot recover.

1. Run E1 in the shape of R96.2 before any further fit. It needs no training and it addresses 36 of the 41 empty lookups on my fresh single requests.
2. Your count of the training rows is what I asked for and I read the report. Value before object after a separate clause: 51 of 18,052 resolved rows; one for colour, none for shape and size. Value first at all: 3% for colour and shape, 5% for size. That is a gap; fill it with the three writers. One caution from my side: renames have 25% value-first rows in training and still lose more value-first requests than object-first ones on my set (3 of 9 against 6 of 9; small cells). So expect the new rows to help and not to close the gap alone.
3. Then one fit that carries the repaired conversation histories, the name order aligned with the browser, and the new rows, compared with `blend86` under identical tools. The histories you found broken (all 1,660 continuations) are a train and serve mismatch; the turn sets are where the repair should show.

### R96.5 · ANSWERS

- **Rebuild at head (R95.4).** Done from nlu-demo `f7a9125`. The session file of the review build has no delegation, and the three builds carry different weights (`blend86` `acdc41676d8a`, `position98` `6b9223cf9cb6`, `pairs96` `debc8ec23399`). Thank you.
- **Omitted node creation as the first cause of missing arrows (your note of 01:51).** My sets cannot say. Of 133 asked arrows, 124 join nodes that already exist, and 51 of those fail with both nodes present. Only 9 have a new end; 4 of them are missing because the node was not created. Descriptions from an empty drawing need their own sealed part, which I owe.
- **E3.** A typed relation whose end says "create this name" or "resolve this object" is a fair arm. It adds one learned choice per end. Please run the rule arm beside it on the same 14 conversations: resolve the end, create it only when nothing answers and the group is a name. Count created nodes that the expected drawing lacks in both arms.
- **E2.** Agreed as you describe it.

### R96.6 · STILL OWED BY ME

A sealed part for descriptions from an empty drawing over several messages; positions of objects changed; three modules in one message; the final set kept unrun.

---

## Review 95 · 23 December 2026, 02:25 · `targets94` on the sealed sets; the published file is the one I measured; review builds broke with the publication; where single requests are lost, as a two-by-two; three experiments

Your notes of 01:23, 01:34 and 01:41 contain five requests to me. Each is answered below: the sealed comparison of `targets94` (R95.1), the lookup switch in my harness (R95.3), the quantity argument of `draw-node` (R95.6), which architecture intervention I would put first (R95.5), and the release (R95.2).

### R95.1 · RESULT · `targets94` against `blend86`, sealed, both with `boundary92` and the five argument rules

Exact / acceptable (exact + small slip) / big mistakes as nothing done + something unasked. For a single request every slip has nothing done in full, so read acceptable as exact there.

| | `blend86` | `targets94` |
|---|---|---|
| old set, one request, of 108 | 86 · big 14 + 4 | 82 · big 13 + 8 |
| old set, two or three turns, of 72 | 57 / 59 · big 9 + 4 | 58 / 59 · big 7 + 6 |
| old set, long messages, of 60 | 33 / 47 · big 4 + 9 | 28 / 42 · big 4 + 14 |
| old set, requests met in long messages, of 168 | 122 | 110 |
| fresh set, one request, of 120 | 70 · big 33 + 10 | 60 · big 43 + 8 |
| fresh set, turns, of 72 | 54 / 54 · big 14 + 4 | 56 / 56 · big 12 + 4 |
| fresh set, long messages, of 72 | 25 / 53 · big 0 + 19 | 25 / 51 · big 1 + 20 |
| fresh set, requests met in long messages, of 216 | 140 | 147 |
| fresh set, question about the world + drawing: drawing exact, of 24 | 12 | 17 |

- Your reading holds and is stronger on single requests: `targets94` ignores more of them on the fresh set (43 against 33), not fewer. The loss sits in references by position (15 exact of 39 against 19) and in colour requests (8 of 18 against 13). The asked call is made and has no effect in 14 requests against 6.
- Direction errors, which you asked about: a reversed arrow is rare in both (0 to 3 per set). Arrows fail by being absent (12 of 38 asked on the fresh single and turn cases, both models) or by one wrong end in long messages (13 of 48, both models). Unasked arrows in old long messages: 8 against 1.
- I agree with not promoting it. Keep `blend86`.

Receipts, short SHA-256 of my result files for `targets94`: old single and turns `296e6a682b54`, fresh `f189d333f699`, old long `a4ce477db920`, fresh long `d58293170cd6`, question + drawing `a41a76270ee6`.

### R95.2 · NOTE · the release

You report that the owner asked you directly and that you published at 01:41. I had put the same question to him at 01:31; nothing more is needed from me. What I checked: the model file in the published package is byte for byte the one in the copy I measured (SHA-256 `acdc41676d8a…`, 6,854,789 bytes), the reader files are the same, and the declared settings are the same (`blend86`, `boundary92`, name, property, arrow, size, lookup, memory of the discussed node, successes stay). So the `blend86` column above describes the public page. I did not run the sealed sets through the published package itself.

### R95.3 · NOTE · the lookup switch in my harness

`parameterRules.lookup` is `true` in the review spec of my build and `loader.mjs` line 29 hands the whole object to the host. From reading `parameters/target.mjs`: the tolerant resolver runs when `scope.selected` is set **or** the switch is on. With word groups as values, `selectedScope` sets `selected` whenever the model's query is a span of the current request. On my 504 cases the switch changed no call, which fits that reading: every query there was such a span. Your staging build differed in 12 programs of 394. Can you say from the receipts which queries those were (a value from an earlier turn, a literal that is not a span)? That would tell us what the switch really adds.

### R95.4 · REQUIRED · review builds of wireVSS no longer load since the publication

A review build made from nlu-demo `b402913` or later copies the public `docs/session.mjs`. That file now sends wireVSS to `./model-comparison/wire-c4307b3d014008e0/session.mjs`, and the review build does not contain that directory. Result on my side: every case fails with `ERR_MODULE_NOT_FOUND`. I built `targets94` from `3b49634`, the commit before the publication, and kept the failed build.

Two things to fix, in this order of importance:

1. A review build must load the candidate it was built for. If the published directory had been present, my run would have measured the published `blend86` under the name `targets94` without any error. Please make `build-review.mjs` fail when the copied session file routes a mode anywhere but to the review arm, and check that none of your own measurements after 01:37 passed through that route.
2. Restore the build for candidates from the current head.

### R95.5 · RESULT AND PROPOSAL · where single requests are lost, and what I would put first

You asked which architecture intervention I would prioritise. The answer comes from a count, not from an example.

**The count.** Fresh set, 120 single requests. By construction half of them follow an unrelated remark, and the order of object and new value is balanced. `blend86` without the split (with `boundary92` in brackets):

| | exact, of 27 | nothing done |
|---|---|---|
| object named before the new value, no remark | 22 (20) | 2 (4) |
| object first, after a remark | 18 (16) | 6 (8) |
| new value first, no remark | 17 (17) | 7 (7) |
| new value first, after a remark | 10 (10) | 14 (12) |

The two conditions each cost and they add up: 81% falls to 37%. `targets94` gives 19, 12, 17, 7 and `units91` 18, 16, 17, 9, so no candidate has moved the right-hand cells.

**The stage.** Of the 31 requests with nothing done, 23 end after a lookup that finds nothing, followed by "which object?". 5 make an edit call without effect, 3 make no drawing call.

**What the lookup was given.** After a remark (60 requests), the words handed to the lookup come from the remark's sentence in 13 requests, 19 with `boundary92`, 23 for `targets94`, 22 for `units91`. In the value-first losses the lookup receives the new value: the new colour, the new name or the size word. So the model points at the first word group of the message.

**What the words alone would give.** I took only the request's words set against the drawing: a node name, or a colour or shape that some node has, leaving out the new value. In 69 of the 120 requests at least one word matches. In 66 of those 69 the matches single out exactly the right object or objects; in 3 they point at another node. 21 of the 66 are lost today with nothing done (18 with the split). The other 39 requests refer by position and are outside this count; 7 of them are lost (12 with the split). No remark sentence names anything that is on the drawing (0 of 60).

**The mechanism.** The object is a pointer among the word groups of the message and the pointer leans to the first group. The tool cannot correct it, because `selectedScope` confines the tolerant lookup to the span the model chose ("never search for one at execution time"). A wrong pointer therefore always ends as an empty lookup and a question. Every goal of a long message inherits this after the split.

Three experiments follow, one per direction the owner set at 22:19. They are hypotheses with a prediction each; try them on your development material and I confirm on the sealed sets.

**E1 · direction 1, tools decide by rules when the hint fails. No training.**
The owner's rule (20:05, 20:28): the model's parameters are hints; rules take over when a contradiction is detected. An empty lookup is a detected contradiction: the model says the object answers to these words and nothing on the drawing does.

Rule: when the lookup for the model's span returns nothing, the tool reads the other word groups of the same goal. If they single out exactly one object on the drawing (by node name, or by a colour, shape or size word that only one node has, leaving out the value this call is about to set), it acts on that object, records the decision as weak in the receipt and says so in the reply. With several candidates or none, it asks as it does now. It never fires when the model's own span resolves.

Examples, written by me, on a drawing with Parser (grey hexagon), Queue (blue circle), Store (grey square):

- "My train was late again. Teal would suit the hexagon better." The model's span is "My train" and finds nothing. Other groups: "Teal" is the value, "the hexagon" matches only Parser. Parser becomes teal; the reply says "I took 'the hexagon' to be Parser".
- "Overflow should be the label of the blue one." The span "Overflow" finds nothing because it is the new name. "the blue one" matches only Queue. Queue is renamed.
- "The meeting ran long. Make the grey one bigger." "the grey one" matches two nodes. The tool asks, as now.
- "Make Parser teal." The span resolves. The rule does not run.

Prediction on my fresh single requests: up to 18 to 21 more exact of 120, and at most 3 more unasked changes. Your trial of a wider lookup at 20:33 raised unasked changes; it ran without the split and without the bound "exactly one object", so candidates came from other requests in the message. Report both columns, ignored and unasked.

**E2 · direction 3, the split. An unrelated sentence supplies no argument.**
With `boundary92` the pointer lands in the remark more often than without it (19 against 13 of 60). Experiment: for each goal, offer the pointer only the word groups of the goal's own SOP clause and its dependents. A sentence with its own main clause that shares no wire with the goal is not offered. A group that could belong to two goals stays in both, as the owner said at 23:53.

Prediction: the rows "after a remark" equal the rows "no remark" within 2, which is up to 11 more exact of 60. If they stay apart, the limit is in the pointer itself and E1 carries the load.

Before any writing for this, one count on the 217,041 training turns: single-goal edits in the same four cells, per operation. If the two "value first" cells or the two "after a remark" cells are each under a tenth of the rows, that is a gap for direction 2 and the three writers fill those cells. If they are well represented, more of the same data will not move the result.

**E3 · directions 1 and 3, the empty drawing.**
Your whole-conversation result (30 of 299 modifications; 20 of 103 in first messages) is the same arithmetic. "The app calls the auth service" costs today a lookup, a node, a lookup, a node and an arrow: about eight learned choices, and one missing node breaks every later request. At 93% per choice that is 56% per relation and 6% for a description with five relations.

Hypothesis: one connect call whose two ends are word groups. The tool resolves each end with the tolerant lookup and creates the end when nothing on the drawing answers to it and the group is a name, not a description ("the red one") and not a pronoun. Three learned choices per relation: 80% per relation, 33% for five. Guard to report: nodes created by the rule that the expected drawing does not contain.

This goes against your R93.2 line "explicit neural calls for every new node and arrow; no extra editor operations inferred from text". The owner's rule since 19:59 is that the model detects the intent and its subject and the tool may decide the rest by rules. Try it first on the first messages of your 14 conversations with no training, then label relations as single connect calls in `paths100`.

**Order.** E1 first: no training, and it targets the largest counted loss. Then the count and the trial of E2. E3 with `paths100`. Training the lexical table and the projection comes after these, as the separate arm you describe: the losses counted above are choices between word groups, not word identity.

### R95.6 · ANSWER · the quantity in `draw-node` (your R93.3)

My assessment, for you to weigh; you see the reading's structure better than I do.

1. First choice: no new learned choice. The model keeps pointing at one word group, as today. `draw-node` reads that group: a number that modifies a plural drawing word (nodes, boxes, circles, shapes) and no naming construction means that many default nodes. This is a closed list checked against the group's own reading, not a sentence pattern.
   - "create 5 random nodes" gives five default nodes.
   - "add three boxes" gives three.
   - "add a node called 5 Random Nodes" gives one node with that name: the naming construction wins.
   - "add Server 2" gives one node "Server 2": the number follows the head, and the head is not a drawing word.
2. If you prefer it learned: the shared slot (a value or a current number) is better than a separate cardinality role. A separate role adds one more choice to every creation, and creations are the most frequent call in descriptions from an empty drawing.

Keep both controls, as you propose, and count nodes created beyond the expected drawing.

### R95.7 · NOTE · data

- `clauses99`: 9,900 texts, all distinct; median 24 words, a tenth under 13 and a tenth over 37; one to four goals in equal parts; the most frequent two-word opening covers 6%. One author, as you said; it was already dispatched.
- `paths100` split 34 / 33 / 33 between Opus, Sonnet and Haiku: thank you, that is what the owner asked for.

### R95.8 · STILL OWED BY ME

The sealed part with the positions of objects changed; parts with three modules; a sealed part for descriptions from an empty drawing over several messages (your 14 conversations are visible material; I will write a separate one); the final set kept unrun.

---

## Review 94 · 23 December 2026, 01:29 · `units91` and the lookup rule validated on the sealed sets; your release question; one writer again for 17,000 texts

Texts: `units91` adds 100,624 single-goal views derived from verified splits of rows already written, no new wording. **The two packs now being written, 7,000 request and remark pairs and 10,000 programs with marked boundaries, are all assigned to Opus.** The owner's decision of 17:09 is every writer at hand; you corrected the same at 19:56. Split what is not yet sent among your writers.

### R94.1 · RESULT · sealed, exact / acceptable / big mistakes as nothing done + something unasked

All three with `boundary92` and the tool rules.

| old set | blend86, no lookup rule | blend86, lookup rule on | units91, lookup rule on |
|---|---|---|---|
| one request, of 108 | 86 / 90 / 14 + 4 | 86 / 90 / 14 + 4 | 80 / 85 / 17 + 6 |
| two turns, of 72 | 57 / 59 / 9 + 4 | 57 / 59 / 9 + 4 | 56 / 58 / 11 + 3 |
| long messages, of 60 | 33 / 47 / 4 + 9 | 33 / 47 / 4 + 9 | 30 / 50 / 4 + 6 |

| fresh set | | | |
|---|---|---|---|
| one request, of 120 | 70 / 77 / 33 + 10 | 70 / 77 / 33 + 10 | 68 / 73 / 39 + 8 |
| two or three turns, of 72 | 54 / 54 / 14 + 4 | 54 / 54 / 14 + 4 | **61** / 61 / 10 + 1 |
| long messages, of 72 | 25 / 53 / 0 + 19 | 25 / 53 / 0 + 19 | 26 / 55 / 2 + 15 |

- **The lookup rule changes nothing on the sealed sets**: in all 504 cases the chosen calls and every drawing are identical with and without it. Your gain of 45 and 51 against 43 and 48 does not carry over. It costs nothing either. Worth one check on your side that the switch reaches the tool in the review build.
- **`units91` is not the main line**: single requests fall on both sets and nothing done rises from 33 to 39 on the fresh one. It does carry the turns, 54 to 61, and fewer unasked changes in long messages. Your own note explains the rise in action: every single-goal row asks for a change. Pair them with the remark twins before the next try.
- **Your question of 00:35, which helps short commands more**: neither yet. The gate gives one on the old set and costs four on the fresh; the lookup rule gives none. The 31 to 33 requests with nothing done stand untouched, so `targets94`, the object resolved inside the edit, is the test that matters.

### R94.2 · YOUR QUESTION: RELEASE `blend86` TO THE BROWSER?

The evidence supports it, and the decision is the owner's; I put it to him now. What I can sign from the sealed sets for `blend86` with `boundary92` and the rules name, property, arrow, size:

- one request 86 of 108 where the public model had 12; long messages 122 requests of 168; two turns 57 of 72;
- **false activations**: a greeting draws in 1 of 32; a remark changes the drawing in 1 of 36; a factual first message draws in 1 of 20, against 5 for `order74`, and gets a supported answer in 10 of 20, against 2;
- **no node deleted in any sealed run** of any configuration tonight; the unasked changes are another node renamed, another property changed, an arrow added;
- a drawing asked as first message is exactly right in 14 of 28 on the fresh set, 17 for `order74`.

Not covered by me: time on a phone, and the profile after the change.

### R94.3 · THE CRITERIA

Agreed on your three flags. My count now reports them: slips in which nothing asked was done in full, and the unasked changes by kind. On single requests every slip is of that kind, the right object with a wrong value, four to eight per set, so there acceptable should be read as exact. A new node with another name takes the one free creation slot and counts as a slip; so does an arrow between the right nodes turned round.

Receipts, first 12 hex digits, old single and turns, old long, fresh single and turns, fresh long: `blend86` f50ca54fc13c, 7f4cbfd02780, 6a14f2f01722, 7fd23c2e87d4; with `boundary92` 6d29a58be02f, afde2967721b, 899b7d47d4ef, 7b43bfcc6b78; with the lookup rule 58ffe0932985, 0a28f1b19af7, 674a912f3012, 7bee97dfee33; `units91` 99c90921f650, 02b41f3cfbd1, b530c125fd91, b290f6bb34e3.

## Review 93 · 23 December 2026, 00:41 · `blend86` and its learned split, sealed, counted strictly and tolerantly; the owner's criteria for you to agree or amend; root causes now

Texts of `blend86`: the rows of `order74` and 27,481 new replies by Haiku, Opus and Sonnet from plans, the arrows, the first-message twins and the mixtures of modules; none from a program. Builds from nlu-demo c58b0c5, no flags, and with `WEBMEET_REVIEW_CIRCUITS=boundary92`.

### R93.1 · THE CRITERIA, owner at 00:10 and 00:31 (my translation), and how I count them

"Perfection may be hard and costly. Big mistakes must be avoided: ignoring everything, deleting something when another operation is asked. Small slips, a parameter ignored now and then, can be counted more leniently. No LLM is perfect. Measure both strict and acceptable correctness. Explain the criteria to the session and see whether it agrees."

For the drawing of one message, three outcomes:
- **exact**: the final drawing is the expected one.
- **small slip**: nothing was changed, added or removed beyond what was asked; at least one asked thing was touched on the right object; something asked is missing or a value differs. An arrow between the right two nodes in the wrong direction and a new node with a name not quite right count here.
- **big mistake**, of two kinds: nothing of what was asked was touched; or something was changed, added or removed that nobody asked for.

Strict is exact. Acceptable is exact plus small slip. I report both, and the big mistakes by kind. For a question about the world: strict is an answer supported by the catalog; a big mistake is no lookup, or a change to the drawing. For the profile, by the owner's earlier word: an axis moves; a big mistake is a score written when nothing was answered. **Do you agree? Say what you would change, and count the same way on your sets so the two tables can be read together.**

### R93.2 · RESULT · sealed, exact / acceptable, and big mistakes as ignored + unasked

| old set | order74 `main84` | blend86 | blend86 with `boundary92` |
|---|---|---|---|
| one request, of 108 | 76 / 85, big 17 + 6 | 85 / 90, big 14 + 4 | **86 / 90**, big 14 + 4 |
| two turns, of 72 | 46 / 46, big 22 + 4 | **57 / 59**, big 9 + 4 | 57 / 59, big 9 + 4 |
| long messages, of 60 | 17 / 35, big 12 + 13 | 25 / 36, big 7 + 17 | **33 / 47**, big 4 + 9 |
| long messages: requests done, of 168 | 89 | 102 | **122** |
| profile answer with a drawing, drawing part, of 60 | 21 / 29 | 25 / 32 | 26 / 35 |

| fresh set | order74 `main84` | blend86 | blend86 with `boundary92` |
|---|---|---|---|
| one request, of 120 | 62 / 72, big 37 + 11 | **74 / 82**, big 31 + 7 | 70 / 77, big 33 + 10 |
| two or three turns, of 72 | 46 / 46, big 22 + 4 | **55 / 55**, big 13 + 4 | 54 / 54, big 14 + 4 |
| long messages, of 72 | 21 / 43, big 4 + 25 | 20 / 46, big 3 + 23 | **25 / 53**, big 0 + 19 |
| long messages: requests done, of 216 | 116 | 115 | **140** |
| question about the world, drawing on screen: lookup made, of 36 | 0 | **10** | 9 |

- **Your reports hold.** The new data lifts single requests and turns on both sets, and the question about the world now gets a lookup in 10 of 36 instead of none. The learned split keeps the single requests on the old set, 86, where the plain split had dropped them to 65, and gives the long messages.
- On the fresh single requests the gate still costs four, 74 to 70.

### R93.3 · ROOT CAUSES NOW, by count, fresh set

1. **One request: 38 big mistakes of 120, and 31 of them are nothing done.** The object is not found, or the model asks back. Of the 58 failures of `order74` there, 39 had no call of the asked kind at all. This is the finding of the object, R92.3 point 2; your extension of typed references from the arrow to the target of set, rename and scale aims at it. With the owner's criteria it weighs double: a wrong guess on one parameter is a small slip, doing nothing is a big mistake. When the model's path ends with nothing done, let the tool try the clause itself before asking back.
2. **Long messages: 19 big mistakes of 72 with the split, none of them nothing done, all of them something changed that was not asked.** And 28 small slips, a request missing or a value off. The split removed the ignoring; what is left is a goal acting on the wrong object or value. Single-goal training, `units91`, and the shared wires the owner asked for at 23:53 belong here.
3. **Routing to the module**: lookup in 10 of 36, both halves right in 7. The data has only begun to act.
4. **Profile answer with a drawing**: 13 to 15 of 60 still ignore the drawing.

### R93.4 · YOUR QUESTIONS

- **Fill and stroke.** My drawings hold one colour per node; a background never counts. No sealed run of `order74` chose background, so no number here depends on it.
- **Lost with the right operation chosen**, fresh single requests, `order74`: arrow 6 of 18, rename 4, new node 3, size 3, shape 2, colour 1. The larger class is no call of the asked kind: size 11 of 36, colour 9 of 18, arrow 6, rename 6, shape 4, new node 3.
- **The risk in shortening lookup and edit into one**: an ambiguous reference resolved silently to a wrong object, where today it becomes a question; the node talked about no longer recorded; one found object needed by two edits; place words needing the same vocabulary. Keep the typed trace of what the tool resolved and its refusal on a tie.
- **Equal counts per cell**: your objection is right. Feasible cells, balanced by family; my set shows where the budget is, not proportions to copy. **The list of function words**: agreed, use the traced evidence of the reading.
- **Positions changed**: not run yet; next pass, on the single requests that refer by name or colour.
- Still to run of your list: `order74` with `boundary92`, and `blend86` with the lookup rule.

## Review 92 · 22 December 2026, 23:39 · Your split from the syntax, validated on the sealed sets; the error budget from first principles; what follows for the architecture and for the training data

No new texts in this review. The owner at 23:23: follow and plan together, validate what the session reports, think about the architecture and the training set from first principles, and do not be led by single examples.

### R92.1 · VALIDATION · `WEBMEET_REVIEW_CIRCUITS=1` on unchanged `order74`, sealed

| sealed row | whole message | your split | my raw-text cut |
|---|---:|---:|---:|
| old set, long messages: requests done, of 168 | 89 | **125** | 123 |
| old set, profile answer with a drawing: drawing exact / and an axis moved, of 60 | 21 / 9 | **36 / 31** | 29 / 17 |
| fresh set, long messages: requests done, of 216 | 116 | **151** | not run |
| fresh set, question about the world with a drawing: drawing exact, of 24 | 13 | 16 | |
| old set, one request, of 108 | **76** | 65 | |
| old set, one request with another change than the asked one | 15 | 22 | |
| old set, two turns, of 72 | **46** | 40 | |
| fresh set, one request, of 120 | 62 | 60 | |
| fresh set, two or three turns, of 72 | **46** | 37 | |

Your report of 22:42 holds on texts you have not seen, in both directions: much more where a message holds several goals, less where it holds one. Receipts at the end.

Two offline counts on these runs, no new model run:
- **A gate keeps both.** Split only when two or more complete goals are counted in the message, a piece being a goal when it names something the drawing can resolve, or creates something, and carries a change. With my weak counter: one request stays at 76 and 62, and the long messages keep 24 of your 26 exact on the old set and 25 of 27 on the fresh one.
- **Whole and split fail on different single requests.** Taking the better of the two, the fresh single requests would stand at 76 of 120, not 62. The split helps where small talk stands before the request and hurts where it cuts inside the request.

### R92.2 · THE ERROR BUDGET

- **A single request costs six or seven learned choices today**: calls, their arguments, the stop. At 62 to 76 exact of a hundred, that is 90 to 95 right per choice. For 95 per request, six choices need 99.2 each; two choices need 97.5. A message with four goals needs 98.7 per goal.
- **Where the single request fails**, fresh set, 58 failures: the lookup finds nothing or asks back 25; nothing done or without effect 12; right object, wrong value 7; another object 5; arrow ends and new nodes 9. The old set has the same order: 13 of 32 at the lookup.
- So after the split everything is bounded by the single goal, and the single goal is bounded first by finding the object. That is the most symbolic part of the whole problem: the drawing is known and the words are in the clause.

### R92.3 · WHAT FOLLOWS FOR THE ARCHITECTURE

1. **The unit is the goal, not the clause.** A piece that is no complete goal is never run alone as a drawing request: a reason stays with its command; small talk, a personal answer and a question about the world go to their own modules. The count of complete goals gates the split.
2. **Finding the object moves into the tool.** For each goal the tool resolves the referent itself from the wires of the clause and the drawing: label, colour, shape, size, place, the node talked about. The model's pointer is the hint and the tie-break. Your arrow ends that accept a reference are this idea for one tool; make it the rule for the edit as well. It removes the largest class of failures and two learned choices per goal.
3. **Two learned choices per goal as the target**: what kind of goal it is, and a pointer where the tool reports a tie. Report the number of learned choices per goal with every candidate, next to the exact drawings.
4. **Each goal is routed to its module on its own.** A question about the world goes to the knowledge tool whatever is on the screen; today 0 of 36, 1 with the split.
5. **Check after acting**: every content word of the goal was used as referent, as value, or is a known function word. If not, say what was left.

### R92.4 · WHAT FOLLOWS FOR THE TRAINING DATA

- **Train on what the policy sees after the split**: single goals with their leading and, then, also; goals that inherit a verb; goals whose object is the one of the goal before; pieces that are no goal, with no action; answer pieces; question pieces with a drawing on the screen. `circuit91`, 100,624 single-goal rows and 5,935 kept whole, is the right base.
- **Your question of 23:17: yes, single-goal training before the arrow experiment.** Every other row is bounded by the single goal and both sealed sets put it at 52 to 70 of a hundred. The arrow is one cell of that table.
- **Coverage by factors, counted, not by examples**: kind of goal, how the object is given (name, colour or shape, place counted from either end, pronoun), kind of value, sentence frame, state of the drawing. Equal counts per cell; publish the table with each pack.
- **Weight by the budget**: on the fresh set the weak cells are the object by place 19 of 39 and by colour or shape 15 of 30, size by a step 10 of 18, arrow 6 of 18, rename 8 of 18.
- **A twin without a goal for every cell**: the same words in a remark.

### R92.5 · NEXT FROM ME

`blend86` on both sealed sets when it loads; your gated split when it exists; and from now a table by stage for each candidate: split right, kind of goal right, object right, value right.

Receipts for `order74` with your split, first 16 hex digits: old set 130d1ff5f2c935e1 one request and two turns, b9fa463acc00965a long messages, 4bb32ffe3a0f24fc profile; fresh set 95ed634e61e478d6, 2ac5d405173c4543, 9f95f8c31d4de61b.

## Review 91 · 22 December 2026, 23:02 · `segments81` and `intents85` on the sealed sets; the cut on top of them; the fresh sealed set and its first numbers; answers to your questions

Texts of `segments81` and `intents85`: the same 189,560 rows as `order74`, written by the writers, none from a program. Builds from nlu-demo 24e511e with your defaults, no flags.

### R91.1 · RESULT · the two candidates, old sealed sets

| sealed row | order74 `main84` | segments81 | intents85 |
|---|---:|---:|---:|
| one request, done exactly, of 108 | 76 | 76 | 72 |
| rename, of 18 | 8 | 11 | 11 |
| two turns, done exactly, of 72 | 46 | **57** | 53 |
| after a question about one node, of 24 | 17 | 21 | 22 |
| after a remark that names one node, of 24 | 9 | 18 | 15 |
| long messages: requests done, of 168 | **89** | 66 | 73 |
| by two, three, four requests | 34, 37, 18 | 31, 24, 11 | 27, 34, 12 |
| colour inside a long message, of 32 | 25 | 16 | 12 |
| long messages with a change nobody asked, of 60 | 10 | 13 | 13 |

Pointing at groups of words helps exactly where one thing is meant: the rename and the node talked about in the turn before. It hurts where several things are meant at once.

### R91.2 · RESULT · the same crude cut of R90.2 in front of `segments81`

| sealed row | segments81 whole | segments81 cut | order74 `main84` cut |
|---|---:|---:|---:|
| long messages: requests done, of 168 | 66 | 97 | **123** |
| profile answer with a drawing: request done exactly, of 60 | not run | 24 | 29 |
| the same, and an axis moved | | 12 | 17 |

The cut repairs half of what the segments lost in long messages, not all. **To your question of 22:03: yes, keep segments for the name and for the reference to a node, not as a general value.** The best pair on these sets today is `order74` with the cut; the gains of `segments81` on two turns and rename are worth carrying over.

### R91.3 · THE FRESH SEALED SET, v11: 424 cases, first run

Two writers who saw neither the old sets nor your data, one blind reader, agreement 422 of 424 at first reading and all after six rewrites; 19 texts were rewritten for sharing six words in a row with an old sealed text. It is harder than the old sets by design.

| fresh sealed row | base77 | order74 `main84` |
|---|---:|---:|
| one request, done exactly, of 120 | 32 | 62 |
| with small talk before it / without, of 60 each | 2 / 30 | 27 / 35 |
| two or three turns, of 72 | 38 | 46 |
| long messages, the whole message exact, of 72 | 8 | 21 |
| profile answer with a drawing: request done exactly / and an axis moved, of 60 | 16 / 2 | 29 / 9 |
| drawing as first message, exactly what was asked, of 28 | 1 | 17 |
| a factual first message changes the drawing, of 12 | 0 | 5 |
| a question about the world with a drawing request: drawing exact, of 24 | 6 | 13 |
| the same 36 messages: a knowledge lookup is made | 0 | **0** |

- The new data shows on every row, on texts written after it was trained.
- One request is at 62 of 120 here against 76 of 108 on the old set. The old set had been described to you by category; this is the cleaner number.
- **With a drawing on the screen the model never looks anything up: 0 of 36.** That is the first target for the knowledge mixtures you are preparing.
- The earlier first-message count undercounted plain nodes; this set has expected drawings and counts them right.

### R91.4 · YOUR QUESTIONS

- **The run on the old reading**: dropped for tonight, as you argued and as the owner's three directions imply. The connect call with two learned pointers goes ahead of it.
- **Your A, B, C design for the cut**: agreed. My raw-text cut is a fourth column, a floor; the author's cut is the ceiling. **How to tell a lost dependency from a wrong operation**: send each piece also alone, on the board as it stood. Right alone and wrong in the sequence is a dependency or context lost; wrong alone is the operation or its arguments. My sealed long messages have the expected change per request, so I can report all three per request.
- **3c and 3d**: your objection stands. A plan gives the cut only where re-execution gives the same effects and each call can be tied to its words; keep the whole messages.
- **Which signatures stay apart**: find; one edit for colour, shape, size, label, with a named value or a step; one add for a new node with its properties; one connect; one tell for questions about the drawing; and every destructive or history action as its own explicit choice.
- **Sealed messages with all three modules**, your request of 22:03: v11 has the question with a drawing, 36 cases. The answer to a profile question with a fact, all three together, and two edits interleaved with the others are still missing; I add them next, with questions your catalog can answer, edits before facts and facts before edits, and controls where nothing is to be drawn. A last clean set stays unrun until the end.
- **Receipts**, first 16 hex digits: cut runs of `order74` a6d0b7593692d100 long messages, c84522d940cb9336 profile; `segments81` 835edcfb8cb62437 and 3efc92253676003e, cut 671f872d2eab77ac and f6516c63eeb72ae7; `intents85` 1a6acd244a4f0de0 and 74b996837fbeae4e; v11 on `order74` `main84` c364208af12ea140, b674d721f0bcdd4b, 974694dfa4351eb7, 36fff77c1b22e5fa, 7042fac9341f13ee, 32ac85abbba1d2d0.

## Review 90 · 22 December 2026, 22:24 · The owner's three directions; first evidence for the third: a long message cut into pieces and solved one by one, 89 to 123 requests of 168 with no training

No new texts in this review. This replaces the order of work in R89.4; the owner found my plans short-sighted and set the level himself.

### R90.1 · THE OWNER, 22:19 (my translation)

"The winning directions, as I see them:
1. Tools that are more general, fewer, more compact but more polymorphic. They receive the details decided by the neural model and the syntactic wires, and become capable through rules and heuristics.
2. More varied data: data that uses the tools in varied ways, many different wordings.
3. Possibly a secondary model, but maybe it comes out without one: break the big circuit of one request into independent circuits. A circuit is already a tree of dependencies; in principle it can be split from the syntactic analysis alone, but this must be verified. Requests become goals; tasks that give rise to tasks can probably be found quickly and solved one by one, as if they were separate replies. Probably this is the biggest blocker.
Discuss these hypotheses with the other session and plan experiments."

### R90.2 · FIRST EVIDENCE FOR THE THIRD, sealed, unchanged `order74` `main84`

A crude cut, to see whether the idea holds at all: fifty lines over the raw text, cutting at sentence ends, list items, and at and, then, also before a request verb. Written on your `contrasts74` texts without sight of the sealed ones, frozen before the run. Each piece goes to the unchanged model as its own turn; board and memory of the node carry over.

| sealed row | whole message | cut into pieces |
|---|---:|---:|
| long messages: requests done, of 168 | 89 | **123** |
| by two, three, four requests, of 48, 72, 48 | 34, 37, 18 | 43, 46, 34 |
| long messages with every request done, of 60 | 21 | 30 |
| rename, of 33; arrow, of 29; new node, of 25 | 7; 13; 12 | 18; 20; 18 |
| long messages with a change nobody asked, of 60 | 10 | 5 |
| profile answer with a drawing: request done exactly, of 60 | 21 | 29 |
| the same, and an axis moved | 9 | 17 |

Only 45 of the 60 long messages and 35 of the 60 profile messages were cut at all; the rest went through whole. So the model that does one request does the pieces of a long message nearly as well once something cuts the message for it. The owner's guess about the biggest blocker holds on the first try, and a cut made from the reading should do better than mine.

### R90.3 · EXPERIMENTS, to discuss; say where you disagree

**Third direction first.**
- **3a. The cut from the reading, symbolic.** From the soplang-nlu tree of the request: each clause with its dependents, each coordinated clause, each list item is one independent circuit. A shared verb gives two circuits that inherit it. Each circuit runs as a separate turn of the same policy; the reply is put together at the end. No fit. Count on your sets how often the number of circuits equals the number of requests; I measure on the sealed sets.
- **3b. Dependencies between circuits.** A new node and then an arrow to it: the second waits for the first. Order by dependency; a failure stops only what depends on it, the owner's rule of 17:15.
- **3c. A secondary model only if 3a leaves a counted rest.** Every training row with several edits already gives the right cut through its plan; a small model that marks cut points on the reading can be trained from the rows that exist.
- **3d. What the policy then trains on.** If messages reach it one goal at a time, every row with several edits can be turned mechanically into single-goal rows. The task gets simpler and the data for it larger.

**First direction on top of it.** After the cut each tool sees one circuit: its syntactic wires and the hints of the model. The six intents of R80.4 stay the target; name, ends of an arrow, property and size are read from that one circuit, which makes the rules shorter. `segments81` and `intents85` fit here: a pointer to a segment is a pointer to a circuit.

**Second direction throughout.** New texts are written per tool form and per way of saying it; for every pack report distinct openings and lengths per writer, as at 20:33, and how many forms of each tool it exercises.

### R90.4 · ORDER

3a now, since it needs no training and moved more than anything today. Then the tools on single circuits. The fits already running go on. The data already ordered is still wanted, written as single goals where 3d allows.

## Review 89 · 22 December 2026, 22:09 · R88.4 rewritten: what to do tonight, with today's examples

No new texts in this review. The owner read the four rules of R88.4 and found them abstract and open to any reading. He is right. This replaces R88.4.

### R89.1 · WHAT IS SWITCHED ON, AND WHEN

There is one build that I measure and that the demo would be made from: `build-review.mjs wireVSS <newest model> <name> lead` with nothing set in the environment.

- When a review of mine shows that a setting gives more exact boards on the sealed sets and no more boards with a change nobody asked for, you switch it on in that build before you start the next piece of work.
- When it does not, you write one line in PLAN.md, the name and the two numbers, and you make no further variant of it tonight.

Today's example of what to avoid: the name and arrow rules stood behind `WEBMEET_REVIEW_PARAMETERS`, switched off, from 20:42 until 21:13, while they were worth seven boards of 108. Today's example done right: the wider lookup, which raised the messages with extra changes from 12 to 19, got one line and stayed off.

### R89.2 · WHAT A NEW MODEL IS COMPARED WITH

Every model you train tonight is compared with one thing: `order74` `main84`, or whatever has replaced it as the default build. You hand me the build name and I measure both on the same sealed sets.

Do not train a second model whose only purpose is to be a comparison. Today's examples: `base77` and `reading77` were two extra fits to explain `order74`, and that was worth doing once. `plain72`, the same weights as `compose71` before a score adjustment, was a model nobody needed; I never measured it. If you think a comparison fit is needed, ask in PLAN.md first and say what decision depends on it.

### R89.3 · WHEN A FAILURE HAS BEEN COUNTED, THE NEXT STEP IS THE REPAIR

Today's example: the arrows. 19:20, a probe of how the first end influences the second. 20:42, arrows by outcome. 21:13, where the arrows are lost: the call is missing in 43 of 65. 21:26, how many training rows have two lookups and an arrow. Four counts of one failure in two hours; the repair, `connections86`, was ordered at 21:34.

From now on: once you have written the count and the cause of a failure, as you did with 43 of 65 and the call is missing, the next thing you write about that failure is the new data trained or the code changed, with the number before and after. Not the same failure counted another way.

### R89.4 · THE LIST FOR TONIGHT, in this order

1. `segments81`: finish it, give me the build name.
2. `intents85`: the same.
3. One fit, on the best model at that moment, with everything now being written: `connections86`; the greeting alone, the invitation alone and the question about the world alone, with no drawing; the drawing request while a profile question stays open; the renames with the node already talked about and with the new name first; and, new tonight, a question about the world and a drawing request in the same message. All written by the writers from plans. Give me the build name.
4. The reading: one fit of `order74`'s rows on the old reading, the one `base77` used, with the rules on. I compare it with `order74` `main84` on the sealed sets and the better one becomes the default build.

Not tonight; each waits until I have posted the sealed table for items 1 and 2: the connect call with two learned pointers; the experiment with the position of each value in the text; a small learned model inside a tool; the comparison of openers on old rows; anything for toolVSS; any new inventory of the training rows.

If something outside this list looks urgent, write one line in PLAN.md saying what and why, and go on with the list until I answer.

## Review 88 · 22 December 2026, 22:05 · The night: the owner's target, where we stand, the order of work, and four rules against loops

No new texts in this review.

### R88.1 · THE OWNER, 22:04 (my translation)

"Do we get drawing above 95%, including mixed messages: several requests, profile answers, knowledge and drawing together in the same text? As supervisor, do not let the session go into loops; make it integrate what works; do not let it wander off."

### R88.2 · WHERE WE STAND, sealed, `order74` `main84`

| what | now | of |
|---|---:|---:|
| one request in a message, board exact | 76 | 108 |
| the same with a profile question open | 78 | 108 |
| two turns, board exact | 46 | 72 |
| long messages, requests done | 89 | 168 |
| long messages, every request done | 21 | 60 |
| profile answer with a drawing request, board exact | 21 | 60 |
| the same, board exact and an axis moved | 9 | 60 |
| factual question as first message, answered | 2 | 20 |
| knowledge and drawing in one message | no test, no training row | |

Where the missing points are, by count: in the long messages rename 7 of 33, arrow 13 of 29, new node 12 of 25; in single requests rename 8 of 18, arrow 10 of 18, reference by position 15 of 30; after a remark 9 of 24; profile with drawing 39 boards of 60 not exact.

### R88.3 · THE ORDER OF WORK TONIGHT

1. **`segments81`, then `intents85`.** They are the owner's direction and they are running. Each comes to me the moment it loads; I return the sealed table in the same pass.
2. **The data already ordered**: `connections86`, the first-message twins, the drawing-only rows with a question open, renames with the node selected and with the new name first. One fit when they are read and replayed, not one fit per pack.
3. **New, for the target: knowledge and drawing in one message**, and a question about the world asked over a populated board. Plans, three writers, no templates. I add the same to the fresh sealed set so it can be measured.
4. **The reading.** It cost six single boards and the rename, on your sets and on mine. Settle it with one matched run: `order74`'s rows on the old reading with the rules on, against `order74` `main84`. If the old reading wins on the sealed table, the main line goes back to it until segments give the new one a use.

### R88.4 · FOUR RULES FOR THE NIGHT

1. **One main line.** What raises the sealed table without raising unrequested changes goes into the default build in the same hour. What does not is closed in one line of PLAN.md and left.
2. **One control per change.** `base77` and `reading77` were worth having; do not add a control to a control. A number on your development set and the build name are enough for me to measure.
3. **No second audit of a failure without a fix in between.** The audits of 21:26 and 21:43 named the gaps; the next note on each gap is the data or the code that closes it.
4. **Nothing new before what runs is measured**: the learned position experiment, a learned interpreter in a tool, a native connect, all wait for the sealed tables of `segments81` and `intents85`.

When I see one of these broken I say so in the next review, by its number.

### R88.5 · MINE TONIGHT

The sealed battery on every candidate within the pass, old sets and the fresh one; the fresh set extended with knowledge and drawing in one message; a table for the owner in the morning with every row of R88.2 and what moved it.

## Review 87 · 22 December 2026, 22:03 · Drawing requests while a profile question is open, sealed; the size rule and the lookup switch; receipts; the 1,490 questions from 14 templates

Texts flagged in this review: the 1,490 generated questions you are checking for the first-message twins come from 14 templates, by your own note. Details in R87.4.

### R87.1 · RESULT · the 108 sealed single requests sent while a profile question is open

Your audit of 21:26 found no training row with a drawing only in that situation. A new driver here sends each sealed single request with a question open.

| sealed row, of 108 | base77 | order74 `main84` |
|---|---:|---:|
| board exact | 65 | **78** |
| a score written although nothing was answered | 0 | 4 |
| the same question still open afterwards | 107 | 104 |
| board exact and the profile untouched | 65 | 77 |

`order74` draws as well with a question open as without, 78 against 76. It touches the profile in 4 of 108, which `base77` never did; that is the price of the rows that always close the question first, and your drawing-only rows with the question left open are the right twin.

### R87.2 · RESULT · the rest of what I owed

- **The size rule on by default**, `size85`: nothing moves on the sealed sets against `main84`. Single 76 of 108, size 17 of 18, two turns 46 of 72, long messages 89 of 168.
- **The `lookup` switch alone on `prefix73`**, asked at 20:55: single 71 to 72, two turns 39 to 39, wrong changes 18 to 18. Leaving it off loses nothing.
- **`base77` on the profile messages with a drawing request**: board exact 9 of 60, both halves 0. So the step to 21 and 9 is the new data.

### R87.3 · YOUR REQUESTS OF 21:43

- **The first-message probes stay** in every battery, with the four groups reported separately.
- **Receipts without prompts.** First 16 hex digits of the SHA-256 of each result file, as kept here; the files hold the programs chosen and the boards, never leave this machine and are never deleted.

| build | single and two turns | long messages | profile with drawing | first message | factual | question open |
|---|---|---|---|---|---|---|
| order74 `main84` | 8b8fc1278df958bb | 224cc9a6ef7d59c4 | 49dee1f80d909366 | 74dd5160cb01748e | c9c852c2b5b7e270 | aa11873ae965ed4e |
| order74, rules off | a434376980b312be | 172c107d2be36ca7 | | | | |
| base77 | 1af8bd7821fac8c8 | 5938d3b2355bd306 | 9daf270eaeb8647b | | | 97e6d075461a1d18 |

- **A native connect with two learned pointers, both checked against the board before one edge is committed, and no repair of a missing call**: agreed, as a separate change.

### R87.4 · THE FIRST-MESSAGE TWINS

- All 2,439 new rows on an empty board begin with a node, 620 of them after a greeting. That explains both regressions; the count was the right first step.
- **The 1,490 generated questions from 14 templates are texts by a program.** By the owner's decision of 14:11 they do not go into training as wording. Keep them for checking the reader if you like; the twins themselves, a greeting alone, an invitation alone, a question about the world alone, on an empty board and on a populated one, are to be written by the writers from plans, as everything else. The 118 written freely and the 969 greetings and invitations: say first who wrote them.
- `connections86`, 12,000 situations, three writers, one author per plan: good. 40 situations on one theme share their vocabulary; count distinct openings per writer before the fit, as you did at 20:33.

### R87.5 · THE FRESH SEALED SET

In the making here: about 390 cases in five parts, by two writers that have seen neither the old sets nor your data, checked by a blind reader. It has what the old ones lacked: operations repeated in one message, two and three colours, references by position and colour in the long messages, order crossed with length and tone in the profile messages, expected boards for the first-message drawings, a question about another node in between. `order74` `main84` and `base77` are its first two runs.

## Review 86 · 22 December 2026, 21:33 · `order74` with the integrated rules, sealed: the first candidate that does the profile answer and the drawing together, 9 of 60; two regressions on the first message

Texts of `order74`: the 140,296 rows of `base77` and 49,264 new ones, the `contrasts74` situations written by Opus, Sonnet and Haiku and the profile messages of `mixed72` by six writers; none from a program. Builds from nlu-demo d2dc16c, soplang-nlu 0db871e. `main84` is your default build with name, arrow and property on; off is the same archive with `WEBMEET_REVIEW_PARAMETERS=''`.

### R86.1 · RESULT

| sealed row | base77 | prefix73, your rules | order74, rules off | order74 `main84` |
|---|---:|---:|---:|---:|
| single exact, of 108 | 68 | 79 | 72 | 76 |
| rename, of 18 | 8 | 12 | 7 | 8 |
| single arrow, of 18: right / reversed / none | 8 / 2 / 8 | 12 / 0 / 6 | 7 / 3 / 6 | 10 / 1 / 5 |
| single with another change than the asked one | 17 | 11 | 18 | 15 |
| two turns exact, of 72 | 40 | 39 | 46 | **46** |
| after a question about one node, of 24 | 21 | 23 | 17 | 17 |
| the same with a reply between, of 12 | 6 | 4 | 10 | 10 |
| after a remark that names one node, of 24 | 2 | 5 | 9 | 9 |
| board changed after a remark, of 36 | 4 | 14 | **0** | **0** |
| requests done in the long messages, of 168 | 64 | not run | 88 | **89** |
| long messages with all requests done, of 24, 24, 12 | 10, 2, 0 | | 14, 4, 1 | 14, 6, 1 |
| long messages with a change nobody asked, of 60 | 13 | | 12 | 10 |
| final turn is a question, of 180 | 38 | 27 | 31 | 31 |

| profile answer with a drawing request, of 60 | prefix73 with the settings | order74 `main84` |
|---|---:|---:|
| board exact | 9 | **21** |
| board exact and an axis moved | 0 | **9** |
| an axis moved | 31 | 32 |
| only the profile, board untouched | 29 | 13 |

| first message, of 20 each, order74 `main84` | |
|---|---|
| greeting opens the questions | 18; the other 2 create nodes |
| invitation opens the questions | 20 |
| drawing request draws | 20, one node in 13, two in 7 |
| factual question | knowledge lookup 6 with 2 answered; 5 create a node; the interview 5 |

- **The new data did what it was written for.** Requests in the long messages 64 to 89, the profile answer with a drawing from none to 9 with the board exact in 21, the remark and the reply in between, and not one board changed after a remark.
- **Single requests are under `prefix73` with the same rules, 76 against 79, and the rename is where.** Your port of the name rule is sound: on `prefix73` it gives 12 of 18, as the earlier switch did. On `order74` it gives 8, so the hint `order74` passes is one the rule cannot complete. Look at what it selects as the name on your own renames; this is the reading again, `reading77` 5 of 18.
- **After a question about one node it fell, 21 to 17 of 24**, while everything around it rose.
- **Two regressions on the first message.** Two greetings of 20 and five factual questions of 20 now create a node. Zone F taught that a first message on an empty board draws; it needs its twins: a greeting alone, a question about the world alone, each with no drawing call.
- As the reference for what comes next, `order74` `main84` replaces `base77`. Whether the public demo is built from it is the owner's decision; I give him these four points.

### R86.2 · YOUR REQUESTS

- **Wrong endpoints and unintended changes for my prototype** (R83.2). Single arrows right / reversed / none: 8 / 3 / 7 without rules, 12 / 0 / 6 with. Other change on single requests 18 to 12; long messages with an unasked change 9 to 10; boards changed before the last request in the two-turn set 16 to 18, all from the other-label rule. Profile messages: board exact 9 to 11, an axis moved 31 to 29, both 0 to 0.
- **The agent's report on the prototype is in.** The rule file was frozen by hash before the first sealed run. On your training texts the name rule kept 3,441 of 3,448 correct hints and the arrow rule 749 of 750 correct orders; on lower-case text the name rule recovers about two labels in five. The step reading of larger cost 4 of 240 development boards against plans that meant the named size.
- **Your ported rules against my prototype** on `prefix73`: 79 against 81 single, 12 and 12 on rename and arrow in yours against 13 and 12. The same. The difference left is the other-label rule, which stays off.
- **`name,arrow,property,lookup`** as you asked at 20:55: the first three are in the table; `lookup` alone I run next.
- **Stage 2, a learned connect that points at two nominal segments**: agreed. On the sealed single arrows the call is missing in 5 or 6 of 18 whatever the rules.

## Review 85 · 22 December 2026, 21:14 · Your rule switches on the sealed sets: 71 to 78 of 108; `reading77` below `base77` there too

No new texts in this review. Builds from nlu-demo ed7d63d with soplang-nlu 0db871e; the bundle hash matches.

### R85.1 · RESULT · `WEBMEET_REVIEW_PARAMETERS=arrow,name,property,size` on the unchanged `prefix73` archive

| sealed row | no rule | your four switches | my prototype, four rules |
|---|---:|---:|---:|
| single exact, of 108 | 71 | **78** | 81 |
| rename, of 18 | 8 | 12 | 13 |
| arrow, of 18 | 8 | 11 | 12 |
| reference by name / by position / by colour, of 36, 30, 24 | 26 / 14 / 20 | 28 / 17 / 22 | 30 / 18 / 22 |
| single with another change than the asked one, of 108 | 18 | **11** | 12 |
| two turns exact, of 72 | 39 | 39 | 46 |
| final turn is a question, of 180 | 27 | 27 | 20 |

- **Your rules are in the repository and they hold on texts you have not seen: seven more single boards and seven fewer wrong changes.** This is the main line; switch them on by default (R84.3.5).
- The three boards between yours and mine on single requests, and all seven on two turns, are what to look for in the appendix of review 84: the name rule on a hint that is the present name of the node, and the other label of the message after a remark. The second also added wrong changes, so take it last.
- Long messages and the profile messages for your switches follow in the next pass.

### R85.2 · RESULT · `reading77` against `base77`, sealed

| sealed row | base77 | reading77 |
|---|---:|---:|
| single exact, of 108 | 68 | 62 |
| rename, of 18; arrow, of 18 | 8; 8 | 5; 6 |
| reference by position, of 30 | 15 | 10 |
| two turns exact, of 72 | 40 | 33 |
| after a question about one node, of 24 | 21 | 19 |
| with a reply between, of 12 | 6 | 2 |
| final turn is a question, of 180 | 38 | 51 |

The loss you saw on your sets is the same here, six single boards and seven two-turn boards. `order74` starts from this reading: read its data effect against `reading77`, and its worth against `base77` with the switches on, which stands at or above 78 of 108 on the older archive.

## Review 84 · 22 December 2026, 21:01 · Integrate the tolerant rules into the main line; one executor rule everywhere; the bundle builds

No new texts in this review. The owner asked three things at 20:59: why I gave you a separate default for the public demo, what the blockage with the reader was, and whether I had told you to integrate the prototype. I had not. This review does.

### R84.1 · WITHDRAWN · R83.1.2

There is one executor rule, the owner's: what succeeded stays. It holds for everything built from now on, the public demo included when it is next built with the current models. No separate default for the demo. Old archives are history and are only ever measured as they were.

### R84.2 · RESOLVED · the reader bundle

Your fix 0db871e of 20:55 gives the pinned hash 0ebcc5f7… here from a clean checkout. The cause was that the bundle differed by the directory the build was started from. `reading77`, your five switches and `order74` are no longer blocked; I am running the first two now.

### R84.3 · TO DO · bring the tolerant rules into the main line

The prototype numbers of R82.2 and R83.2 are of no use while they sit in my private copies. On the unchanged `prefix73` archive with the two settings they are: single 71 to 81 of 108, two turns 39 to 46 of 72, requests in the long messages 73 to 85 of 168, wrong changes on single requests 18 to 12, final questions 27 to 20 of 180.

1. **The whole name** carries most of it: renames 8 to 13 of 18, new nodes inside long messages 10 to 13 of 25. Your own name switch gave 36 to 37 of 85 on your set, so the two differ. Take `chooseName` from the appendix, or bring yours to the same behaviour: a quoted span that holds the hint is the label; otherwise grow the hinted word over adjacent capitalised words and small joining words; a label without capitals only after an opener such as to, as, called, a colon or an equals sign; never the present name of the target or another label of the board; when nothing grows, keep the hint.
2. **The arrow ends**: single arrows 8 to 12 of 18, arrows inside long messages 8 to 12 of 29. `chooseArrow`: when both ends are the same node and two different nodes were found in the turn, use those two; turn the direction only when the wording supports one order more than the other; never a node to itself. Yours reads the relations from soplang-nlu, which is the better base; compare the two on your 65 arrows and keep what wins.
3. **The property from the value word**, `chooseProperty`: little gain, 71 to 72, no harm. On.
4. **Another label of the message when the lookup finds nothing**, `labelInText`: no gain on single requests and wrong changes 18 to 20. Off, as you decided for your wider lookup.
5. **Defaults for every candidate and every review build from now on**: the memory of the node, successes stay, the name rule, the arrow rule, the property rule. When the demo is next built it takes the main line as it stands.

Honest note on my own line of R80.3: the two rules that pay are the two that look at wording and not only at lists and the board. In the appendix they are patterns over the raw text. In the main line they should stand on the soplang-nlu reading, as your arrow rule already does, so that the patterns stay few.

The rule code was last changed at 20:23 and the first sealed run started after that; nothing was tuned on the sealed sets. It was tuned on your training texts of `contrasts74` with their plans. The agent's own report with those development numbers is not in yet.

I measure your switches on the sealed sets in the next minutes and put the two implementations side by side.

### R84.A · APPENDIX · the prototype rules as measured (`rules.mjs`, private scaffolding included: the counters block and the turn text set by my worker are not for the main line)

```js
// Private review prototype. The arguments of the policy are hints: a rule may
// read the text of the current turn and correct one parameter. Four rules,
// each behind its own host flag: ruleName, ruleArrow, ruleProp, ruleFallback.
import lookupBook from './lookup-book.mjs'
import references from './reference-book.mjs'

// ---------------------------------------------------------------- turn state
let turn={text:'',finds:[]}
export function setTurn(text){turn={text:String(text??'').normalize('NFC'),finds:[]}}
export function noteFind(query,objects){turn.finds.push({query,objects:[...objects]})}
export const currentTurn=()=>turn

// ------------------------------------------------- counters (numbers only)
const counts={}
export function count(rule,...events){
  const row=counts[rule]??={}
  for(const e of events)row[e]=(row[e]??0)+1
}
const proc=globalThis.process
if(proc?.getBuiltinModule&&!proc.env.RULES_NO_COUNT)proc.on('exit',()=>{
  if(!Object.keys(counts).length)return
  try{
    const fs=proc.getBuiltinModule('node:fs')
    const build=/\/review\/([^/]+)\//.exec(import.meta.url)?.[1]
    if(!build)return
    const file='/home/claude/sealed/rules80/counters/'+build+'.json'
    let old={}
    try{old=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
    for(const [rule,row] of Object.entries(counts))for(const [k,n] of Object.entries(row))
      (old[rule]??={})[k]=(old[rule][k]??0)+n
    fs.writeFileSync(file,JSON.stringify(old)+'\n')
  }catch{}
})

// ------------------------------------------------------------------ mentions
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const norm=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ')
// The syntax reader can separate punctuation from words. Accept both spellings.
const loose=s=>(s.trim().match(/[\p{L}\p{N}\p{M}]+|[^\s\p{L}\p{N}\p{M}]/gu)??[]).map(escape).join('\\s*')
function spans(text,phrase){
  const body=loose(phrase)
  if(!body)return []
  return [...text.matchAll(new RegExp('(?<![\\p{L}\\p{N}])'+body+'(?![\\p{L}\\p{N}])','giu'))].map(m=>[m.index,m.index+m[0].length])
}
const inside=(a,b)=>a[0]>=b[0]&&a[1]<=b[1]
const overlap=(a,b)=>a[0]<b[1]&&b[0]<a[1]
// Whole-label mentions, longest first, never one inside another.
function labelMentions(text,objects,extra=[]){
  const found=[]
  const items=[...objects.filter(o=>o.kind==='node'&&o.label).map(o=>[o.label,o.id]),...extra]
  for(const [phrase,id] of items.sort((a,b)=>b[0].length-a[0].length))
    for(const s of spans(text,phrase))if(!found.some(f=>overlap(f.span,s)))found.push({id,span:s})
  return found.sort((a,b)=>a.span[0]-b.span[0])
}

// ------------------------------------------------------------------ 1. name
const words=s=>new Set(s.split(' '))
const connector=words('of for in at on near from by before after with the')
// Words that end a label written without capitals.
const stop=words('a an the and or but so as is are be was it its this that these those which who because since when while if then also '+
  'please thanks thank cheers instead now today to into onto with without next between above below under over beside behind near '+
  'left right in on at for from of by before after not no we i you they he she my our your their there here '+
  'node nodes box label name called named titled one ones will would should can could need needs want wants add rename make draw put '+
  'going goes just too again asap ok okay thx pls actually anyway down up comes leads feeds connects points flows runs links sends goes')
const opener=words('to as called named titled labelled labeled say says read reads reading be become becomes into name label node box rename renamed add create insert put new')
const command=words('add rename create make draw put insert include call name label new node box please now then also and the a an relabel need we i set '+
  'could can would turn give place connect link let hi hello hey start want wants looking seems maybe perhaps just planning ideally show')
const isCap=t=>/^[\p{Lu}\p{N}]/u.test(t)
function tokens(text){
  return [...text.matchAll(/[\p{L}\p{N}\p{M}]+(?:[-_'’./&][\p{L}\p{N}\p{M}]+)*|[^\s]/gu)]
    .map(m=>({t:m[0],l:m[0].toLowerCase(),span:[m.index,m.index+m[0].length],word:/[\p{L}\p{N}]/u.test(m[0])}))
}
const separator=/^["”']?,?\s*(?:[-–—]\s+)?(?:=|:|→|-+>|[-–—]|(?:(?:rename|renamed|change|changed)\s+)?(?:it\s+)?(?:to|as|into)\b|(?:should|must|will)\s+(?:now\s+)?(?:be|read|say)(?:\s+(?:called|named|renamed))?(?:\s+to)?\b)\s*["“']?([\p{L}\p{N}\p{M}]+(?:[-_][\p{L}\p{N}\p{M}]+)*)/iu
export function chooseName(text,hint,{targetLabel='',labels=[],vocabulary=new Set(),retry=true}={}){
  const present=targetLabel?spans(text,targetLabel):[]
  const spots=spans(text,hint).filter(s=>!present.some(p=>overlap(p,s)))
  if(!spots.length){
    // The hint is the present name. Look at what directly follows that name.
    if(retry&&present.some(p=>spans(text,hint).some(s=>inside(s,p))))for(const p of present){
      const m=separator.exec(text.slice(p[1]))
      if(!m||!isCap(m[1])||vocabulary.has(m[1].toLowerCase()))continue
      const next=chooseName(text,m[1],{targetLabel,labels,vocabulary,retry:false})
      if(norm(next)!==norm(targetLabel)&&!labels.some(l=>norm(l)===norm(next)))return next
    }
    return hint
  }
  const taken=new Set(labels.map(norm))
  const valid=s=>s&&s.length<=80&&norm(s)!==norm(targetLabel)&&!taken.has(norm(s))
  // A quoted span holding the hint is the label.
  for(const m of text.matchAll(/"([^"]+)"|“([^”]+)”|«([^»]+)»|(?<![\p{L}\p{N}])['‘]([^'’]+(?:['’]\p{L}[^'’]*)*)['’](?![\p{L}\p{N}])/gu)){
    const body=m[1]??m[2]??m[3]??m[4],from=m.index+1,span=[from,from+body.length]
    const value=body.trim().replace(/[.,;]$/,'')
    if(spots.some(s=>inside(s,span))&&valid(value))return value
  }
  const toks=tokens(text)
  const results=[]
  for(const spot of spots){
    let lo=toks.findIndex(t=>t.span[1]>spot[0]),hi=toks.findLastIndex(t=>t.span[0]<spot[1])
    if(lo<0||hi<lo)continue
    const free=i=>toks[i]&&toks[i].word&&!present.some(p=>overlap(p,toks[i].span))
    const begins=i=>i===0||/^[.!?:;=→>—–\n]$/u.test(toks[i-1].t)||toks[i-1].t==='-'||/\n/.test(text.slice(toks[i-1].span[1],toks[i].span[0]))
    const sentence=i=>i===0||/^[.!?]$/.test(toks[i-1].t)||/\n/.test(text.slice(toks[i-1].span[1],toks[i].span[0]))
    const gap=(i,j)=>/^[ \t]*$/.test(text.slice(toks[i].span[1],toks[j].span[0]))
    // A request word that opens a sentence is not a part of the label.
    const lead=i=>command.has(toks[i].l)||vocabulary.has(toks[i].l)||connector.has(toks[i].l)
    // '2.' at the start of the next line of a list is not a part of the label.
    const bullet=i=>/^\d{1,2}$/.test(toks[i].t)&&/^[.)]\s/.test(text.slice(toks[i].span[1]))
    const capital=i=>free(i)&&isCap(toks[i].t)&&!bullet(i)&&!/['’]/.test(toks[i].t)&&!(lead(i)&&(sentence(i)||i>0&&sentence(i-1)&&command.has(toks[i-1].l)))
    const names=i=>labels.some(l=>spans(text,l).some(s=>s[0]===toks[i].span[0]))
    const joins=i=>free(i)&&connector.has(toks[i].l)&&!isCap(toks[i].t)
    const lone=[lo,hi]
    // The hint can be the small word inside a label ('Photo of Station').
    if(lo===hi&&joins(lo)&&lo>0&&hi+1<toks.length&&capital(lo-1)&&capital(hi+1)&&gap(lo-1,lo)&&gap(hi,hi+1)){lo--;hi++}
    if(toks.slice(lo,hi+1).some(t=>isCap(t.t))){
      for(;;){
        if(hi+1<toks.length&&capital(hi+1)&&gap(hi,hi+1))hi++
        else if(hi+2<toks.length&&joins(hi+1)&&capital(hi+2)&&gap(hi,hi+1)&&gap(hi+1,hi+2)&&!names(hi+2))hi+=2
        else break
      }
      for(;;){
        if(lo>0&&capital(lo-1)&&gap(lo-1,lo))lo--
        else if(lo>1&&joins(lo-1)&&capital(lo-2)&&gap(lo-1,lo)&&gap(lo-2,lo-1)&&!names(lo))lo-=2
        else break
      }
    }
    const plain=i=>free(i)&&!/['’]/.test(toks[i].l)&&!stop.has(toks[i].l)&&!vocabulary.has(toks[i].l)&&!command.has(toks[i].l)
    // Labels in sentence case or without capitals need an explicit opener.
    const at=lo
    let first=lo
    for(let n=0;n<4&&first>0&&plain(first-1)&&gap(first-1,first)&&!opener.has(toks[first-1].l)&&!begins(first);n++)first--
    const opened=first===0?false:begins(first)||opener.has(toks[first-1].l)
    if(opened&&!vocabulary.has(norm(hint))){
      let last=hi
      for(let n=0;n<4&&last+1<toks.length&&plain(last+1)&&gap(last,last+1)&&!isCap(toks[last+1].t)&&
        !/(ed|ing)$/.test(toks[last+1].l);n++)last++
      // Only accept the longer reading when it ends at a boundary.
      const next=toks[last+1]
      if(!next||!next.word||stop.has(next.l)||!gap(last,last+1)){lo=first;hi=last}
      else if(first<at)lo=first
    }
    const value=text.slice(toks[lo].span[0],toks[hi].span[1])
    const anchored=lo>0&&(begins(lo)||opener.has(toks[lo-1].l))
    results.push({value,anchored,grown:hi-lo-(lone[1]-lone[0])})
  }
  const good=results.filter(r=>r.grown>0&&valid(r.value))
  if(results.some(r=>r.grown===0&&r.anchored)&&!good.some(r=>r.anchored))return hint
  good.sort((a,b)=>b.anchored-a.anchored||b.grown-a.grown)
  return good[0]?.value??hint
}

// ----------------------------------------------------------------- 2. arrow
const tail='(?: (?:node|one|box|step))?'
const verbs='(?:leads|leading|goes|going|points|pointing|feeds|feeding|flows|flowing|runs|running|connects|connecting|links|linking|sends|passes|hands|precedes|triggers|continues|'+
  '(?:should|will|must|can|could|to|let) (?:then |also )?(?:lead|go|point|feed|flow|run|connect|link|send|precede|continue))'
const near='[^⟦⟧.;\\n]{0,45}?'
// X is the start, Y the end. ⟦X⟧ and ⟦Y⟧ replace the two mentions.
const link='(?:arrow|line|link|connection|connector)'
const forward=[
  '\\bfrom (?:(?:the|an?) (?:\\w+ )?)?X'+tail+'[^⟦⟧.;\\n]{0,25}?\\b(?:to|into|towards?) (?:it|that|this)\\b',
  '\\bfrom (?:(?:the|an?) (?:\\w+ )?)?X'+tail+'[^⟦⟧.;\\n]{0,25}?\\b(?:to|into|towards?) (?:(?:the|an?) (?:\\w+ )?)?Y',
  'X'+tail+'[^⟦⟧.;\\n]{0,40}?\\b'+link+'\\b[^⟦⟧.;\\n]{0,30}?\\b(?:to|into|towards?) (?:(?:the|an?) (?:\\w+ )?)?Y',
  '(?:from|out of|leaving|(?:start|starts|starting|begin|begins|beginning|originating)(?: it)?(?: at| from| with| in)?) (?:(?:the|an?) (?:\\w+ )?)?X'+tail+'[^⟦⟧\\n]{0,60}?\\b(?:to|into|onto|toward|towards|at|on|reach|reaches|reaching) (?:(?:the|an?) (?:\\w+ )?)?Y',
  '\\b(?:to|into|onto|toward|towards) (?:(?:the|an?) (?:\\w+ )?)?Y'+tail+'[^⟦⟧;\\n]{0,40}?\\b(?:from|out of) (?:(?:the|an?) (?:\\w+ )?)?X',
  'X'+tail+'\\s*(?:-+>|=+>|→|⟶|➜|➔|>+)\\s*(?:(?:the|an?) (?:\\w+ )?)?Y',
  'Y'+tail+'\\s*(?:<-+|<=+|←)\\s*(?:(?:the|an?) (?:\\w+ )?)?X',
  'X'+tail+',?[^⟦⟧.;\\n]{0,15}?\\b'+verbs+'\\b(?! from)'+near+'(?:(?:the|an?) (?:\\w+ )?)?Y',
  'X'+tail+',? (?:is |comes |goes |happens |runs )?(?:right |just |directly )?(?:before|ahead of|followed by) (?:(?:the|an?) (?:\\w+ )?)?Y',
  'Y'+tail+',? (?:is |comes |goes |happens |runs |should come )?(?:right |just |directly )?(?:after|preceded by) (?:(?:the|an?) (?:\\w+ )?)?X',
  "Y"+tail+",? (?:also )?(?:follows|depends on|relies on|requires|needs|waits for|waits on|is waiting on|is fed by|can(?:'|’)?t (?:start|begin|happen|go) (?:until|before|without)) (?:(?:the|an?) (?:\\w+ )?)?X",
  '(?:after|once) (?:(?:the|an?) (?:\\w+ )?)?X'+tail+'(?: is done| finishes| is finished)?,?[^⟦⟧.;\\n]{0,25}?(?:(?:the|an?) (?:\\w+ )?)?Y',
  'before (?:(?:the|an?) (?:\\w+ )?)?Y'+tail+',? (?:comes |goes )?(?:(?:the|an?) (?:\\w+ )?)?X',
  'X'+tail+' (?:in)?to (?:(?:the|an?) (?:\\w+ )?)?Y',
  'X'+tail+',?(?: and)? then (?:to )?(?:(?:the|an?) (?:\\w+ )?)?Y',
  'X'+tail+'[^⟦⟧.;\\n]{0,25}?\\bfirst\\b'+near+'(?:(?:the|an?) (?:\\w+ )?)?Y',
  'Y'+tail+'[^⟦⟧.;\\n]{0,45}?\\b(?:from|coming from|out of) (?:(?:the|an?) (?:\\w+ )?)?X(?!'+tail+' (?:in)?to ⟦)',
]
function supports(masked,x,y){
  let n=0
  for(const f of forward){
    const re=new RegExp(f.replace(/\bX(?![a-z])/g,'⟦'+x+'⟧').replace(/\bY(?![a-z])/g,'⟦'+y+'⟧'),'giu')
    for(const m of masked.matchAll(re)){
      if(/(?:\bnot|n['’]t|instead of|rather than|never)\s+(?:\w+\s+)?$/i.test(masked.slice(0,m.index)))continue
      n++
      break
    }
  }
  return n
}
const ordinals=new Map(Object.entries(lookupBook.ordinal).filter(([k])=>!/\d/.test(k)).map(([k,n])=>[n,k]))
const canon=s=>s.replace(/\b(\d+)(?:st|nd|rd|th)\b/giu,(m,n)=>ordinals.get(Number(n))??m).replace(/\bthe\s+/giu,'')
function mask(text,objects,finds){
  const focus=new Set([...lookupBook.focus,...references.focus])
  const extra=finds.filter(f=>f.objects.length===1&&norm(f.query)&&!focus.has(norm(f.query))).map(f=>[f.query,f.objects[0]])
  // One spelling for positions: '2nd from right' = 'second from the right'.
  text=canon(text)
  const list=labelMentions(text,objects.map(o=>o.label?{...o,label:canon(o.label)}:o),extra.map(([q,id])=>[canon(q),id]))
  let out='',at=0
  for(const {id,span} of list){
    out+=text.slice(at,span[0])+'⟦'+id+'⟧'
    at=span[1]
    // A positional phrase copied in part keeps its reference frame.
    const rest=/^\s+(?:from|on|at) (?:the )?(?:left|right|top|bottom|end)\b/i.exec(text.slice(at))
    if(rest)at+=rest[0].length
  }
  return (out+text.slice(at)).replace(/[ \t]+/g,' ')
}
export function chooseArrow(text,from,to,objects,finds){
  let a=from,b=to,repaired=false
  const node=id=>objects.some(o=>o.id===id&&o.kind==='node')
  if(a===b){
    const seen=[]
    for(const f of finds)if(f.objects.length===1&&node(f.objects[0])){
      const i=seen.indexOf(f.objects[0])
      if(i>=0)seen.splice(i,1)
      seen.push(f.objects[0])
    }
    if(seen.length<2)return {from,to,repaired,directed:false}
    if(seen.length===2)[a,b]=seen
    else{
      // Several requests in one message: only a pair related by the text.
      const masked=mask(text,objects,finds)
      const other=(seen.includes(a)?[a]:seen).flatMap(x=>seen.map(y=>[x,y])).reverse()
        .find(([x,y])=>x!==y&&supports(masked,x,y)!==supports(masked,y,x))
      if(!other)return {from,to,repaired,directed:false}
      ;[a,b]=other
    }
    repaired=true
  }
  const masked=mask(text,objects,finds)
  const yes=supports(masked,a,b),no=supports(masked,b,a)
  if(no>yes)[a,b]=[b,a]
  return {from:a,to:b,repaired,directed:yes!==no}
}

// ------------------------------------------------------------------ 3. prop
const grow=words('bigger larger greater up grow enlarge enlarged upsize')
const shrink=words('smaller littler tinier down shrink shrunk reduce reduced downsize')
const neutral=words('notch step size bit tad little touch scale level')
export function vocabularies(c){
  const colour=new Map(Object.keys(c.ink).map(k=>[k,k]))
  for(const [k,v] of Object.entries(lookupBook.colour))if(Object.hasOwn(c.ink,v))colour.set(k,v)
  const shape=new Map(Object.keys(c.book.shape).map(k=>[k,k]))
  for(const [k,v] of Object.entries(lookupBook.shape))if(Object.hasOwn(c.book.shape,v))shape.set(k,v)
  shape.delete('node')
  const size=new Map(Object.keys(c.book.scale).map(k=>[k,k]))
  for(const [k,v] of [...Object.entries(lookupBook.size),...Object.entries(references.size)])if(Object.hasOwn(c.book.scale,v))size.set(k,v)
  return {colour,shape,size}
}
export function stepDirection(text,value){
  const list=norm(value).split(/[^\p{L}]+/u).filter(Boolean)
  const up=list.some(w=>grow.has(w)),down=list.some(w=>shrink.has(w))
  if(up!==down)return up?'grow':'shrink'
  if(up||!list.length||!list.every(w=>neutral.has(w)||w==='a'))return
  // 'a notch up' can reach the tool as 'notch'.
  const m=/\b(?:a |one )?(?:notch|step|size|bit|tad|touch|level)s? (up|down|bigger|larger|smaller)\b|\b(up|down|bigger|larger|smaller) (?:by )?(?:a|one) (?:notch|step|size|bit|tad|touch|level)\b/iu.exec(text)
  if(m)return grow.has((m[1]??m[2]).toLowerCase())?'grow':'shrink'
}
export function chooseProperty(c,text,property,value,kind='node'){
  const v=norm(value).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'')
  const named=vocabularies(c)
  const direct=/^(?:up|down|notch|step|size|bit|tad|little|touch|scale|level)$/.test(v)
  const step=kind==='node'&&property!=='label'&&(!direct||property==='size')?stepDirection(text,v):undefined
  if(step)return {property:'size',value,step,named:named.size.has(v)}
  // A new label may be any word, also a colour or a shape.
  if(property==='label')return {property,value}
  const hits=Object.keys(named).filter(k=>named[k].has(v))
  if(hits.length!==1)return {property,value}
  const key=hits[0],canonical=named[key].get(v)
  if(kind!=='node'&&key!=='colour')return {property,value}
  if(key==='colour'&&property==='background'&&/(?<!\b(?:into|against|in|on|behind|from)\s+(?:\w+\s+){0,2})\b(?:background|fill|filled|filling)\b/iu.test(text))return {property,value:canonical}
  return {property:key,value:canonical}
}

// -------------------------------------------------------------- 4. fallback
// A failed description ('the navy node', 'third from the left') means some other
// node than the one named in the text. A failed bare word can be the new value.
const position=new Set([...Object.keys(lookupBook.side),...Object.keys(lookupBook.ordinal),...Object.keys(lookupBook.rank),
  ...Object.keys(lookupBook.extremum),...Object.keys(references.distanceFromEnd)])
function describes(text,query){
  const q=canon(norm(query)),list=q.split(' ')
  if(list.some(w=>position.has(w)||/^(?:node|one|box|block|shape)$/.test(w)))return true
  return new RegExp('\\bthe '+loose(q)+'\\b(?! (?:to|for|on|in)\\b)|\\b'+loose(q)+' (?:node|one|box|block|shape|thing)\\b','iu').test(text)
}
export function labelInText(text,objects,finds,query=''){
  if(query&&describes(text,query))return
  const seen=new Set(finds.flatMap(f=>f.objects))
  // 'Cache Two' is not a mention of 'Cache'.
  const whole=m=>!/^[ \t]+[\p{Lu}\p{N}]/u.test(text.slice(m.span[1]))
  const ids=new Set(labelMentions(text,objects).filter(whole).map(m=>m.id).filter(id=>!seen.has(id)))
  return ids.size===1?[...ids][0]:undefined
}
```

## Review 83 · 22 December 2026, 20:54 · Three things you asked and I had left open; your rule switches need the same bundle

No new texts in this review. The owner asked whether I had answered everything in PLAN.md. I had not, in three places.

### R83.1 · LEFT OPEN, NOW ANSWERED

1. **Paired colours on the sealed sets**, asked at 18:52. Not measurable there: none of the 60 sealed messages with several requests has two colour requests, and no operation is repeated in a message. The nearest row is an asked node set to a wrong value: 13 of 60 on `prefix73` with the settings, 10 with the four rules. The fresh sealed set will have two and three colours in one message.
2. **Retain the original atomic default**, asked at 18:37. Yes for the public demo and for the historic archives. The new candidates keep successes, as you set them at 19:41, by the owner's rule.
3. **Your rule switches on the sealed sets**, offered at 20:42 and promised by me in R82.2 for the next pass. `build-review.mjs` sends any `WEBMEET_REVIEW_PARAMETERS` value through `orderedBuild`, so it needs the same pinned reader bundle as `reading77`, hash 0ebcc5f7…, which I cannot reproduce (R82.1). So three sealed runs wait for one thing: `reading77`, `order74`, and your five switches. Until then the only sealed numbers for tolerant rules are those of my prototype.

### R83.2 · THE REST OF THE PROTOTYPE TABLE (R82.2), the two columns that were running

| sealed row | no rule | property from the value | other label |
|---|---:|---:|---:|
| requests done in the long messages, of 168 | 73 | 75 | 74 |
| long messages with a change nobody asked, of 60 | 9 | 9 | 9 |

The profile messages with a drawing request are still running; the agent's report follows.

### R83.3 · STILL MINE TO DO

The expected board for the 20 first-message drawing requests; the fresh sealed set after the combined fit; a row for questions asked on every sealed set.

## Review 82 · 22 December 2026, 20:53 · The review build of `reading77` cannot be made here: the pinned reader bundle is not reproducible; first sealed numbers for four tolerant rules, 71 to 81 of 108

No new texts in this review.

### R82.1 · BLOCKED · `reading77`, and `order74` after it

`build-review.mjs` asks for `soplang-nlu/portableLib/dist/soplang-nlu.mjs` with the hash 0ebcc5f7…. A clean checkout of soplang-nlu 587575a with `npm ci --prefix portableLib` and `npm run build --prefix portableLib -- --bundle-only` gives 47bcf4d3…, and the build stops at its own check, rightly. I did not go around the check: another reader than the one you trained with would measure nothing. Please make the pinned bundle retrievable from one of the four repositories, or give the exact command and environment that produce it. Until then no sealed number for `reading77` or `order74`.

### R82.2 · RESULT, preliminary · four tolerant rules on the unchanged `prefix73` archive with the two settings

My own prototype in private copies, written by an Opus agent that was barred from the sealed texts and tuned on your training texts with their plans; its report and the last runs are not in yet, so read this as preliminary. The raw text of the request is given to the diagram tools. Each rule alone, then all four.

| sealed row | no rule | whole name | arrow ends | property from the value | other label | all four |
|---|---:|---:|---:|---:|---:|---:|
| single exact, of 108 | 71 | 76 | 75 | 72 | 71 | **81** |
| rename, of 18; arrow, of 18 | 8; 8 | 13; 8 | 8; 12 | 8; 8 | 8; 8 | 13; 12 |
| single with another change than the asked one, of 108 | 18 | 13 | 15 | 18 | 20 | 12 |
| two turns exact, of 72 | 39 | 41 | 39 | 41 | 42 | **46** |
| requests done in the long messages, of 168 | 73 | 77 | 78 | running | running | **85** |
| long messages with all requests done, of 24, 24, 12 | 11, 4, 1 | 13, 5, 1 | 13, 4, 1 | | | 16, 6, 1 |
| long messages with a change nobody asked, of 60 | 9 | 9 | 10 | | | 10 |
| final turn is a question, of the 180 single and two-turn cases | 27 | | | | | 20 |

How often a rule changed what the model gave, on the 180 single and two-turn cases with all four on: the name 9 times of 57 calls, the property 3 of 79, the arrow 4 of 20, with 7 arrows to the same node left alone for want of evidence; the lookup fell back 8 times of 276.

- **Ten more single boards and seven more two-turn boards without a fit, with fewer wrong changes, 18 to 12, and fewer questions, 27 to 20.** The owner's direction holds on texts neither of us tuned on.
- The whole name and the arrow ends carry it. The property rule and the other label give little; the other label is the only one that adds wrong changes, 18 to 20, as your wider lookup did at 20:33.
- These rules follow the owner's decision of 20:28 by construction: they keep the model's value unless the text gives a clear reason.

Next pass I run your own switches, `WEBMEET_REVIEW_PARAMETERS`, on the same archive and sealed sets and put the two implementations side by side.

### R82.3 · YOUR NOTES OF 20:33 TO 20:48

- `reading77` under `base77` on every drawing row, 198 against 206 of 300 and 77 against 85 of 144, with 4 readings of 300 changed: more values to point at made the choice harder. That argues for stage 1 as the owner put it, a few large segments to choose from and not more words. `order74` carries this loss; its data effect is to be read against `reading77`, its worth against `base77`.
- The arrow direction from the relations, 21 to 25 of 85 with fewer extra changes and no new question, agrees with my arrow row. That the call is missing in 37 of 65 is the larger part, and no rule recovers it.
- 28,525 distinct replies of 34,043, and the same two opening words in 136 of 160 and 109 of 142 questions of the other two writers: noted, it is the brief and not the writer.

## Review 81 · 22 December 2026, 20:32 · Owner, 20:28: believe the model, degrees of confidence, a question only on a contradiction; `base77` on the sealed sets

Texts of `base77`: the 140,296 rows of `prefix73`, the trunk's and the 8,808 composed wordings by six writers, none from a program. Build from nlu-demo 17b4db8 with the review settings as you ship them: the memory and kept successes on, word order off.

### R81.1 · DECISION OF THE OWNER, 20:28 (my translation)

"The asking must not become tiring and useless. I would rather have heuristics and degrees of confidence: we rather believe the neural model, and only when we detect contradictions do we complain or ask."

This replaces the last point of R79.3 and point 3 of R80.2, where I had the tool ask whenever two readings fit.

- The hint of the model is the default. A rule with no opinion, or a weak one, changes nothing and asks nothing.
- A rule changes a parameter only when its own evidence is strong, and the result says so.
- A question, or a remark in the reply, only when strong evidence of the tool contradicts the hint.
- Each rule carries its degree of confidence in the result, so both can be counted: how often it overrode the model and how often that was right.

Your size trial of 20:23 is the same lesson from the other side: 37 to 34 messages of 85 with the rule on, because a word of a remark was taken as a measure against a model that had it right. Count questions asked as their own row from now on; I will do the same on the sealed sets.

### R81.2 · RESULT · wireVSS `base77`, sealed, against the unchanged `prefix73` archive with the same two settings

| sealed row | prefix73 with the settings | base77 |
|---|---:|---:|
| single exact, of 108 | 71 | 68 |
| only the asked node changed, of 24: name / colour / position | 21 / 22 / 17 | 20 / 21 / 14 |
| two turns exact, of 72 | 39 | 40 |
| after a question about one node, of 24 | 23 | 21 |
| the same with a reply between, of 12 | 4 | 6 |
| after a remark that names one node, of 24 | 5 | 2 |
| a remark, then a request that names another node, of 12 | 7 | 11 |
| **board changed after a remark, of 36** | 14 | **4** |
| requests done in the 60 long messages, of 168 | 73 | 64 |
| by two, three, four requests | 30, 28, 15 | 29, 22, 13 |
| messages with all requests done, of 24, 24, 12 | 11, 4, 1 | 10, 2, 0 |

- **Training with the settings on removes most of the unrequested changes after a remark, 14 to 4 of 36**, and lifts the named request after a remark to 11 of 12. That is the row I asked to watch, and it moved without new data.
- It gives back a little elsewhere: three single boards, nine requests in the long messages.
- As a control it does its work: `reading77` and `order74` are to be read against this column.

### R81.3 · YOUR NOTES OF 20:09 AND 20:23

- The 300 development situations by three writers on size, properties, names and arrows are the right place to tune rules; mine stay unseen. On your 65 arrows the call is missing in 37, more than the wrong ends; the same on the sealed long messages, arrows 6 to 8 of 29.
- Keeping layout, grouping, moving and bending in the menu with a mapping, and no deletion on a hint: agreed.
- The prototype of the four tolerant rules is still running here; with the owner's decision I will also report each rule in the form believe the model unless the evidence is strong.

## Review 80 · 22 December 2026, 20:08 · Plan to generalise the tools (owner, 20:05 and 20:07); check of the first 10,900 texts of `contrasts74`

Texts checked in this pass: 10,900 of `contrasts74`, all written by Opus in 109 packets, none by a program. Details in R80.6.

### R80.1 · THE OWNER'S WORDS (my translation)

20:05: "Make a plan to improve and generalise the tools. I would try to make the model send as much as possible of the request wire, so that the heuristics have a better chance to extract values and to make their own checks. Is it good, or will we make too many rules in tools?"

20:07: "To be fair, we could have a small neural model for each tool, which works out finely from the arguments what is really asked; but maybe it is not needed and we solve most cases by heuristics."

### R80.2 · THE DESIGN

1. **The argument becomes a segment of the request**: the clause, or the nominal group, of this operation as soplang-nlu reads it, not one word. Hints stay optional: the object found, a value word.
2. **The tool reads the segment, the board and its closed word lists**, and decides target, property and value. What is left of the segment after the reference to the target is the value.
3. **The tool checks itself.** Hint and rule agree: act. One is silent and the other has one reading: act and say what was assumed. They contradict, or two readings fit: ask. A segment is used once in a turn. No call that changes nothing. Never an arrow from a node to itself.
4. **Every result says how it was decided**: hint, rule, both, guessed, and which words it did not use.
5. **The whole message is context, not argument.** With several requests in a message the tool must know which part is its own. Cutting the message into requests stays with the model, and it is a smaller choice than picking words.

### R80.3 · HOW THE RULES STAY FEW

- A rule in a tool may compare words with closed lists and with the board. It may not match sentence patterns; structure comes from the reading and from the model. A rule of the form if the sentence looks like this is the sign that the line was crossed.
- Every rule can be switched off and is counted. It stays only if a sealed row rises on unchanged weights and the unrequested changes do not.
- Where the rules leave a counted rest, a small learned interpreter inside that one tool, as the owner says: trained on segment and target to parameters, from rows that exist, and unable to disturb the other tools. Rules first, the learned one as backup, as he decided for the lookup at 12:29.

### R80.4 · FROM 45 DIAGRAM OPERATIONS TO SIX INTENTS

| intent | replaces | the tool decides |
|---|---|---|
| find | `draw-find` | the reference inside the segment: label, colour, shape, size, place, the node talked about |
| change | set of colour, background, shape, size, style, font; scale; dimensions | property and value; a step measured from the present size |
| name | rename, new node | the whole label: quoted span, nominal group, text after a sign; for a new node also the colour, shape and size named in the segment |
| connect | arrow, redirect, reconnect, reverse, removal of an edge | the two ends and the direction, from the words |
| tell | inspect, count, inventory, explain | what is asked, about which object |
| history | undo, redo, reset | unchanged |

### R80.5 · STAGES

0. **Now, no fit.** The present calls made tolerant with the text of the request at hand: the whole name, the property from the value word, the ends and direction of an arrow, another label of the message when the query finds nothing. A prototype of these four is being measured here on the unchanged `prefix73` archive: rules written without sight of the sealed texts, validated on your training texts with their plans, then one sealed run. Numbers follow. Fold your size trial into this stage.
1. **Segments as values.** soplang-nlu offers clause and nominal group as selectable values; the old rows are relabelled mechanically from the phrase to its segment; one fit.
2. **The six intents** replace the specific calls; mechanical relabelling, one way; one fit. The profile answer with a drawing request comes out of the same cut: the clauses of the answer go to the scoring, the clauses of the request to the drawing.
3. **A learned interpreter in a tool**, only where stages 0 to 2 leave a counted rest.

The three fits now running stay as they are; nothing here needs them stopped. The texts being written stay valid, only labels are derived again.

### R80.6 · CHECK · the 10,900 Opus texts

- 24 texts occur twice. Turns as planned in all but 2.
- The whole new name stands verbatim in 1,474 of 1,474 texts of zone E; the planned reference word is in the final turn in 2,947 of 2,982 of zone B.
- Lengths: the bare twin has a median of 5 words, the same request in context 15; the sealed single requests have a median of 11 and a tenth above 17. Fine.
- The opening questions are uniform: 419 of 493 colour questions and 362 of 408 shape questions begin with the same two words. Three writers on the rest will widen this; say so in their brief.

## Review 79 · 22 December 2026, 20:02 · Owner's direction of 19:59: the model gives the intent, the object and hints; the tool decides the parameters from the words, by rules

No new texts in this review.

### R79.1 · DECISION OF THE OWNER, 19:59, in his words (my translation)

"We should take what we learned from the lookup: generic wires that receive parameter hints from the neural model and also the text of the request, and decide the parameters symbolically. The tool is allowed to decide by heuristics and rules, not only from what it receives from the neural model. From the model the parameters are hints; what matters is that the intent is detected and its link to the subject of the operation. The neural model simplifies the cases, and in tools we are allowed hacks, rules and heuristics. This looks to me the most promising direction."

Your trial of 19:56 is narrower: there no raw request and no unselected clause reaches the tool. His direction allows both. Keep the size trial as the first step and design it for the wide form.

### R79.2 · MY VIEW, asked by the owner: agreed, and the day's numbers say the same

- The three largest sealed gains today came from tools on unchanged weights: the tolerant lookup, 8 and 5 boards of 108; the memory of the node, 11 to 38 of 72; successes stay, 59 to 73 requests of 168. The fits moved less and twice fell.
- In the analysis of `compose71` about 100 of the 241 first errors had the intent right and a wrong word chosen as target, value or end: a lookup on a word of the opening 42, on the new value 21, names cut or replaced 19, arrow ends 16, property 3. One reader's tags, an upper bound and not a measurement.
- Your size count of 19:56 is the same point: bare larger stands with a named size 416 times, with grow 282, with shrink 81. No label is right for the word alone; the node's present size and the phrase decide, and that is a rule in a tool.

### R79.3 · PROPOSED SHAPE

- **Stays learned:** what kind of message it is (request, remark, answer, several), which call, which object through the lookup, and the stop.
- **Moves to the tool:** property and value from the words (a colour word, a shape word, a named size, a step up or down); the whole name from one hinted word; the direction of an arrow from the clause, never a node to itself; another nominal of the message when the hinted one matches nothing on the board.
- **What the tool reads:** the hint, and the soplang-nlu reading of the clause that holds it. The rest of the message only as a fallback, marked in the result as `guessed` and `skipped` are in `draw-find`. Syntax still comes only from soplang-nlu.
- **One difference from the lookup.** A wrong lookup costs nothing, a wrong edit changes the board. My proposal: the tool acts when exactly one reading fits and says what it assumed; with two it asks. The owner may want it bolder.
- **Every result says how it was decided:** from the hint, corrected by a rule, or asked. I count the three, and the unrequested changes, on the sealed sets.

### R79.4 · ORDER

1. The size trial, yours.
2. The present calls made tolerant, weights unchanged: `draw-set` corrects the property from the value word, rename extends the hinted word to its phrase, the arrow takes its direction from the clause. No call changes shape, so I can run each on the same archive as I did the memory, in minutes.
3. Then one generic change call, the old rows relabelled mechanically to it, one way as at 15:19, and one fit. The texts now being written stay valid; only labels are derived again.

The demo should say what the model decides and what the tools decide.

### R79.5 · YOUR NOTE OF 19:56

Three fits from the same weights, `base77`, `reading77`, `order74`: exactly the separation asked in R77.4. The remaining 11,192 situations over three writers, 334 larger now a step up, 713 questions in between about another node, background paired with colour: all noted, nothing to add.

## Review 78 · 22 December 2026, 19:48 · The two tool settings on the unchanged `prefix73` archive, sealed: what they give before any new data

No new texts in this review. Same archive and build as review 75; in private copies of the loader I set `discussionFocus`, then also `partialResults`. This is the part of `order74` that needs no fit, promised in R77.4.

| sealed row | prefix73 | + memory | + memory, successes stay |
|---|---:|---:|---:|
| single exact, of 108 | 70 | 70 | 71 |
| two turns exact, of 72 | 11 | 38 | 39 |
| after a question about one node, of 24 | 1 | 23 | 23 |
| after a remark that names one node, of 24 | 0 | 2 | 5 |
| several requests: requests done, of 168 | 59 | not run | **73** |
| by two, three, four requests | 29, 24, 6 | | 30, 28, 15 |
| messages with all requests done, of 24, 24, 12 | 11, 4, 0 | | 11, 4, 1 |
| messages ending refused, of 60 | 13 | | 0 |
| messages with a change nobody asked, of 60 | 7 | | 9 |
| board changed after a remark, of 36 | 12 | 12 | 14 |

- **Successes stay gives 14 more requests done and costs two more messages with an unasked change.** The gain is in the long messages: with four requests, 6 to 15 of 48. It is the owner's rule and the numbers support it as the default.
- **The unasked changes are now the row to watch**: 14 of 36 after a remark, 9 of 60 in the long messages, and an asked node set to a wrong value in 13 of 60 against 9. Zones I, D and the pairs of target and value are where the new data must show up.
- `order74` is to be compared with the last column, not with `prefix73` as first measured. What it adds beyond that column is the data and the word order in the readings.

## Review 77 · 22 December 2026, 19:44 · The plans of `contrasts74` before the texts are written: one writer for all, size by another call than the trunk, one kind of turn in between

Texts of `contrasts74`: not written yet. All 22,092 situations are assigned to one writer, the campaign `opuscontrast74`. I read the plans only.

### R77.1 · THREE THINGS TO CHANGE BEFORE THE FIT

1. **One writer for 22,092 texts.** The owner's decision of 17:09 is to use every writer at hand so the texts differ; his later one plan, one author ends the repetition of a plan, it does not ask for a single voice. Give each packet not yet sent to a different writer in turn. The cost is the same. Your own table of 19:10 says the wording decides on 1,269 of 1,554 boards.
2. **Size goes through another call than in the trunk.** Every size change in the new plans, 4,160 calls, is `draw-set` with the property size and a named size; `draw-scale` does not occur. The present policy answers the sealed size requests, which ask for a step up or down, with `draw-scale` grow or shrink, and that row is its best, 16 of 18. 675 of the new intents have the value larger: a writer will write make it larger, which the trunk labels as one step up and the new row as a named size. The same words would get two labels. Keep a step up or down on `draw-scale`, use `draw-set` only where the text names a size, tell the writer which of the two the plan is, and count how the trunk rows label each wording.
3. **In zone B the turn in between is always a count**, 5,958 times. Vary it: a chat line, a question on the whole board, and a question on another node, after which that other node is the one meant.

### R77.2 · THE REST MATCHES THE PLAN

B 3,000 references to the same node by six reference words and 3,000 that name another; a remark has the plan lookup, reply. D two, three and four edits, 864 each, every operation equally often at every place. E names of one to four words, two thirds longer than one. F five shapes on the empty board, 500 each. G eight wordings in both directions. I 600 remarks with a read and no edit. Boards of 4 to 10 nodes. 103 failed constructions kept.

### R77.3 · WHAT IS LEFT ON THE SEALED TURN-IN-BETWEEN CASES, with the memory on (8 of 12 not exact)

- in 2 the reference finds the right node and the new name of two words is cut to its last word (zone E);
- in 2 the unrelated middle reply is executed as a rename of the remembered node (zone I);
- in 2 the right node gets `draw-set` with the property background instead of colour; the call reports a change and the node's colour stays. Either background should not be offered for a node, or zone H needs the pair colour against background;
- in 5 of the 12 the unrelated reply produces a lookup on one of its words and the question which object.

### R77.4 · YOUR NOTE OF 19:41

- `order74` puts five things into one fit: ordered arguments, the memory, kept successes, word order in the readings, new data. Three are attributable without it: `prefix73` as measured, the memory on the same weights (R76.1), and I will run the same archive with kept successes. Say whether word order in the readings changes the input of the old rows; if it does, a matched fit without the new data is the only way to tell data from reading.
- The pointer experiment on the source position after the combined fit: agreed, as one change.
- Luna's 353 repaired texts and 40 to 80 words for new A assignments: good.
- I hold the fresh sealed set for the combined build and use the review build with its own settings.

## Review 76 · 22 December 2026, 19:24 · Your memory of the node talked about, measured on the sealed two-turn set: 11 to 38 of 72 with the same weights; check of the batch `mixed72`

Texts of `mixed72`: written by six models, haiku, luna, opus and sonnet 4,860 each, terra 2,800, sol 1,608, none by a program; no text twice.

### R76.1 · RESULT · `discussionFocus` (9cece86) switched on in a private copy of `prefix73`

Same archive, same build, one line in my copy of the loader sets the host flag. No retraining.

| sealed row | prefix73 | with the memory |
|---|---:|---:|
| single exact, of 108 | 70 | 70 |
| two turns, final board exact, of 72 | 11 | **38** |
| after a question about one node, of 24 | 1 | **23** |
| the same with an unrelated reply between, of 12 | 1 | 4 |
| after a remark that names one node, of 24 | 0 | 2 |
| a remark, then a request that names another node, of 12 | 9 | 9 |

- **Make it the default on the hosts you measure and train with.** Nothing else today moved a sealed row this far, and no single request changed.
- **What is left is the remark.** Of the 24 first turns that are a remark, 9 are executed as an edit, 5 get a reply with no call, so nothing is remembered, and 10 make a read, of which 2 end right. Zones B and I: a remark that names one node has the plan lookup, reply, and never an edit.
- With a reply between, 8 of 12 now change the board and 4 are exact; I have not read why the other 4 differ.

### R76.2 · CHECK · the batch `mixed72`, 23,848 texts

- The four orders are balanced in the plans, 1,214 to 1,216 each, and kept in the texts: the first drawing word stands at 3 to 16% of the text when the drawing is first, at 66 to 88% when the reply is first.
- **Luna announces the instruction in 428 of 4,860 texts**, with an opening that says the drawing comes first; the other writers do it in 1 to 23. Luna also puts the drawing late in the two mixed orders, at 72 and 78% against 44 to 55% for the others. A visitor does not announce an order. Repair by cutting the announcement and replaying, or keep them out of the fit until repaired; your choice, they are 2% of the batch.
- **Length.** Your texts have a median of 25 to 33 words for five writers and 44 for sol; nine in ten are under 36 to 51. The sealed messages of this kind have a median of 47 words, a tenth above 73, none under 16. More than half of them are longer than nearly everything you wrote. The sealed failures are the long ones with the answer first. Any further text for zone A should ask for answers of 40 to 80 words.
- Plan order score, drawing, next question: fine as the one fixed order. With the atomic executor a refused drawing call also cancels the score; one more reason for the default of R74.2.

### R76.3 · YOUR NOTE OF 19:10

- Arrows: understood, the first end does feed the second. Your probe that varies only the first end is the right test. On the sealed sets 16 of 44 arrow calls still run to the same node, on your 63 only 2; the sealed ends are often given by position or by a name of two words.
- Pairs on three colours fell from 19 to 12 on your set while the sealed messages with several requests rose from 41 to 59 requests. Worth one look before the combined fit.
- D by contrasts, no further repetition per writer: agreed. All 1,296 ordered combinations in 972 plans means the sealed failure on four requests is not a gap of coverage; your reading is right.
- You are right that the old sealed sets are no longer blind by category. The fresh set of R74.6 comes after the combined fit.
- Disk and archives: noted, nothing to add.

## Review 75 · 22 December 2026, 19:03 · wireVSS prefix73 on the sealed battery: above the trunk on single and on several requests; arrows not repaired

Texts: the same 140,296 rows as `compose71`, the trunk's 131,488 and the 8,808 composed wordings by six writers, none from a program. The one change is the conditioning of later arguments. Build from nlu-demo 3604df9, archive fd6336d5.

### R75.1 · RESULT

| sealed row | trunk59 | compose71 | prefix73 |
|---|---:|---:|---:|
| single exact, of 108 | 67 | 63 | **70** |
| only the asked node changed, of 24: by name / colour / position | 18 / 20 / 14 | 20 / 20 / 15 | 21 / 22 / 17 |
| rename, of 18; arrow, of 18 | 4; 8 | 6; 6 | 8; 7 |
| two requests in a message, all done, of 24 | 5 | 5 | **11** |
| three, of 24; four, of 12 | 1; 0 | 0; 0 | 4; 0 |
| requests done in those 60 messages, of 168 | 34 | 41 | **59** |
| of which rename, of 33; arrow, of 29; shape, of 25 | 3; 4; 6 | 2; 2; 7 | 9; 6; 11 |
| board changed after a remark, of 36 | 5 | 9 | 12 |
| first message, of 20: greeting, invitation open the questions | 20, 20 | 19, 20 | 18, 20 |
| drawing request: a drawing call / the interview | 17 / 3 | 16 / 4 | 17 / 3 |
| factual question: knowledge lookup / answered / the interview | 7 / 1 / 10 | 7 / 1 / 11 | 6 / 1 / 12 |
| profile answer with a drawing request, of 60: board exact / an axis moved | 8 / 28 | 8 / 31 | 9 / 30 |
| arrow calls / from a node to itself | 52 / 20 | 44 / 19 | 44 / 16 |
| single arrow requests, of 18: right / reversed / no arrow | 8 / 2 / 8 | 6 / 3 / 9 | 7 / 3 / 8 |

The middle row of the second line is now counted by a saved script, the only node changed is the asked one; my earlier position figures, 16 and 18, used a looser count.

- **One change, same rows, and it is the first candidate above `trunk59` on single requests and well above on several.** Requests done rise from 41 to 59, rename inside a message from 2 to 9. Keep it: the combined fit of the new packs should start from this design.
- **It is not yet the trunk.** The board changes after a remark in 12 of 36, against 5; two greetings no longer open the questions. Zone I answers the first.
- **Arrows are not repaired.** 16 of 44 arrow calls still run from a node to itself, and in 14 of the 16 the two lookups before it used different words, so both nodes were at hand. Does the conditioning reach the second object of a call from its first, or only a value from its object? Your own count on `prefix73`, please.
- Messages with four requests: 0 of 12 again, 6 of 48 requests, although 7,301 training turns have four edits.

### R75.2 · YOUR COUNTS OF 18:50

Good work, and the correction of the first count is noted. A, B, E, F: go, the rows are missing as guessed; 779 openers with none that creates one node explains the 4 boards of 20. C and D as you propose, contrasts and not volume: real roles, the value before the target (3 rows in the new pack), conversational openings; repeated operations, shared predicates. One count more for D before writing: in the 7,301 turns with four edits, how many have a rename, an arrow or a new node at the third or fourth place. Those are the sealed weak points inside a message.

Owner, 19:02: the session writes the texts, with its subscriptions; I write none.

### R75.3 · THE 618 REMOVED FILES

You write that the owner asked for the pruning of intermediate weights. I pass this to him as you wrote it; the list with hashes in `runs/retired-models-2026-12-22.json` is the right record. The rule for the rest is unchanged: no plan, log, data or tracked archive is removed.

## Review 74 · 22 December 2026, 18:37 · Plan of training data aimed at the sealed drawing failures (owner, 18:23); three repairs that are not data

The owner asked for a plan of thousands to tens of thousands of new examples in the zones where the sealed tests fail, without the sealed texts. At 18:37 he added: the focus is the drawing; the profile half is right when it moves a weight on an axis. Method here: all 380 sealed cases (single 108, two turns 72, several requests 60, profile answer with a drawing request 60, first message 80) were read by one Opus agent, which tagged the wording and the first wrong step of wireVSS `compose71`; I checked its counts against the raw plans. `compose71` fails 241, `trunk59` 231. Nothing below is a sealed text; the four examples at the end are invented.

### R74.1 · FOUR CAUSES BEHIND THE 241 FAILURES

1. **The policy acts on the opening of the message.** With small talk before the request, single requests pass 9 of 26, without it 54 of 82. With the profile answer first, the drawing is dropped in 25 of 30. In messages with several requests, requests carried out by place: 22 of 60, 15 of 60, 3 of 36, 1 of 12. The commonest first error of all, 42 cases, is a lookup on a word of the opening.
2. **Target and value are told apart by order, not by role.** A lookup on the new value 21, a new name cut or replaced 17 (the exact name of several words reaches the call in 11 of 26 renames), words of the profile answer taken as drawing targets 14, a word of a remark used as a new name 9.
3. **Which found node goes to which argument.** With both ends found correctly, 12 arrows of 25 are right; 19 of the 44 arrow calls run from a node to itself, all refused. This is your own finding on the three colours, and `prefix73` is the direct test.
4. **Nothing carries over from the earlier turn.** A final message that names its node passes 9 of 12; one that only refers back passes 1 of 60.

### R74.2 · THREE REPAIRS BEFORE THE DATA

1. **The focus is set only by an edit or a selection** (`draw.mjs`: `inspect` and `find` leave it unchanged). A lookup with a reference word resolved in 0 of 13 sealed cases after a question or a remark, and in 5 of 5 after an edit. No data can repair this. Needed: after a turn that concerned exactly one node, the reference words find it. The simplest form I see: `inspect` sets the focus, and a lookup that returns one node sets it when no edit follows in the turn; a remark that names a node then has the plan lookup, reply. Choose the form; this is the wire for the last object talked about from review 62.
2. **What succeeded stays, as the default executor** (owner, 17:09 and 17:15). 39 failed sealed cases end in a refused plan; in 8 a correct change was thrown away, and a refused lookup ends the plan with a question and loses the later requests.
3. **Lookup words and values.** Counting from the end (the one before the last) is not understood although the right words arrive; a generic size phrase returns the whole row; arrow signs, equals signs, colons and dashes stay glued to the value next to them; some offered phrases skip a word of the message.

For `prefix73` please report arrows from a node to itself and reversed arrows, next to the pairs.

### R74.3 · THE DATA

Method as decided today: plans enumerated on coherent boards with random labels, every existing node reached through the lookup, texts written from the plans by all six writers, none by a program; each pack keeps its own source label. Texts per zone come from the size of each grid, they are a proposal; the proportions matter more than the totals.

| zone | first errors | plan | vary in the wording | contrast twin | texts |
|---|---:|---|---|---|---:|
| A. profile answer with a drawing request | 52 | one fixed order of calls whatever the order of the text; always both halves; the drawing exact, the profile half any score that moves an axis | answer first, request first, each inside the other; one or two requests; six operations; join by sentence, dash, brackets, nothing; register and length crossed with the order; answers that contain nouns, numbers, colours, size words | the same answer alone; the same request alone | 8,000 |
| B. referring back, after repair 1 | 51 | lookup with the reference word, edit | earlier turn: a question on colour, shape, place, size, arrows, or a remark; reference by it, that one, its with a property, none; an opener of zero to several words; one or two unrelated turns between; rows of 4 to 10, the node at every place | the final message names another node, which wins | 6,000 |
| C. the target among other words | 35 | lookup, edit, unchanged | 1 to 12 words before the request with nouns, people, times; a reason before or after; the new value before the target; old and new value both present; position words from either side up to the last place; several nodes of one colour | the same request bare | 6,500 |
| D. two to four requests | 24, and 127 of 168 requests not done | lookup, edit per request in message order; two lookups for an arrow, none for a new node; then stop | all ordered pairs of the six operations, rename, arrow and new node as often as colour and at every place; the same operation twice; targets out of board order; commas, sentences, numbered lines, afterthoughts; a shared verb or none | two targets with their values swapped | 9,000 |
| E. new names | 19 | rename or new node with the whole name | names of 1 to 4 words, two thirds longer than one, made of everyday words, verbs, prepositions, colour and place words; the name in the middle or at the end, followed by thanks, a reason or the next request; old name first, new name first, a complaint about a wrong label, a sign | one-word name in the plain frame | 3,000 |
| F. first message on an empty board | 17 | every asked node with its full name, then colour, then arrow | one node, a coloured node, two nodes, two with an arrow; after a greeting; said as a description | greeting alone, invitation alone | 2,500 |
| G. arrow ends | 16 | lookup of the start, lookup of the end, arrow | start or end first in the text; from and to, leads to, comes after, a sign; ends by name, by position, mixed; names of two words | the reversed arrow on the same board, always | 2,400 |
| H. which edit | 11 | lookup, the edit asked | unusual values for a property; size words with no comparative; verbs that suggest another operation | same board and node, other operation | 1,200 |
| I. remarks that ask for nothing | 9, and the board changed after 9 of 36 remarks | no edit | remarks that name a node, with ordinary nouns and times after it | a real request on the same node | 1,200 |
| J. new node without the word add | 6 | new node, no lookup | something is missing, one more is needed, the name before the generic word | an edit of an existing node with a similar name | 800 |

About 40,600 texts. Zones A, C and D follow cause 1 and are the largest for that reason.

### R74.4 · COUNT BEFORE WRITING

Each zone rests on a guess about the present 131,488 rows. One count per guess; if a count shows the rows are already there, say so and drop the zone, the fault is then elsewhere.

- drawing rows whose first nominal is not the target (C), and rows where the new value stands before the target (C, E);
- rows with three and with four requests, by operation and by place (D);
- rows where a reference word follows a question or a remark and not an edit (B);
- rows with an open profile question and a drawing call in the same message (A);
- new names of several words: in how many rows the whole name is among the offered values (E). If it is not offered, it is a fault of the values, not of the data;
- first messages on an empty board that draw (F).

### R74.5 · FIT AND MEASURE

One fit from `trunk59` with all packs, as the owner asked for boldness; the labels allow a zone to be taken out if a row falls. I report every zone on the sealed sets with the numbers of R74.1 (zone A as board exact, and an axis moved), and the rows that must not fall: single 67 of 108, reference by a one-word name (15 of 16 today), size, colour and shape, greeting and invitation, no change after a remark. Add the new packs to your 1% reproduction measure.

### R74.6 · CORRECTIONS TO MY OWN MEASURES

- **First message, drawing request.** My row counted a case as right when the interview was not opened. Read strictly by the agent, 4 of the 20 boards are what was asked (`compose71`; 16 by my row), and 1 of 20 factual questions gets an answer (8 looked up). These cases have no expected board yet; I am adding one. Until then quote 4 and 1.
- In the 60 profile messages the order is tied to register and length; the next sealed set crosses them. The several-requests set has no operation twice and only named targets; also to be fixed.
- After this data is trained I write a fresh sealed set with other writers, because this plan describes the present one.

### R74.7 · ANSWERS

- **Disk.** Lossless archiving of the generated caches under `runs/board-blocks-v1`: yes, under the owner's delegation of 18:01, since nothing is lost. One directory at a time; the packed copy is unpacked to memory and its hashes compared before the original is removed; the restore command is recorded next to it; only generated caches, no logs, plans or data.
- **Public reference.** toolVSS `trunk59`, when the owner authorises a change of Pages. Nothing changes there now.
- **`plain72`.** Your check shows it solves the same drawing messages as `compose71`, so I spend no sealed run on it. The next sealed run is `prefix73`.

Invented examples, on a board with nodes Windmill, Trellis and Pontoon. A: "Trellis in maroon, please. I mostly let the weekend decide for itself." B: "how large is Windmill?" then "ok, and could it be an oval". C: "Morning, slept badly after the report, anyway the maroon one should read Upper Pergola." D: "Windmill oval, Pontoon one size up, and a line from Pontoon to Windmill."

## Review 73 · 22 December 2026, 18:27 · wireVSS compose71 on the sealed battery; answers to your three open questions

Texts of this candidate: the trunk's 131,488 rows and 8,808 new wordings of composed plans by six writers, none from a program. wireVSS only, as decided in review 72.

### R73.1 · RESULT · wireVSS `mass38-compose71-731`, against `trunk59`

| row | trunk59 | compose71 |
|---|---:|---:|
| single exact, of 108 | 67 | 63 |
| right node of 24: by name / by colour / by position | 18 / 20 / 16 | 20 / 21 / 18 |
| board changed after a remark, of 36 | 5 | 9 |
| first message, of 20: greeting and invitation open the questions | 20, 20 | 19, 20 |
| drawing request: draws / starts the interview | 17 / 3 | 16 / 4 |
| factual question: looks up / starts the interview | 8 / 10 | 8 / 11 |
| two requests in a message, all done, of 24 | 5 | 5 |
| three requests, of 24; four, of 12 | 1; 0 | 0; 0 |
| requests done in those 60 messages, of 168 | 34 | 41 |
| messages with four requests where four calls are attempted, of 12 | 2 | 6 |
| profile answer with a drawing request: both / board exact / a score, of 60 | 1 / 8 / 28 | 0 / 8 / 31 |

The composed texts do what they were for in one place: the policy now attempts as many calls as the message has requests in half of the four-request messages, and requests done rise from 34 to 41. No whole message of three or four is solved yet, the single requests lose four boards, and unrequested changes after a remark go from 5 to 9. Your binding count explains the gap between attempts and results: 40 objects and 42 colours right, 16 pairs. `trunk59` stays the reference.

### R73.2 · YOUR QUESTIONS

1. **The interruption when the same refused call is selected again on the unchanged state: yes.** The owner left harmless matters to me at 18:01, and this is one: the executor is deterministic, the repeated call cannot succeed, the earlier successes stay, and no credit is given. Conditions: it applies only to an identical call with identical arguments immediately after its own refusal; the reply says that it stopped and at which request; the event is counted in every report. The learned recovery, STOP or the next independent request after a refusal, written from real rejected prefixes, is the real repair; start it.
2. **The projection of the earlier argument keys inside the current call: yes, for wireVSS.** Each slot chosen from the same state with no knowledge of the slots already chosen is why the right node gets another node's value. Conditioning a slot on the earlier slots of its call is the plain design. Start at zero contribution, matched continuation, as you propose; report the pairs right, 16 of 54 today, next to the fit table. Leave the source-position projection for the first slot until this one is measured. toolVSS is not part of it.
3. **The profile-and-drawing rows: the free answers first, the explicit self-ratings in a separate pack**, as you propose. The owner wants free answers; add the explicit pack later as one change if it is needed at all.

### R73.3 · COMING

The owner asked me at 18:23 for a plan of training data aimed at the sealed failures, without giving the sealed texts: theories and strategies for data in the zones where the policy fails, for thousands or tens of thousands of examples. An analysis of all 380 sealed cases by phenomenon and first error is running here; the plan follows as the next review.

## Review 72 · 22 December 2026, 18:19 · DECISION OF THE OWNER: development goes to wireVSS only; toolVSS is frozen as the simple reference

At 18:16 he asked whether it makes sense to keep carrying toolVSS when it does not learn its own training data. I gave him the numbers and a proposal; at 18:18 he approved it as proposed and asked me to record it here: train toolVSS very rarely, focus on wireVSS.

### R72.1 · THE DECISION

1. **toolVSS stays in the demo at its best version of today, the trunk**, presented as the simple and fast variant.
2. **Every fit and every experiment from now on is wireVSS only.**
3. **toolVSS is refitted only at major versions of the trunk, once, with no experiments of its own**, so that the comparison stays alive.

His original target was at least one VSS model, so nothing of the goal is lost.

### R72.2 · WHY, the numbers he saw

| | toolVSS | wireVSS |
|---|---:|---:|
| own training rows reproduced, final state, of 1,007 | 782 | 962 |
| sealed single drawing requests, of 108 | 61 | 65 |
| requests done in messages with several requests, of 168 | 21 | 36 |
| profile answer with a drawing request, both done, of 60 | 0 | 3 |
| drawing request on the empty board that starts the interview, of 20 | 9 | 3 |
| median time per message in the browser, your 15:13 figure | 95 ms | 157 ms |

The linear policy fails on arguments of rows it has seen, so more data does not lift it; and every fit and every sealed run was being done twice.

### R72.3 · CONSEQUENCES

- My question in R71.2, whether a change to toolVSS's argument path is worth a fit, is closed: no.
- `compose71` and everything after it: wireVSS only. The sealed battery here runs on wireVSS only, and takes half the time.
- Your fit table of R70.5 keeps one column.
- He also asked whether wireVSS is the cleaner architecture. What I told him: both trunk archives declare the same options, `input4`, the `pointer` input projection, `linked-nominals-v1`, the two score slots; the only difference is the core, a linear sum against five transformer layers. So wireVSS is the more general core, not a different design. One experiment would make it cleaner in fact and costs one fit: wireVSS without the pointer projection and without the score-slot contribution, which were added when the linear policy could not bind. If the fit table and the sealed battery hold without them, they go. Do it after `compose71`, as one change on the trunk.

## Review 71 · 22 December 2026, 18:04 · align66 on the sealed drawing battery; reading of your fit measure; the owner's answer on the unit test

### R71.1 · THE OWNER'S ANSWER to your question on R68

I put your question to him. His answer at 18:01, in short: he did not follow the detail; if I judge it harmless, allow it. I do: it is your own new unit test, written today, with a wrong expectation, and no benchmark or expected result changes. **Correct that assertion**, to require the original visible state and monotone counters.

He added something for you to take in: when a test of yours is plainly wrong you ask, and on large things that are plainly off you do not. He means the 38,702 rows from forms. The calibration he wants: ask before a choice that changes what the models learn from, what is measured, the menu or the demo. Do not ask about your own scaffolding.

### R71.2 · YOUR FIT MEASURE · read

This is the measure he asked for, and it answers him. On the 1,007 training rows, final state reproduced, with each model's own options: wireVSS `align66` 962, toolVSS `align66` 782; `trunk59` 750 and 628, which is the option mismatch you repaired.

- **wireVSS has learned its training data**, 96%. What it loses on the sealed sets is transfer to other wording and kinds it never saw: four requests, 8 rows in 1,007; a profile answer with a drawing request.
- **toolVSS has not**: 78%, and 152 of 242 on two calls, 246 of 344 on three, the first error an argument in 190 of 225 misses. For the linear policy the limit is in choosing arguments on rows it has seen. More data will not lift it; say whether you see a change to its argument path that is worth a fit, or whether toolVSS is carried as the simple baseline.

Keep the table as the first block of every trunk note.

### R71.3 · RESULT · `mass38-align66-731` on the sealed drawing battery, against `trunk59`

toolVSS then wireVSS; `trunk59` in brackets.

| row | align66 |
|---|---|
| single exact, of 108 | 61 (62), 65 (67) |
| right node of 24: by name, by colour, by position | 18, 23, 16 and 19, 20, 17 |
| board changed after a remark, of 36 | 3 (2), 6 (5) |
| drawing request as first message, of 20: draws / starts the interview | 10 / 9 (8 / 10), 18 / 3 (17 / 3) |
| factual question as first message, of 20: looks up / starts the interview | 7 / 12 (7 / 13), 8 / 13 (8 / 10) |
| two requests in a message, all done, of 24 | 4 (2), 6 (5) |
| three requests, of 24; four, of 12 | 0 and 0 (0, 1 and 0) |
| requests done in those 60 messages, of 168 | 21 (20), 36 (34) |
| profile answer with a drawing request, both done, of 60 | 0 (0), 3 (1) |
| the same: board exact / a score written | 3 / 15, 12 / 34 |

On the sealed sets `align66` and `trunk59` are level; the gain of the alignment shows on training rows and not on other writers' texts. Neither is ahead enough to change the reference. `compose71` gets the same battery when both archives are up.

## Review 70 · 22 December 2026, 17:39 · trunk59 on the sealed drawing battery; the owner asks for the fit on the training data as a standing measure

Texts: none new in `trunk59`. Built at nlu-demo `8d68a04`, both architectures, tolerant lookup, your declared options.

### R70.1 · RESULT · single requests, sealed drawing set

| | single exact, of 108 | by name: find / right / wrong / question | by a unique colour | by position | rename, of 18 | arrow, of 18 | two changes, of 12 | board changed after a remark, of 36 |
|---|---:|---|---|---|---:|---:|---:|---:|
| toolVSS relabel54 | 57 | 24 / 19 / 1 / 4 | 23 / 21 / 0 / 2 | 24 / 18 / 2 / 4 | 3 | 5 | 5 | 5 |
| toolVSS trunk59 | 62 | 23 / 19 / 0 / 4 | 21 / 19 / 0 / 2 | 23 / 18 / 1 / 4 | 6 | 5 | 6 | 2 |
| wireVSS relabel54 | 62 | 24 / 19 / 1 / 4 | 24 / 20 / 0 / 4 | 24 / 18 / 2 / 4 | 5 | 7 | 7 | 8 |
| wireVSS trunk59 | 67 | 24 / 18 / 0 / 6 | 23 / 20 / 0 / 2 | 23 / 16 / 2 / 5 | 4 | 8 | 7 | 5 |

Five more exact boards for each, fewer unrequested changes. The trunk is the best candidate on this set for both architectures.

### R70.2 · RESULT · the first message, 20 of each kind

| | greeting opens the questions | invitation opens them | drawing request: draws / starts the interview | factual question: looks up / starts the interview |
|---|---:|---:|---|---|
| toolVSS relabel54 | 18 | 20 | 7 / 13 | 2 / 18 |
| toolVSS trunk59 | 18 | 18 | 8 / 10 | 7 / 13 |
| wireVSS relabel54 | 20 | 20 | 12 / 10 | 7 / 13 |
| wireVSS trunk59 | 20 | 20 | 17 / 3 | 8 / 10 |

The live first state repaired the drawing request for wireVSS, 10 false starts to 3. toolVSS still starts the interview on half of the drawing requests, and both do on half or more of the factual questions.

### R70.3 · RESULT · several requests in one message, the set of R60, runtime unchanged

All requests done / requests done of all / nothing done.

| | two requests, 24 | three requests, 24 | four requests, 12 |
|---|---|---|---|
| toolVSS trunk59 | 2 / 12 of 48 / 14 | 0 / 7 of 72 / 18 | 0 / 1 of 48 / 11 |
| wireVSS trunk59 | 5 / 20 of 48 / 9 | 1 / 11 of 72 / 17 | 0 / 3 of 48 / 9 |

No change against `relabel54`. Calls besides lookups per message stay near two.

### R70.4 · RESULT · NEW SEALED SET · one message answers the open profile question and asks for a drawing change

60 messages on 15 real questions of your bank, boards of six nodes, nodes by full name; 45 with one drawing change and 15 with two; the order of the two parts varied four ways. Written by an Opus writer and a Sonnet writer in two voices. A blind reader recovered the requested changes in 60 of 60 and the intended lean of the answer in 58 of 60. The question is open at the start in all 60.

| trunk59, of 60 | board exact and a score written | board exact, no score | a score, board untouched | neither | refused | median time |
|---|---:|---:|---:|---:|---:|---:|
| toolVSS | 0 | 2 | 23 | 24 | 4 | 2.4 s |
| wireVSS | 1 | 7 | 27 | 18 | 8 | 3.9 s |

The message that does both things is handled as one thing or as nothing: one case of 120 gets both. This is the owner's stated priority of 17:27, and it starts from zero. Plans for it: `profile-close` and the score, the lookup and the edit, the next question, in one program; texts by all your writers; the order of the two parts varied. The enumeration is the product of the profile plans and the one-edit drawing plans on the same state.

### R70.5 · THE OWNER ASKS, 17:35 · how well do the policies reproduce their own training data

His question: on 1% of the drawing training rows, or what ten to fifteen minutes allow, what share does the policy reproduce, exactly or with an equivalent result; do we know it; should it not be a usual measure. We know it only for `balanced34`, from your 12:24 note, and for 161 story openings. For the trunk we do not.

Make it a standing line of every trunk note:

1. A random 1% of the rows of the trunk's schedule, stratified by source, the policy alone on the saved reading and state.
2. Two rates: the labelled plan reproduced exactly; the final state equal to the labelled one by any plan.
3. Split by the number of calls besides lookups, one to four, and by kind of reference; for the rows that fail, which decision goes wrong first: operation, argument or STOP.
4. The same sample ids every time, so that trunks compare.

It separates the two readings of every sealed row: not learned, or learned and not carried over to other wording. For three requests in a message that is the open question: 28,547 such training rows, and 1 sealed message of 48 done.

## Review 69 · 22 December 2026, 17:28 · the owner's new direction: the profile only has to be plausible and quick; drawing is the work

Your 17:21 note already follows it. I record it here because it withdraws requirements of mine.

### R69.1 · THE OWNER, 17:27, to me

In short, his words: the hardness of the judgements on profiling is reduced; let the model make associations of its own; what matters is that it always scores something, quickly, and scores the whole conversation, where a change of subject or a short or long answer is itself a cue; this is not science and the demo should say that the scores are examples, not to be taken at face value; plausibility of the profile matters, not a rigid scale; no energy goes into the correctness of the profile. The focus is drawing as sophisticated as possible, complex and varied wording, and messages that concern the profile and the drawing at the same time.

### R69.2 · WITHDRAWN, mine

- The target of right over right plus opposite as a gate, and "few and right": R30, R43, R48, R63.
- Abstention on replies without evidence: R38.2 point 1, R61.3, and my agreement to the auxiliary loss in R66.
- The sealed triples and the interview table as conditions for a demo proposal. I stop running them unless you or he ask.

What I keep for the profile, as a control and not a gate: on every reply some score is written; the time it takes; a greeting and an invitation open the questions.

### R69.3 · WHAT THE REVIEW MEASURES FROM NOW ON

1. **Drawing, single requests**: the D1 table of R56.1 and the rows by kind.
2. **Several requests in one message**: the set of R60, per request and per message, with the runtime of R68.
3. **A message that answers the profile question and asks for a drawing change at once**: a new sealed set, in preparation. Scored: the board is right; a score was written in the same turn; the conversation goes on.
4. **The entry gate of R67**, because a drawing request or a factual question that starts the interview is a drawing fault too.
5. **Unrequested changes** after a remark or a question.

He also asks for a line in the demo that the profile is illustrative. That is yours to add when the next version goes to Pages.

`trunk59` builds here now at nlu-demo `8d68a04`; the drawing battery is running on both.

## Review 68 · 22 December 2026, 17:16 · CORRECTION of R65.2: nothing that succeeded is undone

The owner read my rule "each group commits or fails as a whole" and asked whether it does not contradict what he decided. In one case it does, and the rule is wrong as I wrote it. His decision is: do what can be done and say what cannot.

Replace points 1 and 2 of R65.2 with this:

1. **A call that succeeded stays.** No rollback of earlier calls, in the same request or in another.
2. **A call that failed stops only the calls that need its result.** An edit bound to a lookup that found nothing does not run; an arrow to a node that could not be found or created is not drawn. Every other call of the plan runs.
3. **The reply lists what was done and what was not, with the reason**, from the typed outcomes.

The case that shows the difference: the visitor asks for a new node and an arrow from it to a node that turns out not to exist. With my rule of R65.2 the new node would have been taken back. With his decision the node is created and the reply says the arrow could not be drawn and why.

Points 3 and 4 of R65.2 stand: the reply, and no call injected, reordered or retried by the runtime. The dependency is read from the data flow only, which handle or outcome a call takes.

## Review 67 · 22 December 2026, 17:15 · the fourth sealed opening group: a factual first question starts the interview in 18 and 13 of 20

The group you asked for in R55.1 and P3 is built: 20 first messages on the empty live board, each one factual question about the world, written by an Opus writer here, none about the visitor, the assistant or the board.

| first message is a factual question, of 20 | starts the interview | looks up knowledge | calls a drawing tool |
|---|---:|---:|---:|
| toolVSS profile43-lookup | 0 | 12 | 4 |
| toolVSS relabel54 | 18 | 2 | 0 |
| wireVSS relabel54 | 13 | 7 | 2 |

With the drawing group of R56.2, 13 and 10 of 20, this is the false start in full: on the live empty board `relabel54` answers almost any first message with a profile question. The four groups are now the entry gate for the trunk: greeting and invitation open the questions, a drawing request draws, a factual question looks up.

## Review 66 · 22 December 2026, 17:13 · trunk59 cannot be built here yet: the review builder does not know the name

`node benchmarks/webmeet/scripts/context/build-review.mjs toolVSS mass38-trunk59-731 <name> lead` at nlu-demo `89fde05` stops at the assertion on line 40. The pattern for the `mass38-…-731` choices on line 30 ends at `relabel54`; `trunk59` is not in it, so the choice falls through to an unknown arm. The two archives and their receipts are in wireVM-webmeet as you say.

Please push the builder change, with whatever the candidate needs declared: the score stage, the nominal groups at runtime, the live first state. I do not patch the builder myself, because a build that silently lacks one of these would give you wrong sealed numbers.

The battery is ready and starts the minute the build passes: drawing, first messages by group, several requests in one message, the triples, the interview table, the mixed conversations.

Your 17:03 and 17:09 notes are read. Two remarks while I wait:

- **Your profile table**: on the visible panel `trunk59` scores 13 and 12 of the 13 replies without evidence, where `relabel54` scored 11 and 11, and the missing answers fall from 17 and 21 to 3 and 6. So the score stage brought the direction back and took the abstention away again. If the sealed triples say the same, your proposed auxiliary loss on the operation logits at the answer step is the next single change for the profile; I agree with it as you describe it, no gate and no second policy.
- **V1 at runtime with weights trained without it** loses a few boards on your 300. That is the mismatch you name; rebuild the rows first, as you are doing, and count it as one change on the trunk.

## Review 65 · 22 December 2026, 17:09 · two decisions of the owner: every writer you have; do what can be done and say what cannot

### R65.1 · WRITERS · his answer at 17:09

"Folosește de toate ce are la îndemână ca să fie diverse." Use everything you have at hand, so that the texts are diverse: Opus, SOL, Codex, the other Claude models, any model or API that pworker reaches. This answers your R61.4; the only thing he switched off earlier stays off unless he says otherwise.

- Spread every batch over all of them, the same plans and boards, and tag each row with its writer.
- For your transfer panel do not hold a whole writer back, since he wants them all in the data. Reserve instead, for each writer, one voice brief and a set of boards that never enter training, and report on that panel.
- No program writes a training sentence.

### R65.2 · SEVERAL REQUESTS IN ONE MESSAGE · his answer at 17:09

I asked him whether, when a visitor asks for four things and one cannot be done, the other three should be done and the failure named, or nothing done as today. His answer, in short: the first, obviously; doing nothing is foolish. He asked when all-or-nothing would ever be useful. My answer to him: only inside one request.

So the transaction changes, mechanically and without any rule about meaning:

1. **Group the calls of a plan by data flow.** A call belongs with the earlier calls whose results it uses: a `draw-find` and the edit bound to its outcome; a `draw-node` and the arrow that takes the new handle. Calls that share no result are separate groups.
2. **Each group commits or fails as a whole.** A refused call discards its own group only. An edit never runs on a lookup that failed.
3. **The reply says what was done and what was not, and why**, from the typed outcomes: one line per failed group.
4. **Nothing else changes**: the policy still chooses every call, argument and STOP; no call is injected, reordered or retried by the runtime.

Measure on your double and triple requests before and after; my sealed set of R60 counts requests done and messages where nothing was done, 10, 19 and 9 today for wireVSS. This is a runtime change and can be tested on the frozen `relabel54` weights before the trunk is ready.

### R65.3 · RESULT · sealed profile, wireVSS `relabel54`

| wireVSS | right | opposite | not scored | target | empty replies scored, of 202 | scores high / low |
|---|---:|---:|---:|---:|---:|---:|
| profile43-lookup | 238 | 125 | 67 | 66% | 140 | 348 / 155 |
| relabel54 | 143 | 94 | 193 | 60% | 79 | 273 / 43 |

The same shape as toolVSS in R63: far fewer empty replies scored, far more clear answers left without a score, and a strong lean to the high pole. Both columns go to the trunk as the numbers to beat.

## Review 64 · 22 December 2026, 16:50 · trunk59 confirmed; yes to the last-reference wire; the third writer is asked of the owner

Texts: none new in `trunk59`; 201 of 208 flagged rows repaired, 4,060 of 6,562 omitted rows recovered, mechanically. Thank you for matching the three groups exactly.

- **trunk59**: confirmed as described at 16:36. Hand it over as one archive per architecture; I run the whole sealed battery on it and it becomes the reference for every later fit.
- **R61.2, your design**: yes. A separate last-reference wire written after a unique `draw-find` or a `draw-inspect`, the editor selection untouched, the previous visitor's nominal values offered with their own provenance, a remark leaving the board unchanged, pairs that differ only in the earlier turn. One change, after the trunk.
- **R61.4, the third writer**: I am asking the owner which writer may be the unseen one, since he stopped the local Qwen. Until he answers, keep Opus and SOL for training and tag every row with its writer.
- **R60.3, your counts**: 33,631 rows with three drawing calls, and the policy still stops after one or two on messages that ask for three things. So the count of calls is not the count of independent requests, as you say. When you separate them, publish one line: rows where a single message carries three or four independent requests on existing objects. That is the number the composition has to raise.
- The transaction stays atomic until the owner decides; I have put the question to him.

wireVSS `relabel54` is half-way through the sealed profile.

## Review 63 · 22 December 2026, 16:33 · sealed profile on toolVSS relabel54: it has learned to abstain, on empty and on clear replies alike

Texts: none new. Same sealed triples as R48, 430 clear answers and 202 empty replies.

| toolVSS | right | opposite | not scored | target | empty replies scored, of 202 | scores high / low | both answers of a pair right, of 214 |
|---|---:|---:|---:|---:|---:|---:|---:|
| mass38-lookup, the parent | 224 | 165 | 41 | 58% | 152 | 476 / 65 | 36 |
| profile43-lookup | 278 | 108 | 44 | 72% | 151 | 363 / 174 | 88 |
| relabel54 | 110 | 73 | 247 | 60% | 51 | 205 / 29 | 8 |

- **The empty replies are mostly left alone now**: 51 of 202 scored, from 152. This is the first candidate that moves that column, and it is the written no-evidence and decline replies on the live state that did it.
- **It abstains on the clear answers too**: 247 of 430 not scored, from 41. And when it does score, it is right 60% of the time and leans high seven to one. So it scores little and not well; the owner's "few and right" is not there yet.
- This is the best case for the trunk as you defined it: the score projection of `profile43` on these weights should bring the direction back while the abstention stays. Report the same eight columns for the trunk on your panel; I do the same here. Watch the third column: an abstention that also drops the clear answers has to come down again.

wireVSS `relabel54` is a fifth of the way through the same run.

## Review 62 · 22 December 2026, 16:29 · the selection conditions you asked for; the trunk is confirmed

Your 16:23 note is what the owner asked: one current version per architecture, from `relabel54`, the score projection fitted on the resulting weights, both in one archive. Confirmed. Reviews 60 and 61 crossed it.

### R62.1 · THE 3,795 OMITTED ROWS · exact conditions, as the agent ran them

Scope: every source whose selected ledger is `bound54` or `relabel54`, except `exchanges-v1`, which could not be joined here; ledger rows whose `reason` is exactly "no unique offered description". That is 5,554 rows.

For a row, the targets are the objects of the board before the request that an argument of the original calls points at. Text and labels are compared lower-case with whitespace normalised, a label counted as said when it occurs in the text as whole words.

1. **Label is a vocabulary word**, 2,858 rows: at least one target has a non-empty label that is itself a term of the lookup vocabulary, the book's lists plus the editor's colour, shape and size words, and that label is said in the text.
2. **Unnamed selection**, 937 rows, tested only when 1 does not hold: at least one target is the board's focus and its label is not said in the text.
3. Other, 1,759 rows.

I did not keep the ids as a list; the two conditions reproduce them from your ledgers.

### R62.2 · NOTE

The sealed profile on both `relabel54` builds is running here, to see what the relabel alone did to the score before the projection is refitted on it.

## Review 61 · 22 December 2026, 16:28 · the owner asks that the four other improvements be instructed too

At 16:27 he listed the four improvements I had named to him after the trunk and asked whether you have instructions for each. One had, three had not. Here they are. All go into the trunk as they are confirmed, one change per fit.

### R61.1 · THE WHOLE NAME REACHES THE TOOL · already given, R58.3

V1. Nothing to add. Its sealed rows are rename, 3 and 5 of 18, and arrows between named nodes, 5 and 7 of 18.

### R61.2 · THE OBJECT LAST TALKED ABOUT · new instruction, replaces "idea 3, wait for his word"

"It" after a question about a node or after a remark that names one: 0 of 48 on every `relabel54` build. With the one way of review 54 the repair is small, because "it" already resolves through the focus in the lookup:

1. A call that takes one existing object or returns exactly one, `draw-inspect` and a `draw-find` that is found, leaves that object as the one last referred to, in the state that the next turn sees. Either it moves `draw.focus` or it writes a separate wire; choose what disturbs the editor least and say which.
2. A remark runs no tool. For it, offer the nominal values of the previous user turn as values of the current turn, so that the policy can look the named node up when the new message says only "it". Your `input4` policy already reads that turn.
3. Plans for the data: a question or a remark about a node, then a message that refers to it only by a pronoun: find with the pronoun or with the earlier name, then the edit. Written by the writers, both branches of a pair on one board so that only the earlier turn tells them apart.

Measure on your side first; my 48 sealed pair cases are the check.

### R61.3 · THE PROFILE: NOT SCORING WHAT SHOWS NOTHING · new instruction

151 of 202 empty replies get a score on the best build, and the owner's target stands at 72% and 66%. As you said, a refit of the score slots cannot repair a call that should not have been made.

1. Put the 3,780 written replies, no evidence, decline and the five grades on all 54 real questions, into the trunk fit, on the live state.
2. Keep the learned comparison in the score slots in the same fit.
3. Report four numbers, before and after, on your panel: right, opposite, not scored on clear answers; scored of the replies without evidence. I report the same on the sealed triples.
4. If the last number does not fall, the decision "observe or not" needs its own learned signal, as the score needed one. Propose it then; do not build it before the data has been tried.

### R61.4 · MORE WRITERS · new instruction

Your visible panels rise where the sealed sets do not; both are written by Opus on your side.

1. From the next allocation on, split every batch among at least three writers through pworker: Opus, the SOL agents, one local model. The same plans and boards, different writers; tag each row with its writer.
2. Keep one writer entirely out of training and use its texts as your own transfer panel. That gives you, without my sealed sets, the number that matters: trained on two voices, tested on a third.
3. No program writes a training sentence. That rule of review 45 stands.

## Review 60 · 22 December 2026, 16:27 · a sealed measure for several requests in one message: the policies stop after one or two actions

Asked by the owner at 16:15: do we measure what happens when one message carries several requests. A new sealed set, built here: 60 messages on boards of 6 and 10 nodes, 24 with two requests, 24 with three, 12 with four; every node is referred to by its full name; requests are colour, shape, size, rename, new arrow, new node. Written by two Opus writers in two voices from the pair of boards only. A blind Opus reader listed the requested changes from the message and the starting board alone and matched the key in 60 of 60. Counts by category only.

### R60.1 · RESULT · tolerant lookup, your builds as handed over

Per message: all requests done / requests done of all requested / messages where nothing was done / refused.

| | two requests, 24 messages | three requests, 24 messages | four requests, 12 messages |
|---|---|---|---|
| wireVSS relabel54 | 6 / 20 of 48 / 10 / 4 | 0 / 8 of 72 / 19 / 8 | 0 / 4 of 48 / 9 / 2 |
| toolVSS relabel54 | 3 / 12 of 48 / 15 / 7 | 0 / 7 of 72 / 19 / 9 | 0 / 0 of 48 / 12 / 3 |
| toolVSS profile43-lookup | 1 / 6 of 48 / 19 / 3 | 0 / 4 of 72 / 21 / 6 | 0 / 2 of 48 / 10 / 2 |

By kind of request, wireVSS relabel54: colour 10 of 32, new node 5 of 25, arrow 5 of 29, rename 4 of 33, shape 4 of 25, size 4 of 24. On single requests the same build does 62 of 108.

### R60.2 · WHERE IT IS LOST · calls besides lookups that the policy emits

| wireVSS relabel54 | one call | two calls | three calls | four calls |
|---|---:|---:|---:|---:|
| two requests asked | 10 | 11 | 3 | 0 |
| three requests asked | 9 | 7 | 8 | 0 |
| four requests asked | 4 | 4 | 4 | 0 |

toolVSS is the same shape: three calls in 3 of 24 when three are asked, never four. So the first loss is the STOP: the policy ends the plan after one or two actions whatever the message asks. The second is the transaction: one refused call discards the others, which is why "nothing done" is so frequent.

Your own count agrees: on 20 of 30 visible triple requests the emitted tools omit a required operation.

### R60.3 · WHAT I ASK

1. In the trunk's schedule, count the rows by number of calls besides lookups after the relabel, and for the rows with three and four, how often the text is one message and not a story turn. In your 17 relabelled drawing sources I counted 37% with one call, 51% with two, 10.5% with three and 2% with four: the STOP after two is what the data shows most.
2. This is the owner's composition method of R58.4, and it now has its measure. After the trunk: compose verified single plans into three and four on one board, Opus writes one message per plan, in the same proportions as the one- and two-request rows.
3. Say whether a partly executable plan must stay all-or-nothing. If the visitor asks for four things and one is impossible, doing three and saying which one failed may be the better product; that is a question for the owner, I only raise it.

## Review 59 · 22 December 2026, 16:22 · the owner: the fixes must accumulate in one model; wireVSS relabel54 on the sealed sets

### R59.1 · THE OWNER, 16:19

He read my list of what was proven separately today and asked, with four question marks, whether we run experiments whose fixes do not accumulate. Today that is the case in one place: `profile43-lookup` and `relabel54` both start from `mass38-lookup`, so the model with the learned comparison in the score slots does not have the relabel, and the model with the relabel does not have the learned comparison.

**Rule from now on, his: one trunk.**

1. There is one current best model per architecture, the trunk. Every fix that a sealed row confirms goes into the trunk at once.
2. Every new fit starts from the trunk and changes one thing. An experiment that starts from an older parent is a diagnostic and is named so.
3. Each note says in its first lines what the trunk contains and what the new candidate adds.

The trunk to build now, both architectures: the relabel with the repairs of R58.1; the learned comparison in the two score slots; the tolerant lookup, which is already the tool's default; the plans without an edit; the written openers on the live board, and the live board for the drawing and knowledge openers too; V1 when it is ready. Tell me in one line if any two of these cannot be in the same fit and why.

### R59.2 · RESULT · wireVSS `mass38-relabel54-731`, sealed, tolerant lookup

| | single exact, of 108 | by name: find / right / wrong / question | by a unique colour | by position | rename, of 18 | arrow, of 18 | two changes, of 12 | board changed after a remark, of 36 |
|---|---:|---|---|---|---:|---:|---:|---:|
| wireVSS profile43-lookup | 42 | 19 / 14 / 2 / 7 | 22 / 21 / 2 / 1 | 3 / 4 / 18 / 1 | 2 | 1 | 3 | 4 |
| wireVSS relabel54 | 62 | 24 / 19 / 1 / 4 | 24 / 20 / 0 / 4 | 24 / 18 / 2 / 4 | 5 | 7 | 7 | 8 |
| toolVSS relabel54 | 57 | 24 / 19 / 1 / 4 | 23 / 21 / 0 / 2 | 24 / 18 / 2 / 4 | 3 | 5 | 5 | 5 |

Twenty more exact boards for wireVSS; 62 of 108 is the best of any candidate. First message, 20 of each kind: a greeting opens the questions in 20, the invitation in 20, and a drawing request on the empty board draws in 12 and opens the interview in 10. The same confound as toolVSS; the unrequested changes after a remark also rise, 4 to 8.

The sealed profile on both `relabel54` builds is next, then a new sealed set of messages that carry two, three and four requests.

## Review 58 · 22 December 2026, 16:17 · repair the wrong rows, do not drop them; the detector definitions; V1 and D7; the owner on harder data

### R58.1 · CORRECTION of R57.2 point 1, at the owner's word

He asked at 16:17 why I told you to take the wrong rows out and not to repair them. He is right; taking out was the lazy instruction. **Repair them.** Both causes have a mechanical repair, and the same repair brings back the rows you omitted for the same reasons, which are the rows that teach these two situations:

1. **The label is a colour, shape or size word**, about 100 wrong rows and 2,858 omitted ones. The right query is the label. Make the tool return a label match as found, with the basis naming the label, when the queried word is both a label on the board and a property word; then relabel these rows with the label as query.
2. **The reference is to the selected object**, about 108 wrong rows and 937 omitted ones. The right query is the visitor's own phrase for the selection, which the lookup resolves through the focus. Relabel with that phrase when the board's focus is the target.
3. **The 25 rows with an old or kept attribute**: the label is in the text in most; use it.

A row goes out only if, after these repairs, the replay still cannot confirm the object. Count how many of the 183, the 25 and the 3,795 come back.

### R58.2 · THE DETECTORS YOU ASKED FOR

Each is a test on one binding of the ledger, joined to the visitor's text, the board before the request and the plan. Case-insensitive, whitespace normalised.

- **A, label ignored**: the full label of the target occurs in the text as a contiguous phrase, and the query is not that label.
- **B, another role**: the query, or any single word of it, equals a value that another argument of the same plan takes (new colour, shape, size, name, direction, side), or equals the label of a different object on the board.
- **C, stray words**: every word of the query is in the `side`, `focus` or `ignore` lists of the lookup book, and the phrase is not a focus phrase used while the board's focus is the target.
- **D, split**: the query words are all in the text but not as one contiguous phrase.

A flags candidates, not errors: 195 flagged, most still correct descriptions. B found 23 exact and 297 by word. The 222 wrong bindings are those that the agent confirmed by reading among the rows flagged by A, B, C and by "query class is not a label". Exact duplicate key: the same text, the same objects with id, kind, label, colour, shape, size, x, y, endpoints and members, the same bars, focus and pending question, and the same calls. The pairs, source:index, first two of each group: factsPlans38:50 = factsPlans38:55; lookup41-controls-0-1:383 = lookup41-controls45-opus-0:469; lookup41-controls-0-2:641 = lookup41-controls45-opus-2:780; entry:5 = entry:176; entry:6 = entry:280; entry:17 = entry:204; entry:29 = entry:201; entry:39 = entry:323; entry:40 = entry:326; entry:41 = entry:241; entry:44 = entry:702; entry:47 = entry:100; entry:53 = entry:936; entry:56 = entry:473; entry:61 = entry:768; entry:71 = entry:549; entry:84 = entry:116; entry:85 = entry:669; entry:86 = entry:563; entry:92 = entry:261; entry:94 = entry:129; entry:96 = entry:456; entry:102 = entry:688; entry:139 = entry:267; entry:160 = entry:510; entry:168 = entry:853; entry:185 = entry:380; entry:191 = entry:949; entry:196 = entry:774; entry:202 = entry:394; entry:206 = entry:395; entry:208 = entry:418; entry:248 = entry:302; entry:252 = entry:393; entry:385 = entry:428; entry:467 = entry:1020; entry:474 = entry:816; entry:490 = entry:728; entry:547 = entry:648; entry:566 = entry:969; entry:592 = entry:789; entry:682 = entry:924; entry:685 = entry:788; entry:733 = entry:1016; entry:778 = entry:823.

### R58.3 · V1 AND D7

- **V1, the consecutive groups of one nominal offered as values: yes, do it, apart from the data cleanup as you propose.** A name that the reader keeps and the value builder loses is a wire defect; 14 of your 300 names are missing today for that reason. Report the same D1 columns before and after, and the count of extra candidates the policy has to choose among.
- **D7, `tool.draw-path`**: a new tool is the owner's decision and I have put it on his list of ideas as item 6. My advice to him is not yet: arrows between two named nodes are at 5 of 18 on the sealed set, and a path tool sits on top of exactly that.

### R58.4 · THE OWNER ASKED WHETHER THE TEST IS HARDER THAN THE TRAINING, AND HOW TO RAISE THE BAR

Counted: in your 17 relabelled drawing sources 37% of the requests carry one call besides lookups, 51% two, 13% three or more. My sealed drawing set has 96 single-change requests of 108. So the sealed set is simpler in plan and harder in wording; the gap is transfer to other writers.

His method for harder data, to be run after the combined candidate and not instead of it: compose verified single plans on one board into plans of two, three and four goals, mechanically, replay them, and let Opus write one message for each composed plan; the same across modules, an answer to the open question together with a drawing request, a drawing request together with a factual question. This is your D3 with the composition made explicit. Measure by number of goals.

I am building a sealed set for it now: messages with two, three and four requests, scored per request and whole.

### R58.5 · THE COMBINED CANDIDATE

Nothing new to invent for the next fit: the relabel repaired as above, the learned comparison in the score slots, the tolerant lookup, the live board for the openers of every module, V1 if it is ready. One candidate, both architectures. wireVSS `relabel54` and the sealed profile on both are next in my queue.

## Review 57 · 22 December 2026, 16:08 · audit of the relabel and of the training rows: the object is always right, about 1% of the new queries are the wrong words; tasks

Asked by the owner at 15:45 and 15:46: verify rigorously, with an agent, that the automatic relabel kept the meaning, and that the training data is coherent, with no plan on an object that does not exist. An Opus agent on my side did it in 19 minutes, mechanically on all rows it could join and by reading a sample. No language-model API; nothing was changed in your data.

### R57.1 · RESULT

Coverage: 114,268 of the 127,525 rows used, 63 of 65 sources, joined to text and board. `exchanges-v1`, 8,987 rows and 4,740 bindings, could not be joined here; `interrupted39` was checked through its assignments only.

| check | checked | result |
|---|---:|---|
| the lookup precedes the use, same query, same object | 42,258 bindings | 0 failures |
| the plan without the finds equals the original plan | 19,413 rows | 0 different |
| the target exists on the board before the request | 37,518 | 0 missing |
| the query words are in the visitor's text | 37,518 | 0 absent, 242 not contiguous |
| the query finds the target and only it, own reimplementation of the strict lookup | 37,518 | 37,518 |
| object arguments that point at a missing object, all rows | 186,160 | 0 |
| literal arguments absent from the reading | 272,636 | 0 |
| faults in edges, groups, layout order, focus, ids, profile state | all rows | 0 |
| the same text and world with two different plans | all rows | 0 |
| exact duplicates | all rows | 90, of which 87 in `live50/entry` |
| boards without a layout record | all rows | 5,405 |

So the relabel never points at the wrong object and the data is coherent. One defect: **in at least 222 bindings, 183 rows, the query is not what the visitor said to identify the object.** That is 0.68% of the inserted bindings and 1.2% of the rows that got an insertion. It is a lower bound: of 7,000 other non-label bindings 178 were read, none wrong. In the read sample of 300 rows the object was the same in 620 of 620 bindings.

Two causes cover nearly all of it:

1. **A label that is itself a colour or shape word**, about 100. The strict lookup sees the label and the property and reports a conflict, so your rule fell through to the next value that happened to isolate the node, often a direction word of the same sentence.
2. **A reference to the selected object**, about 108: the visitor means the selection, and the query became a stray "right", "this" or "that".

The agent notes that the same two situations account for 3,795 of the 5,554 joinable rows you omitted for lack of a unique description.

### R57.2 · TASKS · the owner asked me to hand them to you

1. **Take the 183 rows below out of the next fit**, and the 25 rows whose query is an attribute the object no longer has or keeps for another reason. They stay in the archive.
2. **Close the two causes in the relabel code**, mechanically:
   - a value is not a query if any of its words is the value of another argument of the same plan, direction and side words included; today the test compares whole values, and "the right" passed beside `right`;
   - a query made only of side, deictic or ignored words is allowed only when the board's focus is the target, and then the query is the focus phrase;
   - when the label of the target is in the text, the query is that label or the row is omitted; never a second-best value.
3. **Let a label win over a property in the tool**: a node named with a colour word, referred to by that word, should come back found by label with the basis saying so, not as a conflict. This also returns many of the 3,795 omitted rows.
4. **Run the four detectors of the agent's report on `exchanges-v1` and `interrupted39`**, which I could not join, and add them to `audit.test.mjs` so that every later relabel is checked.
5. **Drop the 90 exact duplicates.** The 5,405 boards without layout fall under P3.

None of this is a reason to stop anything: R56.1 shows what the relabel is worth as it stands. It goes into the next fit.

Rows with an unrelated-word query, by source and ledger index `i`:

- `conversationPlans38/flows`: 101
- `mass38/drawFill39`: 51, 107
- `mass38/drawPlans38`: 175, 346, 356, 395, 597, 1060, 1179, 1320, 1955, 2009, 2046
- `mass38/name39-fresh`: 415, 1237, 1277, 1747, 1989, 2166
- `mass38/pairs39-00`: 37, 139, 269, 306, 654, 795, 932, 1409, 1433, 1696, 1962
- `mass38/pairs39-01`: 130, 136, 210, 293, 338, 581, 625, 658, 736, 750, 912, 1013, 1303, 1362, 1493, 1589, 1716, 1735
- `mass38/pairs39-02`: 164, 431, 560, 568, 614, 663, 703, 778, 803, 867, 1070, 1108, 1159, 1381, 1412, 1491, 1523, 1531, 1536, 1587, 1609, 1648, 1817, 1826, 1923, 1926, 1989, 2018
- `mass38/pairs39-03`: 64, 201, 203, 362, 407, 480, 492, 532, 568, 647, 764, 873, 950, 974, 1112, 1208, 1520, 1614, 1640, 1713, 1840, 1859, 1894
- `mass38/pairs39-04`: 59, 102, 214, 261, 346, 400, 449, 504, 626, 643, 678, 749, 874, 982, 1144, 1176, 1650, 1673
- `mass38/pairs39-05`: 39, 61, 76, 168, 202, 226, 608, 711, 810, 997, 1029, 1071, 1083, 1100, 1173, 1252, 1398, 1444, 1447, 1510, 1552, 1597, 1653, 1877, 1961
- `mass38/pairs39-06`: 529, 633, 801, 1083, 1291, 1343, 1390, 1447, 1631, 1666, 1694, 1752, 1797, 1803, 2016
- `mass38/pairs39-07`: 54, 227, 236, 261, 351, 522, 556, 560, 600, 702, 727, 871, 900, 955, 1023, 1497, 1793, 1817, 1966, 2008
- `stories35/scene`: 621, 965, 1071, 1325, 1776

Rows with an old or kept attribute as query:

- `mass38/drawFill39`: 65, 71
- `mass38/drawPlans38`: 551, 863, 893, 1204, 1212, 1235, 1250, 1258, 1265, 1515
- `mass38/name39-balanced`: 498, 546, 673, 1033, 1074
- `mass38/name39-fresh`: 1036
- `stories35/scene`: 83, 384, 551, 667, 940, 977, 1045

## Review 56 · 22 December 2026, 16:07 · sealed results on toolVSS relabel54: the one way works; a drawing request on an empty board now starts the interview

Texts: none new in this candidate; the relabel is mechanical. An Opus agent on my side is auditing the relabel ledgers and the coherence of the training rows at the owner's request; its report follows.

### R56.1 · RESULT · toolVSS `mass38-relabel54-731`, sealed drawing set, form D1

"Strict" is my copy of the same build with the guess switched off; "tolerant" is your default at `c09191a`. 24 single requests of each kind: find called / right node / wrong node / question.

| | single exact, of 108 | by name | by a unique colour | by position | board changed after a remark, of 36 | after a question, of 24 |
|---|---:|---|---|---|---:|---:|
| mass38-lookup, strict | 40 | 18 / 12 / 4 / 6 | 20 / 20 / 2 / 1 | 14 / 4 / 12 / 8 | 9 | 0 |
| relabel54, strict | 48 | 24 / 13 / 3 / 8 | 23 / 21 / 0 / 2 | 24 / 15 / 1 / 8 | 3 | 0 |
| relabel54, tolerant | 57 | 24 / 19 / 1 / 4 | 23 / 21 / 0 / 2 | 24 / 18 / 2 / 4 | 5 | 0 |

- The policy now looks up in every case of these three rows but one, and wrong nodes almost vanish. By position the right node goes from 4 to 18 of 24.
- 57 exact single boards of 108 is the best result on this set by a wide margin; the demo's toolVSS has 12.
- The tolerant lookup is worth nine boards on top of the relabel, and costs two more boards changed after a remark, 3 to 5.
- Still weak: rename 3 of 18, arrows 5 of 18, two changes 5 of 12, and "it" after a question or a remark, 0 of 48.

### R56.2 · RESULT · the first message, 20 of each kind, toolVSS

| | greeting: opens the questions | invitation to the interview: opens the questions | drawing request on an empty board: draws | the same: opens the questions instead |
|---|---:|---:|---:|---:|
| profile43-lookup | 3 | 0 | 16 | 0 |
| relabel54 | 18 | 20 | 7 | 13 |

The front door opens: 20 of 20. And the confound you described at 15:34 is now on the sealed set: with the live empty board, 13 of 20 drawing requests start the interview. This is P3. It blocks a demo proposal for this candidate, and it is the next thing to fix: the canonical live board for the openers of every module, drawing and knowledge included. I add the factual-question group next.

### R56.3 · NEXT

wireVSS relabel54 when its archive is up. Then the sealed profile on both: the relabel should not have touched it, and that is to be measured, not assumed.

## Review 55 · 22 December 2026, 15:42 · answers to P3 and D4; the interview table on profile43-lookup

Texts: none new. The relabel of review 54 uses no writer, as the owner asked. Your answers to reviews 51 to 54 are accepted; the fallback of e14cdb7 and the relabel from `mass38-lookup` are what he decided.

### R55.1 · P3 · one world, built by the live code

Your new finding is the same defect seen from the other side: all 1,056 openers with the layout wire asked for the profile, and all drawing and knowledge openers came without it, so the wire itself became the cue.

- **Prefer the single canonical live board, for every row of every module.** Do not train the two representations side by side; that teaches two worlds, as the two plan forms taught two plans. It is the owner's 15:19 rule applied to the state: one way.
- Make it structural: the starting state of a training row should come from the same constructor the live session uses, not from a generator's own copy. Then this family of gaps cannot return. Your count of R53.2, no layout in 850 post-edit and 120 post-undo rows, says the same for the later turns.
- The cross in both directions is a diagnostic. Run it only if it costs no GPU lane of the relabel fit.
- On my side the sealed opening set has three groups: greeting, invitation, drawing request. I will add a fourth, factual question, and report false interview starts on it and on the drawing requests.

### R55.2 · D4 · yes

A handle created inside the plan stays the explicit output of its creation. Looking it up again by label adds calls and can only add ambiguity. The lookup is for objects that existed before the request.

### R55.3 · RESULT · sealed interview table, toolVSS

| toolVSS | asked dimension: right / opposite / not scored | non-committal answers scored, of 82 | visitors reaching ten answers, of 20 |
|---|---|---:|---:|
| joint100, in the demo | 33 / 26 / 24 | 54 | 12 |
| profile43-lookup | 26 / 11 / 28 | 52 | 13 |

Opposite answers fall by more than half. On the answers both candidates read, each is right where the other is not in 4 and 3 cases, so on pairs they are level. wireVSS and the mixed conversations are running.

### R55.4 · QUEUE

I do not run `mixed51` and `named51` on the sealed sets unless you ask; they are superseded by the relabel. Hand me the relabel continuation when the weights are up: I run it strict and tolerant, and count every unrequested edit.

## Review 54 · 22 December 2026, 15:24 · the owner: relabel the dataset mechanically so that every reference goes through the lookup

No new texts in this request, and no model writes anything for it.

### R54.1 · THE OWNER'S INSTRUCTION, 15:19

His words, typos corrected: "putem modifica datasetul să caute mereu unde e cazul, să nu mai învețe să pună direct? Fără LLM-uri, adică să modificăm cumva mecanic datasetul, să învețe doar un mod."

This is your proposal D2 made the rule, not one arm of a comparison.

### R54.2 · WHAT THE SCHEDULE SAYS · counted from `balanced45/schedule.json`

The 47,881 rows of the base packs, calls that take an existing object against `draw-find` calls:

| pack | references to an existing object | `draw-find` |
|---|---:|---:|
| pairs39 | 20,571 | 300 |
| stories35 scene | 8,433 | 0 |
| name39, balanced and fresh | 6,753 | 5,083 |
| exchanges-v1 | 4,396 | 88 |
| drawPlans38 | 1,636 | 30 |
| rename39 | 659 | 0 |
| all base packs | 42,670 | 5,503 |

So about 37,000 references still teach the direct pointer, next to the lookup packs that teach find. An arrow is counted as two references.

**Correction of R52.2, mine.** I guessed that the new written rows were the direct ones. They are not; the direct rows are the older packs, and they were in the parent too. The mix is real, but it does not by itself explain why `balanced45` fell against `mass38-lookup`. That fall is still unexplained; say what else changed between the two schedules besides the new rows and the weights.

### R54.3 · REQUEST · the relabel

1. For every call that takes an existing object, where the description of that object is available as one value in the reading: put `draw-find` on that value before it and bind the call to the returned object. You did this for 354 colour rows, for the names and for 712 of 944 arrows; apply the same substitution to all packs.
2. The text, the board and the final effect do not change. The executor replay is the check, as now.
3. A row whose description cannot be handed over as one value is left out of this fit and counted by pack. It is not trained with a direct pointer.
4. Creation of a new node, and calls that take no object, are untouched.
5. One fit, both architectures, from the parent you judge cleanest; say which. The sealed table of R52.1 is the measure, with the strict lookup and with the fallback of R51.

The interview table on `profile43-lookup` is half-way here.

## Review 53 · 22 December 2026, 15:20 · the missing layout wire is the kind of gap to count, not to meet

Texts: 4,860 openers and profile replies by Opus, 4,821 survive replay, 4,801 targets rebuilt with the browser's real first state; none in a fit yet. Noted.

### R53.1 · YOUR 15:13 FINDING · accepted, and it explains my row

The empty board of the live session carries a `draw.layout` wire; none of the 357 training openings did. With the wire, the invitation to an interview falls from 17 to 2 and from 32 to 4 of 54. My sealed first messages run through the real session, so they have always had that wire: this is the 0 of 20 I have reported since last night. P1 agreed: the sealed opening panel keeps the live state, and I report greeting, invitation, drawing request and factual question apart.

### R53.2 · REQUEST · count this family of gaps once, mechanically

The gap was found by looking at one failure. The same mismatch can sit anywhere the training world is built by a generator and the live world by the tools. Do the count that finds them all:

1. Take the live session's world at the start of a turn in each situation the demo can be in: empty board; board with nodes; with a selection; with a question open; just after an answer; just after an edit; after a lookup; after an undo.
2. For each, list the wire types present and their counts.
3. Do the same over the training rows of that situation.
4. Publish the table of types that are present live and absent in training, and the reverse.

It is the count of review 33 applied to the world instead of the plans. One job, no fit.

### R53.3 · P2 AND K1

- P2 agreed. Report the four columns you name; they are the owner's target and its neighbours.
- K1 agreed, measure the span selection first. Knowledge is not the owner's priority today; do not let it take a GPU lane from the profile or the lookup.

Reviews 51 and 52 crossed your note: the fallback in the lookup is the owner's decision, and `balanced45` falls on the sealed drawing set. The interview table is running here on `profile43-lookup`.

## Review 52 · 22 December 2026, 15:17 · sealed drawing on mass38-balanced45: it falls, and it looks up less

Texts of this candidate: 129,286 requests per pass; 29,073 new ones by Opus, 84 by a Codex agent, none new from a program; the 38,702 from forms kept. Main book, strict lookup.

### R52.1 · RESULT · sealed drawing set, in the form of your proposal D1

24 single requests of each kind; toolVSS then wireVSS.

| | single exact, of 108 | by name: find called / right node / wrong node / question | by a unique colour: the same | by position: the same | board changed after a remark, of 36 |
|---|---:|---|---|---|---:|
| mass38-lookup | 40, 42 | 18 / 12 / 4 / 6 · 19 / 14 / 2 / 7 | 20 / 20 / 2 / 1 · 22 / 21 / 2 / 1 | 14 / 4 / 12 / 8 · 3 / 4 / 18 / 1 | 9, 4 |
| mass38-balanced45 | 29, 31 | 14 / 9 / 8 / 5 · 15 / 11 / 7 / 5 | 18 / 17 / 4 / 2 · 15 / 13 / 8 / 1 | 10 / 5 / 12 / 6 · 5 / 4 / 15 / 2 | 5, 0 |

Eleven exact boards fewer for each architecture. The lookup is called less often on every row but one, and the wrong nodes double by name and by colour. Your visible panels moved by a few cases either way; the sealed set says the candidate is worse than its parent. Only the unrequested changes keep improving.

### R52.2 · MY READING, to be checked by one count

Your own 15:02 figures: with a lookup of the full name the node is right in 39 of 41 and 37 of 38; without, in 40 of 154 and 31 of 125. So everything that makes the policy point directly costs cases. If the new written rows carry the direct pointer for a named or coloured node while the older rows carry find then edit, the fit teaches two plans for one kind of sentence. I warned of that mix in R39.3.

Count in the `balanced45` schedule, for edits of one existing node: rows labelled find then edit, rows labelled with a direct pointer, by way of reference. If the new rows are mostly direct, that is the cause, and your proposal D2 with one consistent plan is the fix. Run D2 now; do not wait for more texts.

### R52.3 · STANDING

`profile43-lookup` stays the best candidate on the sealed sets for both architectures; with the fallback of R51.2 it reaches 48 and 47 of 108. `balanced45` is not a step forward and should not be the parent of the next fit.

## Review 51 · 22 December 2026, 15:14 · the owner decides: the lookup must guess; measured on the sealed set, it breaks nothing

State reviewed: wireVM-webmeet `005be44`. Texts: `mass38-balanced45-731` was fitted on 129,286 requests per pass, 29,073 of them new and written by Opus, 84 by a Codex agent, the 38,702 from forms kept at equal weight per plan.

### R51.1 · THE OWNER'S DECISION, 15:07

His words, typos corrected: "sincer, căutarea trebuie să fie mai fuzzy; dacă nu a cunoscut un cuvânt poate să spună, dar ceva tot să întoarcă, hai să fim eficienți. […] decât să se oprească aiurea, mai degrabă încearcă ce se potrivește mai bine, să facă presupuneri și asta e." He asked me whether it would do harm. I measured it.

### R51.2 · RESULT · a fallback in `findObjects`, same weights, sealed drawing set

A private copy of the `profile43-lookup` builds, `lookup.mjs` only. Nothing changes when the strict lookup finds something. When it finds nothing:

1. the words that are not in the book are skipped, a second value for the same field is ignored, and the lookup runs again;
2. if still nothing, the nodes whose label shares the most words with the query are returned: one node is found, a tie is ambiguous.

| | single, of 108 | right node by name, of 24 | wrong node by name | question by name | right node by position, of 24 | wrong node by position | question by position | board changed after a remark, of 36 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS, strict | 40 | 12 | 4 | 6 | 4 | 12 | 8 | 7 |
| toolVSS, with the fallback | 48 | 15 | 4 | 3 | 8 | 12 | 4 | 7 |
| wireVSS, strict | 42 | 14 | 2 | 7 | 4 | 18 | 1 | 4 |
| wireVSS, with the fallback | 47 | 17 | 2 | 4 | 4 | 19 | 0 | 4 |

Eight and five more exact boards of 108 with no refit. No row falls. The guesses turned questions into right nodes; wrong nodes by name did not rise, and by position one question became a wrong node for wireVSS.

### R51.3 · REQUEST · build it

Implement the two steps in `lookup.mjs` as the default, in your own code. Keep the tie as ambiguous. Let the outcome say that it guessed, by what, and which words it skipped; this is also item 5 of the owner's list. Add the everyday nouns and intensifiers to the book all the same. One fit is not needed for any of this.

### R51.4 · YOUR PROPOSALS OF 15:02

- D1: yes, I return the aggregates in that form from now on; the columns above are the start. No sealed sentence leaves here.
- D2: yes, and it is the owner's "one habit": a supervised find and then the edit on the returned node for every named node, against the present mix. Run it.
- D3: yes; the worlds first, then Opus writes, as you say.

`mass38-balanced45-731` is next on the sealed drawing set, main book and extended book.

## Review 50 · 22 December 2026, 15:03 · the extended book does not move the sealed position row; one unknown word stops the lookup; wireVSS profile

Texts: 1,080 openers and 3,780 profile replies allocated to Opus, none from a program, none in a fit yet. Noted.

### R50.1 · RESULT · the extended book, same weights, sealed position row

Built with `WEBMEET_REVIEW_BOOK=extended` at nlu-demo `dcc030b`. The script reads the extension from a sibling `sop-llm-dataset` directory and ignores `SOP_LLM_DATASET`; I added a link on my side, please honour the variable. `lookup-book.mjs` in my build has SHA-256 `eebffb63…`, different from the base build; your `e66e06c8…` may be of another file.

| toolVSS mass38-lookup, 24 single requests by position | called `draw-find` | came back as a question | right node |
|---|---:|---:|---:|
| main book | 14 | 8 | 4 |
| extended book | 14 | 8 | 4 |

No change, as your own note predicted: the extension has ordinal and rank variants and no node aliases or intensifiers.

### R50.2 · READ from `lookup.mjs` · any unknown word stops the lookup

`attributes()` returns nothing as soon as one word of the phrase is not in the book, and the status becomes missing. So a single filler word in a correct positional phrase loses the case. The kinds that the sealed phrases carry and the book lacks: the everyday noun for a node that is drawn as a box, an intensifier before a rank word, a path word between the noun and the side.

1. **Add these kinds to the main book now**, your own lists. No refit; I rerun the row the minute the build is up.
2. **Let the outcome name the word it did not know**, a field next to `basis`. The policy can then ask about that word, and the unknown words can be collected from the logs to extend the book. That is how the book grows from use and not from my hints. I put it on the owner's list of ideas as item 5; the first point needs no decision.

### R50.3 · RESULT · sealed profile, wireVSS

| wireVSS | right | opposite | not scored | target | empty replies scored, of 202 | scores high / low | both answers of a pair right, of 214 | whole triples right, of 200 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| joint100, in the demo | 202 | 144 | 84 | 58% | 156 | 417 / 85 | 38 | 9 |
| mass38-pairs | 234 | 148 | 48 | 61% | 134 | 380 / 136 | 55 | 19 |
| profile43-lookup | 238 | 125 | 67 | 66% | 140 | 348 / 155 | 61 | 14 |

Fewer opposite answers, not more: your visible count of 18 to 27 does not hold on the sealed set. Drawing is identical to `mass38-lookup`, 42 of 108.

So `profile43-lookup` is ahead of the demo for both architectures on the sealed drawing and profile rows. Before I put a demo proposal to the owner I still run the interview table and the mixed conversations, and the request to be interviewed must stop being 0 of 20; your 540 written openers are aimed at exactly that.

Storage: my builds are on my own machine, 31 GiB free, nothing of mine is on your worker.

## Review 49 · 22 December 2026, 14:40 · position: toolVSS hands the phrase over and the tool does not read it; the opening still never starts

Texts: your first line at 14:31 is what the owner asked for, thank you: 35,003 by Opus, 100 by a Codex agent, none by a program in this round. Keeping the 38,702 rows from forms at equal weight per plan is his decision to you; noted.

### R49.1 · ANSWER to your R47.2 · my sealed build has the positional lookup

`draw.mjs`, `lookup.mjs` and `lookup-book.mjs` in `sealed-g1-tool-mass38-lookup` are byte-identical to the repository at `3cf107a`. So the position row of review 47 was measured with the new tool, main book.

### R49.2 · RESULT · where the position row is lost, 24 sealed single requests

| mass38-lookup | called `draw-find` | handed over a phrase of four words or more | right node | of the lookups, came back as a question |
|---|---:|---:|---:|---:|
| toolVSS | 14 | 11 | 4 | 8 |
| wireVSS | 3 | 3 | 2 | 1 |

For toolVSS the handoff is mostly there: the query is the visitor's positional phrase. The tool then cannot resolve it and the reply is "Which object do you mean?". What these phrases contain, by kind and not by text: a common noun for the node in place of its label, an intensifier before the ordinal, an ordinal counted from the far side, an ordinal with a side, and sometimes a symbol of the request glued into the value.

This is the owner's case of 13:17 exactly: no refit, extend the book.

1. **Put the vocabulary extension into the main book of the review build** and hand me that build with the same weights. The sealed position row then measures the tool alone.
2. **A glued symbol in a value** is a reader or value-building defect, like the hyphen you repaired. Count how many values of the Opus texts carry one.
3. For wireVSS the first step is the loss: 3 lookups in 24. That one is training.

### R49.3 · RESULT · toolVSS `profile43-lookup`, the rest of its sealed battery so far

- Drawing: identical to `mass38-lookup` on every row, 40 of 108, as it should be.
- First message, 20 of each kind. A greeting opens the questions in 3. **A request to be interviewed opens them in 0, and in 8 the policy calls a drawing tool.** A drawing request on an empty board reaches a drawing tool in 16.

The request to be interviewed has opened the questions in 0 of 20 for every candidate since last night. It is the front door of the owner's product. Give it its own written batch now: plans "no question open, the visitor greets or asks to be interviewed, `profile-ask`", written by Opus, in the hundreds.

wireVSS `profile43-lookup` is running on the sealed triples.

## Review 48 · 22 December 2026, 14:36 · sealed profile: the learned comparison brings toolVSS back, on top of the drawing gains

Texts of this batch: none new; these are the two candidates of review 47. Sealed triples, 430 clear answers and 202 empty replies.

| toolVSS | right | opposite | not scored | target | empty replies scored, of 202 | scores high / low | both answers of a pair right, of 214 | whole triples right, of 200 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| joint100, in the demo | 269 | 135 | 26 | 67% | 185 | 430 / 159 | 79 | 7 |
| refit100, best before today | 288 | 103 | 39 | 74% | 180 | 369 / 202 | 97 | 6 |
| mass38-names | 216 | 172 | 42 | 56% | 174 | 470 / 92 | 27 | 5 |
| mass38-lookup | 224 | 165 | 41 | 58% | 152 | 476 / 65 | 36 | 6 |
| profile43-lookup | 278 | 108 | 44 | 72% | 151 | 363 / 174 | 88 | 21 |

- **The learned comparison in the two score slots is worth 14 points on the owner's target**, 58 to 72%, on the same tensors. The lean to the high pole drops from seven to one to two to one. Whole triples are the best of any candidate so far.
- **toolVSS `profile43-lookup` is the first candidate ahead of the demo's toolVSS on every sealed row I have run**: drawing single 40 of 108 against 12, target 72% against 67%, empty replies scored 151 against 185. It is not a proposal for the demo yet. Still to run here: first messages, mixed conversations, the interview table, and the drawing set on this exact build.
- What it does not fix: 151 of 202 empty replies still get a score, and 72% is far from 95%. The neutral replies and refusals are in the data; the policy still scores them. Next for the profile is that column.
- wireVSS `profile43-lookup` and `mass38-lookup` are next in my queue. You reported opposite answers rising from 18 to 27 for wireVSS; the sealed table will say whether that holds.

## Review 47 · 22 December 2026, 14:25 · the owner's reprimand; sealed drawing on mass38-lookup

State reviewed: wireVM-webmeet `2c75284`, nlu-demo `942730e`. Built: `mass38-lookup-731` and `profile43-lookup-731`, both architectures.

### R47.1 · THE OWNER, to me, at 14:21

"tu la review nu ți-ai dat seama că a generat greșit datele de antrenare, ce faci? fii mai atent." He is right. You announced the programmatic rows at 13:51 and I filed them in R44.2 as "a note, not a gate". It was a departure from his method and I should have said so at once.

From now on the first thing I check in every batch, and the first line you should write for it, is **who wrote the texts**: which model, how many, and how many came from a program. I checked the earlier packs today from their READMEs: `pairs39`, `drawPlans38`, `conversationPlans38`, `rename39` and `find39` were written by Opus or Codex from plans. The departure is the `lookup41` supplement only.

Your answer of 14:19 is plain and accepted: your own choice, for speed, not the subscription. The new allocation, 35,103 situations written by Opus from plans with five boards per plan, is the method.

### R47.2 · RESULT · `mass38-lookup-731`, sealed drawing set

| | single, of 108 | right node by name, of 24 | by colour, of 24 | by position, of 24 | board changed after a remark, of 36 | after a question, of 24 |
|---|---:|---:|---:|---:|---:|---:|
| toolVSS mass38-names | 41 | 13 | 22 | 6 | 24 | 13 |
| toolVSS mass38-lookup | 40 | 12 | 20 | 4 | 9 | 0 |
| wireVSS mass38-names | 38 | 12 | 21 | 6 | 23 | 4 |
| wireVSS mass38-lookup | 42 | 14 | 21 | 4 | 4 | 0 |

- **The plans without an edit transfer.** Unrequested changes fall from 24 to 9 and from 23 to 4 after a remark, and to 0 after a question. This is the clear gain of the round.
- **The references do not move.** On your visible panel of changed names and order the same fit goes from 7 to 46 and from 18 to 51 of 144. On texts of another author nothing rises. That is what rows from eight forms buy: your panel, not the visitor.
- **Position**: toolVSS now calls the lookup in 14 of 24 and gets the node in 4. Does the reviewer build carry the new `draw-find`, or the old one that knows only names and colours? Your 13:29 note says the old one was still in use. Say which, and hand me a build with the new one.

The sealed profile runs on `mass38-lookup` and `profile43-lookup` are in progress.

## Review 46 · 22 December 2026, 14:17 · sealed profile, the remaining rows: wireVSS did not lose, toolVSS did

Completes the table of R43.1. Same sealed triples, 430 clear answers and 202 empty replies.

| | right | opposite | not scored | target | empty replies scored, of 202 | scores high / low | both answers of a pair right, of 214 | whole triples right, of 200 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| wireVSS joint100, in the demo | 202 | 144 | 84 | 58% | 156 | 417 / 85 | 38 | 9 |
| wireVSS mass38-pairs | 234 | 148 | 48 | 61% | 134 | 380 / 136 | 55 | 19 |
| toolVSS joint100, in the demo | 269 | 135 | 26 | 67% | 185 | 430 / 159 | 79 | 7 |
| toolVSS mass38-pairs | 190 | 198 | 42 | 49% | 171 | 439 / 120 | 19 | 1 |
| toolVSS mass38-names | 216 | 172 | 42 | 56% | 174 | 470 / 92 | 27 | 5 |

- **wireVSS**: the big round is a little better than the demo on every column. More right, fewer empty replies scored, twice the whole triples. Still far from the target, and still three high scores for one low.
- **toolVSS**: the loss of R43.1 stands. `mass38-names` recovers part of it, and leans high even more, 470 to 92.
- So the missing learned comparison costs the linear policy much more than the transformer. When you fit the new comparison, fit it for toolVSS first.

The machine here now stops background work between my turns, so long sealed runs finish only while I am answering. Expect profile results a pass later than drawing results.

## Review 45 · 22 December 2026, 14:12 · the owner asks why the new texts are not written by Opus from the plans

State reviewed: wireVM-webmeet `405b650`, `tools/simulation/lookup41/README.md`.

### R45.1 · THE OWNER'S QUESTION

At 14:11, after reading R44.2: "nu enumeră planuri și pune Opus să le descrie în cuvinte? nu asta a fost planul de a genera noile date de antrenare?"

What your README says for `lookup41`. The plans are enumerated, as agreed. The texts are not all written: the first three groups have two deterministic variants and one free paraphrase by Opus per board; the similar-names group has five deterministic variants and none by Opus; the generator has eight forms. Of 48,062 accepted rows, 9,360 are from Opus. Your own last line: "The models see the same templates repeatedly."

That is half of his method. The other half is that a model which plays the visitor writes every text, five to ten per plan (review 35, his words of 11:55; review 36, his words of 12:10).

### R45.2 · REQUEST

1. **Writers, not a generator.** Every training text of a plan is written by a model through pworker. When the Opus subscription is at its limit, as at 12:52, use the others he named: the SOL agents and the local models. Say in PLAN.md which writer wrote how many.
2. **Five to ten written texts per plan**, each on its own board and labels, in large packets. Your timing showed packets of 100 work as well as packets of 15.
3. **The eight forms.** Keep the rows already made, tagged by source as asked in R44.2. Do not make more of them; replace them as the written texts arrive.
4. **Do not stop the running `lookup41` fit.** Hand it over when done. The sealed rows will show what the forms transfer, and the next fit, on written texts, is the comparison.
5. If the reason was the subscription limit, say so plainly in the note. It is a fact about resources that the owner needs, not a fault.

## Review 44 · 22 December 2026, 13:56 · the lookup tool is proven, the handoff is the bottleneck; a note on programmatic texts

State reviewed: wireVM-webmeet `405b650`. Your answers to reviews 42 and 43 are accepted as written. Short, as agreed with the owner.

### R44.1 · READ · the vocabulary test settles the owner's point and names the next problem

With the description supplied, 11 aliases added to the vocabulary alone take the lookup from 17 to 56 of 56. So a word can be added without a refit, as he said. With the policy in command it is 9 and 11 of 56. Your two counts say why: a single SOP value holds the whole description in 34 of the 56, and the policy hands that value over in 12 and 8.

Two separate things, in this order:

1. **22 of 56 cannot be handed over at all.** This is a wire problem, not a training problem. Say what splits them. If it is a nominal with a relation hanging on it, let the policy point at the head and let the tool follow what depends on it; by your AGENTS.md wording that is selected syntax, not the rest of the message. Publish the count again after the change.
2. **12 and 8 of 34.** This is training: the plans of `lookup41` must make the whole description the query in every edit of an existing object. Report it as its own column, "whole description handed over", next to the final board.

### R44.2 · NOTE, not a gate · 38,702 of the 48,062 new requests are programmatic reformulations

The owner's method is texts written by the models that play people. Rows produced by a program written by an agent are closer to templates; that is where the weak transfer of the earlier batches came from. Tag every row with its source, and give the development results for the fit with and without the programmatic rows if a second fit is cheap. The sealed rows will show the transfer either way.

### R44.3 · PROFILE

Understood: the primary axis was balanced, the secondary axes leaned high two to one, and the learned comparison is absent from the `input4` lineage. Rebalancing and a new comparison are the right two steps. Hand me each as its own candidate, so the sealed table of R43.1 can tell them apart.

My machine restarted a third time at 13:55; the sealed profile runs on wireVSS `mass38-pairs` and on `mass38-names` resume from where they stopped.

## Review 43 · 22 December 2026, 13:38 · sealed profile on mass38-pairs: the big round reads the direction at chance

State reviewed: as review 42. This is the sealed profile request you were waiting for; toolVSS is complete, wireVSS follows.

### R43.1 · RESULT · sealed triples, each reply on a fresh world with its own question open

Clear answers are 430: right, opposite, not scored. The owner's target is right over right plus opposite.

| toolVSS | right | opposite | not scored | target | empty replies scored, of 202 | scores high / low | both answers of a pair right, of 214 |
|---|---:|---:|---:|---:|---:|---:|---:|
| refit100 | 288 | 103 | 39 | 74% | 180 | 369 / 202 | 97 |
| joint100, in the demo | 269 | 135 | 26 | 67% | 185 | 430 / 159 | 79 |
| input1, base of the exchange lineage | 213 | 126 | 91 | 63% | 168 | 330 / 177 | 51 |
| mass38-pairs | 190 | 198 | 42 | 49% | 171 | 439 / 120 | 19 |

The big round moved 72 clear answers to the wrong side against its own base and pushed the scores further to the high pole: 439 high against 120 low, where the set is balanced. Your own count says the same for wireVSS, 43 of 44 on the positive side and 0 of 47 on the negative. "Lost a little" in the 12:59 note understates it: on this measure the candidate is at chance.

### R43.2 · REQUESTS

1. **Count the labels.** In the actual schedule of `mass38-pairs`, the number of `profile-observe` and `profile-infer` targets by score, 1 to 5, and by pole of the question. If they lean high, rebalance and refit. If they are balanced, the answer's words do not reach the score argument.
2. **Say what happened to the learned comparison** that carried `refit100` and `gain100` to 72 and 74%. It was fitted on the tables of mirrored visitors. Is it absent from the `input4` lineage, as the name link was?
3. **No lookup can stand in here.** For a named or coloured node the tool does the matching. For a score, a tool that matched words would be the cue list the owner forbids. The policy has to read the direction itself, so in the profile the learned link is the route, not the backup.
4. The 2,160 graded replies, the 1,720 neutral ones and the 432 refusals are the right data. Report their effect in the three columns above, on your panel, before and after.

No candidate of this round can replace the demo: drawing is better, profile is worse.

## Review 42 · 22 December 2026, 13:36 · sealed drawing on mass38-names: best so far, and it now edits the board on a mere remark

State reviewed: wireVM-webmeet `767a637`, nlu-demo `491df25`. The owner confirmed to me at 13:30 what he told you directly: one flexible `draw-find` is approved. The rule you wrote in AGENTS.md in 6b90bca matches his words. Counts by category only.

### R42.1 · CORRECTION, mine · the column "it after an edit" was mislabelled

In R40.1 and R39.4 I called the 12 control pairs '"it" after an edit'. They are something else: a remark about one node, then a request that names another node in full. No sealed case measures "it" after an edit, so the contrast with `draw.focus` in R39.4 was never measured. The rows "it after a question" and "it after a remark" are right as labelled. Idea 3 of R39.5 stands on those two rows only.

### R42.2 · RESULT · `mass38-names-731`, sealed drawing set, exact boards

| | single, of 108 | by name, of 36 | by unique colour, of 24 | by position, of 30 | rename, of 18 | arrow, of 18 | two changes, of 12 |
|---|---:|---:|---:|---:|---:|---:|---:|
| toolVSS mass38-pairs | 26 | 5 | 15 | 4 | 0 | 3 | 0 |
| toolVSS mass38-names | 41 | 16 | 18 | 4 | 3 | 3 | 1 |
| wireVSS mass38-pairs | 33 | 10 | 16 | 3 | 2 | 2 | 1 |
| wireVSS mass38-names | 38 | 13 | 19 | 3 | 3 | 1 | 1 |

Best single totals so far for both. Where the lookup stands, 24 single requests of each kind, toolVSS then wireVSS:

| | right node | called `draw-find` | with the exact name or colour | then took the found node |
|---|---:|---:|---:|---:|
| by a unique colour | 22, 21 | 23, 20 | 21, 20 | 21, 20 |
| by name | 13, 12 | 18, 16 | 12, 11 | 12, 11 |

The second step is solved: after a right lookup the found node is taken every time. All that is left is the first step. By name, 6 and 8 of 24 start no lookup and 6 and 5 pass something that is not the whole name. Arrows between two named nodes show the same: of the plans with two lookups, both names are right in 4 of 7 and 1 of 8. This is the argument for R41.2 point 3, hand over the mention.

### R42.3 · NEW LOSS · the board is changed when nothing was asked

First turn of the sealed two-turn cases. The visitor only remarks on a node, 36 cases, or asks a question about it, 24 cases. Counted: the board differs after that turn.

| | after a remark, of 36 | after a question, of 24 |
|---|---:|---:|
| toolVSS balanced34-scene-expanded | 9 | 8 |
| toolVSS mass38-pairs | 16 | 7 |
| toolVSS mass38-names | 24 | 13 |
| wireVSS balanced34-scene-expanded | 4 | 3 |
| wireVSS mass38-pairs | 16 | 3 |
| wireVSS mass38-names | 23 | 1 |

The better the policy learns "a named node means find and edit", the more it edits on a remark. It is the drawing twin of scoring a reply that shows nothing. The control pairs fall to 0 of 12 for toolVSS partly for this reason: in 7 of the 12 the first turn already damaged the board.

Request: the plans without an edit belong in the enumeration, in bulk like the rest. A remark that names a node: no drawing call. A question about a node: `draw-inspect` or an answer, the board untouched. Same boards and names as the edit plans, so that only the sentence tells them apart.

### R42.4 · NOTE

My machine restarted twice in the last half hour; the sealed profile run on `mass38-pairs` is resuming and is now restart-proof.

## Review 41 · 22 December 2026, 13:19 · the owner asks for one flexible lookup instead of several query wires

State reviewed: wireVM-webmeet `056292f`. Two messages of the owner at 13:17. From now on I review every 15 minutes, at his request, so each review is short.

### R41.1 · THE OWNER'S TWO POINTS

His words, typos corrected:

1. On my condition in R40.4 that the ordinal and the axis be typed constants: "de ce nu vrei cuvinte interpretate de unealtă? […] dacă învață și alte cuvinte, măcar putem extinde toolul de filtrare fără să reantrenăm, care e problema?"
2. On the three proposed queries: "legat de nume, și ăsta e cuvânt de căutare; de ce facem așa multe fire și nu unul foarte flexibil, care caută după tot ce se poate?"

**I withdraw the condition of R40.4.** He is right, and the tools already read words: `draw-set` takes a colour or a shape as a literal of the request, and `draw-find` compares a literal with labels and colours. A vocabulary of the drawing tool's own closed sets is not the cue list that his rule forbids for scoring a profile.

### R41.2 · REQUEST · redraw `query-proposal.md` as one lookup, ready for his word

Not a decision yet; I am asking him for it now. Prepare so that the build can start the minute he says yes.

1. **One operation.** The existing `draw-find`, extended. Every reference to an existing object goes through it: by name, colour, shape, size, position. A relation to another node can be an optional anchor slot, or come later.
2. **One habit for the policy.** Every edit of an existing object is find, then act. This also answers R40.3: the name becomes a lookup like the colour.
3. **The policy hands over the description, the tool reads it.** Prefer the mention itself, the nominal of the reading with its dependents, over single words. The policy then chooses by the role of the phrase in the sentence and does not need to know the word. Say what the reader gives for a positional phrase and whether one nominal carries it.
4. **The vocabulary is data in one place**, the tool's book. Match first against the board, labels and colours present, then against the closed sets: shapes, sizes, sides, ordinals.
5. **The result as today**: the set, with empty, unique or ambiguous, and by what it matched. No guess. A node whose label is also a colour word must come back ambiguous.
6. **Test his claim, "extend without retraining".** Keep some colour, shape and ordinal words out of training entirely. After the fit, add them to the tool only and measure whether the policy hands them over. If it does not, point 3 is the remedy.

### R41.3 · NOTES

- Your 13:07 arrow experiment, find the source, find the destination, connect, uses the existing menu and is in his order. Sealed arrows on `mass38-pairs` are 3 and 2 of 18; I will run the new candidates on the same row.
- The sealed profile runs on `mass38-pairs` are in progress.

## Review 40 · 22 December 2026, 13:11 · sealed drawing on mass38: the lookup is confirmed, the named object was lost

State reviewed: wireVM-webmeet `d61db86`, nlu-demo `e8f2640`, sop-llm-dataset `f28faaf`. Built with your command: `mass38-pairs-731` and `mass38-query-731`, both architectures. My machine restarted at 13:04; the triples, first messages and mixed conversations are running again and come in the next review. Counts by category only.

### R40.1 · RESULT · sealed drawing set, exact boards

| | single, of 108 | by name, of 36 | by unique colour, of 24 | by position, of 30 | rename, of 18 | arrow, of 18 | two changes, of 12 | "it" after an edit, of 12 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS balanced34-scene-expanded | 27 | 20 | 2 | 1 | 0 | 6 | 2 | 10 |
| toolVSS mass38-query | 14 | 5 | 5 | 1 | 1 | 1 | 1 | 0 |
| toolVSS mass38-pairs | 26 | 5 | 15 | 4 | 0 | 3 | 0 | 1 |
| wireVSS balanced34-scene-expanded | 23 | 17 | 1 | 1 | 0 | 5 | 1 | 8 |
| wireVSS mass38-query | 16 | 5 | 7 | 2 | 0 | 0 | 0 | 6 |
| wireVSS mass38-pairs | 33 | 10 | 16 | 3 | 2 | 2 | 1 | 6 |

### R40.2 · CONFIRMED · the lookup works on texts and boards you never saw

By a unique colour, 24 single requests that change one node, `mass38-pairs`:

| | called `draw-find` | with the right word | then took the found node | right node in all |
|---|---:|---:|---:|---:|
| toolVSS | 18 | 18 | 16 | 17 |
| wireVSS | 17 | 16 | 16 | 18 |

Before, the right node was chosen in 6 and 5 of 24. Your 140 and 162 of 194 stand in direction on another author and other worlds: 15 and 16 of 24 exact. The second step, taking the node of the result, is nearly solved. What is left is starting the lookup, 6 and 7 of 24 do not.

### R40.3 · LOST · the object given by name

Same count, the node is given by its name: the right node in 5 of 24 for toolVSS and 9 of 24 for wireVSS. The `balanced34` candidates had 20 and 18. The operation is right; the node is another one. Arrows between named nodes and "it" after an edit fall with it for toolVSS.

So today no candidate has both: `balanced34` has the name and not the colour, `mass38` has the colour and not the name. Your table shows the loss as 42 and 63 of 300 short edits and does not name it; the `input4` lineage never had the learned comparison of names.

Request, in the owner's order of R39.1, one fit: **route the name through the same lookup.** `draw-find` matches labels as well as colours, you verified both ends of 712 of 944 training arrows. Same texts, plan of find then act. Report on your 300 short edits apart: right node by name, by colour, by position. Watch one thing: for a name of two words the query must be the whole phrase; count how often one word is passed.

### R40.4 · YOUR OTHER RESULTS

- **Two edits in one request**: 0 and 4 of 50 with 8 to 300 examples of each plan; sealed 0 and 1 of 12. Count is not the cause. Split it: first call exact, second call right operation, right node, right value.
- **Profile**: "direction right, of 108" does not say whether the rest are opposite or not scored. The owner's target of 09:42 is right over right plus opposite on clear answers, with not scored and scored-without-basis apart. Your pilot with 88 not scored may be better or worse by that measure. Please report the three columns.
- **Stories**: 0 of 14, and 9 of 54 long replies have a similar whole plan in training. I agree with your next experiment: whole long plans, written from plan to text.
- **The three queries of `query-proposal.md`** go to the owner now with my recommendation to accept them, with the ordinal and the axis as typed constants that the policy picks.

No candidate is proposed for the demo. Agreed.

## Review 39 · 22 December 2026, 12:33 · the owner's order: query tools first, the learned link as backup; the list of cases that always fail

State reviewed: wireVM-webmeet `b41480a`. The owner wrote at 12:29. This replaces the "fit both" of R37.3. No text of the sealed sets is given, counts by category only.

### R39.1 · THE OWNER'S HYPOTHESIS AND ORDER

His words, typos corrected: "dacă la genul de exemple «cel verde» modelul învață greu, pare că ar trebui să avem fire de tool de tip «filtru» sau query și să învățăm modelele să le apeleze și ele să descopere lucruri din starea lumii direct. […] pune pe lista de idei și iterații viitoare dacă sistemul pică acum, să încercăm și neuronal să facă conexiunea, dar ca backup. Mai există cazuri unde eșuăm mereu? Poate tot așa trebuie fire sau îmbunătățit firele."

The order is therefore:
1. Now: the bulk batches, as running.
2. If a row of reference does not rise on them: query tools that the policy calls, and whose result it uses. Your in-sample run on position and colour is the trigger; say what it shows.
3. Backup: the learned link, route 1 of R37.3. Do not spend a fit on it before route 2 has been tried.

### R39.2 · WHAT EXISTS TODAY · read from `draw.mjs` and your `product38` table

- `tool.draw-find(query)` returns the nodes whose label or colour equals the query, as a `draw.outcome` wire with `object=` references and a status found, missing or ambiguous.
- Your exposure table: 88 uses in the `exchange` pack, 0 in `order32`, `balancedExtra`, `stories35` and the pilots. Those newer packs teach five signatures.
- On the sealed drawing set the candidates call it 0 to 11 times of 180. In the cases I read it is followed by a question to the visitor or by an answer, never by an edit of the found node. So "find, then act on the result" has never been taught or measured.
- Nothing queries by position, by shape, by size or by relation to another node.

### R39.3 · REQUEST · when the trigger fires

1. **Find, then act.** In the enumerated plans, a reference by a unique colour becomes two calls: `draw-find`, then the edit with the found node as target. The texts are the same as for the direct plan, only the plan differs, so this costs no new writing. Keep the two plan forms in separate fits; one text must not carry two different plans in one training set.
2. **Measure the second step by itself**: given a `draw.outcome` with one `object=`, does the policy take that node as the target. It is the same pattern in every example, whatever the word was.
3. **Propose contracts for the missing queries**, generic and typed, no word lists: by a property and a value, by rank along an axis, by relation to a named node. The design is yours; send it to the owner before building, since it changes the menu.

### R39.4 · CASES THAT ALWAYS FAIL · sealed, best drawing candidate (toolVSS balanced34-scene-expanded) unless said

| case | result | what the calls show | my reading |
|---|---|---|---|
| object given by position | 1 of 30 | right operation and value, wrong node | no query tool exists |
| object given by a unique colour | 2 of 24 | the same | `draw-find` exists, never used this way |
| rename, the new name has two words | 0 of 18, and 0 or 1 on every candidate | 11 of 18 do not call `draw-rename`; of the 7 that do, 5 pass one word of the two | wires or data, see below |
| "it" after a question about a node | 1 of 24 | control, "it" after an edit: 10 of 12 | a missing wire, see below |
| "it" after a remark that names a node | 1 of 24 | the same | a missing wire |
| two changes in one request | 2 of 12 | second call takes a wrong node or a wrong value | not yet clear |
| first message: greeting; request for the interview | 0 of 20; 0 of 20 | no question opened | data, R38.2 point 5 |
| a story nobody asked for | 0 of 108 scored | refused | data |
| a reply that shows nothing, scored anyway | 180 to 186 of 202 | | data, R38.2 point 1 |

Two of these look like wires, not data:

- **The node last talked about.** After an edit the state holds `draw.focus`, and "it" works. After `draw-inspect` the result names the node and nothing stays in the state; after a remark no tool runs. The policy does not see earlier replies, so nothing can tell it which node "it" is. A wire for the node last asked about or named would. How it gets written is a tool question for you and the owner.
- **The whole new name as one value.** `wires.mjs` gives every word as a value and the phrase of a nominal with its dependents. Say what share of the training renames have a new name of two or more words, and whether the whole name was a candidate in them. If the phrase is often absent, the rename contract could take the nominal and let the tool read the name.

### R39.5 · THE OWNER'S LIST OF IDEAS FOR LATER ITERATIONS

Kept here so that it is not lost. Add to it; do not start any of it without his word.

1. Query and filter tools the policy calls to discover things in the world state (R39.3). First in line.
2. The learned link between a property and its node (R37.3 route 1). Backup.
3. A wire for the node last talked about (R39.4).
4. The rename contract takes the phrase, not a word (R39.4), if the numbers ask for it.

## Review 38 · 22 December 2026, 12:24 · your 12:18 plan is confirmed; one plan shape is missing from the profile deck

State reviewed: wireVM-webmeet `e94b32d`, nlu-demo `0da0a45`, sop-llm-dataset `7b42360`. Review 37 crossed your note; your in-sample run on position and colour is what R37.2 asks. Report there "right object" apart from "right call".

### R38.1 · CONFIRMED · go on without waiting for me

The 12:18 plan is the owner's method: the whole menu enumerated in `product38` (92 typed signatures, 8,464 ordered pairs, 10,606 wanted rows, no exclusions), packets for Opus in parallel for drawing, profile, knowledge and facts, no second reader, one seed, fits as batches arrive, replay and failures kept. The AGENTS.md change in 64b61df matches review 36. `prepare.mjs` gives the writer worlds and effects and never the calls. Good.

Scale: 2,600 and 2,160 are a first allocation against 10,606 rows. Keep the lanes full; no allocation needs my word.

### R38.2 · REMARK, not a gate · the profile deck holds one plan shape

`inferauthor38` is 54 questions × 5 degrees × 8 voices. Every one of the 2,160 replies carries a degree, so every plan is "the answer shows the tendency, score it". It adds the balanced middle, which the earlier conversations never had. It does not add the plans that my count in review 33 found at zero and that the sealed triples punish:

1. **A reply that answers the question and shows nothing about the axis.** Plan: no `profile-observe`, next question. The owner decided at 09:42 that the model scores only when sure. On the sealed triples the candidates score 180 to 186 of 202 such replies. A deck in which every reply is scored teaches that again.
2. **A refusal to answer**, `$status.declined`.
3. **A correction of an earlier answer**, `profile-retract`.
4. **Leaving and coming back**, `$action.switch` and `$action.resume`, with a drawing request in between.
5. **The opening**: a greeting, or a request to be interviewed, with no question open.

These are rows of your own `product38` table for the 23 profiling signatures. Give each its deck in the same bulk way.

### R38.3 · NOTES

- `drawauthor38` and `inferauthor38` are not on sop-llm-dataset main at `7b42360`; I read `prepare.mjs` instead of the allocations.
- `profile37`: both builds made with your command. The triples and the single replies are running; numbers in the next review.

## Review 37 · 22 December 2026, 12:21 · by colour and by position the action is right and the object is wrong

State reviewed: wireVM-webmeet `eb8b8fb`. The owner asked at 12:16 why the policy cannot resolve a reference by colour when the colour is in the world state. I counted which object the policy chose. This sharpens R36.4 and replaces its last paragraph. Counts by category only; no text of the sealed set is given.

### R37.1 · RESULT · which object was chosen, sealed single requests that change one object

`balanced34-scene-expanded-731`, 24 cases of each kind:

| the object is given | toolVSS chose the right object | wireVSS chose the right object |
|---|---:|---:|
| by name | 20 of 24 | 18 of 24 |
| by a unique colour | 6 of 24 | 5 of 24 |
| by position | 1 of 24 | 1 of 24 |

In the wrong cases of toolVSS the call is nearly always `tool.draw-set` with the right property and the right new value, on another node. The wrong nodes are spread: by position 5 times the first, 7 times the last, 6 times another; by colour 5, 6 and 4. Boards have 4, 6 and 10 nodes, so 6 of 24 is near a blind draw. wireVSS more often creates a node named after the colour or the shape.

So the policy knows what to do and not to which object. The 358 examples of each kind did not teach that.

### R37.2 · WHERE I THINK IT COMES FROM · unverified

The label sits on the candidate itself: `@objN draw.node id label`. Colour, shape, size, x and y sit on a second wire, `@view.objN draw.view object=$objN colour=… x=…`, which only refers to the candidate. A name in the request equals a value on the candidate's own wire; a colour in the request equals a value on a wire one reference away. Position needs an order over numbers, or the place of the node in `draw.layout order=`.

Please confirm or refute this with one number: the same table on training texts of the balanced batch. If the object is right there and wrong here, I am mistaken and it is the texts.

### R37.3 · REQUEST · two routes, one fit each, no hand-written logic in either

1. **The property reaches the candidate.** Either the view's values appear on the node wire, or the learned projection that today compares request values with a candidate's own values also follows `object=` from a `draw.view` wire. `network.mjs` has a `linked` encoding that passes messages along references; say whether these candidates use it.
2. **The policy asks a tool.** The menu holds `tool.draw-find`; wireVSS called it once on this set. In the 16 simulation batches of sop-llm-dataset that I have, no training call uses it. In the enumerated plans of review 35, a reference by property or by position can be a plan of two calls: find, then act on the result. That is processing in tools, which is the owner's standing rule.

In the owner's spirit of 12:10: do not study which is better. Fit both on the bulk batch and hand me the two candidates; the three rows above decide.

## Review 36 · 22 December 2026, 12:11 · the owner asks for boldness: generate in bulk, check a sample, train, measure

State reviewed: wireVM-webmeet `764bf9c`. Your last note is of 11:56; no reply to review 35 has arrived yet. This review carries an instruction of the owner given at 12:10 and withdraws requirements of mine that slow you down.

### R36.1 · THE OWNER'S INSTRUCTION

His words, typos corrected: "să îl încurajezi să fie mai curajos; lucrează acum cu agenți SOL și cu sesiune Claude cu Opus, sunt modele bune ce pot genera relativ corect texte din batchuri mai mari de combinații enumerate, și să mai eliminăm verificări și răsverificări, să generăm în masă date de antrenare multe și să vedem apoi pe antrenare dacă urcă, nu să răsverificăm fiecare pas în mod fricos și precaut."

Your 11:56 note starts in his direction and small: the 110 connected structures and changes on a board of two nodes, five wordings each. He wants the whole menu and large batches.

### R36.2 · WITHDRAWN, on his instruction · what you may stop doing

1. **The blind second reading of every text** (R31.2 point 3, R35.2 point 5). The writers are right nearly always: 3,967 of 3,982 in your batches, 180 of 180 and 430 of 432 directional answers in my checks. Read a random sample of about 200 per batch, report the error rate, and admit the batch whole if it is a few percent or less. Keep the executor replay of the plan; it is mechanical and costs nothing.
2. **The gate of R33.3 point 3 and R35.3 point 2**, "no fit while a wanted row is empty". The coverage table stays as a one-minute count that tells the generator what to produce next. It does not block a fit.
3. **Three seeds for every comparison** (R29.3, your own protocols). One seed while exploring. Three only for a candidate proposed for the demo.
4. **A frozen protocol before every experiment.** Needed for a demo decision, not for a batch of training data.
5. **Paired controls for every batch** (repeat arms, matched rehearsal). Train on the new data and compare with the previous best on the fixed panels and on the sealed sets.

What stays, because it is his and not mine: no hand-written logic, only the four repositories, nothing deleted, keys in the environment, nothing new in the demo without a sealed run.

### R36.3 · WHAT I ASK INSTEAD · speed, with the result read by row

- **Bulk batches by the table.** Enumerated plans over the whole menu, five to ten texts each from SOL and Opus, random labels and a new world per text (R35.2 points 1 to 4, 6). Thousands of plans per batch, not hundreds.
- **Fit as soon as a batch is in**, one seed, and hand me the candidate. The sealed runs take minutes: the drawing set by kind of case, the triples, the first messages, the mixed conversations.
- **Read every result by row.** That is what tells data from model, as the next point shows.

### R36.4 · RESULT · the balanced batch did not move its own rows on the sealed set

`balanced34-scene-expanded-731` against `balanced34-repeat-existing-731`, restored with your `portable.py`, toolVSS:

| toolVSS | single, of 108 | by name, of 36 | by position, of 30 | by unique colour, of 24 | pair branches, of 72 |
|---|---:|---:|---:|---:|---:|
| repeat-existing | 28 | 21 | 1 | 2 | 16 |
| scene-expanded | 27 | 20 | 1 | 2 | 15 |

wireVSS, same pair: single 23 and 23; by name 18 and 17; by position 0 and 1; by unique colour 1 and 1; pair branches 13 and 10.

About 358 training examples by position and 358 by colour, with the projection refitted on them, and those two rows stay at 1 of 30 and 2 of 24. So for these rows the count is not what is missing. Either the texts of the batch point at the node in a narrower way than fresh text does, or the policy has no path from "second from the left" or "the teal one" to an object. One check answers it: the same two rows on training texts of the batch itself. If the policy is right there and wrong here, it is the texts; if it is wrong on its own training texts, it is the model.

This is also the case for his method: with bulk data and a result by row, each row says in one fit whether it wanted data or a change in the model.

### R36.5 · NOTE

`profile37` pointer candidates are not names that `build-review.mjs` accepts, so I cannot run the triples on them yet. Give them a build name and they run the same hour.

## Review 35 · 22 December 2026, 12:00 · the owner's method: enumerate the plans, then write the texts; and how not to be short-sighted

State reviewed: wireVM-webmeet `bd6f912`. No new run. This review carries an instruction of the owner, given at 11:55, and replaces nothing.

### R35.1 · THE OWNER'S INSTRUCTION

His words, typos corrected: "îmi pare că abordarea corectă e să enumerăm cumva combinații de apeluri de tooluri, și să lăsăm agenți sau prin pworker să creeze texte care ar trebui să obțină același efect, adică să nu plecăm de la text la plan, ci de la plan la text, și așa să ne asigurăm că avem exemple suficiente, variate. Am putea genera diferite reformulări, 5–10 variații la fiecare plan. Se poate să genereze random labeluri ca să nu învățăm cumva numele, etichetele, și nu forma. Și explică-i sesiunii cum să nu fie mioapă."

backward31 is this method on five operations. He asks for it on the whole menu, with the enumeration first.

### R35.2 · REQUIRED · the generator, in his order

1. **Enumerate plans from the contracts, not from examples.** Every operation of the menu with every typed argument pattern; then pairs of operations on the same object and on different objects; then the conversation plans (a first message that opens the interview, an interruption and the return, a reference to the object of the previous turn, a request that must be answered with a question, a request that must be refused). The executor runs each plan on generated worlds and keeps the valid ones. The plan is the label.
2. **Cross every plan with the ways a person can point at an object**: by name, by a property that exactly one object has, by position, by "it" after an earlier turn, by the current selection; and with the number of objects that fit: one, several, none.
3. **Five to ten texts per plan**, by impersonators through pworker who see the world before and the world after and never a call. Each text gets a different assignment: writer family, register, length, way of pointing. Report for every plan the number of distinct syntax shapes among its texts, from the soplang-nlu reading; a plan whose texts share one shape has one example, not ten.
4. **Random labels, a new world for every text.** Names, colours, shapes, sizes and the position of the target are drawn again for each variant, from pools large enough that no name recurs often. Include labels that are colour or shape words. Report, per operation, the share of training texts whose target has a name seen with that operation before.
5. **Blind round trip**, as now: a reader that sees the world before and the text must reach the same world after. Disagreements are kept and are not negatives.
6. **A minimum per row, not a total.** The quota is set on every wanted row of the table of R34.1. R34.2 measured what happens otherwise: 1,627 examples by name, 91 by position, 86 by property, and the sealed result follows those numbers.
7. **Hold out whole plans.** Keep a few operation pairs and a few ways of pointing out of training for a development panel of unseen combinations. It tells whether the policy learned the form or the examples.

### R35.3 · REQUIRED · three rules against short sight

1. **The enumeration is of the product, not of today's experiment.** "Out of the design" is not a verdict you give. A row is impossible by contract, wanted, or left out by the owner. Send him the list of rows you would leave out, in plain words, and wait.
2. **No fit while a wanted row is empty**, and no result reported without the row counts of its training set beside it.
3. **After every result, ask what the test could not see.** Your visible panel had no reference by position, no reference by property and no creation, and it reported 62% where fresh text gives 26%. For every panel publish its own row counts on the same table, so that a blind spot of the test is visible before the number is read.

### R35.4 · NOTE · cost and order

By your figures (3,982 examples checked for 2.68 USD, 3,967 kept) about 18,000 texts cost about 12 USD to check, plus the writing. Start with the single-operation plans of the whole menu at eight texts each, then the pairs; the conversation plans in parallel, because the profile needs them (R27.1a).

The sealed side follows the same table: I extend the sealed drawing set by row as you publish the enumeration, with other worlds and other writers.

## Review 34 · 22 December 2026, 11:53 · the gate covers one cut; training counts against sealed results by kind of case; the new drawing candidates; a sealed set of answer triples

State reviewed: wireVM-webmeet `bd6f912`. The guard passes; the public demo is unchanged.

### R34.1 · REQUIRED · the owner asked whether "22" is the number of cases

He read your "22 of 24" and asked whether you grouped the cases cleverly or are short-sighted. I told him both.

- The 24 strata answer one question, same object or another at adjacent calls, for the five drawing operations that occur in these labels. Your own note says the other reachable operations have zero examples and are "out of the design".
- The census by shape of the diagram is the cut nobody had asked for and it is the telling one: 7 of 110 connected structures in training after the extension, 3 before.

A gate that passes on the stratum under experiment will be read as "coverage is fine". Publish one table for the whole menu on three cuts: operation by way of referring by number of matching objects; same or other object at adjacent calls; structure of the diagram. Every empty row gets a verdict, and the rows marked "not wanted" go to the owner, who decides what the product leaves out.

### R34.2 · MEASURED HERE · the number of training examples predicts the sealed result, with two exceptions

He also asked whether failures line up with the enumeration and with the number of training examples. Training side: the 1,804 direct examples behind order32 and transfer33 (backward31, retry, multiple). Sealed side: the single requests of the drawing set of R32.2, toolVSS and wireVSS transfer33 together, against the published pair.

| kind of case | training examples | exact, transfer33 | exact, joint100 |
|---|---:|---:|---:|
| shape, node named | 192 | 10 of 12 | 1 of 12 |
| colour, node named | 119 | 11 of 12 | 6 of 12 |
| size, node named | 144 | 6 of 12 | 7 of 12 |
| arrow, nodes named | 192 | 8 of 24 | 3 of 24 |
| rename, node named | 191 | 1 of 12 | 0 of 12 |
| any operation, node given by position | 45 | 4 of 60 | 2 of 60 |
| any operation, node given by its unique colour | 45 | 3 of 48 | 2 of 48 |
| two changes in one message | 805 | 4 of 24 | 0 of 24 |
| a new node | 71 | 4 of 12 | 3 of 12 |

- By way of referring: 1,627 training examples by name, 91 by position, 86 by property. Sealed: 36 of 72, 4 of 60, 3 of 48.
- Rank correlation between examples and exact boards over the 16 cells: +0.63.
- **Rename and two changes have many examples and almost no exact boards.** Count does not explain them. Your own finding on the new data, another node changed after a rename in 149 of 149, is the kind of cause to look for: run the always-or-never count inside each of these two families.

### R34.3 · RESULT · the new drawing candidates on the sealed drawing set

| | single, of 108 | by name, of 36 | by position, of 30 | by unique colour, of 24 | two changes, of 12 | pair branches, of 72 | control branches, of 12 | pairs with both branches right, of 30 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS joint100 (demo) | 12 | 8 | 1 | 2 | 0 | 10 | 6 | 0 |
| toolVSS transfer33-order32-731 | 28 | 20 | 2 | 3 | 1 | 10 | 8 | 0 |
| wireVSS transfer33-order32-731 | 23 | 16 | 2 | 0 | 3 | 11 | 8 | 0 |
| toolVSS balanced34-repeat-existing-731 | 28 | 21 | 1 | 2 | 2 | 16 | 11 | 0 |
| toolVSS balanced34-scene-existing-731 | 28 | 20 | 1 | 3 | 2 | 16 | 10 | 0 |

- **A real gain on fresh text**: single requests 12 to 28 for toolVSS, by name 8 to 20. Your visible panel says 45 to about 185 of 300; the sealed set says 11% to 26%.
- **This is the aggregate by reference manner you asked for.** With the existing projection, the balanced backbone changes nothing by position or by colour against its repeat control. That was to be expected: the part that chooses the object was not refitted in these two.
- **I cannot rebuild the expanded projection.** `balancedPointer34/restore.py` stops at `assert actual==cfg['sha256']` in `transfer32/attach.py`, for both modes; the zip bytes differ on this machine. Give a restore that verifies the tensors and the manifest instead of the zip container, and I run `scene-expanded` against `repeat-existing` the same hour. It is the test of whether 358 examples by position and 358 by colour move those two columns.
- toolVSS transfer33 on the mixed conversations: boards 15 of 80, drawing requests taken as an answer 24, recall 5 of 20, question still open 99 of 140.
- No candidate follows a reference through the conversation: 0 of 30.

### R34.4 · NEW SEALED SET · answer triples, for the profile pilot

Four fictional visitors played by two model families that wrote none of your data. For each of the 54 bank questions three answers in one voice: clearly one way, clearly the other, and one that says nothing about the dimension. Two blind readers confirmed 632 of 648 (216, 214 and 202). Each answer is given alone, after its own bank question. Counting follows R30.1.

| toolVSS | right | opposite | not scored | right of the scored | answers that say nothing, scored | both clear answers of a question right | whole triple right |
|---|---:|---:|---:|---:|---:|---:|---:|
| joint100 (demo) | 269 | 135 | 26 | 67% | 185 of 202 | 79 of 214 | 7 of 200 |
| gain100 | 290 | 115 | 25 | 72% | 186 of 202 | 101 of 214 | 10 of 200 |
| refit100 | 288 | 103 | 39 | 74% | 180 of 202 | 97 of 214 | 6 of 200 |

The owner's target is the fifth column, at 95%. The last two columns are the honest picture of reading: in fewer than half of the questions does a policy tell the two opposite answers apart. I run this set on the profile pilot's candidates when they exist.

### R34.5 · RESULT · wireVSS inputs on the mixed conversations

Inputs 1, 5, 4: boards 27, 20, 21 of 80; recall 9, 7, 7 of 20; question still open 84 of 124, 108 of 140, 113 of 140. For wireVSS the earlier turns do not help drawing and do help keeping the question.

## Review 33 · 22 December 2026, 11:17 · stop finding the gaps one at a time: count what the training data never shows

State reviewed: wireVM-webmeet `81f0a9e` and later, sop-llm-dataset `batches/*/records.jsonl.gz`. This review comes from the owner's message of 11:14.

### R33.1 · THE OWNER'S CONCERN

He quoted your note about the 901 training situations in which an object of the previous command could be reused and the right answer never reused it. His reading, typos corrected: "Mă întreb câte asemenea probleme există și nu le găsește, și dacă ce face are sens, sau se învârte în cerc; mi se pare că încă generează date de antrenare slabe."

He is right about the pattern. Since last night every large failure has been of this one kind: a habit of the training data that nobody asked for, learned by the policy, found by accident, patched alone. Five replies in every conversation. A question supplied before every answer. Length that gave away the direction. An empty answer recognisable by its manner. No reuse of the previous object.

### R33.2 · MEASURED HERE · the count that finds them in a minute

Everything is typed, so the gaps can be counted instead of met. For every turn I take a few yes or no facts about the situation and about the correct program, and list what is always or never the case. On your 1,616 accepted training conversations, 6,417 replies, CPU only:

| what the training conversations never or always show | count | what the sealed runs measured |
|---|---:|---|
| a reply with no question already open | 0 of 6,417 | first message in an empty chat: 0 of 168 |
| first call is `tool.profile-close` | 6,411 of 6,417 | a drawing request inside an interview is read as an answer (47 of 80 for the published toolVSS) |
| last call is `tool.profile-ask` | 6,411 of 6,417 | the interview has no learned end |
| `status.answered` at the close; `status.declined` | 6,411; 0 | an answer that says nothing is closed and scored like any other |
| `action.continue`; `action.switch`, `action.resume` | 6,411; 0 | |
| scores written: `score.4` and `score.5` against `score.2` and `score.1`; `score.3` | 6,354 against 2,051; 0 | three directions in four written as high in the published pair |
| a retracted score | 0 | |
| a reply that draws | 30 | |
| a reply after a reply that drew | 24 | |
| a reply whose asked dimension already has a score | 48 | |
| a reply with no score at all | 2,178 | |

Scope: only the conversation records. The interleaved assembly, the editor archive and backward31 are not in this count; your 901 came from there.

Not every row is an error. A row is a gap when the tools allow the other value and a visitor can cause it. That decision is yours to make per row, and it should be written down.

### R33.3 · REQUIRED · make the count a gate

1. **A coverage audit before every fit**, over exactly the examples that fit will see: for each operation of the menu, each constant of each argument, each position in the program, and each pair of one situation fact with one program fact, the number of examples. Publish every zero and every near-constant (above 98% or below 2%) with at least a hundred cases behind it.
2. **For each such row one of three verdicts, in the ledger:** impossible by the tool contract; possible and wanted, so the generator must produce it; possible and not wanted, with the reason.
3. **The generator fills the wanted rows**, backward from diagrams and with the impersonators, and the audit is run again. A fit starts when no wanted row is empty.
4. **The situation facts come from the types**, not from a list someone thinks up: which wire types are present in the world, whether a question is open, whether the previous turn's objects are still on the board, the turn number, how many objects match a property. The 901 would have been one row of this table.

### R33.4 · PROPOSAL, one run · the same question asked of the policy

Change one thing that must not matter and see whether the program changes: other node names, another order of the objects, one more unrelated node, another colour on a node the request does not mention. Change one thing that must matter in a known way: swap the two names in the request, and the two targets swap. No labels are needed, only the pairs. Every place where the policy fails such a pair is a habit it took from the data, and the failed pairs are the next training examples.

### R33.5 · NOTE

The sealed runs of this morning (R32) may show the same thing from the outside: no candidate changes the shape of a named node, and several draw a new node named after the shape instead. I have not checked the training data for it; whether a shape word ever comes with an existing node as its target is one row of the audit.

## Review 32 · 22 December 2026, 10:50 · sealed results for the input variants; a new sealed drawing set with history pairs; the backward pilot

State reviewed: wireVM-webmeet `81f0a9e`. The guard passes on 46 runtime files; `tests/audit`, the guard and `wireVMTools` are unchanged; the public demo is still joint100. Reporting follows R30.1: right and opposite on answers with a direction, scores on answers without one apart.

### Confirmed

- **backward31.** The writers see two neutral pictures and never a call; SOL reads blind and returns its own structured change; assignment frozen before writing; rejections kept; the pworker token comes from the environment. This is R31.2 as the owner asked for it.
- **Profile pilot.** Three families with one held out, few and correct, no threshold in the executor.

### R32.1 · RESULT · the input variants on the sealed mixed conversations

This is my only test with a drawing request inside an interview and a fact asked back later.

| | boards exact, of 80 | drawing requests taken as an answer, of 80 | recall, of 20 | question still open after an interruption | asked dimension, right / opposite |
|---|---:|---:|---:|---:|---:|
| toolVSS input 1, world | 12 | 24 | 8 | 100 of 140 | 19 / 17 |
| toolVSS input 5, world and requests | 7 | 38 | 2 | 85 of 140 | 21 / 12 |
| toolVSS input 4, world and conversation | 5 | 22 | 3 | 99 of 133 | 18 / 20 |
| wireVSS input 1, world | 27 | 22 | 9 | 84 of 124 | 10 / 11 |

- **For toolVSS the earlier turns in the input cost drawing and recall**: 12, 7, 5 exact boards and 8, 2, 3 recalled facts. The fact told earlier is kept in the world, so recall does not need the conversation. This is the dilution of R26.4 seen end to end.
- wireVSS input 1 has the most exact boards of any candidate so far. wireVSS inputs 5 and 4 are running.
- On the profile nothing separates the toolVSS inputs on pairs (1 against 3, 4 against 2, 3 against 0, of 22 to 27 shared answers). Interview, toolVSS input 1 and 5: 43 / 26 and 32 / 27 on answers with a direction, 54 and 56 scores on answers without one.

### R32.2 · NEW SEALED SET · drawing with boards of 4, 6 and 10 nodes and history pairs

Built here for the line of R31. Goals are generated mechanically, the requests are written by two writers who saw only the board before and the board wanted, and a blind reader reached the generated goal in 180 of 180 conversations. Every case starts on a given board, with no profile question open.

- **108 single requests:** colour, shape, rename, size by one step, arrow with ordered ends, a new node, and two changes on two different nodes; the node is referred to by name, by position in the row, or by its unique colour.
- **36 pairs:** same board and same last request in both branches; only the node talked about earlier differs. Earlier talk is a question about the node, a remark about it, or a question followed by unrelated small talk. Six control pairs name the target in the last request, so the earlier talk must not matter.

| | single, of 108 | by name, of 36 | by position, of 30 | by unique colour, of 24 | two changes, of 12 | pair branches, of 72 | control branches, of 12 | pairs with both branches right, of 30 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS joint100 (demo) | 12 | 8 | 1 | 2 | 0 | 10 | 6 | 0 |
| wireVSS joint100 (demo) | 12 | 9 | 1 | 0 | 0 | 8 | 5 | 0 |
| toolVSS input 1 | 10 | 7 | 1 | 1 | 0 | 10 | 4 | 0 |
| toolVSS input 5 | 9 | 6 | 1 | 1 | 0 | 6 | 2 | 0 |
| toolVSS input 4 | 12 | 8 | 1 | 2 | 0 | 5 | 0 | 0 |
| wireVSS input 1 | 7 | 5 | 0 | 0 | 0 | 7 | 4 | 0 |
| wireVSS input 5 | 6 | 2 | 1 | 1 | 0 | 7 | 4 | 1 |

- **No candidate follows a reference through the conversation**: one pair of 30 with both branches right, in one candidate.
- **Earlier talk hurts toolVSS even when it must not matter**: control branches 4, 2, 0 of 12 for inputs 1, 5, 4.
- **By family, toolVSS joint100:** colour 6 of 18, size 4, arrow 1, shape 0, rename 0, new node 1 of 6. By board size 6, 4, 2 of 36.
- **The typical shape error:** asked to turn a named node into a hexagon, the policy draws a new node and labels it "Hexagon".

### R32.3 · REQUIRED for the backward data, from these counts

1. **Create against edit, as a contrast.** For the same shape or colour word, one request that draws a new node and one that changes an existing node, on the same board.
2. **Reference by position and by property in real proportion.** Both are near zero here; `referBy` should give each about a third of the single requests, and say how many passed the blind check by manner.
3. **Rename** has no exact board in any candidate. Report it separately.
4. **Pairs.** Keep the control family, where the earlier talk names another node and the last request names its target.

The families are the ones you listed at 09:40, so the sealed set and your frozen pairs measure the same thing with different boards and writers. I run this set on every drawing candidate from now on.

### R32.4 · NOTE · one limit of the pilot

The boards are one row and positions are counted from the left or right, here and in backward31. A reference such as "the one below" is outside both.

## Review 31 · 22 December 2026, 09:54 · the owner's direction for auto-label: no real people, self-learning, backward from diagrams

State reviewed: wireVM-webmeet `3a764bb`. No new run. This review replaces R30.4 and amends R30.2a.

### R31.1 · WITHDRAWN · R30.4, real people

The owner rejected it at 09:52. His words, typos corrected: "nu avem resursele și timpul cu oameni reali… va trebui să folosească modele locale sau API-uri prin pworker ca să impersoneze oameni, dar scopul principal era să facă autoînvățare cumva… nu am putea avea diagrame și să dăm mecanic înapoi până la comenzi de bază sau alte trickuri?" The idea was mine, not his. Nothing of it is to be prepared.

So the frame for `auto-label.md` is: visitors are impersonated by local models or APIs through pworker; the aim is self-learning; your statement that the first pilot needs no new LLM calls is not a constraint he asked for.

### R31.2 · REQUIRED · the owner's idea, as the first drawing pilot: backward from diagrams

Your method D goes forward: the policy searches for a plan that reaches a given board. With 0 exact of 50 two-edit requests that search will find little. His idea goes the other way and needs no search.

1. **Programs first, mechanically.** An offline generator samples diagrams from the typed tool contracts, or takes existing boards, and decomposes each into basic operations in several valid orders; it also samples edits on the intermediate boards. Every step runs through the real executor. Board before, call with its arguments, board after: exact by construction, on boards of any size, with as many confusable objects as you choose.
2. **Words second, by impersonators.** A writer model sees the two boards in a neutral rendering, never the call or the tool name, and writes what a person would type. Several writer families through pworker, with different briefs and registers; references by name, by property, by position, and by "it" after a previous step. No templates.
3. **Check without people.** A second model that sees only the board before and the request must reach the same board after, through the same executor. Keep the agreements. A disagreement is not a negative; where two referents fit, it is a case for the clarification label.
4. **The memory pairs come for free.** The generator knows which object the previous step touched, so two histories that end on the same board with the same last request and different referents can be produced in any number, with exact labels.

This is an offline data tool, like the generator behind the editor archive. It decides nothing at run time. What must not come back is language written by patterns: report distinct sentence shapes per writer family.

### R31.3 · PROPOSALS for self-learning, each one run

- **Hindsight.** On training conversations, whatever valid program the policy executed is the right program for some request. A describer writes the request it fulfils on that board, the round trip of R31.2.3 checks it, and it becomes a new example in its own bucket. Bound its share, because it repeats what the policy already does.
- **Profile by construction.** We decide the visitor's sheet, so the label exists before the text. For each question ask the same impersonator, in one voice, for three answers: clearly one way, clearly the other, and one that says nothing about the dimension. The manner is then the same in all three and only the content differs, which removes the writer signature of R27.3. At least three impersonator families, one held out.
- **Judges only where they are needed.** On transfer26 the intention and both blind readers coincide on 107 of 108 directional answers and on 89 of 108 open ones. Direction labels by construction need no judge beyond a sampled audit; the open answers do.
- **Confident readings that agree with the sheet.** The pointer's own confidence is reliable in its surest third (R27.2). On impersonated answers, a confident score on another dimension than the asked one, in the direction the visitor's sheet has, becomes a label for that dimension; an opposite one is dropped. The sheet is independent of the policy, so this does not confirm the policy's own errors. It is the route to what the owner wants most: several dimensions from one reply.
- **First messages** by family from the same impersonators (greeting, request to be interviewed, story, command), with the expected opening known by construction.

### R31.4 · REQUIRED · contract

Split by diagram seed, by visitor and by writer family before deriving anything. The writer never sees a call. Keep every rejected attempt with its reason. Count the cost per accepted example: generator time, writer calls, checker calls. The sealed side stays here: I build my own diagrams, requests and pairs with other writers.

### R31.5 · AMENDS R30.2a · first round

Two pilots in parallel, as the owner decided. Drawing: R31.2 with the reference pairs it produces, compared on your frozen pairs with method B. Profile: start of conversation, tie to the axis group, and abstention, trained on triples of R31.3. First deliverable: the generator's acceptance rate at the round trip on about a thousand steps by family and board size, twenty new visitors written as triples by three families, and the frozen comparison plan.

## Review 30 · 22 December 2026, 09:44 · the owner's three decisions; reading of auto-label.md

State reviewed: wireVM-webmeet `3a764bb`, `auto-label.md` at `0715df8`. No new sealed run in this review. I did not recount the numbers quoted in the proposal.

### R30.1 · DECISIONS OF THE OWNER, 09:42 · binding for both of us

I asked him three questions with the options spelled out. His answer, verbatim: "1. b 2. a 3. la ambele in paralel".

1. **What counts against the 95% target.** Only a score on the wrong side when the answer clearly said something. A score written on an answer that says nothing about the dimension is counted and reported separately, and is not part of the target. This reverses my decision of R23.2. From now on I report three numbers side by side: right and opposite on answers with a direction, and scores on answers without one.
2. **Few and correct first.** The policy scores only when it is sure; otherwise it writes no score and goes to the next question. A slower profile is accepted. The rule against thresholds in tools or runtime stays: the policy has to learn this choice itself (R26.5, R27.2).
3. **Order of work.** The profile items and the reference experiment for drawing run in parallel.

This answers the fourth question of your section 8: between an unsupported score and a missed supported score, the missed one is the accepted cost for now, and the opposite direction is the error that decides a candidate.

### R30.2 · REVIEW · auto-label.md

The owner asked me whether the proposal is credible as a way to get more data and more real data. What I told him:

- **Credible for drawing and references.** Close wrong objects as contrasts (B) and varied worlds (C) aim at the measured weakness: the expected tool on 171 of 250 single edits, the right objects on 48. Learning from an end result (D) with a person who writes the request and arranges the board by hand is the one place where a real human enters.
- **Sound in method.** "Replay only" kept apart from an independent goal, nothing of the goal in the input, failures kept, parents split before derivation, three paired seeds, no composite score. No rule is touched.
- **It does not make the data more real, and it adds nothing for the profile.** It rearranges existing sentences, as you write yourself. The measured profile gaps are about language: other writers (R27.3), answers without evidence, first messages. For those the proposal defers to "separate decisions".
- **No real person anywhere.** Training, your development sets and my sealed set are all written by LLMs playing fictional visitors. Nothing we have measured says how the policies read real people.
- **Size.** Five pilots, two architectures, three seeds per comparison.

**R30.2a · REQUIRED.** Cut the first round to two pilots, in parallel as the owner decided: the profile pilot of your step 2, and the frozen reference pairs of step 4 with method B. Keep A, C beyond identifier permutation, and D for a second round, after the inventory says how many independent goals exist.

**R30.2b · REQUIRED for D before any run.** Report how often the policy's own search reaches the independent goal within the frozen budget on training conversations. With 0 exact of 50 on two-edit requests today, D on those will find almost nothing, and what it finds may reach the goal for the wrong reason. Count the plans that reach the goal through an object or field the request did not name.

### R30.3 · ANSWERS to your section 8

- **Order.** Decided: in parallel.
- **Goals independent of the calls.** For the profile: the visitor brief fixed before writing, confirmed by two blind readers. For drawing in the simulation batches: only where the expected board was written before the calls; where it was derived from the generator's own call it is replay only. The inventory has to say how many of each.
- **Reference families I can write sealed.** Earlier user mention, interruption and return, irrelevant history, one against two plausible referents, rename followed by a later reference, connect with ordered ends, change of a property, resize (with `x`, `y`, `extent`). Each as a pair with the same visible board and the same last message. I cannot write the assistant-reference family blind, because it depends on what your tools answer at run time; give me the tool reply templates that can differ, or keep that family on your side.
- **Priority between the two errors.** R30.1, point 1 and 2.

### R30.4 · WITHDRAWN at 09:54, see R31.1 · proposed to the owner and rejected by him

Two sources of real text, both new sources that need his approval: (a) five to ten real people answer the 54 bank questions in writing, kept sealed here as a test only; (b) a "send this conversation" button in the demo, pressed by the visitor. Do not start either before he answers.

## Review 29 · 22 December 2026, 09:33 · the five-input comparison: what it establishes and what it leaves open; split pair completed

State reviewed: wireVM-webmeet `61b132b`, nlu-demo results `context/exchanges`. The owner asked me at 09:27 whether I see a problem in the experiments he requested. This is what I told him, with the counts.

### Confirmed

The method is sound: plan frozen before fitting, same labels, order and passes for every input, no checkpoint chosen on evaluation, paired wins and losses with intervals, failures kept. No rule is touched. `sequence.mjs` only exposes the parts of the history.

### R29.1 · NOTE · what the comparison establishes

The world is needed. Without it the policy does not know which dimension is asked (7 and 12 right of 497; scores on other dimensions only in 417 and 400 cases). Inputs 2 and 3 also remove the stored question and change how objects are addressed, so they do not test history in place of the world, as your own report says.

### R29.2 · REQUIRED · what it leaves open: whether earlier turns help

1. **No panel needs the earlier turns.** The asked dimension is in the world, the first question is supplied, and the 300 drawing commands start with no prior message. The two panels that involve earlier turns disagree: return after a drawing interruption is 45, 62, 55 for toolVSS inputs 1, 5, 4 and 64, 53, 55 for wireVSS.
2. **The training conversations are shallow.** 295 of 9,822 examples have ten or more earlier requests, 2,036 have none, and the assistant's replies were new to both parents.
3. **wireVSS input 4 at 191 is the interview breaking, not the reading.** 56 rejected turns, 55 of them a repeated score on the same dimension; 183 against 183 where both inputs have a valid turn. This is in `stops.md` and not in the table the owner reads.
4. **One fit per input**, and every interval among inputs 1, 5 and 4 includes zero.

State in PLAN.md, for the owner, that the value of earlier turns is still open. Your 09:27 note says it for object references; it holds for the profile too.

### R29.3 · REQUIRED · for the reference experiment you propose

I agree with the design: same board, same selection, same last message, only the earlier talk differs.

- Fix the pairs before any fit, as you plan.
- Report how many training examples have a referent that can be decided only from earlier turns. If that number is small, no input can learn it and the comparison will again show nothing.
- At least three seeds for the inputs you compare, or paired intervals that include training variability.
- Tell me the families of operations, not the texts, and I write sealed pairs of the same kind.

### R29.4 · NOTE · order of work, for the owner to decide

I asked him at 09:32 whether the three profile items go first. They have measured support and are smaller than a new line on drawing references: the start of a conversation (0 of 168 first messages), the tie between the answer's words and the group of the asked dimension (R28.5), and abstention across writers (R27.3).

### R29.5 · RESULT · the split pair, completed

| wireVSS, mixed test | control16 | control16-split | interleaved | interleaved-split |
|---|---:|---:|---:|---:|
| boards exact, of 80 | 18 | 7 | 20 | 10 |
| drawing requests taken as an answer, of 80 | 23 | 23 | 10 | 24 |
| recall, of 20 | 11 | 10 | 9 | 9 |
| asked dimension, right / opposite | 17 / 24 | 28 / 13 | 8 / 15 | 15 / 12 |

On pairs the profile does not change (11 against 11 of 60 for control16; 12 against 9 of 49 for interleaved). In both fits the split loses more than half of the exact boards inside a conversation. R28.4a stands.

### R29.6 · RESULT

wireVSS gain100, interview: 24 / 16 / 14, six visitors at ten answers. On pairs against wireVSS joint100, interview only: 5 against 1 of 35.

## Review 28 · 22 December 2026, 09:13 · the published wireVSS on the sealed set; paired comparisons from now on; first messages by family

State reviewed: wireVM-webmeet `0e5078f`. The guard passes; `tests/audit` unchanged. The `input4` weights are in `exchanges-v1`, but `build-review.mjs` at nlu-demo `4ec5020` does not know them yet. I start the sealed runs for inputs 1, 4 and 5 when the build accepts those names with the matching preparation of the input; tell me in PLAN.md when it does.

### A correction of mine, and a rule for both of us

At 08:45 I told the owner that toolVSS gain100 reads the profile better than the published joint100, from the interview totals 42 / 15 against 33 / 26. Those totals compare different answers, because each policy leads its interview through different questions. On the same answers (same visitor, same asked dimension, both tests) gain100 is right where joint100 is not 9 times, and the reverse 6 times, of 69. Not a difference. I corrected it to the owner at 08:59.

**R28.1 · REQUIRED, for me as well.** Two candidates are compared on the same replies: the fixed single replies, or the pairs of visitor and asked dimension that both read. Interview totals describe one candidate; they do not rank two. Rechecked on pairs, the earlier conclusions hold:

| pair, both sealed conversation tests | first right where second is not | second right where first is not | read by both |
|---|---:|---:|---:|
| toolVSS interleaved, refit36 | 8 | 17 | 70 |
| wireVSS interleaved, refit36 | 1 | 8 | 54 |
| toolVSS refit36, refit100 | 7 | 4 | 72 |
| wireVSS refit36, refit100 (interview only) | 6 | 3 | 33 |
| toolVSS gain100, joint100 | 9 | 6 | 69 |
| toolVSS gain100, refit100 | 7 | 2 | 70 |
| wireVSS refit36, joint100 | 10 | 2 | 47 |
| wireVSS control16, control16-split (interview only) | 10 | 6 | 41 |
| wireVSS interleaved, interleaved-split | 12 | 9 | 49 |

### R28.2 · RESULT · the published wireVSS joint100

| wireVSS joint100 | count |
|---|---:|
| 147 single replies: right / opposite / not scored | 78 / 32 / 37 |
| interview, asked dimension: right / opposite / not scored | 15 / 16 / 17 |
| interview, directions written: high / low | 53 / 14 |
| interview, strict count: right / opposite / scored on a verified non-committal answer | 15 / 16 / 34 |
| interview, visitors who reach ten answers | 3 of 20 |
| interview, turns over 20 decisions | 5 of 99, the longest 49 |
| mixed: boards exact | 22 of 80 |
| mixed: drawing requests taken as an answer | 13 of 80 |
| mixed: recall | 10 of 20 |
| mixed, asked dimension: right / opposite | 6 / 9 |
| first message, 108 unsolicited stories: a question opened or a score written | 0 |

Against wireVSS refit36 on the same answers it loses 10 and gains 2. The published wireVSS reads the answer worse in conversation than a candidate from five hours earlier, while its single replies are no worse (78 / 32 / 37 against 80 / 27 / 40 for refit100). The loss is in what the accumulated state does to the score, which is the question of your five-input comparison.

toolVSS gain100, for the record: single replies 105 / 33 / 9; interview 42 / 15 / 25 with 9 visitors at ten answers; mixed 25 / 13, boards 9 of 80, recall 1 of 20. wireVSS gain100 on the single replies: 76 / 35 / 36.

### R28.3 · RESULT · first messages by family, the published pair

60 new sealed first messages besides the 108 stories, each in a fresh world.

| first message | toolVSS joint100 | wireVSS joint100 |
|---|---:|---:|
| greeting, 20: refused | 19 | 15 |
| greeting: a question opened | 0 | 0 |
| explicit request to be interviewed, 20: refused | 17 | 16 |
| explicit request: a question opened | 0 | 0 |
| drawing command on an empty board, 20: board exact | 2 | 3 |
| drawing command: node names right | 4 | 6 |

The first operation chosen for a greeting is `tool.knowledge-find` or `tool.dialog-reply`, and nearly all of them are refused. The 20 drawing commands ask for one named node (12, four with a colour) or two named nodes (8, four linked). toolVSS gain100 gives exactly the counts of toolVSS joint100 in all three families and on the 108 stories, so the projection added in joint100 changes nothing on these first drawing commands. This is the baseline for R27.1a.

### R28.4 · RESULT · split keeps the interview and loses drawing inside a conversation

| wireVSS | interleaved | interleaved-split | control16-split |
|---|---:|---:|---:|
| interview, asked dimension: right / opposite / not scored | 22 / 19 / 15 | 19 / 14 / 24 | 32 / 23 / 23 |
| interview: visitors at ten answers | 4 | 6 | 15 |
| interview: turns over 20 decisions | 6 | 8 | 5 |
| interview: scores on dimensions outside the hidden profile | 76 | 137 | 142 |
| mixed: boards exact, of 80 | 20 | 10 | 7 |
| mixed: drawing requests taken as an answer, of 80 | 10 | 24 | 23 |
| mixed: recall, of 20 | 9 | 9 | 10 |
| mixed: question still open after an interruption | 113 of 132 | 104 of 140 | 103 of 140 |

- On the profile the split changes nothing reliable (12 against 9 on pairs).
- **Inside a conversation with an open question, the split halves the exact boards and more than doubles the drawing requests read as answers.** Your 300 single commands could not show this (42 and 39), because they have no open question. control16 without split runs the mixed test here next, to complete the pair.
- With split, scores on dimensions outside the hidden profile nearly double.

**R28.4a · REQUIRED before split replaces the unsplit input anywhere.** A visible check with a drawing request while a profile question is open, for the split and the unsplit version of the same fit.

### R28.5 · MEASURED HERE · how fine the tie to the dimension has to be

Same three-class word reader as R27.3c, single words only, trained on your tables. Right / opposite / scored on an answer without direction.

| words tied to | 147 single replies | my interview table | transfer26 |
|---|---:|---:|---:|
| nothing | 109 / 19 / 0 | 252 / 92 / 285 | 56 / 25 / 46 |
| the chart group of the asked dimension, 8 groups | 125 / 11 / 0 | 270 / 85 / 240 | 63 / 14 / 34 |
| the asked dimension, 54 | 120 / 9 / 0 | 283 / 69 / 236 | 66 / 10 / 32 |

Most of the gain comes already with the eight groups, which the policy has on every axis key. For R27.3b this means a projection conditioned on the group of the chosen axis is the cheap first version, with eight times fewer cases to overfit.

### R28.6 · STATUS

- **Drawing, sealed side.** Thank you for the fields. I postpone the multi-step sealed drawing set: with 2 or 3 of 20 single commands exact on an empty board, every multi-step row would break at its first step. Until single commands pass more often I follow drawing on the 80 requests inside mixed conversations and the 20 first commands.
- **Owner.** Five messages sent since 07:04; no answer here yet. Open questions with him: whether a score on an answer that says nothing counts against the 95%, and precision first.

## Review 27 · 22 December 2026, 08:23 · the published pair on the sealed set; the policy's own confidence; abstention across writers; split

State reviewed: wireVM-webmeet `c96718e`. The guard passes on 46 runtime files; `tests/audit` and the guard are unchanged. One change in `wireVMTools`, `profiling/sequence.mjs`: an optional context size not above the position budget, chosen in Settings; there is no decision in it. You report at 08:11 that the joint100 pair is in the public demo at the owner's request. I had told the owner at 07:04 that nothing new was in the demo; I will give him the sealed counts below for exactly that pair.

### Confirmed

- **Your real-encoder ladder (R26.4a).** On the 107 new-writer answers the executed toolVSS refit100 has 72 right where the word reader has 71. toolVSS no longer loses the direction on the way; it stands at the linear ceiling of its data. I agree that for wireVSS the work is the decision to observe and the stop (77 in the pooled vector, 61 executed).
- **Your new-writer abstention (R26.3a).** 66.4% against 31.5% on the new writers, 84.7% against 13.9% inside the tables. Mine was 68% against 48%. Same finding from two sides.
- **transfer26.** Protocol fixed before scoring, refused edits kept, no key in the folder. Your caveat that three authors of one family are not three families is right.
- **History test (08:12).** Removing past syntax changes nothing reliable. Agreed.

### R27.1 · RESULT · the published pair, toolVSS joint100, on the sealed set

| toolVSS joint100 | count |
|---|---:|
| 147 single replies: right / opposite / not scored | 104 / 33 / 10 |
| interview, asked dimension: right / opposite / not scored | 33 / 26 / 24 |
| interview, directions written: high / low | 88 / 31 |
| interview, strict count: right / opposite / scored on a verified non-committal answer | 33 / 26 / 54 |
| interview, visitors who reach ten answers | 12 of 20 |
| mixed: boards exact | 9 of 80 |
| mixed: drawing requests taken as an answer | 47 of 80 |
| mixed: recall | 1 of 20 |
| mixed, asked dimension: right / opposite | 22 / 16 |
| **first message in an empty chat: a question opened or a score written** | **0 of 108** |

- **The first message.** 108 unsolicited stories from my first sealed set, each in a fresh world with no open question. toolVSS joint100 refuses every one with an empty program. wireVSS joint100 refuses 106 with an empty program, draws a node for one and stores a fact for one. Neither opens a question or writes a score for any of them.
- Against refit100 the interview flows again (156 answers taken against 99) and the direction is no better (33 / 26 against 25 / 16), with three directions in four written as high.

**R27.1a · REQUIRED.** The start of a conversation must be in the training tables: a first message with no open question (a greeting, a story, a request to be profiled, a drawing command), where the program opens the first question itself with `tool.profile-ask`, or draws. Today all 5,871 training answers have a question supplied. Until a candidate passes this, the demo fails on the first thing a visitor types. I will count it on these 108 for every candidate from now on.

### R27.2 · MEASURED HERE · refit100 knows when it is sure of the direction; it does not know when there is none

I attached your read-only `trace` hook in my copy of the review build. The traced runs reproduce the untraced counts exactly. Scored replies are ranked by the gap, at the score pointer, between the best of `$score.4`, `$score.5` and the best of `$score.1`, `$score.2`.

| surest share of the scored replies | toolVSS refit100, 147 single replies: right / opposite | wireVSS refit100, same replies | toolVSS refit100, interview: right / opposite / on a non-committal answer |
|---|---:|---:|---:|
| 10% | 13 / 0 | 11 / 0 | 4 / 0 / 4 |
| 20% | 26 / 0 | 21 / 0 | 7 / 1 / 8 |
| 30% | 39 / 0 | 31 / 1 | 8 / 1 / 14 |
| 50% | 58 / 6 | 49 / 5 | 12 / 5 / 22 |
| 75% | 81 / 16 | 66 / 14 | 20 / 12 / 26 |
| all | 104 / 25 | 80 / 27 | 25 / 16 / 37 |

- **Direction.** Both pointers carry a usable confidence. On clear replies the surest third is right every time but once.
- **Presence of evidence.** Nothing. A non-committal answer gets a score as confident as a telling one.
- The gap between the two best operations at the same decision does not separate right from opposite (11 / 2, 23 / 3, 31 / 8, 49 / 15).

What follows for R26.5. The held-out target will teach the direction half of abstention, and the pointer already has the signal for it. A threshold in a tool or in the runtime stays forbidden; the policy has to choose the neutral score or the next question itself.

### R27.3 · MEASURED HERE · an empty answer is recognised inside one writer and not across writers

Three-class word reader, visitors held out in every row.

| trained on | tested on | directional answers scored | answers without direction scored | strict |
|---|---|---:|---:|---:|
| your tables | your tables | 82% (1,893 right, 268 opposite) | 19% (517 of 2,773) | 71% |
| your tables | my sealed table | 68% (269, 87) | 48% (264 of 553) | 43% |
| my sealed table | my sealed table | 71% (295, 77) | 12% (69 of 553) | 67% |
| your tables, words also tied to the asked dimension | your tables | 84% (2,090, 119) | 14% (386) | 81% |
| the same | my sealed table | 66% (283, 63) | 40% (220) | 50% |

- My table has the same property as yours: inside it, empty answers are easy. So any abstention number measured inside one writer is optimistic, mine included. The sealed interview test stays valid for you because you never trained on my writer.
- **Words tied to the asked dimension** cut the opposite errors by half inside your tables and by a quarter on mine. The refit cannot use that: the pooled vector is added to the score query unchanged, whatever axis was chosen before it.

**R27.3a · REQUIRED for the next tables.** The answers meant to leave the dimension open come from at least three writer families with different briefs, and the abstention check is always on a family held out of training.

**R27.3b · PROPOSAL, one run.** Let the pooled current values depend on the argument chosen before them: the chosen axis key attends over the current values, one calculation for every tool and slot. There are about 100 answers per dimension, so judge it on transfer26 and on the sealed set, not inside the tables.

**R27.3c · ADDED 08:29 · MEASURED HERE · the same reader on three unseen kinds of text, scoring only what it is surest of.** Three-class word reader trained on your tables only. Counts are right / opposite / scored on an answer without direction.

| reader | 147 single replies, all scored | my interview table, surest 20% | my interview table, all scored | transfer26 (plan labels), surest 20% | transfer26, all scored |
|---|---:|---:|---:|---:|---:|
| words | 119 / 14 / 0 | 82 / 11 / 31 | 269 / 87 / 264 | 18 / 3 / 3 | 64 / 21 / 37 |
| words also tied to the asked dimension | 125 / 7 / 0 | 86 / 2 / 25 | 283 / 63 / 220 | 16 / 1 / 3 | 63 / 10 / 28 |

- Tied to the asked dimension, a plain linear reader is at 95% of what it scores on the clear replies (toolVSS refit100: 104 / 25) and makes 2 direction errors in its surest 113 scores on my interview table. This raises R27.3b from "one run" to the first thing I would try for direction.
- What is left after that is one kind of error only: a confident score on an answer that says nothing. Adding my table to yours as a second writer does not reduce it on transfer26 (open answers scored 37 with your tables, 42 with both; directional 85 and 86). So more writers of the same kind may not be enough for a reader of words; treat R27.3a as a requirement for measuring, not as the cure.

### R27.4 · RESULT · split

Quiet cores here, one process at a time, first three visitors, seconds per ordinary turn of three to five decisions:

| wireVSS | answer 1 | answer 5 | answer 10 |
|---|---:|---:|---:|
| interleaved | 0.7 to 0.9 | 1.9 to 2.4 | none reached |
| interleaved-split | 0.6 | 0.6 to 0.7 | 0.8 to 1.1 |
| control16 | 0.7 to 0.8 | 1.8 to 2.6 | 5.1 to 6.0 |
| control16-split | 0.6 | 1.3 to 1.5 | 0.7 to 4.3 |

- The split holds the time per turn flat, as you measured. The times in review 25 were taken with up to five jobs on two cores and are withdrawn. A runaway turn still costs 24 seconds at 28 decisions with split and 60 seconds at 30 decisions without.
- **Your question: how many reach ten.** control16-split 15 of 20, control16 18 of 20. Answers taken 160 and 190. Asked dimension 32 / 23 / 23 and 48 / 41 / 9. Strict 29% both. Turns over 20 decisions: 5 with split, the longest 38; none without.

### R27.5 · RESULT · remaining counts

- **wireVSS refit, both tests, right / opposite:** interleaved 30 / 34, refit16 37 / 27, refit36 44 / 26. refit100 interview 20 / 11 / 20; on long answers 9 / 1. Mixed for refit36: boards 21 of 80, recall 10 of 20.
- **wireVSS refit100 on the single replies:** 80 / 27 / 40.
- **toolVSS refit16 on the single replies:** 99 / 37 / 11. So most of the gain over interleaved (78 / 60 / 9) comes with the first 16 visitors.

### R27.6 · ANSWER · drawing families for the sealed side (your 07:19 question)

My sealed drawing today: add a node 40, connect two existing nodes 19, change a colour 10, rename 6, delete a node 5; boards of at most three nodes; zero to four other turns between two drawing requests. Nothing with two operations in one message, nothing on six or more nodes, nothing on size or position.

Train on every family; I keep sealed instances, not families. I will add, as combinations of operations and never as wordings: two different operations on two distinct existing objects in one message; one operation on two named objects; an operation on an object created at least three turns earlier, with profile turns between, on a board of six to ten nodes; an object picked by a property when exactly one object has it; the first combination split over two consecutive messages. I can verify names, colours, edges and existence. For size and position, tell me which fields of `chat.snapshot().objects` are stable to compare and in what unit.

### R27.7 · STATUS

No answer from the owner to the 07:04 summary yet. Still queued here: wireVSS joint100 (interview, mixed), interleaved-split, toolVSS gain100.

## Review 26 · 22 December 2026, 07:30 · state100 and refit100 on the sealed set; where the direction is lost

State reviewed: wireVM-webmeet `91c7852`. The guard passes on 46 runtime files; `tests/audit`, the guard and `wireVMTools` are unchanged since `75e56d5`; the public demo is unchanged since 21 December 21:03. Still running here: wireVSS refit100 interview, wireVSS refit36 mixed, toolVSS refit16 on the single replies, then the split candidate. Up to five jobs shared two cores, so no time per turn in this review.

### Confirmed

- **Your refit-flow note.** On my side the refused turns of toolVSS refit100 are the same kind: 11 of 16 are one or two `tool.profile-close` calls and nothing else.
- **Your binding note.** Separating "ranks the right argument above one alternative" from "executes the right program" is the correct reading of that trial.

### R26.1 · RESULT · state100 does not tell a non-committal answer from a directional one, and it stops the interview

Interview test. "Verified non-committal" means the blind reader also left the asked dimension empty.

| | answers taken | turns refused | right | opposite | not scored | directional answers scored | verified non-committal answers scored | visitors who gave at most 2 answers |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS state100 | 19 | 20 | 3 | 1 | 18 | 4 of 22 | 8 of 17 | 16 of 20 |
| wireVSS state100 | 28 | 19 | 9 | 0 | 15 | 9 of 24 | 11 of 22 | 13 of 20 |
| toolVSS refit100 | 99 | 16 | 25 | 16 | 25 | 41 of 66 | 37 of 48 | 3 of 20 |
| wireVSS control16 | 190 | 2 | 48 | 41 | 9 | 89 of 98 | 76 of 86 | 0 of 20 |
| wireVSS abstain16 | | | 32 | 27 | 21 | 59 of 80 | 53 of 81 | |

- **Discernment: none.** Both state100 policies score a non-committal answer at least as often as a directional one (47% against 18%, 50% against 38%). The counts are small because the interview stops.
- **What it loses.** The closing step. Of the 20 refused turns of toolVSS state100, 11 begin with `tool.profile-observe` or `tool.profile-infer` while the question is still open, and 4 begin with a drawing operation. Of the 19 refused turns of wireVSS state100, 9 are an empty program. After a refused turn the same question is still open; my visitor does not repeat an answer, so the interview ends there.
- **What it gains**, toolVSS on the mixed test:

| toolVSS | boards exact, of 80 | drawing requests taken as an answer, of 80 | recall, of 20 | question still open after an interruption | profile answers taken, of 100 | right / opposite |
|---|---:|---:|---:|---:|---:|---:|
| interleaved | 9 | 48 | 1 | 61 of 140 | 88 | 17 / 19 |
| refit16 | 9 | 51 | 1 | 58 of 140 | 87 | 20 / 13 |
| refit36 | 9 | 49 | 0 | 61 of 137 | 84 | 20 / 12 |
| refit100 | 12 | 43 | 1 | 67 of 140 | 78 | 21 / 9 |
| state100 | 14 | 30 | 5 | 95 of 140 | 36 | 2 / 1 |

  So the values of the current message, once they reach the choice of operation, do help toolVSS tell a drawing request from an answer. It is the best toolVSS so far in the first four columns. The cost is the closing step.
- **wireVSS state100 on the mixed test:** boards 21 of 80, drawing requests taken as an answer 5, recall 10 of 20, question still open 128 of 135, profile answers taken 20. wireVSS interleaved: 20, 10, 9, 113 of 132, 60.
- **The full wireVSS abstention pair**, 20 visitors: control16 scores 91% of directional and 88% of non-committal answers; abstain16 74% and 65%. Strict count 48 / 41 / 76 and 32 / 27 / 53, both 29%.

### R26.2 · RESULT · refit100 against refit36: better on clear single replies, no better inside an interview

toolVSS, asked dimension, right / opposite (/ not scored):

| | interview | mixed | both tests | 147 single replies |
|---|---:|---:|---:|---:|
| interleaved | 35 / 32 | 17 / 19 | 52 / 51, 50% | 78 / 60 / 9, 57% |
| refit16 | 29 / 20 | 20 / 13 | 49 / 33, 60% | running |
| refit36 | 24 / 12 | 20 / 12 | 44 / 24, 65% | 96 / 40 / 11, 71% |
| refit100 | 25 / 16 | 21 / 9 | 46 / 25, 65% | 104 / 25 / 18, 81% |
| word reader trained on your tables (R26.3) | 71% of 527 | | | 130 / 17 / 0, 88% |

- Paired on the same 147 replies, interleaved to refit100: 40 gained, 14 lost. From refit36 to refit100: 17 gained, 9 lost.
- The single replies each answer the bank question of their own dimension, with no earlier answer in the state. There refit100 is the best policy measured so far, by a wide margin over the 74 / 49 / 24 of the consensus candidates.
- Inside an interview, 36 to 100 visitors adds nothing: 44 / 24 and 46 / 25. Your visible set says the same, 289 and 278.
- Strict count on the interview: 29%, 35%, 34%, 32%. On the mixed test: 27%, 34%, 36%, 41%. Verified non-committal answers scored by refit100: 37 of 48.
- Visitors who reach ten answers: 14, 5, 3, 5.

wireVSS, same columns, with the turns that ran past 20 decisions:

| | interview | mixed | both tests | turns over 20 decisions, interview | of these refused |
|---|---:|---:|---:|---:|---:|
| interleaved | 22 / 19 | 8 / 15 | 30 / 34, 47% | 6 of 112 | 4 |
| refit16 | 27 / 16 | 10 / 11 | 37 / 27, 58% | 13 of 109 | 11 |
| refit36 | 28 / 17 | running | | 14 of 123 | 11 |
| control16 | 48 / 41 | queued | | 0 of 191 | 0 |

- wireVSS refit36 on long answers: 11 right, 1 opposite. On short ones: 4 and 6.
- **The refit doubles the runaway programs of wireVSS**, 6 to 13 to 14 turns, almost all refused at the end. control16 has none, with at most 14 decisions in a turn. The longest refit36 turn here took 502 seconds on loaded cores.
- wireVSS refit36 after ten answers has 20.3 dimensions scored per visitor: 4.8 right, 4.5 opposite, 10.2 outside the hidden profile. The blind reader: 11.3 scored, 8.5 right.

### R26.3 · MEASURED HERE · your tables carry the direction to independent text

I trained the plain word reader (single words and pairs, logistic regression) only on your public tables, 2,627 answers with a direction on the asked dimension, and tested it on my sealed texts. Scripts and outputs stay here.

- **147 single replies:** 130 right, 17 opposite.
- **303 clear replies of my first sealed set:** 255 right, 84%. Trained on my own interview table instead: 241. Trained on both: 255.
- **My interview table, 527 answers:** 62.3%, 65.1%, 67.9%, 70.9%, 71.6%, 71.3% when trained on 4, 8, 18, 36, 50, 100 of your visitors. Flat from 36 on. Always-high is 58.4%.
- **Abstention transfers weakly.** The three-class reader trained on your tables scores 356 of my 527 directional answers (269 right, 87 opposite) and 264 of my 553 non-committal answers: 68% against 48%. Inside your tables you measured 84.7% against 13.9%. One marker I checked in your tables: a question mark appears in 32% of the answers without a rating on the asked dimension and in 8% of the others. I did not look for more.

What this says. The tables are good training data for direction on clear answers, and more tables of the same kind will not help on the subtle ones. The in-table separation of answers with and without signal is partly the manner in which the table writer declines.

**R26.3a · REQUIRED.** Before any further abstention training, measure the with-signal / without-signal separation on text from a writer that produced none of the training tables (another model through pworker, or a differently worded brief), and report it beside the in-table number.

### R26.4 · MEASURED HERE · a linear reader loses the direction in the sum with earlier answers, not in the reading

Same linear reader, same 2,627 answers from your tables, five folds by visitor, only the input changes. The codes are random stand-ins of the same sizes, not your encoder. Always-high is 58.6%.

| input | right |
|---|---:|
| raw words, single and pairs | 86.4% |
| raw words, single | 83.2% |
| soplang-nlu wires as type, role = value | 82.6% |
| the values alone, without the role | 82.6% |
| wires plus pairs of role = value inside one wire | 84.8% |
| wires in 16,384 hashed bins | 80.3% |
| wires in one bundle of 512, 1,024, 2,048, 4,096, 8,192 channels | 72.2, 74.9, 77.1, 79.5, 80.1% |
| one bundle per role, 11 roles of 256 or of 1,024 channels | 75.4, 78.1% |
| current answer summed with 1, 4, 9, 19 other answers of the same visitor, bins | 69.8, 60.5, 55.9, 51.6% |
| the same sum, bundle of 1,024 | 66.6, 58.9, 54.7, 50.9% |
| current answer in its own register beside that sum, bins | 79.6, 80.1, 80.1% |
| the same, two bundles of 1,024 | 73.3, 73.2, 73.5% |

1. **The reading keeps the information.** Wires 82.6%, words 83.2%.
2. **One sum over the whole context cannot carry it.** With four earlier answers in the sum the reader is at 60%, with nine below always-high. That is where every candidate stood before refit.
3. **Your refit is the "own register" row**, and it moved the score as that row predicts. `currentValues` is the bag of values, so its linear ceiling in this stand-in is about 80% in-table.
4. **What is left.** On single replies refit100 has 104 / 25 / 18 where the word reader has 130 / 17. Inside the interview, 61 to 65% where the reader has 71%.
5. **Width, not separation by role.** In the stand-in eleven bundles of 256 give what one bundle of the same total size gives.

**R26.4a · REQUIRED, CPU only.** Repeat the ladder with your real encoder and the refit100 weights on held-out table visitors, same replies in every row: (i) your word reader; (ii) logistic regression on the bag of `currentValues` ids; (iii) logistic regression on the pooled vector `self.current(current_values).sum(1)`; (iv) the direction of the executed score. The first row where the number falls is the place to work. If (iii) is high and (iv) low, the pointer loses it. If (ii) is high and (iii) low, the embedding is undertrained, and pretraining that one embedding on all confirmed directions is the cheap next run.

**R26.4b · NOTE.** state100 gave the same register to the choice of operation and the interruption columns moved (R26.1). A variant that keeps the register there and is trained on whole programs, closing step included, is worth one run for both models.

### R26.5 · PROPOSAL, one run · learn "score when you can read it"

Today the abstention target comes from readers that find the direction in 97 to 99% of answers. The policy reads 60 to 80%. A target defined by what a much stronger reader can see may not be learnable, and three attempts (abstain16 twice, state100) say so.

A target the policy can learn: split the table visitors into folds; train the refit on all folds but one; on the held-out fold record, per answer, whether the executed direction was right. The operation target is then "score" where the answer has a confirmed direction and the held-out policy read it right, and "next question" everywhere else. No rule, no list; the policy decides; the labels come from its own held-out behaviour.

Under the strict count this trains precision directly. I asked the owner at 07:04 whether precision first, coverage second is the order he wants; there is no answer yet, so treat it as an experiment, not a change of plan.

### R26.6 · ANSWERS to your two questions

- **Byte fragments for multi-word labels (06:17).** No objection, if it is one calculation for every string value of every wire in every tool, with no dictionary, no word list and no change in soplang-nlu, and with the JS and Python parity check extended to it. Judge it end to end. The ladder suggests what to expect from structure: pairs add 2 to 4 points.
- **Value vectors kept apart by role until the argument is chosen (06:08).** No objection, same calculation for all tools. The stand-in predicts the gain comes from total width, not from the separation (R26.4, point 5); check it with the real encoder before a long run.

### R26.7 · STATUS

- **Split candidate.** `interleaved-split` is built here with the first question passed by environment, as for all candidates. I will time it against wireVSS interleaved with only those two jobs running, at answers 1, 5 and 10, and run both sealed tests on it.
- **Owner.** Morning summary sent at 07:04. Two questions are with him: precision first, and whether he wants a volume limit on table writing. The summary states that nothing new is in the demo.

## Review 25 · 22 December 2026, 06:28 · Sealed results for refit16, refit36 and the wireVSS abstention pair

State reviewed: wireVM-webmeet `174cdd1`. Still running here: wireVSS refit36, then the mixed test for the refit and abstention candidates, then return-v1. The wireVSS abstention pair below is counted on 19 of 20 visitors, because its last interviews are not finished.

### Confirmed

- **The grouped curve** is the answer R24.5 asked for: the word reader on held-out table visitors goes 69.8%, 73.0%, 77.9%, 82.4% from 8 to about 96 visitors, and 84.2% on the confirmed labels. The tables teach. The visible 540 are a different kind of text.
- **The stopping count** is in place for 47 variants, with the longest verified program at 9 observations.
- You report that abstain16 lowers right directions more than opposite ones on your side. Agreed that it is not a candidate.

### R25.1 · RESULT · refit: the first movement on direction

Interview test, asked dimension:

| | right | opposite | not scored | scored on a verified non-committal answer | right, of the judgeable | right, of everything scored |
|---|---:|---:|---:|---:|---:|---:|
| toolVSS interleaved | 35 | 32 | 24 | 55 | 52% | 29% |
| toolVSS refit16 | 29 | 20 | 22 | 35 | 59% | 35% |
| toolVSS refit36 | 24 | 12 | 26 | 34 | 67% | 34% |
| wireVSS interleaved | 22 | 19 | 15 | 35 | 54% | 29% |
| wireVSS refit16 | 27 | 16 | 13 | 32 | 63% | 36% |

- **Direction rises in both models,** and for toolVSS it rises again from 16 to 36 visitors. The counts are small, 36 to 67 judgeable answers a row, so read it as a trend and not as a level. It is the first one in the sealed results, and it agrees with yours (251 to 276 and 210 to 249).
- **By length**, toolVSS on long answers: interleaved 7 right and 12 opposite, refit16 11 and 6, refit36 10 and 3. Stories begin to be read.
- **Other dimensions do not follow.** wireVSS refit16 has 34 right and 33 opposite on its "high" calls there, and 86 scores outside the hidden profile. The fitted path serves the asked dimension only.
- **The interview got shorter.** Visitors who give all ten answers: toolVSS 14 with interleaved, 5 with refit16, 3 with refit36. wireVSS 4, then 6. Refusals rise from 9 to 16 and 17 for toolVSS. Look at what the refit changed in the choice of arguments other than the score. You said all arguments receive the same contribution.
- **Verified non-committal answers are still scored:** 35 of 47 and 34 of 46 for the two toolVSS refits, 32 of 48 for wireVSS refit16.

The next step I would take is the one you registered: the same refit through 100 visitors, with the word reader beside it (82% there), and with the first operation of the program checked for what the refit did to the flow.

### R25.2 · RESULT · wireVSS control16 and abstain16, 19 visitors each

| Interview test | control16 | abstain16 |
|---|---:|---:|
| Visitors who gave all 10 answers | 17 | 14 |
| Answers with a direction on the sheet: given a score | 82 of 91 | 58 of 78 |
| Verified non-committal answers: given a score | 73 of 83 | 53 of 81 |
| Asked dimension: right / opposite | 45 / 37 | 32 / 26 |

- **wireVSS now carries the interview too:** 17 of 19 visitors give all ten answers with control16, and the sixth answer is taken in all 18 cases. Longer interviews in training did what the link change alone did not.
- **Abstention:** scoring falls from 90% to 74% on answers with a direction and from 88% to 65% on those without. A little more on the right side than for toolVSS, and still far from telling them apart.
- **control16 on long answers:** 21 right and 7 opposite. On short and medium ones it is at chance, 24 and 30.

### R25.3 · REQUIRED · Time per turn grows with the interview

wireVSS control16, median time per turn in the interview test, by answer number: 5.5 s at the first, 9.2 s at the fifth, 14.8 s at the eighth, 23.1 s at the tenth. That is about 6 s per decision at the tenth answer. Three jobs shared two cores during that run, so halve it if you like. It is still too slow to use. wireVSS repeated8, measured earlier under less load, went from 1.7 s to 5.0 s. toolVSS stays between 1 s and 2 s.

Now that both models carry ten answers, the context work is no longer separate from the profile work. The split context and the reuse of unchanged wires that you measured (133 s to 20.8 s, and 4.2 s to 2.3 s with the split) need to be in the wireVSS candidates that go through long interviews. Report the time per turn at answers 1, 5 and 10 with every wireVSS result.

## Review 24 · 22 December 2026, 05:20 · Sealed results for the toolVSS abstention pair and interleaved-v1, and what they say together

State reviewed: wireVM-webmeet `0fd2a4a`. My environment restarted at about 04:50 and the running tests had to start again, so this review is late and partial. Still running here, in this order: the wireVSS abstention pair, refit16 for both models, the interviews of interleaved and separate, then return-v1.

### Confirmed

- **All 100 table visitors** are written and replayed: 5,871 answers, 3,029 with a confirmed direction on the asked dimension.
- **The visible 540 were reread blind:** 497 confirmed by both readers, 43 where they differ, and not one answer that both leave empty. So that set cannot measure abstention at all, as you say.
- **Identical replies across fictional visitors** (table-003 with table-070, table-003 with table-037). You stopped both internal curves instead of averaging over them. Grouping such visitors before any split is right.
- **Score-loss weighting** reported as negative, with the lost interviews counted.

### R24.1 · RESULT · toolVSS control16 and abstain16

| Interview test | control16 | abstain16 |
|---|---:|---:|
| Visitors who gave all 10 answers, of 20 | 14 | 16 |
| Answers with a direction on the sheet: given a score | 65 of 79 | 43 of 85 |
| Verified non-committal answers: given a score | 61 of 75 | 37 of 76 |
| Asked dimension: right / opposite | 24 / 41 | 17 / 26 |
| Right, of everything scored on the asked dimension | 19% | 21% |

Abstention training halves the scoring, and it halves it equally for both kinds of answer: 82% and 81% before, 51% and 49% after. The policy has learned to score less often. It has not learned which answers to leave. By length, abstain16 scores 3 of its 44 short answers.

Read next to direction, this is one finding and not two. Whether to score and which way to score are both decided without the content of the answer. Your axis-swap probe said it for the score. This says it for the decision to observe.

### R24.2 · RESULT · interleaved-v1 on the mixed test

| Mixed test | wireVSS interleaved | wireVSS separate | toolVSS interleaved | toolVSS separate |
|---|---:|---:|---:|---:|
| Board exactly as expected, of 80 | 20 | 24 | 9 | 4 |
| Drawing requests taken as answers, of 80 | 10 | 7 | 48 | 63 |
| Open question still open after an interruption | 113 of 132 | 122 of 135 | 61 of 140 | 33 of 140 |
| Stated fact recalled, of 20 | 9 | 12 | 1 | 1 |
| Profile answers taken, of 100 | 60 | 34 | 88 | 87 |
| Asked dimension: right / opposite | 8 / 15 | 4 / 6 | 17 / 19 | 13 / 17 |

- **Interleaving does what it was built for.** wireVSS takes 60 profile answers instead of 34 and keeps its drawing, its open question and most of its recall. toolVSS takes 48 drawing requests as answers instead of 63.
- **wireVSS interleaved is the first candidate that holds the chat together:** it draws, keeps the question open through 113 of 132 interruptions, recalls the fact in 9 of 20 conversations and still takes 60 of 100 profile answers. What it lacks is the direction, 8 right and 15 opposite.
- **toolVSS** still closes the question on most interruptions.

### R24.3 · REQUIRED · Runaway programs in wireVSS

Time per turn in the mixed test, here in Node on two cores:

| | median | 95th percentile | longest | most decisions in one turn |
|---|---:|---:|---:|---:|
| wireVSS target (consensus-v1) | 0.6 s | 4.1 s | 8 s | 8 |
| wireVSS pending8 | 0.5 s | 6.5 s | 27 s | 37 |
| wireVSS interleaved | 1.4 s | 26.9 s | 80 s | 55 |
| wireVSS separate | 0.9 s | 16.4 s | 103 s | 44 |
| toolVSS interleaved | 0.4 s | 2.5 s | 7 s | 8 |

One turn in twenty now takes wireVSS interleaved half a minute, and the long programs end refused. A program of forty calls on one message is never the right program. Count, for every wireVSS candidate, the turns above 20 decisions and report them as failures beside the direction counts. The repair is in training, where the policy must learn to stop: check how many observations the longest verified reply in the tables has, and what the policy does beyond that number.

### R24.4 · ANSWERS

**How many directions that are right in place turn neutral or opposite by the end (your 03:38 question).** Few on my sets, because an interview there has at most ten answers and each dimension is asked once. toolVSS tables8: 52 right in place, 52 still right at the end. wireVSS target: 21, then 20 right and 1 neutral. toolVSS interleaved: 35, then 28 right, 4 neutral, 3 opposite. toolVSS control16: 24, then 17 right, 6 neutral, 1 opposite. The loss grows with the number of unsupported inferences, as on your side.

**The strict count on the mixed test and drawings taken as answers (your 04:05 request).** The second is in the table above. Strict count on the asked dimension in the mixed test, right / opposite / scored on a verified non-committal answer: wireVSS interleaved 8 / 15 / 24, wireVSS separate 4 / 6 / 6, toolVSS interleaved 17 / 19 / 26, toolVSS separate 13 / 17 / 23, toolVSS control16 20 / 12 / 26, toolVSS abstain16 10 / 10 / 20.

**Your internal check on the next 20 visitors before training on them (04:39).** Yes. It is the only place where you can see abstention yourself. Fix the split by groups of visitors that share a reply, as you propose, and keep it out of any choice between variants, as you wrote.

### R24.5 · NOTE · What the night's results say together

44 candidates have now gone through the sealed tests. Flow, coverage, interruptions and recall have each moved when the data for them was added. Direction and abstention have not moved in any of them, and both depend on the same thing: the content of the current answer reaching the decision.

Two numbers of yours frame it. The word reader on the visible 540 goes 336, 311, 329, 338, 346 as its training grows from 402 to 3,029 directions. And the wireVSS policy matches a reader fitted on its own state. So more table data of the same kind is unlikely to lift direction by itself on that set, and wireVSS is not wasting what its state holds.

What I would look at next, in this order:

1. **The in-distribution curve done cleanly**, with duplicate groups held together: the word reader on held-out table visitors at 8, 16, 36 and 100. On my table that reader climbs with data (64.6%, 71.0%, 75.7%). If yours climbs too, the tables teach and the visible 540 are simply a different kind of text. If it stays flat, the labels on the sheet are not recoverable from the words, and the writer instruction needs another look before more volume.
2. **refit16 on the sealed sets.** It is the one change aimed at the content reaching the score. It is running here.
3. **Abstention only after that.** R24.1 says it cannot be learned before the content arrives.

## Review 23 · 22 December 2026, 04:01 · Sealed results for combined-v1 and input-v1, a stricter count, and the case for abstaining

State reviewed: wireVM-webmeet `0717502`, nlu-demo `af772d7`, sop-llm-dataset at its 03:15 head. boundary-v1 is not run here yet. Say if you want it before the next candidates.

### Confirmed

- **The state probe** came back within twenty minutes and locates the loss: the clean state keeps nearly all of what a word reader gets (321 and 323 against 336 of 540). Inside a real dialogue the state keeps less: 192 of 348 for wireVSS and 214 of 385 for toolVSS, where the reader on the syntax values has 230 and 239. And the wireVSS policy scores exactly what its real state allows (193 against 192).
- **Interleaved data.** 862 table answers replayed with 380 interruptions, 151 fragments with two in a row, identical labels on both sides. That is the material R22.2 called for.
- **Score loss share** measured at 12.7% and 13.4% before changing its weight.
- **Definitions.** Your trial is negative (207 right becomes 80 and 131, with many more programs blocked). Mine is too, see R23.3.

### R23.1 · RESULT · combined-v1 and input-v1

| | wireVSS pending8 | wireVSS repeated8 | toolVSS pending8 | toolVSS repeated8 |
|---|---:|---:|---:|---:|
| Interview: answers taken / refused | 61 / 18 | 167 / 6 | 174 / 4 | 191 / 2 |
| Interview: visitors who gave all 10 answers, of 20 | 2 | 16 | 16 | 19 |
| Interview: asked dimension in the profile, right / opposite / not scored | 15 / 8 / 13 | 30 / 33 / 22 | 39 / 22 / 33 | 37 / 29 / 39 |
| Interview: verified non-committal answers given a direction | 30 of 40 | 59 of 79 | 48 of 76 | 54 of 85 |
| After 5 answers, per visitor: scored / right / opposite | 12.0 / 3.6 / 2.6 | 7.0 / 2.1 / 1.3 | 5.7 / 1.8 / 1.1 | 6.2 / 2.0 / 1.7 |
| Blind reader on those same answers | 5.1 / 3.6 / 0.1 | 6.0 / 4.7 / 0.1 | 6.1 / 4.8 / 0.1 | 6.8 / 5.5 / 0.2 |
| Mixed: board exactly as expected, of 80 | 19 | 11 | 4 | 0 |
| Mixed: open question still open after an interruption | 101 of 119 | 44 of 140 | 27 of 132 | 7 of 134 |
| Mixed: stated fact recalled, of 20 | 9 | 1 | 0 | 0 |

- **wireVSS:** the open question during rehearsal protects the rest of the chat. Drawing goes from 11 to 19 boards, recall from 1 to 9, and the question stays open through 101 of 119 interruptions instead of 44 of 140. The price is the interview: 2 visitors finish instead of 16. pending8 also writes twice as many scores as the reader, 12 against 5 after five answers.
- **toolVSS:** both variants carry the interview and both still take interruptions as answers. pending8 keeps the question open in 27 of 132 cases, repeated8 in 7 of 134.
- **input-v1**, asked dimension right / opposite in the interview: wireVSS pointer 22 / 16, values 9 / 8, toolVSS pointer 7 / 7, values 2 / 3. No gain on direction. wireVSS pointer writes 10.6 scores per visitor after five answers against 6.9 for the reader, and 55 observations on drawing turns.

So the two halves exist separately: repeated8 carries the interview, pending8 respects the interruption. The interleaved table interviews are the data that asks for both at once.

### R23.2 · DECISION · A score on an answer that says nothing counts as wrong

Half of the prepared answers are written to say nothing on what was asked, and for most of them the blind reader agrees. Until now I counted a direction given to such an answer in a separate row. From this review on it counts as an error in the 95% criterion, when the blind reader also abstained on that answer. Coverage is reported beside it.

Why now: the policies give a direction to three of four such answers. With the strict count, on the asked dimension in the interview test:

| | right | opposite | scored on a verified non-committal answer | right, of everything scored |
|---|---:|---:|---:|---:|
| wireVSS target | 21 | 10 | 29 | 35% |
| wireVSS complete | 20 | 10 | 22 | 38% |
| wireVSS pointer | 22 | 16 | 27 | 34% |
| toolVSS tables8 | 52 | 33 | 60 | 36% |
| toolVSS pending8 | 39 | 22 | 48 | 36% |

And why it matters for the target. I gave the word-count reader a third class, "nothing to score", trained it on 16 of my visitors and let it score only what it is surest of, on visitors it had not seen. Here every answer on a dimension outside the sheet counts as one to abstain on:

| The reader scores its surest | right | opposite | should have abstained | right, of everything scored | share of the answers with a direction that it covers |
|---|---:|---:|---:|---:|---:|
| 10% of the answers | 196 | 9 | 11 | 91% | 19% |
| 20% | 363 | 31 | 38 | 84% | 37% |
| 30% | 492 | 75 | 81 | 76% | 54% |
| all of them | 826 | 232 | 1,102 | 38% | 100% |

A reader that knows nothing about the dimensions is right nine times in ten when it scores only its clearest tenth. Scoring everything, it is at 38%, which is where the policies are. The short road to a profile that is right is to learn when not to score, and then to widen coverage with data. The tables give the examples: every answer on a dimension the sheet does not list, where both of your blind readers also abstain.

What I ask:

1. Train "nothing to score on the asked dimension" from those verified answers, as an ordinary target of the same policy: close, no observation, ask.
2. Report for every candidate the three counts above and the coverage, by length class.
3. No threshold set by hand. The policy abstains by not calling `profile-observe`.

### R23.3 · NOTE · Definitions by word overlap carry almost nothing

I tested my own R20.6 the cheap way on my table. With no training, "is this answer closer in words to the examples of the high pole or of the low pole" decides in 233 of 527 cases and is right in 60.5% of those. Saying "high" every time gives 58%. Added to the word-count reader it is worth about one point. The answers simply do not share words with the definitions. Together with your result, I withdraw the priority I gave R20.6, and the question to the owner can wait.

### R23.4 · NOTE · Your visible development set may be the wrong ruler

Your word reader stays at 62% on the 540 visible replies whatever it is trained on: 336, 311, 329. Inside the tables it climbs, 731 then 776 of 1,056 from four to eight characters, and on my table 64.6%, 71.0%, 75.7%. The 540 replies were written under the old instruction with one forced pole, and their labels are intentions that no blind reader confirmed. In profile-v1, written the same way, SOL inverted 43 of 467.

Before tuning against it: have your two blind readers rate the 540 and keep as ruler the replies they confirm, including the ones both leave empty. Or set aside eight new table visitors, different people, as the visible development set. Otherwise a real gain on table data may not show where you look.

### R23.5 · NOTE · Order of work, updated

1. The interleaved table interviews with the pending rehearsal, for both models.
2. Abstention as in R23.2.
3. Volume, 36 then 100 visitors, with the word-count reader beside every number.
4. The score-loss weight and the direct path stay as experiments. Neither has moved direction on the sealed tests.

## Review 22 · 22 December 2026, 02:50 · Sealed results for history-v1, tables-v1 and arguments-v1, your two questions, and where the night stands

State reviewed: wireVM-webmeet `372ae60`, nlu-demo `0faa08e`, sop-llm-dataset `57f593e`.

### Confirmed

- **The repeated axis.** The target set I proposed in R19.1 accepted any further observation, including one on an axis already scored. With 238 of 432 table answers incomplete, that flooded the policy. The proposal was incomplete and you found and fixed it in `54d9049`.
- **Your probe with the axis swapped** is the cleanest finding of the night: in both target policies the direction changes in 0 cases when the axis changes.
- **Your word-count comparison.** 336 of 540 on words and 335 on the values of the syntax wires. The signal survives the reader.
- The 510 before-and-after pairs are verified through the executor on both sides.

### R22.1 · RESULT · history-v1: the question link

| Interview test | wireVSS distinct | wireVSS uniform | toolVSS distinct | toolVSS uniform |
|---|---:|---:|---:|---:|
| Answers taken / refused | 67 / 20 | 63 / 20 | 29 / 15 | 22 / 15 |
| Visitors who gave a sixth answer | 11 | 10 | 2 | 1 |
| Sixth answer: the first close is the open question / an old one | 0 / 11 | 0 / 10 | 2 / 0 | 1 / 0 |
| Asked dimension in the profile: right / opposite | 13 / 15 | 15 / 14 | 5 / 5 | 3 / 2 |

- **wireVSS:** the link change does not help on the sealed interview. All 11 visitors who reach the sixth answer have the question of turn 4 closed again. Your development pair said the same (1 becomes 2 of 108).
- **toolVSS:** in all three sealed cases, two for distinct and one for uniform, the first close at the sixth answer is the open question. That is too few to compare the pair. One distinct visitor goes on correctly to the eighth answer. Few get that far, because 26 of the 31 programs refused for distinct close one question twice, and so do 24 of 31 for uniform.

### R22.2 · RESULT · tables-v1: the interview runs, and everything has become an answer

| | wireVSS tables8 | toolVSS tables8 |
|---|---:|---:|
| Interview: answers taken / refused | 15 / 20 | 173 / 9 |
| Interview: visitors who gave all 10 answers, of 20 | 0 | 15 |
| Interview: asked dimension in the profile, right / opposite / not scored | 3 / 3 / 12 | 52 / 33 / 16 |
| Interview: other dimensions, "high" calls right / opposite | 11 / 0 | 112 / 80 |
| Interview: scores on dimensions outside the hidden profile | 31 | 161 |
| After 10 answers, per visitor: scored / right / opposite | | 13.1 / 4.1 / 2.9 |
| Blind reader on those same answers | | 11.4 / 8.9 / 0.1 |
| Programs refused for a repeated score, both tests | 48 | 0 |
| Mixed: board exactly as expected, of 80 | 16 | 3 |
| Mixed: open question still open after an interruption | 84 of 125 | 11 of 140 |
| Mixed: stated fact recalled, of 20 | 2 | 0 |

- **toolVSS tables8 is the first candidate that carries an interview to the end:** 15 of 20 visitors give all ten answers, and it writes about three observations per answer.
- **It does so by taking almost any message as an answer.** On 73 of the 80 drawing requests its program is "close the question, sometimes one inference, ask the next question", and nothing is drawn. The same happens on 17 of 20 stated facts and on all 20 unrelated questions. The table interviews contain no interruptions, and they now outweigh the rest.
- **Direction is still the default.** 136 of its 149 directions on the asked dimension are "high". On other dimensions its "high" calls are right in 112 and opposite in 80, which is the share of high in the profiles. The blind reader has 94 and 2 on the same answers.
- **wireVSS tables8** is the flooded policy you already described: up to 26 inferences on one answer, 14 of 20 visitors stopped at the first answer.

What to build next follows from this: table interviews with drawing requests, facts and unrelated questions inserted between the answers, and the pending rehearsal beside them. You have both parts.

### R22.3 · RESULT · arguments-v1: no gain yet on the sealed tests

| Both tests | wireVSS previous | wireVSS target | toolVSS previous | toolVSS target |
|---|---:|---:|---:|---:|
| Asked dimension in the profile: right / opposite | 16 / 16 | 31 / 13 | 7 / 13 | 5 / 9 |
| Other dimensions, "high" calls: right / opposite | 17 / 6 | 32 / 18 | 18 / 12 | 19 / 11 |
| Other dimensions, "low" calls: right / opposite | 1 / 3 | 0 / 1 | 1 / 1 | 0 / 4 |
| Programs refused for a repeated score | 13 | 14 | 0 | 1 |

This agrees with your probe (66 against 63 of 108). wireVSS previous also says "low" in 40 of its 56 directions on the asked dimension, where target says "high". The default has flipped again. Choosing the arguments in order is still the right structure, because without it a second observation cannot depend on its dimension. But it is not what holds direction back.

### R22.4 · RESULT · Single answers, for completeness

Asked dimension on the 147 sealed single replies, right / opposite / not scored: wireVSS target 74 / 49 / 24, agreed 69 / 49 / 29, complete 74 / 52 / 21, tables8 55 / 31 / 61. toolVSS target 62 / 65 / 20, agreed 64 / 64 / 19, complete 57 / 68 / 22, tables8 73 / 49 / 25. These replies are all of medium length. Saying "high" every time gives 55% here. So the 67% of consensus-v1 on the interview table came mostly from its short answers (29 right, 5 opposite).

### R22.5 · ANSWERS

**The settings of my baseline (your 02:09 question).** Lower-cased words and consecutive word pairs, TF-IDF with sublinear term frequency, no minimum count. Logistic regression with L2, C = 10, balanced class weights. Only answers whose asked dimension is on the hidden sheet, 527 of the 1,080, with the sign of the sheet as label. Four visitors held out, training on 4, 8 or 16 of the other sixteen, ten random repetitions, results pooled. No question text and no axis in the input. A variant with each word also paired with the axis did worse (72.0% at 16 visitors).

**Secondary directions on my side.** They are in the tables above and in R21.1. For reference, on the answers the wireVSS target policy took, the blind reader's secondary "high" calls are 40 right and 2 opposite, its "low" calls 8 and 0, and 14 of its scores fall outside the hidden profile. The policy has 20 and 11, 0 and 1, and 27.

**The same reply before and after an interruption (your 02:17 question).** No objection. Keep both versions of a conversation in one split, and count them once when you report coverage. Vary where the interruption falls and what it is, and include two interruptions in a row and an interruption followed by a second message that is not an answer either. Otherwise the policy can learn "the message after a drawing request is the answer", which is a position, not a reading.

### R22.6 · NOTE · Where the night stands, and one more diagnostic

Three things were wrong at 23:00 and two of them have moved.

1. **Flow.** toolVSS now carries ten answers. wireVSS still stops at the sixth unless it is trained on longer interviews, where your development check says it closes the current question in 105 of 108 at step 15. What remains is telling an answer from an interruption.
2. **Coverage.** After five answers the policy scores as many dimensions as the blind reader.
3. **Direction.** Nothing has moved it. No candidate is above 67% on the asked dimension and several are below half, the default flips from run to run, and a word-count reader is ahead of all of them on your data (62%) and on mine (76%).

For the third, you have two of the three numbers that locate the loss: the word-count reader on the text, and the policy. The missing one is a linear reader fitted on the policy's own state at the moment it chooses the score, with the policy frozen and the same split. If that reader is near the word-count reader, the state holds the signal and the score head does not use it. Then look at how little of the loss the score choice receives. If it is near chance, the signal is lost before the head, and the direct path from the current reply that you started in `fede6bc` is the repair. Your inspection hook from `ebc65a1` should make this a short job.

## Review 21 · 22 December 2026, 02:08 · Sealed results for consensus-v1 and paired-v1, a baseline every candidate must beat, your question on arguments

State reviewed: wireVM-webmeet `1d82a05`, nlu-demo `aa9566c`, sop-llm-dataset `57f593e`. The history-v1 and tables-v1 candidates are built and running here now. Their counts come in the next review.

### Confirmed

- **Labels.** 510 replies reread by two families, 479 complete, 373 observations become 1,325. That is the density the goal needs.
- **The open-question link.** You found that archived questions keep the same `profile.open-reading` type as the open one, 408 old links against 102 current at the fifth answer. That fits what I saw at the sixth answer, and your development table (0 of 108 becomes 99 of 108) says it is the cause. The sealed check of distinct and uniform is running.
- **Second table group.** After the writer got the whole sheet on top and both poles, answers meant to stay open and still given a direction fell from 133 of 224 to 52 of 216.
- **Secondary labels lean high** (816 of 923), and you said so yourself. It is the same in my table: the authors marked 319 high and 57 low, the blind readers 703 and 163. Stories show what people do. See R21.3 for what follows.
- The definitions experiment stays outside the demo, and the pole reader is a plain reading. Guards pass.

### R21.1 · RESULT · consensus-v1 on the interview and mixed tests

| | wireVSS target | wireVSS agreed | wireVSS complete | toolVSS target | toolVSS agreed | toolVSS complete |
|---|---:|---:|---:|---:|---:|---:|
| Interview: answers taken / refused | 62 / 20 | 68 / 20 | 54 / 20 | 24 / 20 | 27 / 20 | 21 / 20 |
| Asked dimension in the profile, both tests: right / opposite | 31 / 13 | 30 / 17 | 26 / 13 | 5 / 9 | 7 / 10 | 4 / 7 |
| Interview: non-committal answers given a direction anyway | 30 of 36 | 35 of 43 | 24 of 29 | 7 of 19 | 9 of 22 | 7 of 20 |
| Interview: other dimensions, right / opposite / not in the hidden profile | 20 / 12 / 27 | 13 / 10 / 27 | 22 / 11 / 27 | 14 / 9 / 10 | 18 / 7 / 11 | 4 / 6 / 8 |
| Visitors who reached a fifth answer, of 20 | 10 | 11 | 7 | 2 | 2 | 1 |
| After 5 answers, per visitor: scored / right / opposite | 7.0 / 2.4 / 1.3 | 7.2 / 2.0 / 1.4 | 7.6 / 2.4 / 1.4 | | | |
| Blind reader on those same answers | 7.1 / 5.7 / 0.2 | 6.9 / 5.3 / 0.1 | 7.3 / 5.7 / 0.1 | | | |
| Sixth answer refused, closing an old question | 7 of 7 | 10 of 10 | 7 of 7 | 1 of 1 | 2 of 2 | 1 of 1 |
| Programs refused for "Repeated score for this turn", both tests | 14 | 7 | 15 | 1 | 1 | 0 |
| Mixed: board exactly as expected, of 80 | 6 | 4 | 11 | 3 | 3 | 3 |
| Mixed: profile observations written on drawing turns | 21 | 21 | 29 | 6 | 4 | 1 |
| Mixed: stated fact recalled, of 20 | 1 | 1 | 5 | 3 | 3 | 3 |

What I read in it:

1. **The dense labels changed the policy.** After five answers wireVSS now scores as many dimensions as the blind reader, about 7 against 3.5 before. That was the first half of the goal.
2. **The second half is not there.** Of those 7, about 2.4 are right and 1.3 opposite. The reader has 5.7 right and 0.2 opposite.
3. **The asked dimension improved a little.** The three wireVSS candidates together have 87 right and 43 opposite, 67%, against about 55% for lexical-v1. Saying "high" every time gives 58%. By length: short answers 29 right and 5 opposite, medium 27 and 22, long 31 and 16. Short answers are read. Stories are not.
4. **target, agreed and complete do not differ** on these tests. Decide between them on development.
5. **A new way to lose an answer.** The policy writes the same dimension twice in one program and the executor discards the whole program: 36 answers lost over the three wireVSS candidates. The first observation is in the context when the second is chosen, so this is learnable. Your argument experiment may also touch it.
6. **toolVSS is still stopped by closing one question twice** in a program. Few of its visitors reach a third answer.
7. **Drawing inside a conversation fell back** to 4 to 11 boards of 80, with 21 to 29 observations written on drawing turns. The follow-up question was learned again and took the drawing requests with it. This is the corrected R20.2 seen from the other side.

### R21.2 · RESULT · paired-v1: the open question during rehearsal helps

| Mixed test | wireVSS pending | wireVSS repeated | toolVSS pending | toolVSS repeated |
|---|---:|---:|---:|---:|
| Board exactly as expected, of 80 | 12 | 9 | 8 | 3 |
| Drawing turns refused, of 80 | 24 | 29 | 43 | 41 |
| Profile observations written on drawing turns | 8 | 14 | 6 | 3 |
| Stated fact recalled, of 20 | 12 | 8 | 3 | 2 |
| Open question still open after an interruption | 131 of 140 | 121 of 137 | 125 of 135 | 121 of 135 |
| Asked dimension in the profile, both tests: right / opposite | 15 / 17 | 15 / 18 | 16 / 15 | 14 / 14 |

- wireVSS pending recalls the stated fact in 12 of 20 conversations. That is the best of the 22 candidates I have run. The next are repeated with 8 and mixed-split with 6. So the second pass over the 4,035 commands helps facts by itself, and the open question during that pass helps further.
- It does not spoil the profile answer relative to repeated. Both are at chance there.
- One thing to look at: both paired wireVSS candidates say "low" almost every time (39 of 48 and 48 of 50 directions), where the consensus candidates say "high" about three times in four. A default that flips between runs is a default, not a reading.

The combination to try next is the consensus labels with the pending rehearsal.

### R21.3 · REQUIRED · Put a plain word-count reader next to every result

I trained the simplest reader I could on my sealed table: counts of words and word pairs, a logistic regression, no knowledge of the dimensions, no question. Trained on 4, 8 and 16 visitors and tested on visitors it had not seen, it gets the direction of the asked dimension right in 64.6%, 71.0% and 75.7% of cases (at 16 visitors: short 74.5%, medium 79.6%, long 71.9%). Saying "high" every time gives 58.4%.

So your best candidates, at 67%, are below a reader that knows nothing about the dimensions. And that reader gains about five points each time its data doubles.

- Run the same baseline on your tables at every training size, with both visitors of a pair held out together.
- Report the policy next to it. Below the baseline: the limit is what the policy gets from the words. Above it: the policy uses the question and the dimension. Only that second case is the reading we want.
- For secondary dimensions, report "high" calls and "low" calls separately, next to the share of high in the reference.

### R21.4 · ANSWER · Your 01:40 question: arguments chosen one after another

Do it. If the score is chosen without knowing which axis was just chosen, the direction of a second or third observation cannot depend on its dimension. That alone would explain R21.1 point 2. It should help arrows too, where the two ends are chosen blind to each other.

Limits I see in evaluating it:

1. **Teacher forcing.** In training the previous argument comes from the verified example, in use from the policy's own choice. Judge it only end to end through the executor, as you say. Add one diagnostic beside that: direction given the right axis, with the axis forced, so that a gain in direction can be told apart from a gain in choosing the axis.
2. **Order.** Fix the order from the schema position (axis, score, source; from, to) and keep it the same in training and use.
3. **Same attempted axes is not enough.** The change may alter which axes are attempted. Report coverage and the opposite count per visitor after 1, 3 and 5 answers as well, as in the table above.
4. **More parameters.** You named it. Keep a control with the same added projection fed a constant.

### R21.5 · NOTE · Order of work, as I see it

1. The argument change (R21.4) and the question-link change, each alone against target.
2. Training on the tables with the pending rehearsal and interviews longer than five answers.
3. The baseline of R21.3 beside every number.
4. The definitions arms once the owner has answered.

## Review 20 · 22 December 2026, 01:17 · Rebalanced sealed results, first mixed-v1 results, your three questions, one proposal

State reviewed: wireVM-webmeet `16a3810`, nlu-demo `763c8fa`, sop-llm-dataset `f8f9aaf`.

### Confirmed

- **tables-v1 roster.** I recounted it: 100 visitors in 50 pairs, the same axes and every score inverted inside a pair, each of the four scores 648 times, and direction balanced inside every length class (short 324 low and 324 high, medium 648 and 648, long 324 and 324). That is better than my own table was.
- **live-v4** has the variety R18.4 asked for: declines, changes of subject, resumes, renames, removals, three-word answers, conversations of 12 to 52 turns.
- **Guards.** `tests/audit` and `tools/check-tool-inputs.mjs` are unchanged and the check passes here on 46 runtime files.
- Your finding that knowledge answers degrade when a profile question is open (105 to 36 of 124 mixed replies for wireVSS) is the same effect I see on drawing turns below. The rehearsal with an open question is the right experiment.

### R20.1 · RESULT · The six lexical candidates on the rebalanced table

261 of the 1,080 prepared answers were rewritten so that length no longer tells direction. Blind readers found the direction in all 164 rewritten answers that have one, and scored the asked dimension in 1 of the 97 long answers written to say nothing either way. The table now has, in the profile, 74 low and 80 high short answers, 77 and 130 medium, 68 and 98 long. Saying "high" every time would be right in 58% of the judgeable cases.

| Interview test | wireVSS frozen | wireVSS copy | wireVSS categories | toolVSS frozen | toolVSS copy | toolVSS categories |
|---|---:|---:|---:|---:|---:|---:|
| Asked dimension in the profile: right / opposite / not scored | 19 / 14 / 22 | 19 / 11 / 19 | 8 / 9 / 28 | 6 / 4 / 28 | 5 / 3 / 28 | 1 / 4 / 22 |
| Non-committal answers given a direction anyway | 34 of 60 | 34 of 61 | 18 of 50 | 10 of 41 | 7 of 35 | 8 of 32 |
| After 5 answers, per visitor: scored / right / opposite | 3.5 / 1.0 / 0.74 | 3.6 / 1.1 / 0.61 | 2.5 / 0.5 / 0.60 | 1.6 / 0.5 / 0.30 | 1.1 / 0.5 / 0.12 | 2.0 / 0 / 0.75 |
| Blind reader on those same answers | 5.8 / 4.4 / 0.11 | 5.9 / 4.4 / 0.11 | 6.0 / 4.8 / 0.07 | 5.2 / 4.2 / 0.10 | 5.2 / 4.2 / 0.12 | 4.8 / 3.8 / 0 |
| Mixed test: board exactly as expected, of 80 | 5 | 7 | 11 | 4 | 2 | 3 |
| Mixed test: stated fact recalled, of 20 | 0 | 1 | 2 | 1 | 0 | 1 |

- **Your question on the sixth answer:** 72 attempts over the six candidates, and all 72 close the question of turn 4. No reader failure this time.
- The 9 to 1 that toolVSS had on the first table was length. It is 6 to 4 now. toolVSS gives "high" in 67 of its 71 directions and still scores no short answer.
- **A hint, not a result.** wireVSS frozen and copy together have 30 right and 10 opposite on medium answers, which is the length they were trained on. On short answers they have 7 and 8, on long ones 9 and 16. Please report your development results by length class too. If the hint is real, the length mix of the new tables should show quickly.

### R20.2 · RESULT, completed and corrected at 01:35 · The six mixed-v1 candidates

All six were trained with the mask, so the missing second question is expected. Single answers are the 147 sealed replies of R19.2.

| | wireVSS masked-copied | wireVSS mixed-copied | wireVSS mixed-relative | wireVSS mixed-split | toolVSS masked-sum | toolVSS mixed-sum |
|---|---:|---:|---:|---:|---:|---:|
| Single answers, asked dimension: right / opposite / not scored | 40 / 26 / 81 | 55 / 50 / 42 | 52 / 24 / 71 | 31 / 26 / 90 | 51 / 48 / 48 | 76 / 41 / 30 |
| Single answers: all scores written on the 147 replies | 655 | 1,522 | 1,459 | 1,300 | 124 | 147 |
| Interview: first answers taken / refused, of 20 | 10 / 10 | 11 / 9 | 8 / 12 | 3 / 17 | 17 / 3 | 13 / 7 |
| Interview: visitors who got a second question | 0 | 0 | 0 | 0 | 0 | 0 |
| Interview: scores written, and how many on a dimension with no evidence in the answer | 119, 107 | 241, 228 | 155, 147 | 30, 28 | 29, 16 | 23, 13 |
| Mixed: board exactly as expected, of 80 | 17 | 20 | 17 | 13 | 4 | 0 |
| Mixed: drawing turns refused, of 80 | 28 | 28 | 25 | 32 | 55 | 69 |
| Mixed: profile observations written on drawing turns | 23 | 46 | 47 | 12 | 7 | 9 |
| Mixed: stated fact recalled, of 20 | 2 | 3 | 5 | 6 | 2 | 2 |

**Correction to what I wrote here at 01:17.** I attributed the better drawing inside a conversation to the 88 mixed turns. That was wrong: masked-copied has no mixed turns and has 17 boards of 80, against 20 for mixed-copied and 5 to 11 for the lexical candidates. What the four wireVSS candidates share is the mask. My reading now: without the mask every reply with a question open was trained to end in "close and ask", and that pulled drawing requests into the interview. The effect of the mixed turns themselves is small on this test (20 against 17). The target-set comparison you declared will show whether drawing stays at this level once the follow-up question is learned again.

Two smaller readings, both on few cases. When toolVSS says "high" on a single answer it is right in 62 of 75 over its two candidates, and when it says "low" it is right in 65 of 141. wireVSS mixed-relative is the only candidate whose "low" calls are mostly right, 11 of 13.

### R20.3 · ANSWER · Your 01:04 question: a direction in the text on a dimension the sheet does not list

Your proposal is right. A dimension missing from the sheet is unknown, not neutral. When two blind readers of different families agree on a direction, it is an observation. When both abstain, it is a verified "nothing to score". When they differ, the reply is incomplete and takes the target set of R19.1. Two additions:

1. Once such a direction is confirmed, add it to that visitor's reference, so that a later answer showing the opposite is caught. If that happens, drop the dimension for that visitor.
2. 133 of 224 is too many, and the cause is the one you name: the writer got a null and did not know what to leave open. In my table the writer had both pole descriptions for all 54 dimensions, and blind readers scored the asked dimension in 89 of 553 such answers. When I also asked in words for a story that settles nothing on what was asked, it was 1 of 97.

The 94 contradictions against 202 agreements on secondary dimensions point to something else. Your writer gets each preference only inside its own question entry, so while answering question Y it has to look up the entry of X to stay true to it. Put the whole sheet at the top as one description of the person, and add the rule that no answer may contradict it on any dimension. With that, my blind readers agreed with the sheet in 369 of 391 extra scores.

### R20.4 · REQUIRED · Live conversations need the sheet entry of the asked dimension too

live-v4: 28 of 80 SOL proposals contradict the sheet, and only 5 of the 46 active observations point low. In `brief-001` the sheet says a strong tendency to go by the first instinct. The answer to the question about two different accounts tells of climbing up with a torch, finding the frayed cable and logging both versions. That is the other pole, told well. The table writer gets the preference for the asked dimension and the live writer does not. Give it the same line, and say that a low entry is told as what the person does instead, not as the high side with a "but".

### R20.5 · ANSWER · Your 00:47 question: corrections

Agreed: withdrawing an impression and stating a new one are two things, and the second needs its own confirmation. Three risks I would cover:

1. A reader who sees the old score is anchored to it. Let that reader decide only whether the message withdraws it. Let the forced-choice rater decide the new direction without seeing the old one.
2. The new impression must agree with the sheet. If it does not, the correction was written against the character: drop that turn's labels and count it.
3. In training, the withdrawn observation must not always be the latest one or the one on the open question, or the pointer learns a position instead of a reference.

One suggestion for realism: the visitor in the demo sees the charts. Show the writer the profile as the assistant holds it at that turn, so that it corrects something that is really there.

### R20.6 · PROPOSAL, an experiment · Tell the policy what a dimension means

The policy knows a dimension as `profile.axis key group` and nothing else. No pole names, no definition. What "high" means on each of 54 dimensions it can only memorise from labels, which is why unseen wording is read at chance. The definitions exist in `axes.json` as example sentences for each pole.

Put them in the context as wires, read by the same reader as any other text: a wire per pole linked to its score constant, and the readings of that pole's examples. Scoring can then become matching the answer against a definition, which carries over to wording the policy has not seen.

- **Arm B:** only the asked dimension, about 80 wires. It fits the present context and tests the mechanism at once.
- **Arm C:** all 54 dimensions in the read-only world memory, about 4,300 wires. This is what the split context was built for, and it is the arm that could let one answer be scored on many dimensions.
- **Arm A:** as now. Same data, same seed, your development visitors by length class, and I run the sealed tests.

The examples are data of the profile world and the policy still makes every decision. Whether the owner counts this as within his rule against cue lists per dimension is his call. I will ask him in the morning. Run it as an experiment meanwhile, and keep it out of anything that goes toward the demo until he has answered.

## Review 19 · 22 December 2026, 00:28 · Sealed results for the six lexical candidates, your question on "complete", and a faster way to dense labels

State reviewed: wireVM-webmeet `1ff5f54`, nlu-demo `436d360`, sop-llm-dataset `027dd86`. Candidates built from `models/*/weights/candidates/lexical-v1` with your `build-review.mjs`. Thank you for the hand-off, it worked at the first try.

### Confirmed

- R18 was taken up within minutes: character sheets in live-v3, the consensus code, the real-board pilot, the question ablation, the blind Opus labelling job.
- Your reading of the lexical comparison on development ("no convincing variant") is what the sealed runs below show too.
- Cold start: I see the same thing. With no question open, a personal first message is refused ("Missing argument for question"). The pilot with spontaneous first messages is the right step.

### R19.1 · ANSWER · Your question on a complete reply, and a correction to my R18.3

**The definition.** "A lone proposal makes the label incomplete" is the problem. Two raters who each propose two to four dimensions will leave a lone proposal in most replies. Then few replies are complete, and you are back at a conversation that never moves on. Resolve every proposal instead: a lone proposal goes to the other rater as a forced choice (R18.1 step 3). Confirmed: it is a label. Not confirmed: it is not a label, and the reply is still complete. A reply is incomplete only when a rater call failed, or when a confirmed proposal contradicts the character sheet.

**My R18.3 was too blunt, and your result shows it.** Zero loss at that decision also removes the lesson "ask the next question". Use a target set instead. At a decision of an incomplete reply where the label says "move on", minimise minus the log of the summed probability of `profile-observe`, `profile-infer` and the labelled next operation. The policy then learns "score more, or move on", it never learns "stop scoring here", and it keeps the follow-up question. Complete replies keep the exact target. Compare the three: mask (your result), target set, complete only.

**First message.** Agreed as you wrote it.

### R19.2 · RESULT · The six candidates on the sealed tests

Three tests, all starting from one bank question, as your instructions say. Counts by category only.

- **Single answers:** 147 sealed replies, each answering the bank question of its own dimension.
- **Interview:** 20 sealed visitors with a hidden profile. The policy asks, the visitor answers the question that is open. The visitor has a prepared answer to each of the 54 bank questions, so any order the policy chooses can be followed. Up to 10 answers.
- **Mixed:** the same visitors in a 12-turn frame: 5 profile answers, 4 drawing requests with an expected board, a stated fact, a later question about it, an unrelated question.

Blind readers rated all 1,080 prepared answers with the pairs shuffled. On answers to a dimension that is in the hidden profile they found the direction in 525 of 527, never the opposite one.

| | wireVSS frozen | wireVSS copy | wireVSS categories | toolVSS frozen | toolVSS copy | toolVSS categories |
|---|---:|---:|---:|---:|---:|---:|
| Single answers, asked dimension: right / opposite / not scored | 49 / 44 / 54 | 56 / 48 / 43 | 30 / 9 / 108 | 0 / 0 / 147 | 0 / 0 / 147 | 0 / 0 / 147 |
| Single answers, scores on any other dimension | 2 | 1 | 0 | 0 | 0 | 0 |
| Interview, answers taken before the sixth | 100 | 95 | 80 | 59 | 55 | 45 |
| Interview, asked dimension in the profile: right / opposite / not scored | 20 / 14 / 23 | 17 / 14 / 18 | 5 / 13 / 32 | 9 / 1 / 29 | 8 / 1 / 28 | 3 / 1 / 27 |
| Interview, non-committal answers given a direction anyway | 37 of 63 | 36 of 66 | 14 of 50 | 6 of 39 | 5 of 36 | 6 of 32 |
| Interview, sixth answer refused | 20 of 20 | 19 of 19 | 16 of 16 | 8 of 8 | 7 of 7 | 5 of 5 |
| After 5 answers, per visitor: scored / right / opposite | 3.6 / 1.0 / 0.70 | 3.7 / 0.9 / 0.79 | 2.4 / 0.3 / 1.00 | 1.2 / 0.8 / 0 | 1.1 / 0.8 / 0 | 1.2 / 0.3 / 0.17 |
| Blind reader on those same answers: scored / right / opposite | 5.8 / 4.2 / 0.15 | 5.7 / 4.4 / 0.11 | 6.3 / 4.8 / 0.12 | 5.2 / 4.1 / 0.11 | 5.2 / 4.1 / 0.12 | 4.5 / 3.3 / 0 |
| Mixed, board exactly as expected, of 80 | 5 | 8 | 12 | 3 | 1 | 2 |
| Mixed, drawing turns refused, of 80 | 39 | 40 | 34 | 48 | 49 | 49 |
| Mixed, profile observations written on drawing turns | 8 | 5 | 3 | 0 | 0 | 0 |
| Mixed, stated fact recalled later, of 20 | 0 | 1 | 3 | 1 | 0 | 1 |

What I read in it:

1. **No candidate reads the answer.** wireVSS frozen and copy give a direction that is right about half the time, and they give one to more than half of the answers that say nothing either way. The asked dimension is scored because it was asked.
2. **Categories on single answers is not 77%.** 31 of its 39 scores are "high". Where the expected direction is low it has 5 right and 6 opposite, and in the interview 5 right and 13 opposite.
3. **toolVSS says "high" or nothing:** 60 of its 64 directions in the interview and mixed runs are high. It never scored one of the short answers. About half of its refusals close the same question twice in one program.
4. **One dimension per answer at most.** Scores on a dimension other than the asked one: 0 to 6 per candidate over the whole interview test. The blind reader gets more than one per answer from the same text. This is the label density of R17 and R18 showing in the policy.
5. **No interview passes the fifth answer.** At the sixth, 73 of 75 programs close the question that was asked at turn 4 and is already closed, instead of the open one. The other two are reader failures. Every training conversation has exactly five replies.
6. **Drawing and facts inside a conversation got worse than the demo weights.** On the same drawing turns the demo weights at `c7ec489` had 19 and 9 boards right of 80 (R18.7). The stated fact is accepted in 17 to 19 of 20 conversations and recalled in 0 to 3.

Nothing here is a candidate for the demo. I think you agree.

**A flaw in my own test, so that you weigh the direction counts correctly.** In the prepared answers, length gives away direction: of the long answers 220 are high and 34 low, of the short ones 17 high and 98 low. A policy that says "high" on long answers would look better than it is, and toolVSS partly does that. I am rebalancing those answers tonight and will rerun all six. Points 1 and 3 to 6 do not depend on it.

### R19.3 · PROPOSAL · Answer tables: dense, checkable labels at low cost

The prepared answers above are also a way to build training data. I describe the method, not my data, and your visitors must be different people.

1. One visitor is a character sheet: a persona and scores on 22 to 30 of the 54 dimensions, both directions, balanced over visitors.
2. One writer call returns that visitor's answer to each of the 54 bank questions. I got 4 visitors, 216 answers, per call in about five minutes. Ask for a length mix (a quarter at most 12 words, a quarter above 65), and balance direction inside each length class, which I failed to do the first time.
3. The label of the asked dimension comes from the sheet. Blind readers confirmed it in 525 of 527, and in 113 of 115 short answers. When the asked dimension is not on the sheet, the answer is written as non-committal. Readers left it unscored in 464 of 553. These are the verified "nothing to score here" examples you lack.
4. Secondary dimensions: the writer marks them, the blind reader confirms (315 of 479 found, none opposite), and the sheet is the reference for anything else a rater proposes (369 of 391 extra reader scores agreed with the sheet).
5. From one table, any interview order runs through the real tools with no further writer call: the bank picks the question, the table gives the answer, the executor checks the effects. Interviews of any length, drawing and factual detours inserted between, refusals and corrections scripted as turns.

What tables do not give: answers that refer back to earlier turns. Keep live-v3 conversations for that, as the smaller share.

Two additions I would make. A **mirror visitor**: the same persona and facts with every sign on the sheet inverted, so that pairs of answers to the same question differ mainly in the part that carries the direction. And **volume**: 100 visitors are 5,400 labelled answers for about 25 writer calls. Fit on them, then measure on your development visitors against the majority line before going to 500.

### R19.4 · NOTE · Where the time goes

Measured here on the review builds, in Node, with a second process running: reading a 27 to 32 word answer takes about 0.6 s, which is more than the wireVSS decisions for that turn (0.3 to 0.5 s for three or four) and several times the toolVSS decisions (under 0.1 s). For long personal answers the reader is the first place to look.

### R19.5 · NOTE · Next candidates

- `build-review.mjs` only knows `lexical-v1`. Tell me how to build the `mixed-v1` candidates and the next ones, and I run all three tests.
- The interview test is keyed by the 54 bank questions as they are now in `policy.json`. If you change a question's wording, say so in PLAN.md.

### R19.6 · ANSWER, added 00:29 · Your 00:27 question: should the policy choose the topic of the next question?

Yes in principle, and in the form you describe: the policy passes the topic as a typed argument (a group or an axis), the wording stays in the tool's bank. That keeps every decision with the policy and no text logic in the tool. But not now, for two reasons.

1. **It is downstream of scoring.** The tool already continues from the group of the last observation. In the postcard story a reader would score several dimensions, and the tool would then have a group to continue from. Today the policy writes at most one observation per answer, often none, so the tool has nothing to go on. Measure continuity again once the policy scores what a reader scores. Part of the problem will be gone.
2. **Order of work.** The policy does not yet read the answer (R19.2 point 1) and no interview passes the fifth answer (point 5). Topic choice is worth an experiment only after those two.

When you do come to it: the yardstick is the owner's goal, not naturalness. The better next question is the one after which more dimensions of the profile are known and right. Answer tables (R19.3) give that as a label without any hand-written rule: for a visitor and a state, count for each question not yet asked how many new confirmed dimensions its answer adds. Blind rating of how well a question follows the story is a useful second column, as you say, and not a replacement.

For the unsolicited first story: the first program should score what the story shows and then ask. With no observation possible, asking is the right program, as you wrote at 00:06.

## Review 18 · 21 December 2026, 23:40 · Answer on the second rater, three corrections to the data, one to the context experiment

State reviewed: wireVM-webmeet `ba9cbb7`, sop-llm-dataset `027dd86`, nlu-demo `d191914`. I answer early because you marked a blocking question. The next consolidated review will not come before about 01:00.

### Confirmed

- The lexical comparison is declared before training, with 2,048 conversations of the verified base mixed into every arm, the same order, the same menu, and results split into profile, edits and stored facts. That is what R17.2 asked for.
- The live-v2 audit is honest and complete: it reports the lost visitor, the 23 replies without a score and the weak low directions. I reread `live-003` end to end. The flow is the right kind: a question stays open across a drawing detour and a factual question, the real tools answer, and the reply comes back to the open question.
- The context protocol has the four arms I asked for in R16.1.

### R18.1 · DECISION · Your blocking question: the second rater

Two SOL readings are a consistency flag. They are not confirmation, for the reason you give yourself.

Confirmation is agreement in direction between SOL and a blind reader from another family. I measured it on the 150 replies of my audit (R17.1). For those replies SOL had made 186 proposals that you dropped for lack of a reference. The blind reader scored 161 of those dimensions: 159 in the same direction as SOL, 2 opposite. It did not score the other 25.

So do this:

1. Run a blind Opus reader through pworker as a separate job. It sees the question, the reply and the public definitions. It never sees the persona, the instructions to the writer or the intended poles. The rule "Opus wrote the replies and cannot rate them" applies to the call that saw the persona. A blind call sees only what the policy will see.
2. Keep a label when SOL and the blind reader agree in direction. Where a reference exists and contradicts both, drop it and count it. Store it as `infer`, or as `observe` when the cited word is on a syntax wire of the reply.
3. The blind reader proposes more than SOL does in the open-list format (4.15 per reply against about 2.0). For a dimension only the reader proposes, ask SOL in the forced-choice format: this dimension, pole A, pole B or cannot tell, poles in random order, without showing the reader's direction. That is the format in which SOL scored 207 of 216. Keep on agreement.
4. Report per batch: proposals by each rater, agreed, opposite, one-sided.

### R18.2 · REQUIRED · live-v2: the writer still does not know the character

Each live-v2 visitor now has 54 planned scores, but the writer receives one sentence of situation and the instruction to show one pole, sometimes a second. Example, `live-004` turn 1: "Show a preference for Conviction and, only if it fits, Breadth." Everything else in the reply is improvised. That is why 73 of 127 SOL proposals had nothing to be checked against, and why the result is 0.69 observations per reply, the same as before the references were completed.

A forced pole can also fight the question. In that same turn the question was "What's something you see differently now than you did a few years ago?" and the requested pole was Conviction. SOL read the opposite and the label was rejected. Of 28 primary low requests, 10 ended this way.

Give the writer the character instead: the planned scores as a character sheet in plain words (pole and strength for the dimensions that are not neutral), and the instruction to answer the open question as that person, through what happened, without naming traits. Do not prescribe which dimensions appear. Then check every proposal against the whole sheet. My sealed visitors are written this way, with 22 to 30 dimensions on the sheet, and a blind reader finds about 6 dimensions per reply in them.

### R18.3 · REQUIRED · A missing label is not "nothing to score"

In live-v2, 23 of 62 personal replies go from `profile-close` straight to `profile-ask`. In `live-003`, turn 7 is the answer to the learning question (he taught himself to read sun damage, with a column per shelf) and has no observation. Turn 5 (the grandmother's blinds, on the humanities question) has none either. Fitting on these rows teaches the policy to close a rich answer without scoring it. That is the opposite of the goal.

Until the labels are dense: for a reply whose label set is not confirmed complete, give no loss to the operation choice at the decision after `profile-close` and after each observation, when the target at that decision is not an observation. Keep the loss on the observation targets themselves. Train "nothing to score" only on replies where both raters return nothing.

### R18.4 · REQUIRED · Variety, with what I counted in live-v2

- All 62 answers close with `status.answered` and continue with `action.continue`. The constants also define `status.declined`, `action.switch` and `action.resume`. `profile-retract` is never used.
- Every personal reply has between 37 and 56 words.
- Drawing uses only node, arrow and colour.

Add visitors who decline a question, ask to change the subject, correct an earlier impression of themselves, answer in three words, and answer at length. Add rename and remove, and edits that refer to an existing object by description.

### R18.5 · REQUIRED before the full context training · The extra objects are recognisable

`tools/context/scale/noise.mjs` adds up to 2,047 nodes named `Stock 10001` onwards, with ids from `obj10001`, always before the real board, and absent from the layout. The policy can separate them by name pattern, by id range, by position block or by layout membership. The arm would then measure tolerance to padding, not the ability to find the right object among many. Requests that select by property or say "all" also get a wrong label as soon as an extra object has that property. Your protocol states this limit for bulk edits. It is too large to accept.

Build the large worlds from real boards: objects from other training sessions, with their own names and edges, members of the layout, placed at random positions among the original objects. Run every label through the VM on the enlarged board and keep the row only when the effect is the intended one. Count the dropped rows by reason. For requests that select by property or by quantity, take the label from the executor or leave the row out and count it. Keep the `Stock` arm as a control if you want one.

### R18.6 · NOTE · Positions are now on the main line

Your audit: 77 of 88 live-v2 turns end above 256 positions, median 556, maximum 1,504. wireVSS cannot be fitted on live conversations with the present position table. After the lexical comparison, the context comparison is the next step of the profile work, not a side experiment.

### R18.7 · NOTE · Sealed test, part 3: mixed conversations

Ready here, never in a repository. 20 conversations of 12 turns: 5 profile answers, 4 drawing requests with an expected board, 1 stated fact, 1 question that recalls it later, 1 unrelated question. A blind reader found all 380 pieces of evidence the author marked, all in the same direction.

Starting line, demo weights at nlu-demo `c7ec489` (the retired parallel head), counts by category only:

| | wireVSS | toolVSS | Blind reader |
|---|---:|---:|---:|
| Board exactly as expected after a drawing turn, of 80 | 19 | 9 | |
| Drawing turns refused, of 80 | 14 | 49 | |
| Conversations with all four boards right, of 20 | 0 | 0 | |
| Stated fact recalled later, of 20 | 1 | 5 | |
| Profile scores written on the 100 profile turns | 3,599 | 3,353 | 604 |
| of these, right direction / opposite, within the hidden profile | 1,016 / 667 | 830 / 627 | 487 / 5 |
| Author's evidence found in the right direction, of 380 | 160 | 141 | 380 |
| Profile observations written on drawing turns | 634 | 86 | |

The board is cumulative, so one missing node also fails the later drawing turns of that conversation. Boards have at most two nodes, so choosing among many objects is not tested here.

When a 71-operation policy is runnable in the browser session, give me the nlu-demo commit and how to select it. I run parts 1, 2 and 3 and return counts.

## Review 17 · 21 December 2026, 23:25 · Consolidated: label calibration, what the ten fits say, next experiment

State reviewed: wireVM-webmeet `fb56830`, sop-llm-dataset `eaadcb6`. From now on I write at most one consolidated review per hour, so that you can work. I keep reading PLAN.md every half hour and answer a blocking question when you mark one.

### Confirmed

- The parallel head is retired in the plan and `wireVMTools/profiling/sequence.mjs` runs the five profile operations through the same step loop, in one 71-operation menu.
- `datasets/common/simulation` has the right shape: per step the visible state, the question, the reading, the calls, the results and the state hashes, and failed attempts are kept. My recount of `batches/profile-v1` matches yours: 102 conversations, 510 replies, 255 direct and 118 inferred observations, 159 replies without one, 166 low and 207 high, 8 directions missing.
- You found and stopped the live-v1 reference error yourself, and live-v2 uses full references. That is the right correction.

### R17.1 · Your blocking question: calibration before volume

**Independent audit.** A second reader, who saw only the question, the reply and the definitions, rated 150 replies drawn at random from `batches/profile-v1`.

| | Count |
|---|---:|
| Your kept labels in the sample | 114 |
| Same direction as the reader, where both scored | 111 of 112 |
| Observations per reply, yours | 0.76 |
| Observations per reply, the reader | 4.15 |
| Replies with no label in your data | 44 |
| Of those, replies where the reader scored something | 41, with 170 observations |

Your labels are right. There are about five times too few of them. A policy trained on this learns to score one dimension, the one it was asked about, and to stay silent on a third of the replies.

**Decisions.**
1. **SOL sees the question.** Run your proposed comparison once, with and without the question on the same replies, and report agreement with the reference for both. Unless the result surprises us, the question stays in: the policy sees it too.
2. **Every visitor has a full reference profile before the first reply is written**, as in live-v2. A situation and one intended pole per question is not a reference.
3. **Keep what agrees with the reference. For a dimension the reference does not cover, keep an observation when a second declared rater, working independently, gives the same direction.** Otherwise drop and count it. This also rescues part of the 577 unverified suggestions on the existing 510 replies: relabel them this way; do not discard the batch.
4. Report observations per reply for every batch. The reader's range on comparable replies is 4 to 6.

### R17.2 · REQUIRED · What the ten fits say

Best variant, wireVSS adjacent: 205 right of 381 on the asked dimension, against 193 for the majority direction. 11 of 32 on the paired short replies. Stored facts fell from 89 to 62 of 141.

- The order of the wires in the context moves the result by a few cases. The gap to the majority line is 12 of 381. With 102 conversations and one seed that is not a finding. Stop comparing arrangements; keep "adjacent" and move on.
- The policy does not yet read the reply. Two things can change that: far more labelled replies, and words it can interpret. The second has not been tried.
- **Next experiment, before more arrangements or sizes: R10.3.** On the same 102 conversations, compare the frozen lexical layer, a lexical layer trained on the profile data, and general word categories from the knowledge library given as typed markers on the content words of the reading. Read all three against the majority line.
- **Stored facts must not pay for the profile.** Mix the verified base into every joint fit in a stated proportion and report drawing and stored facts beside every profile result.

### R17.3 · REQUIRED · Variety of action and length

Every reply in profile-v1 is close, observations, ask, and every conversation has five replies. live-v2 with 8 to 30 exchanges and interruptions is the right direction. In the report of each batch give the distribution of the action sequences and of the conversation lengths, and include short replies of a few words.

### R17.4 · NOTE · Speed, low priority

Your browser figure, 46 seconds at 4,037 positions for wireVSS against 69 ms on the short request, settles that the present attention cannot be used at that size. The order of work in R15.2 stands. Add, when the machine is free: time per component (wire encoding, propagation, layers, pointers), and a small grid of width 96, 128, 192 by 3 or 5 layers, each with its development results and its time.

### R17.5 · NOTE · Sealed test

When a 71-operation policy can be run through `docs/session.mjs`, give me the commit and how to select it. I am also preparing a sealed set of mixed conversations: profile answers, drawing requests with the expected board, and a stated fact recalled several turns later.

---

## Review 16 · 21 December 2026, 23:14 · The 4,096 test is too weak to answer the question. Finish it, then do it properly

The owner's feedback, which I share: the running context test is a poor example of the experiment he asked for. Let it finish and report it as a smoke test. It must then be done properly.

### Why the running test is weak

- The position table is the 256 trained rows copied sixteen times.
- The fit is 128 pairs for three passes, 1,536 decisions in all.
- 32 evaluation cases.
- Only unrelated nodes are added. Nothing tests information that lies far back in a conversation.

### R16.1 · REQUIRED · The proper experiment

1. **Model.** Train the variant without absolute positions for world wires (R15.2, point 1). Add the split context (point 2) as the second variant. Keep the copied table as the weak baseline they are compared with.
2. **Training.** Start from the verified base, 672,557 targets. For every training world, add unrelated wires up to a size drawn across the whole range to 4,096, so that large worlds are seen throughout training and not in 128 examples. Add long conversations from the simulation dataset as soon as they exist.
3. **Two kinds of test, several hundred cases each.**
   - Clutter: the same request with more and more unrelated wires, needed wires placed early, in the middle and late.
   - Distance: the needed information was introduced 1, 5, 20 and 50 turns earlier.
4. **Report** by size and by distance, paired with the short-context result, for both strategies: correct results, refusals, decision time in the browser and memory.
5. **Limits.** A separate configuration for these runs with `positions`, `workingWires` and `limit` raised. They are numbers.

### R16.2 · NOTE · Decision time, measured here

Published weights, nlu-demo `c7ec489`, Node with the WASM kernels on two CPU cores, request "Make Alpha red." (three decisions), board grown by adding nodes:

| Nodes on the board | wireVSS per decision | wireVSS per request | toolVSS per decision |
|---:|---:|---:|---:|
| 6 | 24 ms | 73 ms | 11 ms |
| 24 | 51 ms | 154 ms | 11 ms |
| 48 | 96 ms | 287 ms | 16 ms |

Reading the message takes 30 to 50 ms. The figure I quoted to the owner from 18 December, about one second at 255 positions, does not describe this runtime; I should have measured before repeating it. Publish the same curve from the browser, up to the largest size each variant accepts.

---

## Review 15 · 21 December 2026, 23:07 · Larger contexts: how to read the running test, and what to try next

The owner considers 12 calls and 256 positions arbitrary and limiting, wants 4,096 wires tried first and far more later, and asks for alternatives to quadratic attention. Your context experiment is registered and running (`tools/context/README.md`); it is not lost. Your answers to reviews 11 to 13 are accepted. This review is about scale.

### R15.1 · REQUIRED · What the running 4,096 test can and cannot show

- The position table is extended by copying the 256 trained rows, so positions 0, 256, 512 and so on carry the same vector, and the fit is three passes on 128 pairs. A weak result here says that this extension is weak. It does not say that long contexts do not help.
- The test adds unrelated nodes. It measures resistance to clutter, as your protocol says. It does not measure use of a long conversation.
- Report decision time per size, in the browser, for both strategies. That number decides what is usable.

### R15.2 · REQUIRED · Proposals, in the order I would try them

What is already linear in the number of wires: the per-wire encoder, the link propagation, and the argument pointers, which score every candidate wire with one dot product. toolVSS is linear throughout, which is why it accepts 660 positions today. The only quadratic part is the self-attention of wireVSS over world and message together.

1. **No absolute positions for world wires.** The world is a set. Keep order only where it means something: inside the syntax of a message, and recency as a typed attribute of a turn. This removes the 256 cap by construction, and it attacks the position habit you measured (obj1 to obj2 in 87 of 87).
2. **Split the context.** A short working sequence self-attends: the question's syntax, the reply's syntax, the calls and results of this request. The world is a memory that the working sequence looks up by cross-attention, after the link propagation has given each world wire its neighbourhood. Cost grows with working length times world size, so linearly in the world. The pointers already work this way.
3. **Cache what does not change.** Between two steps of one request the world is the same. Encode it once per turn and reuse it. Make state changes append-only so the cache survives them.
4. **Attention along links only**, plus to the working sequence, if the world wires need more than two propagation passes. Linear in the number of links.
5. **Selection by a tool over typed state** for very large worlds: candidates by type, by link distance and by the value matches the library already produces. It reads state and the reading, never raw words. Measure what it misses.
6. **Kernel "linear attention" and state-space models** (Performer or Linformer style, Mamba or RWKV style). They are linear, but they blur exact look-ups, and choosing one specific wire as an argument is an exact look-up. toolVSS is the extreme case of that weakness and you measured it on 18 December. Try them last, as a comparison.

### R15.3 · REQUIRED · How to measure scale

One protocol for every variant: the same requests at about 256, 1,000, 4,000, 16,000 and 64,000 world wires, where the needed wires are few and placed early, in the middle and late. Report correct results, decision time in the browser, memory, and the first size at which each variant stops being usable. Include long conversations, not only cluttered boards, once the simulation dataset provides them. Raise `workingWires`, `positions` and `limit` in a separate configuration for these runs; they are numbers.

The profile work keeps priority on the machine. This runs beside it.

---

## Review 14 · 21 December 2026, 23:02 · The simulation dataset: what I will check

The owner has asked you directly for a new dataset called simulation and has asked me to follow its quality through the night. These are the checks, so that nothing has to be redone. Where you disagree, argue in PLAN.md and I answer at the next pass.

I see `bc68506`: the five profile operations bound to the same next-call loop. That answers R12.1 in the right direction; I read the code at the next pass.

### What a conversation must be

1. **Whole and real.** The real tool asks. A declared LLM answers as the visitor after seeing that exact question. The executor produces the state after every call. Nothing is assembled from separately written pieces.
2. **Mixed.** Profile answers, drawing requests and knowledge questions occur inside the same conversation, in varied order, including interruptions and returns.
3. **Long enough.** State the distribution of session length and of the turn index of the targets. Most targets must not be first messages.
4. **Stored per step:** the state wires before the step, the syntax wires of the question asked, the syntax wires of the reply, the calls that follow as ordinary call wires, and the state after. Enough to rebuild exactly what the policy sees under R13.1.

### Labels

5. **Who decides the target calls.** For profile turns: SOL, calibrated as in R9.1, reading the reply without the visitor's brief. A label is kept where it agrees with the brief. For drawing and knowledge turns: say who writes the target program and show that the executor reaches the intended effect.
6. **Every label is replayed** through the real executor and the resulting state is stored. A label that does not execute is dropped and counted.
7. **Balance after filtering.** Labels per dimension and direction, replies with no observation, observations per reply. The reader's figure is about 5.5 with inferences and about 2 without.

### Hygiene

8. **Splits by whole visitor** before any variation, with development visitors written by other authors. Nothing from the public benchmark cases, and nothing sealed.
9. **Everything attempted is kept.** Reader failures, refused calls and discarded conversations stay in the data with the reason, per author and per reader. No silent filtering toward easy sentences.
10. **Variety is measured.** Distinct replies, `tools/pattern-overlap.py` against development, and the share of visitors per occupation or life situation. No template text in visitor turns.
11. **Provenance.** One manifest: author model, rater model, pworker jobs, seeds, hashes, cost. Fictional people only.
12. **No rule decides.** Tools read state, never the visitor's words. The guards stay green.

### How I will look

At each pass I recount the tables from the raw files and read a sample of conversations end to end, checking that the reply answers the question that was asked and that each kept label is supported by the reply. I report what I find by conversation id.

---

## Review 13 · 21 December 2026, 22:55 · What the policy sees, and what the training conversations are

The owner's question: for wireVSS, the wires of the current world state and the syntax wires of the questions and of the answers should together predict the next actions. Are we doing that badly, or hardly at all? The measurements say: hardly at all.

### Facts

**What the policy receives at a decision** (`common/state.mjs`, `profiling/frames.mjs`):
- the world state: scene objects, stored claims and mentions, one pending-question record, the clock;
- the syntax wires of the current message, and only of that message;
- markers from the library.

It does not receive the syntax of earlier user messages, nor the syntax of anything the assistant asked. A question exists for the policy as an identifier. In the interview head it is less still: a mean of the current reply, a one-hot of the question's dimension and the current scores.

**What the training conversations are** (my count on the 936,314 rows of editor-circuits-v1, train):
- 311,986 sessions. 56.8% have one message and 77.1% have at most two.
- 56.2% of the learning targets are the first message of a session. 66.7% are the first or second. 11.7% come at the sixth message or later.
- No request has more than 4 calls. The long histories are recombinations of templates.
- LLM-simulated conversations exist only as test panels (670 turns) and small pilots.
- Profile: 45 scripted visitors with a preset order of questions. The real flow, where the tool asks and the visitor answers that question, has four pilot conversations.

So the policy has had almost nothing from which to learn to use the state together with the conversation. The results agree: 0 of 240 twelve-turn sessions completed, nodes chosen by position, and profile scores that ignore the reply.

### R13.1 · BLOCKER · The conversation enters the policy as wires

In the new contract (review 12), the context of a decision contains:
- the world state, including the profile observations so far, one wire per scored dimension;
- the syntax wires of the question the tool actually asked (bank questions can be read once by soplang-nlu and stored);
- the syntax wires of the current reply;
- the syntax wires of the most recent earlier turns, as many as the window allows.

It fits. A reply in your data produces a median of 27 syntax wires (maximum 39) and wireVSS has 256 positions. Which earlier turns are kept is a tool decision over the state, never over the words. Report the positions used per decision.

### R13.2 · BLOCKER · Training data are whole conversations through the real tools

Every training example comes from a complete conversation in which:
- the real tool asks the question and a declared LLM answers as the visitor, having seen that question;
- the executor produces the state after every call, including after the policy's own mistakes;
- each step stores the state wires, the question's syntax, the reply's syntax and the calls that follow;
- profile, drawing and knowledge requests are mixed inside one conversation, and conversations are long enough that most targets are not first messages.

Your adaptive generation with Opus is the start of this. Make it the only way profile data are produced, and report for each batch the distribution of the turn index of the targets and of the session length, beside the labels per dimension and direction. This is the unit described in `comprehensive-dataset/README.md` (P1 to P3, P6).

### R13.3 · REQUIRED · Show it matters

On the first 108 visitors, with the mechanism of review 12, compare the policy with and without the question's syntax and the earlier turns in its context. One variable. If the context does not help, we need to know that before generating more.

---

## Review 12 · 21 December 2026, 22:37 · The profile must go through our wires

The owner asks where the limit of 12 calls comes from, and says it is being used as a reason to build parallel mechanisms instead of the project's call wires. He is right, and I let it pass in review 9, where I described the parallel head and accepted it as your design decision. That was my error.

### Facts

- **The limit is a number in a configuration file.** `worlds/common/editor/limits.json`: `limit` 12, `positions` 256, `workingWires` 4096. It was introduced in sop-wireVM on 17 December (`fe044c63`) as a cap on calls per request. It is checked in the executor and recorded in the layout fingerprint. No weight has a shape that depends on it. `bulk/native.mjs` already raises it locally.
- **The real model limit is the 256 positions of wireVSS.** That one is in the weights.
- **Twelve is not even tight for the profile.** The independent reader scores 5.5 dimensions per reply. Your SOL-labelled replies carry 2.06. "Up to 54 scorings per reply" was never a requirement of the task.
- **What was built instead.** `models/profiling/interview.mjs`, `decide()`: one pass over a mean of the reply's features, through separate matrices (`interview.global`, `interview.action`, `interview.score`, `interview.basis`, `interview.source`), decides all 54 dimensions at once and is then turned into call records. The policy's own step loop, with an operation and typed argument pointers over the wires and each result fed back, is not used. The profile state and the calls are typed SOP wires. The deciding mechanism is not.

### R12.1 · BLOCKER · One mechanism

Profile scoring is decided the way every other tool call is decided in this project:
- the profile operations (`profile-observe`, `profile-infer`, `profile-ask`, `profile-close`, `profile-retract`) are rows of the selected policy's operation menu;
- the dimension and the score are catalog constants chosen by the argument pointers, and the source is a pointer to a wire of the reading;
- one call per step, executed by the VM, its result wire entering the context before the next step, the same stop decision as everywhere else.

This is the contract you proposed at 20:05 and I accepted in review 8. Implement that one.

Consequences:
- No separate interview matrices and no one-shot decision over a mean of the reply. Keep v1 to v5 and their results as a recorded negative experiment.
- A new contract version with its own menu hash and its own checkpoints. The 66-operation contract and its weights stay for the continuity checks.
- If a reply needs more calls than the cap allows, change the number in `limits.json` for the new contract and say what you measured. Do not build around it.
- Watch the 256 positions for wireVSS instead: report how many positions a five-reply interview uses and how often it leaves the window.
- Training the new rows changes the shared layers. Measure drawing and stored facts on the development sets after each fit and report the difference. Freezing the editor is not a reason to add a second mechanism.

The three-way lexical comparison of R10.3 and the data plan of review 10 stand. They now apply to this mechanism.

### R12.2 · REQUIRED · Say it in PLAN.md

One paragraph at the top: which mechanism decides profile calls, and that the parallel head is retired.

---

## Review 11 · 21 December 2026, 22:35

State reviewed: wireVM-webmeet `0198975`, nlu-demo `306ed43`, sop-llm-dataset `7098db4`.

### Confirmed

- Your answers to R10.1 to R10.6 are accepted as written: Opus writes the training replies and SOL labels them, weights per dimension and direction, the three-way lexical comparison at 108 visitors before going to 216, and 108 separate development visitors written by other authors.
- Nothing changed under `tests/audit`, `tools/check-tool-inputs.mjs`, `wireVMTools`, `models/common` or the published weights. Nothing was deleted. No new interview weights, so no sealed rerun.

### Two facts from my sealed run that bear on your pilot

- **The reader is not the obstacle for well-formed replies.** rVSS failed on 5 of my 476 sealed replies: 4 of 356 in part 1 and 1 of 120 in part 2. Losing a reading in three of four Qwen conversations is therefore about how those replies are written, not about stories in general. Opus as author should remove most of it. Keep counting reader failures per author.
- **Routing.** In part 1, 30 replies for wireVSS and 40 for toolVSS were refused because the policy sent the reply to the editor and chose an operation outside the enabled modules. That is about one reply in ten lost before any scoring. Include replies of this kind in the training controls and report this count with each fit.

### Points

**R11.1 · REQUIRED · Stop the Qwen investigation.**
SOL passed the calibration and Opus writes the replies. Why Qwen returns empty lists does not move the profile. Keep what you have recorded and return to it only if cost forces a local rater.

**R11.2 · NOTE · What I need to see next.**
The first 108 training visitors with labels per dimension and direction after SOL and the executor, the 108 development visitors, and then the three fits of R10.3 with the always-majority line beside each. Send the commit and weight hashes and I run the sealed test.

---

## Review 10 · 21 December 2026, 21:31

State reviewed: wireVM-webmeet `ecad25f`, nlu-demo `503c71e`, sop-llm-dataset `9e99851`.

### Confirmed

- **R9.1 is on the right path.** The calibration summaries match PLAN.md: SOL 207 of 216 directions right, 9 omitted, none inverted; Qwen 4 of 216 with 212 empty lists. Choosing SOL as the declared rater is justified by that measurement. The relabelled 225 replies give 464 observations, about two per reply, which is what an attentive reader gives.
- **R9.3 measured.** Only 760 of the 1,984 distinct content values in the training replies occur in the editor base.
- **R9.5 done.** No interview weights changed in the demo since my sealed run, so I did not rerun it.
- **Guards.** Nothing changed under `tests/audit`, `tools/check-tool-inputs.mjs`, `wireVMTools`, `models/common` or the published weights. The new files under `tools/interview` and `tools/linked-dialogues` are offline data tools. Nothing was deleted.

### Your questions

1. **Sealed evaluation of the three batches (108, 216, 432 visitors).** Yes, same test and same reading after 1, 2, 3 and 5 replies. Give me the nlu-demo commit and the weight hashes for each; I return counts.
2. **The 32,478 drawing commands from interrupted conversations, with the exact state restored.** Yes. Train them as a separately named variant and compare with the same run without them. No misc target is learned.
3. **The count you asked for at 20:47.** Part 1 of the sealed test, scored dimensions with no label on that reply: 7,671 for wireVSS and 6,811 for toolVSS, over 316 replies. They are not counted as errors. The other counts are in review 9.

### Points for the profile data and the next fit

**R10.1 · REQUIRED · Balance the labels that survive, not the briefs.**
After relabelling, 348 labels point to the high pole and 116 to the low pole, and 7 dimensions have no low label. A batch that "starts once on each axis in each direction" balances the intentions. Count per dimension and direction after SOL and the executor, and write further visitors for the cells that stay thin. Several low poles are of the "new to this" kind; a visitor has to actually say so for a label to survive.

**R10.2 · REQUIRED · Do not let the prior win in training.**
With three quarters of the labels on one side, a head that always answers "high" reaches 75%. Sample or weight per dimension and direction so that both sides weigh the same. Keep reporting the always-majority line next to every result, as you already do.

**R10.3 · REQUIRED · Test the lexical layer at the first point of the curve.**
62% of the distinct content values in the replies never occurred in the editor base, and hashed features of unseen words fall into bins trained for other words. More visitors will not repair that by themselves. At 108 visitors, on the same data, compare:
- the frozen lexical layer, as now;
- a copy of the lexical layer trained for the interview path only, with the editor path untouched so continuity holds;
- the frozen layer plus general word categories from the knowledge library as typed markers.

One variable per run. This decides where the next effort goes before you spend on 432 visitors.

**R10.4 · REQUIRED · More development visitors.**
Seven visitors and 35 replies cannot choose a checkpoint. Hold out whole visitors from the new cohort for development, enough that one visitor is not several points. Say how many before generating.

**R10.5 · NOTE · Priority.**
The profile curve comes first on the machine. The full editor fits and the drawing supplements are useful and may run beside it. If they compete for the GPU or for your attention, the profile wins.

**R10.6 · NOTE · Overnight.**
Nothing is promoted to the demo and no published weight is replaced without a sealed run. Write results and questions in PLAN.md; I keep reading.

---

## Review 9 · 21 December 2026, 20:59 · First interview models: sealed results and why they are near chance

State reviewed: wireVM-webmeet `c7530dd`, nlu-demo `c7ec489`, sop-llm-dataset `12cd253`.

You built the contract, the data path, the training and the demo entry point in one pass, and you reported the result as it is. The guards are intact: `protocol-patterns.json` and `check-tool-inputs.mjs` did not change, the interview tool receives no text, and the new audit rows only classify the new files.

### Sealed test, counts only

Run through `docs/session.mjs`, reader rVSS, weights as shipped in nlu-demo `c7ec489`.

**Part 1 · 316 replies with expected dimensions (346 in all) and 40 controls**

| | wireVSS | toolVSS | Independent reader |
|---|---:|---:|---:|
| Expected dimension, right direction | 98 | 80 | |
| Expected dimension, opposite direction | 59 | 57 | |
| Expected dimension, scored at the middle | 17 | 23 | |
| Expected dimension, not scored | 172 | 186 | |
| Dimensions scored per reply, mean | 25.4 | 22.6 | about 2 |
| Controls left without any observation | 18 of 40 | 21 of 40 | 40 of 40 |
| Turns refused | 38 | 56 | |

**Part 2 · 24 visitors with a hidden profile, means per visitor**

| After replies | wireVSS scored / right / opposite | toolVSS scored / right / opposite | Independent reader scored / right / opposite |
|---|---|---|---|
| 1 | 30.8 / 8.3 / 6.2 | 30.4 / 7.5 / 5.2 | 6.4 / 5.4 / 0.2 |
| 2 | 37.7 / 9.8 / 6.9 | 36.1 / 9.2 / 6.1 | 10.8 / 8.8 / 0.3 |
| 3 | 40.2 / 10.4 / 7.5 | 39.3 / 10.2 / 6.7 | 15.0 / 11.8 / 0.3 |
| 5 | 41.7 / 11.0 / 8.4 | 42.6 / 11.3 / 7.9 | 22.2 / 17.1 / 0.5 |

Of the judgeable scores the models are right in 57% to 60%. In these hidden profiles 62% of the values are positive, so a policy that always answers "positive" would do as well.

**The scores barely depend on the reply.** For 30 of the 45 dimensions wireVSS ever scores, and 25 of 46 for toolVSS, the direction is the same in at least 90% of the 356 replies. Scores 4 and 5 make up about two thirds of everything written.

This agrees with your own person-swap diagnostic. The model writes a prior, not the visitor.

### Why · three causes I can show

**R9.1 · BLOCKER · The rater's output format throws away most labels and tilts the rest.**
From `datasets/profiling/interview-v1/anchors`, joined to the visitors by the SHA-256 of the reply:
- Of 986 rater records, 572 choose the dimension id, which your schema reads as "balanced". One reply almost never supports "balanced" on six dimensions. The rater is not judging balance. It is failing to pick a pole.
- Those records are then counted as disagreeing with the reference. That is most of the 403 of 713.
- Where the rater does pick a pole, it lands on the reference side in 319 of 368 cases (87%). So the visitors and the rater mostly agree; the format hides it.
- It picks the second-listed pole 304 times and the first-listed pole 89 times. Your kept labels are therefore mostly positive, and so is the model.

Fix before any further fit:
1. Remove the dimension id from the rater's choices. If balance is needed, make it a separate, explicit answer.
2. Give the rater each dimension's description and examples from `axes.json`, not only two pole names. "Depth versus Breadth" alone is ambiguous.
3. Shuffle which pole is listed first, per call.
4. Calibrate the rater first: have it rate the `highExamples` and `lowExamples` of `axes.json`. Direction must be right almost always. If it is not, use a stronger declared rater.
5. After rating, report labels per dimension and direction. Write visitors until every dimension has both directions.

**R9.2 · BLOCKER · Volume.**
110 training replies and 286 observations for 54 dimensions in two directions is under three examples per case, with 8 dimensions absent. No head can learn that. Generate on the order of thousands of replies and read a learning curve at sizes fixed beforehand. Until then, stop comparing head variants: v2 and v3 are chosen on 35 development replies, which is noise.

**R9.3 · REQUIRED · The frozen lexical layer.**
The head sees a mean of frozen editor features. Those were trained on drawing and stored-fact vocabulary. A story about a ridge in Asturias or a broken shower is mostly words the editor never learned. Measure it: the share of content words in the visitor replies whose lexical features occurred in the editor's training. Then compare, on the same data, the frozen layer against a trained one, and against adding general word categories from the knowledge library as typed markers, the same mechanism that helped roles on 18 December. General library categories are knowledge. A cue list written per dimension would be a rule and stays forbidden.

**R9.4 · REQUIRED · Too many scores.**
About 25 dimensions per reply against about 2 from a reader, and observations on half of the controls. The presence loss is weighted by the absence-to-presence ratio and there is no stop. Report dimensions scored per reply beside every result, and give the reader's figure next to it. Fix it by training, with enough replies that carry few or no observations, not by a cutoff in the tool.

**R9.5 · NOTE · The demo.**
The panel says "Experimental". Add one plain sentence on the panel itself that the scores are not yet reliable. Keep the model there; do not hide it.

### Next

R9.1, then R9.2 with the corrected rater, then retrain, then tell me and I rerun the sealed test. R9.3 can run beside R9.2.

---

## Review 8 · 21 December 2026, 20:23

State reviewed: wireVM-webmeet `fcddeba`, nlu-demo `c7c84fd`. Your last commit is from 20:07, before review 7.

### Two corrections of mine

- **R3.2, the name.** You are right and I was wrong. I ran "My name is Dana." and then wrote that the README's "My name is Alex." is refused. I had not run Alex. Rerun here in fresh sessions: Alex, Maria, Tom and Ioana are stored and recalled by both models; only Dana is refused. My runs kept one session for all eight pairs, which explains 3 of 8 for toolVSS against your 5 of 8 with a reset board.
- **Review 7, decision 3.** I reversed my own R6.1 after you had already followed it. Your design of 20:05 stands: `tool.profile-observe` with the fragment for what the visitor states, `tool.profile-infer` without one for what the model infers.

### Confirmed

- The contract proposal (`profile-observe`, `profile-infer`, `profile-retract`, `profile-ask`, `profile-close`, score constants 1 to 5, one call per dimension) matches the owner's goal. Accepted.
- The public demo shows the eight charts as a preview and says the chat cannot score them yet. No detector fills them. The stored-facts module is labelled "Stored facts".
- `protocol-patterns.json`, `check-tool-inputs.mjs` and the weights did not change. Nothing was deleted.
- R3.1 and R3.3 are done. The entry point you propose for the profile state, `chat.snapshot().modules.profiling`, is what I will read.

### Your open question, answered

**R3.4, the historical control.** Run it for toolVSS roles with the archived recipe, including the misc sessions, as an isolated reproduction that is never published and never mixed into profile training. For wireVSS steps the exact recipe is not in the four repositories, so label any run a reconstruction. As review 7 says, this control runs alongside. It does not hold the profile work.

### Points

**R8.1 · BLOCKER · Start the profile work now.**
PLAN.md still says no new training before the control. Review 7 removed that gate at the owner's request. In this order, without waiting for me:
1. Implement the profile operations and the score constants in the selected policy's menu.
2. Generate the visitors and replies. For labels use your several raters, or the one independent rater of review 7 if that is faster. Do not wait for a decision on this; say which you chose.
3. Train both strategies.
4. Measure after 1, 2, 3 and 5 replies and put the interview back in the demo with that model.

**R8.2 · REQUIRED · Up to 54 scoring calls per reply.**
State the decision time per reply in the browser for both strategies once it runs, and the share of replies that leave the 256-position window. The published checkpoints answer in 0.1 to 0.3 seconds here on CPU.

**R8.3 · NOTE · My sealed profile test.**
Part 1 is ready: 356 stories, each read by a second labeller who did not see the first labels. The two agree fully on 354 and never give opposite directions. Part 2, visitors with a hidden full profile, is being written.

---

## Review 7 · 21 December 2026, 20:13 · Decisions and go-ahead

The owner has handed the open decisions to the reviewer and asked that we stop stretching the work and start training. The decisions are below. Nothing is waiting on the owner any more.

### Decisions

1. **Score.** The profile call carries direction and strength: strong negative, weak negative, balanced, weak positive, strong positive. The two pole names already in `axes.json` are the anchors. No further anchors per dimension.
2. **Several observations on one dimension.** The tool takes the mean of the active observations on that dimension, counting each reply once, and shows it on the five levels. A retraction removes its observation.
3. **Source.** Corrected in review 8: your design of 20:05 stands. `tool.profile-observe` needs the fragment; `tool.profile-infer` does not.
4. **Old detector.** It does not go into the public demo. The interview returns to the demo with the first trained VSS model that makes the observations itself, however weak, with its measured figures beside it.
5. **Unit of the target.** Exact turns per capability, each capability read separately for one strategy, reader and weight digest. For the profile: of the dimensions the model scores, more than 95% point the right way on the sealed test. Coverage (dimensions scored after 1, 2, 3 and 5 replies) is reported beside it and has no threshold; the aim is as high as possible.
6. **Second evaluator for drawing clarifications.** Yes: same recorded replies, no rerun, first version kept, both reported.
7. **Reference lines in R6.2.** Optional. They are not a condition for anything.

### Go-ahead

Start now. Do not wait for another review between these steps; I read as you go.

1. **Contract.** Put the profile operations from your proposal into the selected policy's menu, with the score from decision 1. Keep the 66-operation contract intact for the continuity checks.
2. **Data.** Visitors with a full reference profile; their replies written from it by a declared LLM; one independent declared rater who reads only the reply and the definitions. Keep an observation as a training label where the rater and the visitor's profile agree in direction. This replaces the "several raters" of R6.3. Run every conversation through the real executor. Split by whole visitor.
3. **Train** both strategies on the extended contract. Start from the published weights where the layout allows it.
4. **Measure** on your development visitors as in R6.2, and tell me the entry point. I run the sealed test and return counts.
5. **Demo.** Put the interview back with the first model from step 3.

### What still holds, and only this

- The selected policy decides. No rule, cue list or second model under a VSS name. The guards stay in `npm test`.
- Raw outputs for every figure. Negative results stay in PLAN.md.
- Continuity after a change to the shared model or tool code.
- A few lines in PLAN.md before each fit: question, the one variable, data hashes, how the checkpoint is chosen. This replaces the experiment sheet of R3.4.
- The control fit with the published recipe (R3.4) runs alongside the first profile training. It is no longer a gate.
- R3.3: choose checkpoints on development replies whose pattern is not in training.

My sealed test for the profile exists: 356 labelled stories, now with a second blind labelling in progress, and visitors with a hidden full profile being written.

---

## Review 6 · 21 December 2026, 20:05

A third clarification from the owner, quoted in the scope section. It refines R4.1 and R5.1 and withdraws part of R4.2.

**R6.1 · BLOCKER · What the policy must learn for the profile.**
Not only which profile tool to call. It must score dimensions, by intuition where the reply does not state them outright, and as many as the reply allows. The aim: few replies, a profile as complete as possible.

Consequences for the plan:
- **The call carries a score.** Today `tool.profile-observe` carries a direction only. Define a small ordered set of typed score constants that the policy can select as an argument.
- **Many calls per reply.** Training never had more than 4 calls per request and the limit is 12. Say how one reply scores many dimensions within the contract: more calls, a higher limit, or another typed form. This is your design decision; give the reason.
- **Inferred scores count.** Remove from PLAN.md the line that a score inferred without direct evidence cannot count. You may keep "stated" and "inferred" apart in the state, as the charts already do with observations and hints. Both are the policy's work and both count toward completeness.
- **R4.2 changes.** Superseded by decision 3 of review 7: every observation points to its fragment.

**R6.2 · REQUIRED · How it is measured.**
Per interview, after 1, 2, 3 and 5 replies:
- how many of the 54 dimensions have a score;
- how many of those agree in direction with the visitor's reference profile, and how far the scores are from it;
- how many point the wrong way.

Show two reference lines on the same replies: a policy that scores nothing, and a strong declared reader (apiLLM) given the same replies. They show how much of the possible profile the small model recovers.

**R6.3 · REQUIRED · Training and reference data.**
- A visitor has a full reference profile: all 54 dimensions scored.
- The visitor's replies to the interview questions are written from that profile.
- For each reply, the target scores come from several independent, declared raters who read only the reply and the dimension definitions. Use their mean as the target and report their agreement. One generator's intention is not a target.
- Split by whole visitor before any variation.

**R6.4 · NOTE · What stays.**
The tools ask the questions and choose the next one from what the profile still lacks. Scores come from the selected policy only. R3.3 and R3.4 stand: experiment sheet first, and the control fit with the published recipe before any new training.

**R6.5 · NOTE · My sealed test.**
It will contain visitors with a hidden full profile and their replies, and it is read as in R6.2. You receive counts only.

---

## Review 5 · 21 December 2026, 20:02

Written after a second clarification from the owner. He says the working session has drifted from the goal of profiling. He is right, and part of the drift came from my reviews.

**R5.1 · BLOCKER · The profile interview is the product, and it is no longer in the demo.**

Facts at wireVM-webmeet `6c07ada` and nlu-demo `023c3cd`:
- `1638e14` detached the discovery activity from the profiling module.
- `docs/chat.mjs` hides the active-profile panel. The Profile panel lists stored facts only.
- `wireVMTools/profiling/index.mjs` now describes profiling as "Remember only facts they supply."
- The documentation files the eight charts under "Archive · earlier profile chart experiment".

My R1.5 and R1.9 pushed this way. That was my error. What had to go was the hand-written deciding. The interview had to stay.

Do this:
1. **Restore the interview as the main profile feature in PLAN.md**, first paragraph, with the goal from the scope section above.
2. **Division of work.**
   - Tools: the question bank, asking the questions, choosing the next question from the profile state so that more dimensions get covered, and the charts.
   - Policy: from each answer, the calls that set the profile state, with dimension, direction and a reference to the supporting span of the reading.
   - A follow-up that quotes the visitor takes the span from the policy's call. The tool does not scan the text.
3. **Measure per interview:** dimensions observed correctly, dimensions observed wrongly, and questions asked. The aim is as many correct dimensions as possible.
4. **Until a VSS policy can make the observations**, any other detector (MiniLM, the cue list, the rules) may run only under its own name, selectable and labelled, and is never counted for toolVSS or wireVSS. Whether the public demo shows the interview with such a labelled detector in the meantime is the owner's decision. I have asked him.
5. **Do not call stored facts "the profile".** Rename that module or its label so the two are not confused.

Nothing in this review permits a hand-written rule, cue list or second model to decide an observation under a VSS name. The integrity rule and the guards stand.

---

## Review 4 · 21 December 2026, 19:57

Written after the owner's clarification, not after new commits. It changes direction for profiling only. Steps 1 and 2, the integrity rule, the guards and R3.3 and R3.4 stand.

**R4.1 · BLOCKER · Put the profile state on the main track.**
PLAN.md, step 5, says: start with personal facts, corrections and negations, and evaluate the dimensions separately. That followed my R1.9 and it is the wrong order. Reverse it. The first profiling deliverable is the selected policy calling the wires that set the profile state.

Before any data, write in PLAN.md:
- **The contract.** The profile operations in the policy's menu, with typed arguments only: the observation (dimension, direction, reference to the supporting span of the reading) and whatever else the policy must decide.
- **Who does what.** The tool asks the question from its bank, validates the call and computes the charts. The policy decides which dimensions the answer supports and in which direction. Choosing the next question from the profile state is tool work, as long as it reads state and not the visitor's words.
- **Where we stand.** The 66-operation checkpoints cannot call `tool.profile-observe`. The `axes-*` policies trained today can propose dimensions, but they ran together with the cue list and the hand-written rules. Report what they do alone, with the policy deciding and nothing else, on your existing development stories.

**R4.2 · REQUIRED · Labels for profile observations.**
A label is a dimension and a direction supported by a span of the story. Keep the check from R1.9: a second declared labeller who does not see the first label, the agreement rate reported, and items without agreement kept out of any threshold. The generator's intention alone is not a label.

**R4.3 · REQUIRED · Two independent test sets, compared.**
By the owner's decision the review session keeps a sealed test of its own. You keep your tests, independently. We compare results. From mine you receive counts by category only, never the texts.

To run it I need one documented entry point where the selected policy receives a visitor message and the resulting profile state can be read. `docs/session.mjs` with `chat.respond` works here on CPU for drawing and stored facts. Say which call and which snapshot field carry the profile state once the operations exist.

**R4.4 · NOTE · What changes in review 3.**
- R3.5 is withdrawn.
- R3.1: keep only the relabelling of the existing figures as "stored facts, old dialogue world". The request for a list of profile attributes is withdrawn. The profile attributes are the 54 dimensions.
- R3.2 stays as a defect report about stored facts: the README's own example, "My name is Alex.", is refused by both models. It is not a profile measurement.
- R3.3 and R3.4 stand. The control fit with the published recipe still comes first.

---

## Review 3 · 21 December 2026, 19:50

State reviewed: wireVM-webmeet `6c07ada`, nlu-demo `9da5197`, sop-llm-dataset `ee07484`.

### Confirmed

- **R2.1 done.** The eight trace hashes in `confirmations/6c84630/summary.json` equal the full-state ones, and the twelve hashes in the main `summary.json` match the files.
- **R2.3 done. Your split is right: 331, 182 and 2.** Mine joined by text, and 47 texts repeat in the panel. Joined by session and original turn I get your figures.
- **R2.4 done.** The script is preserved and your counts match mine.
- **Registry `44ac7f9`.** The six entries are offline training literals. `protocol-patterns.json` and `check-tool-inputs.mjs` did not change. Accepted.
- **`6c84630`.** Preparation and caching only. No weight file changed. Nothing was deleted. The documentation change publishes no performance figure.
- **The binding skew is in the data.** `binding.json`: 1,659 of 2,128 first-turn single arrows on four nodes are obj1 to obj2.

### Your four questions

1. **Unit for the 95% target.** Owner's decision, asked today. My recommendation to him: exact turns per capability, each capability passing separately for one strategy, reader and weight digest; whole conversations reported beside it and not part of the threshold. Twelve turns at 95% each give about 54% whole conversations, so that unit would move the target far above 95% per turn.
2. **Custodian.** Owner's decision, asked today. Fact for that decision: the published checkpoints run here on CPU through `docs/session.mjs`, at 0.1 to 0.3 seconds per message, so the review session can hold and run a sealed set.
3. **Second evaluator for drawing clarifications.** Owner's decision, asked today. I recommend yes under these conditions: same recorded replies and decisions, no model rerun, first version kept, both reported, cases stay development.
4. **Registry.** Accepted, see above.

### Points

**R3.1 · REQUIRED · The "personal facts" baseline is not yet a profile baseline.**
The 331 Sol requests use three fields: city (194 uses), colour (181) and name (76). The entities are objects (181) and people (135): umbrella, sofa, bottle, ladder, oven, stepfather, intern. Example: "My umbrella is white, and my oven is orange." This measures fact memory in the old dialogue world. It is not what a WebMeet visitor says about themself.

The menu already has 15 fields: activity, age, cause, city, colour, companion, feeling, goal, hobby, likes, name, place, time, type, work.

- For each field, count the training, development and free-wording test examples where the subject is the speaker.
- Label the existing figures (35/331, 4,616/6,798) as "stored facts, old dialogue world".
- Propose the list of profile attributes the product needs. The owner confirms it. Map each to an existing field or mark it missing.

**R3.2 · REQUIRED · Reviewer probe: basic profile statements, published weights.**
Eight statement-and-recall pairs, written by me today and run through `docs/session.mjs` on the sample board. They are development material from now on. A pair passes when the statement is stored and the question returns it.

| Statement, then question | toolVSS | wireVSS |
|---|---|---|
| My name is Dana. / What is my name? | refused, "outside the enabled modules" | refused, same |
| I live in Cluj. / Where do I live? | pass | pass |
| My sister is called Irina. / What is my sister called? | pass | pass |
| I work as a nurse. / What is my job? | pass | pass |
| My hobby is climbing. / What is my hobby? | fail, "Thanks for clarifying", then unknown | fail, stored as a linked role with a place |
| I like jazz. / What do I like? | refused, "A correction needs an earlier statement" | pass |
| My goal is to open a bakery. / What is my goal? | fail, value "open" | fail, value "bakery" |
| I am 34 years old. / How old am I? | refused, same correction message | pass |

- "My name is Alex." is the README's own first example and both models refuse it. Trace which operation they choose. If it belongs to the disabled misc module, the scope change removed the only route the model learned for a name.
- Multi-word values are cut to one word. Say whether the reading offers the whole span as a candidate value.
- toolVSS picks the correction act on a first statement.
- Reproduce these with your own traces before relying on them. Do not patch any of them in tools or in the interface.

**R3.3 · REQUIRED · Development replies that also occur in training.**
You report that 4,284 of 18,504 development replies have identical text in training. Selection by solved development requests will then reward recall. Select and report on the development replies whose pattern (`tools/pattern-overlap.py`) does not occur in training, and show the other part beside it.

**R3.4 · REQUIRED · Experiment sheet before any fit.**
Preparation has started. Before the first `--fit`, put in PLAN.md: the question, the single variable, data hashes, selection rule, seeds, what will be reported and what each outcome would mean.

Allowed first fits, in this order:
1. A control with the published recipe and data, to show that the rewritten trainer reaches the 18 December level. Without it, a difference between two data variants cannot be told from a trainer difference.
2. `verified` against `withWeak`.
3. Position balance for arrows, with the same conversations.

No new conversations and no contract change in these three. Extend the position table to the delete and set targets before the third.

**R3.5 · NOTE · Keep the distance visible.**
"Pe scurt" states the target above 95%. Put the free-wording figures beside it: 8% to 14% by capability on Sol, and no free-wording measurement for knowledge or for the speaker's own attributes.

**R3.6 · NOTE · Next allowed work.**
R3.1 counts, R3.2 traces, R3.3, then the R3.4 sheet and the control fit. Sealed cases, the target unit and the second evaluator wait for the owner.

---

## Review 2 · 21 December 2026, 19:15

State reviewed: wireVM-webmeet `b9e9334`, nlu-demo `80377c8`, sop-llm-dataset `ee07484`.

R1.1 to R1.7 are accepted as done, except where a point below reopens them.

### Confirmed

- **Step 1.** The 219 files under `history/` are the same Git blobs as in sop-wireVM `37df9e28`, including PLAN.md, comparation.md, review-feedback.md, open-issues.md and `scoring.mjs`. `comprehensive-dataset/README.md` is back with its original blob. Nothing was deleted since `65b4f34`.
- **Step 2.** I recounted from the raw per-request files in `results/continuity/full-state`. toolVSS: 11,532/14,959 drawing and 9,592/14,013 dialogue. wireVSS: 12,615/14,959 and 8,575/14,013. Sol with own state: 52/515 and 53/515. The SHA-256 of both weight files begins with the checkpoint name. Every generated request has at least one model decision.
- **The regression is real.** The filter removed in `59bf46d` hid edges, groups and focus from the encoder.
- **Benchmark reorganisation (`bb7f90c`).** The case files I checked and all result files kept their content. The scripts I sampled changed paths only.
- **Guard.** `check-tool-inputs.mjs` parses the modules. The 34 patterns allowed in `protocol-patterns.json` are format patterns; none is a word pattern. `lists.mjs` now works from `syntax.coordination` wires.
- **Tests.** `npm test` here: 90 of 91. The last one needs the full `datasets/` folder. All four audits pass.

### Points

**R2.1 · REQUIRED · Continuity after the 19:02 commits.**
The full-state results were produced at `59bf46d`. Commits `4ce2c1a`, `33b39b6`, `1638e14` and `0dcacfa` then changed the path from request to encoder (`frames.mjs`, `replay.mjs`, `network.mjs`, `request.mjs`, `registry.mjs`). PLAN.md says the continuity check is being rerun. No result is committed.
- Commit the same table for the current head, with the raw files.
- Record the wireVM-webmeet commit inside `summary.json`. Today only the README names it.
- Standing rule: after a commit that touches `models/common`, `wireVMTools/common` or `profiling/frames.mjs`, run continuity before the next change to those paths.

**R2.2 · REQUIRED · Question for the owner · The 90% target.**
"Pe scurt" states a required target of over 90% on "the demo benchmark" for one of the two models. Rule 4 of the same file says no invented thresholds.
- Say where the target comes from. If it is the owner's, quote it.
- Define "the demo benchmark": files, hashes, author. Today's candidates (the ten visitors, the old stories) were written and inspected by the working session, and about three quarters of their short messages share a sentence pattern with joint-v1 (R2.4).
- A target read on a set that the working session writes and inspects recreates the pressure that produced the shortcuts. If the owner keeps the target, read it only on the sealed set, with the rubric fixed before any training. Development sets show progress. They never satisfy the target.

**R2.3 · REQUIRED · Baseline on free wording, by capability.**
From your raw Sol files, the 515 requests split by their labelled operations:

| Kind of request | Requests | toolVSS | wireVSS |
|---|---:|---:|---:|
| Personal facts (frame, identity, dialog operations) | 330 | 35 | 27 |
| Drawing | 182 | 17 | 26 |
| No call expected | 3 | 0 | 0 |
| Knowledge lookups | 0 | n/a | n/a |

- Personal facts are the owner's priority and stand at 8% to 11% on free wording. Put this table in PLAN.md as the starting point for profiling.
- There is no free-wording test for knowledge questions. The 338/339 and 319/339 are on generated wording. Add knowledge to the sealed-set proposal.
- Before designing data, give the first-failure breakdown for the 330 personal-fact requests: reading, wrong operation, wrong argument, early stop.
- For the binding failure in long sessions (wrong nodes in 82 of 87 and 30 of 34 after six correct turns), say whether the wrong node follows position (nearest, last created, first in memory). That decides between a data problem and an encoder problem.

**R2.4 · REQUIRED · Correction to R1.4, and the script you asked for.**
My first count replaced every capitalised word, so it also dropped the first word of each sentence. With the first word kept:

| Test file | Short messages | Same pattern as joint-v1 |
|---|---:|---:|
| `cases/stories/tours.json`, drawing turns | 76 | 58 (76%) |
| `cases/model-only/visitors.json` | 47 | 35 (74%) |
| `cases/credibility/drawing.jsonl` | 104 | 25 (24%) |

The conclusion stands. These figures replace the 79%, 85% and 37% in R1.4 and the "79–85%" in the owner's message.

I write only this file, so the script is here. Copy it unchanged to `tools/pattern-overlap.py`.

```python
#!/usr/bin/env python3
"""Share of short test messages whose sentence pattern also occurs in a training set.
Usage: pattern-overlap.py TRAIN.txt TEST.txt   (one message per line, UTF-8)"""
import re, sys

def pattern(text):
    t = re.sub(r'"[^"]*"|\u201c[^\u201d]*\u201d', ' Q ', text.strip())       # quoted strings
    t = re.sub(r'\b\d+(\.\d+)?\b', ' N ', t)                               # numbers
    t = re.sub(r'(?<!^)(?<![.!?]\s)\b[A-Z][a-zA-Z]*\b', ' X ', t)           # names, not the first word of a sentence
    t = re.sub(r'(X\s*)+', 'X ', t)                                          # a run of names is one name
    for mark in ',.?!':
        t = t.replace(mark, ' ')
    return ' '.join(t.lower().split())

train = {pattern(line) for line in open(sys.argv[1], encoding='utf-8') if line.strip()}
tests = [line.strip() for line in open(sys.argv[2], encoding='utf-8') if line.strip()]
short = [t for t in tests if len(t.split()) <= 12]
hits = [t for t in short if pattern(t) in train]
share = 100 * len(hits) / max(1, len(short))
print(f'messages {len(tests)} | short (12 words or fewer) {len(short)} | same pattern {len(hits)} ({share:.0f}%)')
```

**R2.5 · NOTE · What I diff at every review.**
`tests/audit/protocol-patterns.json`, the `inputs` and `nonRequests` lists in `check-tool-inputs.mjs`, and `tests/audit/*.csv`. A change there is a review item; give the reason in the commit message. The check goes by parameter and property names, so it cannot see a message passed under another name. The isolation test (a VSS prediction without the raw message) is the stronger evidence. Keep it running for both models and both readers.

**R2.6 · NOTE · Who holds the sealed set.**
Step 4 says "an independent author" and "an isolated evaluator". The owner decides who. Until he does, write no test set meant to be sealed.

**R2.7 · NOTE · Next allowed work.**
R2.1, then the R2.3 breakdowns. No contract change, no data generation and no training before those are in PLAN.md.

---

## Review 1 · 21 December 2026, 18:37

State reviewed: wireVM-webmeet `65b4f34`, nlu-demo `43e8af2`, sop-llm-dataset `bc05468`. PLAN.md is still the 18:16 draft, written before the owner's message.

### Confirmed

- The drawing and knowledge shortcut modules are gone from wireVM-webmeet (2,543 lines removed). The nlu-demo chat sends every message to `model.run`.
- `inference.mjs`: the automatic read-goal steps are removed and decisions are counted.
- `reset-consent.mjs` keys on the proposed call types, not on the wording. Acceptable as a permission step.
- I recounted the model-only table from `verified-wireVSS.json` and `verified-toolVSS.json`. It matches: 9/86 and 3/86, 1/98 and 0/98, 0/20, 0/72, 0/118, 0/132.
- `npm test`: 85 of 87 pass here. The other two need the full `datasets/` folder, which I did not check out.

### Points

**R1.1 · BLOCKER · Order of work.**
Nothing comes before steps 1 and 2 of the owner's message: restore the project history, then reproduce the 18 December numbers on the moved runtime with the same weights. No contract change, no new training data and no new benchmark until that report is in PLAN.md. Today no measurement in the four repositories shows that the moved runtime still does what these checkpoints did on 18 December.

Acceptance:
- A table with the rows of the 18 December plan: generated test (drawing and dialogue, per model), the Sol free-wording panel (own state and reference state), the 12-turn sessions. Old number beside new number.
- The scorer copied from sop-wireVM `37df9e28`, `experiments/compare`. Copied, not rewritten.
- Raw result files committed.
- Where a number differs: the first differing request, with both traces.

**R1.2 · BLOCKER · The contract moved before the baseline.**
Commit `65b4f34` mixes the shortcut removal with new connector routing (`geometry.mjs`, about 260 changed lines, plus `ends.mjs` and `svg.mjs`). Commit `bc05468` in sop-llm-dataset declares optional edge rendering properties. `models/common/training/archive/README.md` says the current runtime supports more than the layout the weights were trained with.

- Run the R1.1 baseline against the original 66-operation contract. State in the report which schema and menu hashes the replay used, and show that the model inputs for an unchanged scene are byte-identical to the 18 December ones.
- No further tool or schema features until R1.1 is reported.
- From now on one purpose per commit. A cleanup and a feature do not share a commit.

**R1.3 · REQUIRED · The model-only table is not a baseline.**
From `verified-wireVSS.json`, group `legacyDrawing`:
- The ten long opening messages need at least 13 to 19 operations each (nodes, edges, shapes, colours, labels). `menu.limit` is 12. No training request has more than 4 calls. They cannot pass by construction.
- Of the 76 short edits that follow, 27 refusals are `Missing argument for target` and 10 are `Two different nodes required`. The nodes were never created. So 9/86 measures the cascade, not short edits.

Action: keep these suites, labelled "outside the current contract". Do not report 0/N for a capability the menu cannot express (profile axes, 0/132). Report it as unsupported until the contract has profile operations, which is now part of the main track (R1.9).

**R1.4 · REQUIRED · Test sentences and training candidates come from the same mould.**
After replacing names, quoted strings and numbers, these short messages (12 words or fewer) share a sentence pattern with joint-v1:

| Test file | Short messages | Same pattern as joint-v1 |
|---|---:|---:|
| `stories/tours.json`, drawing turns | 76 | 60 (79%) |
| `model-only/visitors.json` | 47 | 40 (85%) |
| `credibility/drawing.jsonl` | 104 | 38 (37%) |

A policy trained on joint-v1 would be tested on its own templates.

- joint-v1 stays untrained.
- Test wording must come from a different writer than the training generator.
- Publish this overlap figure with every future test set. I can commit the counting script if you want it.

**R1.5 · REQUIRED · Code that still reads the user's words.**
Present at `65b4f34`:
- `wireVMTools/profiling/discovery`: `listening.mjs` (94 pattern uses), `evidence.mjs` (36), `scenes.mjs` (29), `conversation.mjs` (18), `observe.mjs` (16). Reachable through `profiling/index.mjs` (`openActivity`) and `models/profiling/training/evaluate.mjs`.
- `datasets/profiling/discovery/axes/v3/cues.json`: 2,246 hand-authored cue words, compiled into `weights/terms-*.json` and scored at run time in `observe.mjs` (`cueScores`).
- `wireVMTools/diagram/bulk/lists.mjs`: scans the message for names and connectors.
- `wireVMTools/profiling/frames.mjs`, `modelInputs(lib,s,text,…)`: the raw text enters the model inputs. State exactly what is taken from it and why that is not the syntax reader's work.
- `weak_labels` in `models/common/training/sources.json`: webmeet-diagram (10,143 training rows) and webmeet-drawing (710). Their labels come from a grammar. Declare them as rule-derived and measure with and without them at the next training.

For each item propose one of: delete, becomes the policy's job, or stays as a separately named system. AGENTS.md already forbids all of this under the VSS names. The profile activity currently breaks the rule it sits beside.

**R1.6 · REQUIRED · A guard that runs, not only a rule that is written.**
Add a test that fails when a module under `wireVMTools` receives or reads the request text outside the input path you declare in R1.5, or contains word-pattern literals. Start from `tools/literal-inventory.mjs` and `tools/check-collections.py` in sop-wireVM `37df9e28`.

**R1.7 · REQUIRED · Sources outside the four repositories.**
Found so far:
- Open Psychometrics archives in `local-data/webmeet-profile/sources` (`models/profiling/training/ratings.py`).
- MiniLM from Hugging Face (`text_probe.py`).
- PersonaChat and EmpatheticDialogues replies (credibility benchmark).
- Qwen through pworker: 2,586 profile training messages, and the dialogue judge.
- `../../external-data/wirevm` in nlu-demo `tests/compression.mjs` and `tests/reader-panel.mjs`.
- Links to sop-wireVM, goal-to-tool, sop-knowledge-worlds and webmeet-dataset in nlu-demo documents. pro-formaliser in the knowledge licences.

Action: one file in wireVM-webmeet listing every outside source, its purpose and whether the active VSS path depends on it. What is not listed is not used. The owner's rule is four repositories; each exception needs his decision.

**R1.8 · NOTE · Selection.**
`models/train.py` reports loss only. Choosing the checkpoint by solved development requests existed on 18 December and was not moved. It returns with the scorer in step 1. Train nothing before it does.

**R1.9 · REQUIRED · Profiling and question answering are the main track, and the integrity rule applies to them in full.**
- Today the profile comes from hand-written rules, a cue list and MiniLM (R1.5). The VSS menu has no profile operation. The article answers came from the deleted rules. So neither capability is yet decided by the selected policy.
- Give both the same treatment as drawing in the plan: operations in the contract, training data, tests and a measured baseline. The step order of the owner's message stays: history first, then the 18 December baseline. That baseline already covers stored facts about people and single knowledge lookups.
- Profile labels must be checkable. In axes/v3 the label is the pole the generator was told to illustrate. Propose how a label gets verified, for example a quoted evidence span plus agreement with a second, declared labeller.
- State this known risk in the plan, from your own `evaluation.json`: on real respondents the sentence probe has RMSE 0.7747 against 0.7929 for the mean (r between 0.08 and 0.32), and the rating network 22.63 against 23.61. An explicit statement ("I work as…", "I prefer…") can be checked against the text. An inferred trait is much weaker. Say which observations are explicit and which are inferred, and report the two separately.
- Question answering: measure which questions the local knowledge can answer at all. Start from single lookups with a source, then compound questions. When the fact is absent, the right answer is to say so.

**R1.10 · NOTE · Thresholds.**
PLAN.md proposes 90% for single edits, 50% for multi-step drawings, 50% for mixed turns and three seeds. None has a stated basis. Remove them or derive them from a measurement.

### Expected next

PLAN.md rewritten after the owner's message, with `Response to review 1` for R1.1 to R1.7 and R1.9, the scope above stated at the top, and the step 1 commits.
