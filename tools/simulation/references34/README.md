# When the last request explicitly names its target

R32.3.4 development protocol, 22 December 2026. Declared before fitting these candidates. The public development cases, prior results and the reviewer's aggregate feedback informed the design. No sealed examples enter training or development. All model work uses pworker. Keep the public demo unchanged.

## Matched intervention

Start at the same input4 exchange parents for toolVSS and wireVSS as references32. Train the complete two-step interaction including inspection, the committed reply in context, the follow-up and both stops. Include the original 227 verified matched parents of references32 once in each arm. For each accepted, reachable and nonoverlapping pair in `backward31/subscription/control`, add a second allocation of its two branches.

- **Repeat** uses the original memory pair again. Its final pronoun refers to the object just inspected.
- **Explicit** uses the new pair. The final message names a different object. Both branches lead to the same final board. Each earlier inspection and committed reply is inherited unchanged from the corresponding memory branch.

Match by original parent and inspection target. Require identical initial scenes, earlier exchanges, operation and argument count, identical explicit message across branches, a target distinct from both inspected nodes, and verified equal effects in both explicit branches. A whole control parent failing overlap screening is excluded from both additional allocations. Check against the same 300 visible board requests, paired history requests and detours used in references32. Keep all original memory rows. Report the controls actually accepted, distinct messages and repeat counts. Abort on incompatible recorded evidence. Never use a board or request from the evaluator as a label.

Retain the original training budget per row. For each architecture and seed 731, 732 and 733 use the same declarations, order, rehearsal and frozen tables as references32 full, three epochs with one confirmed exchange rehearsal per new turn. The number of extra training turns, total supervised decisions and argument count match within each comparison. A difference in the length of the actual input remains inherent to the intervention. Refit the original unordered fit31 projection on the unchanged 846 rows as in references33. Use the preselected high-scoring conflicting rival for both comparison arms. Preserve the trainer's companion random tensor and diagnostic trace as training artifacts. No candidate selection or additional feature tuning.

## Measures

Use the unchanged 48 visible reference pairs. The main control measure is both branches correct in the eight prepared invariant pairs. Also show the eight own-history invariant pairs, the original 32 prepared and 24 own-history pairs that require changing targets, and the selection controls. Show the separate 300 fresh-board panel including rename and two edits, plus the post-hoc diagnostic of the first legitimate inspection. Compare explicit minus repeat on the same cases and seeds, reporting paired wins, losses and ties. The 95% paired resampling intervals repeat the references31 protocol. Do not combine the outcomes. The small visible controls can sustain only a diagnostic conclusion.

## Review without training

Run from the workspace root. The verifier checks all recorded input hashes, rehearsal order, rival draws, and each published weight digest. The restore command writes the checked ZIP and its metadata to the local runs folder without overwriting another file. Neither command invokes an inference engine. Both require only the Python standard library.

```sh
python3 -B wireVM-webmeet/tools/simulation/references34/verify.py
python3 -I -S -B wireVM-webmeet/tools/simulation/references34/restore.py wireVSS explicit 731
```

Pass `toolVSS` or `wireVSS`, `repeat` or `explicit`, then seed 731, 732 or 733. Use `--all` in place of those three arguments to reconstruct all twelve registered combinations. For example the wireVSS explicit 731 archive is `runs/references34/explicit/wireVSS-input4-contrast-731.zip`. The same basename identifies the training summary under `tests/lineage/simulation/references34/explicit/`. Its parent is stored under that allocation's `parents/` as the full references32 stage with `study=references34` and the actual allocation in its metadata.

## New training

Keep the frozen outputs in their own checkout. A fresh workspace needs the same exchange rehearsal pack and the unchanged references32 and fit31 input4 packs. Prepare them with the original scripts first. The additional pack verifies that every original training row still has the same numeric prefix. The additional explicit inspection must exactly match its original inspection. The two matched curricula differ only at their additional edit slots. The repeated rows refer to the original memory prefix. No training job opens the benchmark goals.

Submit preparation and then each assignment below as pworker jobs with the training environment configured. Each assignment trains one complete parent policy, runs the fit31 training and parity probes, and evaluates only its designated contrast candidate.

```sh
s=wireVM-webmeet/tools/simulation/references34
bash "$s/run.sh" prepare
for mode in toolVSS wireVSS; do
  for arm in repeat explicit; do
    for seed in 731 732 733; do
      bash "$s/run.sh" "$mode" "$arm" "$seed"
    done
  done
done
python3 -B "$s/verify.py" --archive
```
