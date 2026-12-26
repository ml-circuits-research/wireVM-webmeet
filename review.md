# Current review · 26 December 2026, 21:26

The three-hour reviews are paused by the owner (26 Dec, 18:46). He asked for this one at 21:25: write the instructions for an experiment, and he runs it on the DGX Spark. The review of 17:52 is commit `9a4c2f62`; `check-later.md` is unchanged.

## 1. The experiment the owner asked for

**His idea, from the start:** syntax as a VSA vector → the model predicts a VSA vector of the call (a dirty one) → the vector is cleaned up by similarity against fixed codes, following the tool schema.

**What the models do today.** wireVSS and toolVSS use VSA only at the input. The output is a classifier over the 75 tools, plus a pointer (a learned query against learned keys) for each argument. They differ only in the middle:
- toolVSS: a running sum of the inputs and an MLP;
- wireVSS: 5 transformer blocks.

So the comparison so far was "sum against transformer", never "VSA output against classifier".

### What to build

Everything below exists already in `models/common/training/policy.py`, `batches.py` and the trainer of v38. Only the output head is new.

1. **Fixed codes.** Every candidate argument already has a fixed bipolar code: the 1024-channel bundle of its cell (`vectors`, before `embed`). This holds for the 239 constants and for every wire.
   - Tools get atoms of their own, one per op (for example `atomBytes` of a seed per op name, from `encoder.mjs`).
   - Slots get one atom per slot name (`address`, `subject`, `source`, `choice`…), shared by all tools that have that slot. This way the schema is shared knowledge, not 75 separate heads.
   - Add one more atom, `TOOL`.
2. **The target of a decision**, all vectors of 1024 bipolar entries, ⊙ the elementwise product, and code(cell) the sign of the cell's bundle:

   T = TOOL ⊙ op + Σₖ slot(k) ⊙ code(argument k)

3. **The head:** ĉ = Linear(192 → 1024)(state), the same `state` the classifier reads today.
   - Loss: 1 − cos(ĉ, T). Nothing else in the main arm.
   - If that loss alone does not separate the candidates, a second arm can add a contrastive term per slot. Report it as a separate arm, not instead of the first.
4. **Clean-up after the schema, at inference only.**
   - Tool: op\* = argmax over ops of cos(ĉ ⊙ TOOL, op).
   - Arguments: only for the slots in the schema of op\*. For slot k, u = ĉ ⊙ slot(k), and the argument is the cell with the highest cos(u, code(cell)).
   - Candidate cells are only those the current head allows: the same `domain[op*]`, `types` and `available` masks of `policy.py`.
   - By construction every decoded call is valid.
   - Optional second round: subtract what was decoded and decode the rest again.
5. **Not understanding.** Keep the similarity of op\* and the margin to the second best for every decision. Do not fix a threshold. Report how right and wrong decisions are spread over the margin, and what share is right if the lowest 5, 10 or 20% are refused.

### The arms

All arms use the same rows, the same held-out rows, the same seed and the same number of passes. The word table is the same in all of them (see section 2).

| | classifier + pointer (today) | VSA vector + clean-up (new) |
| --- | --- | --- |
| sum + MLP (toolVSS middle) | arm 1 | arm 2 |
| 5 blocks (wireVSS middle) | arm 3 | arm 4 |

- Arm 2 tells whether the idea works on its own.
- Arms 3 and 4 tell what the output brings when the middle is the same.
- On the Spark each arm should take minutes. Start with the 77,000 rows of your planned trial, then the full data.

### What to report, per arm, on the held-out rows

- tool right;
- all arguments right;
- whole call right;
- whole reply right;
- invalid calls (expected 0 for arms 2 and 4);
- the margin table of point 5;
- candidate cells with identical codes, counted (a tie the clean-up cannot break).

Then the usual step grading through the VM for the best new arm. If one of them is worth it, export it with the decoder in the page runtime, so the review can run it on the hidden sets.

### One thing to expect

Today the pointer compares the query with keys made from the wires' states after the middle (contextual). The clean-up compares with the raw codes of the cells (not contextual).
- If two cells look alike before reading (two similar nodes, "the second one"), the clean-up can confuse them where the pointer does not.
- That is the trade the experiment measures.
- If it bites, a third column can clean up against codes plus a learned contextual term. Keep it apart from the pure arm.

## 2. The word table: fixed, random, and used

You wrote today that the table `words` (16,384 × 80) has been fixed since 21 December, holds random numbers and "only adds noise", the fingerprint weighing about ten times more. The review checked it on the page archive `e891027d`.

- **Fixed: right.** `words` and `lexical` are byte-identical in all 13 archives the review has (24 Dec 09:44 to 26 Dec 14:20). The manifests carry `arm: frozen`, which goes back to the two-arm trial of 21 Dec 23:09 (`cf5ec4e1`).
- **Random: right.** The entries are Gaussian; the singular values are as flat as those of a fresh random table (largest/smallest 1.17 against 1.14). `lexical` is not at its initial values; it was learned before being fixed.
- **"Only noise": wrong.** The review ran the same archive with the table replaced:

| on the hidden change sets (426 asked steps, 264 drawings) | done | unasked | exact drawings |
| --- | --- | --- | --- |
| table as published | 75% | 47 | 177 |
| other random numbers, same size | 53% | 99 | 113 |
| no table (all zeros) | 69% | 67 | 157 |

  - Over all nine hidden sets, other random numbers leave 335 of 902 replies identical; no table leaves 541.
  - The unchanged archive, run again, gives 144 of 144 identical, so every difference comes from the table.
  - Fixed random numbers are a code too, and the rest of the model learned to read this one, as it reads the fingerprint (also fixed random codes).
- **What is true:** the table is not learned, so "delete" and "remove" are no closer than any two words. And it is crowded (your count: about 63 combinations per row; not checked by the review).

For point 5 of the plan: replacing the table is not free for the current model. Compare against a retrain with the same table, not against the published archive.

## Request

None.
