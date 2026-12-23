# What an extra sentence changes in the model

This is a training diagnostic. The reference archive is wireVSS order74.
The comparison archive is repair112. Use the parent first and keep its
observations before looking at the fit. The same 5,811 distinct training
requests and their 5,811 short readings have the same verified effects,
actions and STOP. Both use the exact labelled prefix on every decision.
These are not free-running board scores, a validation split or a measure
of how reliably a visitor will get a particular drawing.

## Reproduction

Use the environment and training-only artifacts in
[consistency114](../consistency114/README.md). Run the five physical packs in
parallel through pworker. The 120 writer packets have already been assigned
to those five packs. From wireVM-webmeet, with a new output directory, set
STAGE to the requested archive name and PART to an integer from 0 to 4.

```sh
D="runs/evidence114/$STAGE"
P="$HOME/nlp-venv/bin/python"
"$P" -B tools/simulation/evidence114/measure.py a "$STAGE" "$PART" "$D"
```

After all five have finished, use the following offline join.

```sh
"$P" -B tools/simulation/evidence114/merge.py "$D"
```

The join checks all raw trace hashes, original physical training indices,
earlier gold choices, omitted labels and unique slot identities. It reports
every source, not just the cases that were improved. The raw traces contain
no visitor text.

## Reading the columns

Full and bare count exact supervised choices with and without the first
sentence. They share a labelled prefix. The action totals include STOP.
Program totals require every choice to match. Full-only and bare-only count
wins in just one view. ExtraWin means the full reading chose an address
missing from the independent short reading. An address can disappear when
the SOP grouping changes. This alone does not prove that the lookup picked
the wrong object. Another address could resolve to the same drawing object.

Probabilities and masses are sums. NonGoldMass sums the remaining probability
on all alternatives only when the correct short choice won and every legal
short option had a mapped full counterpart. Divide it by bareOK. Clean
columns also require both views to prefer all prior references and actions
at their respective teacher-forced decisions. A short view is never provided
by the visitor interface, editor or policy at runtime.
