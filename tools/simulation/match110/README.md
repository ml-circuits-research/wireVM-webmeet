# Learned graph links between requests and drawings

The control for this architecture experiment is wireVSS pairs96. The compiler
links equal value hashes in the current drawing view, SOP syntax and literal
addresses. Messages in both directions use learned vectors initialized at zero.
The policy can learn whether a label, an existing colour or a shape is relevant.

The graph construction has no access to the message string, intended tool,
target or future observation. It creates no new address and never drops a
candidate. It uses only the first decision's snapshot. The same links apply at
every subsequent step of that request. A missing role cannot receive a learned
contribution. Codes above the ordinary role range separate these messages.

## Reproduction

Run through pworker in wireVM-webmeet with the paired training environment.
Use a fresh registry directory. Keep previous results and exclude evaluation inputs.

```sh
export PYTHONPATH=tools/simulation
P="$HOME/nlp-venv/bin/python"
D=tools/simulation/match110
"$P" -B "$D/registry.py" pairs96 runs/match110/pairs96
cp -n runs/match110/pairs96/registry.json tests/lineage/simulation/match110/packs.json
"$P" -B "$D/schedule.py" match110
"$P" -B tools/simulation/contrasts74/coverage.py match110
"$P" -B "$D/probe.py" tests/lineage/simulation/match110/probe.json
```

The registry counts supervised lookup labels with an exact link. The probe
checks JavaScript parity and initial logits and gradients on a training batch.
Neither measures accuracy. A study with repaired histories must rebuild its own
registry and use its matched unmodified schedule and archive.
