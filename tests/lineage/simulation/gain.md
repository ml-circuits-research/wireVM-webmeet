# Fit the scale of current input by argument role

A diagnostic for review 25. Start from each full refit100 archive. Keep all its parameters frozen. Use the 9,822 original interleaved turns with their original prefixes and 29,871 decisions. No sampling, manual slot selection or changes to the VM. For each allowed, nontrivial pointer choice, keep the original argument logit plus a learned coefficient times the current-value contribution. One coefficient per existing operation and slot index, including all modules, shared across replies. At zero this is the interleaved policy. At one it is refit100. No constraints on the sign. The policy still chooses the operation and arguments on its own at inference.

Fit summed full-domain cross entropy plus half the squared norm of the coefficients. Single-thread CPU L-BFGS with the same settings as the other frozen fits. Omit singleton domains, which would give zero loss. Include an independent numerical check against refit100 on the first full training prefix per group of 100 and verify preservation of all original tensors. Store coefficients and training counts for all roles. Verify the JS scaling separately. Use the original development panels and first-difference audit. This is further training on examples already used to fit the model. Gains may fit accidents of those particular transcripts. There is no independent evaluation here.

    python -Bu tools/simulation/gain.py toolVSS
    python -Bu tools/simulation/gain.py wireVSS
