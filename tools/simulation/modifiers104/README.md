# Matched drawing policy diagnostics

Three independent fits use the 223,984 actual rows, all references and the full mixed menu of pairs96, starting at the same order74 archive. The visible evaluation cases stay unchanged. These are controlled diagnostic restarts. No proposed policy can become the current release on the strength of a training loss. Each is compared to pairs96 and to the deployed blend86.

| Study | Single intervention | Failure it might address |
| --- | --- | --- |
| roles103 | Append independently learnable copies of the shared edge vectors for 117 roles seen in training | Two numbered roles may have the same representation |
| lexical104 | Unfreeze the inherited hashed term vectors and lexical projection | The training vocabulary may not adapt to free descriptions |
| suffix105 | A zero-initialized auxiliary projection predicts the relative frequencies of the remaining operations including STOP | The network may represent the next edit but forget later work |

The auxiliary projection sees the ordinary causal policy state only. The remaining operations supply training targets. For each current decision, the distribution counts repeated operations with multiplicity and omits masked labels. Both objectives share the original per-row weights. The projection has a separate gradient norm clip, receives no supervision from another example, and is absent from the inference archive. No operation or STOP is forced at inference.

Run the following in a pworker CPU job before each fit. Use the ordinary order74 training worker afterwards. Every pass checks the original ordered minibatch digest. The schedule builder uses the original trace hashes, rechecks every physical action and validates a fresh inventory against the frozen table.

```sh
python -B tools/simulation/modifiers104/schedules.py freeze "$stage"
python -B tools/simulation/contrasts74/coverage.py "$stage"
python -B tools/simulation/modifiers104/schedules.py validate "$stage"
```

What could flatter the result? These interventions and reports respond to observed development failures. The three comparisons share a seed and one parent. An apparent gain can reflect which naming conventions or command lengths the visible cases happen to use. Report paired recoveries and losses, unrequested effects, and the independent review separately.
