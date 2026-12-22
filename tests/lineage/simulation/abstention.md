# Learn when to leave a dimension unscored

Source is the 16 training visitors already replayed in the interleaved comparison. Reuse the same actual questions, scores, command interruptions and resulting tool states. Both policies start at their interleaved checkpoint. Perform one further pass with a fresh optimizer in each arm and the next deterministic batch order. Use pworker on CPU with float32 for both arms, in the same order. Keep controls and results even if the extra pass hurts.

* **control16** continues the original objective with its partial annotations, excluding dimensions already scored from the unknown next operation.
* **abstain16** learns from explicit agreement between two readers on an unassigned dimension. In the 158 complete replies with no observation, the correct program is close, ask, STOP. Give the decision to ask immediately as much aggregate weight as the first observations after close on these same tables. Keep the sum of coefficients on those two groups unchanged. Fully confirmed observations on other dimensions stay supervised even when nothing is known about the requested dimension.
* On incomplete boundaries in this arm, the probability mass available to alternative observations excludes a requested dimension verified empty, even if it has not previously been scored. This affects training loss only. The inference network is unchanged and can still choose any operation and argument.
* Neither a disagreement nor a failed reading constitutes evidence for abstaining. All rehearsal and original consensus examples stay unchanged. The assignment is made by joining answer hashes to the existing training evidence ledger. At runtime only the selected policy chooses whether to record any observation, with no confidence threshold.

Use the new agreement diagnostic separately from the original development metrics. Include all original examples and report blocked or missing estimates, changes to other dimensions and continuity. The assignment of a requested axis alone does not prove that other axes cannot be supported. This is a training intervention with two related changes. It cannot attribute an effect to either in isolation.

Run `python -Bu tools/simulation/abstain.py wireVSS` and `python -Bu tools/simulation/abstain.py toolVSS` from wireVM-webmeet. Use `--audit` for an offline label check before fitting.
