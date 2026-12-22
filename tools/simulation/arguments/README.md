# Conditioning an argument on the preceding pointer

Offline development experiment. For each model compare the existing consensus-v1 target archive with a fresh fit called previous. They use the same source archive, labels, sampling, seed 731, 4,035 historical turns, 510 profile training turns, five passes and summed target probability at incomplete boundaries. The independent decoder serves as the control. No selection on a development score.

For every operation and every module, the first argument uses the existing role. For the next argument, add a single learned linear projection of the preceding selected key to its role. The projection has no bias, is shared across operations and starts at zero. This adds 36,864 parameters. The training pass supplies the previous validated pointer within the call. Inference uses the previous prediction in that same call. It has no access to reference pointers, expected effects, labels or raw messages. Errors can propagate between arguments.

For the two profile score operations the declared parameter order begins with the axis, then the score. For drawing an arrow it begins with the tail and the head. No particular argument or tool has a custom computation. The existing action menu and all typed domains are unchanged.

Submit through pworker. The small check verifies initial equivalence, gradients and the one-place shift. Use a fresh output directory.

```sh
python -B tools/simulation/arguments/check.py
python -Bu tools/simulation/mixed.py runs/arguments-v1 wireVSS previous copied
python -Bu tools/simulation/mixed.py runs/arguments-v1 toolVSS previous sum
```

Use the same visible visitor, paired question, length, continuity and interruption diagnostics. Report direction on all scheduled replies and on the subset that both arms score, final state, follow-ups and extra scores separately. The extra projection may help simply by adding parameters. A teacher pointer is easier than a previous prediction. Compare deployed JavaScript outputs after quantization. This experiment is outside the public demo.
