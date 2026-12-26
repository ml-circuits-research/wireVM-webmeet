# Current review · 26 December 2026, 23:11

The three-hour reviews stay paused (owner, 26 Dec 18:46). The owner asked for this one, about the trial of a call as one vector (`tools/simulation/vsa-calls`, commits `2838cc21`, `2a099d3e`). Owner, 23:11: "da, trece, pare că e o scăpare prostească, rezolvată greșit." The review of 21:26 is commit `491f2fcc`.

## 1. Why the fixed codes lose: BUNDLE where a BIND is needed

**What the trial does.** In `arms.py`, `Calls.codes`, way `linked`, the code of a wire is:

code = normalize(content + near)

- content is the sign of the cell's own bundle;
- near is the sum of the linked wires' codes, each bound to the kind and direction of its link.

The two halves are joined by a sum, BUNDLE, not by BIND.

**What follows.** A sum keeps the shared part. Two wires that share content, and differ in one link, keep half of their code identical, and more where other links are shared. Example (invented): "the box next to the lamp" and "the box next to the door". `rivals.py` measures 0.73 to 0.89 between the wanted wire and its nearest allowed rival. A written vector that is only slightly off then falls on the rival, as the README says. That is the loss in the table (58 and 60 against 63 and 71), not something proper to fixed codes. The other ways have the same root:
- `placed` adds the place to the content (BUNDLE again);
- `vector` cleans the whole call against whole codes.

**What VSA offers for this.** Either of two fixes:
- **BIND the parts of a code.** Then any part that differs makes the codes nearly unrelated: box ⊙ next ⊙ lamp against box ⊙ next ⊙ door is about 0, not 0.8.
- **Clean up part by part,** the way a resonator does. Each part is snapped to its own small list of atoms, where "lamp" and "door" are unrelated atoms, before the candidates are compared. A difference of one part then counts in full, instead of 1/F of the vector.

## 2. The arms to add

Same 65,172 rows, the same 3,000 held-out requests and the same passes as the table in the README. Each new way runs with the sum middle and with 5 blocks, next to `pick` (today's choice and pointers) with the same middle.

1. **`bound`.** As `linked`, but code = normalize(content ⊙ near). For a wire with no link, near is a fixed atom `alone`.
   - Before any learning: `rivals.py` (expected near 0 for rivals that differ by a link) and `ceiling.py` (twins, calls back whole).
   - Then the learned arm with the choice asked, as in `sharp`.
2. **`factored`.** The policy writes the call vector as now. The clean-up of an argument then goes in four steps:
   - Unbind the slot.
   - For each role the candidates carry, unbind the role and snap the result to the nearest value atom of that role. Those are the (role, value) pairs the pack keeps in `atoms`.
   - For each link kind, unbind it and snap the result to the nearest code among the wires of the request (one level, then optionally two).
   - Rebuild the clean vector from the snapped parts, and choose among the candidates the schema allows.
   - Report it once with the head trained on likeness alone and once with the choice asked.
3. **If neither closes the gap:** `bound` with the choice asked and with `copied`. That tells whether what is left is in the codes or in writing one vector for the call.

**Report,** per arm and middle:
- rival likeness (the spread, not only the range);
- twins;
- held-out requests whole;
- calls whole;
- invalid calls.

## 3. What this changes in the plan

The plan of 22:50 drops wireVSA "as a separate strategy", because one vector with fixed codes loses to learned pointers. That conclusion rests on codes made by BUNDLE. It should wait for the two arms above.

The plan's new work (a toolVSS with a short transformer, `9cac19a2`) is separate and can go on.

## Request

None.
