# Paired historical sessions with and without a pending profile question

The bank assignment is the archived question-order.json. It uses the same fixed session ordering as the [lexical rehearsal](../../lexical-v1/rehearsal.json). Shuffle the sequence of 2,048 indices modulo 54 with NumPy default_rng(731). No text or labels enter assignment. Copy this order beside rehearsal.json and rehearsal.jsonl.

In wireVM-webmeet, run `node tools/simulation/audit-detour.mjs runs/lexical-v1 MODE NEW_REPORT.json` for each runtime. The VM replays both contexts, including the setup steps. It checks usable arguments, stops, equal editor snapshots and replies, the unchanged open profile question and the accumulated actual input history. Both preflight files measure target execution only. No policy chose an operation.

In the repeated condition the policy sees each of these controls twice in its ordinary state. In pending the second presentation uses the open question and dialogue history. The two conditions preserve both the schedule and number of optimizer updates as well as the consensus interview trajectories. Fit via pworker with `python -Bu tools/simulation/mixed.py runs/paired-v1 MODE CONDITION CONTEXT`. Use copied for wireVSS and sum for toolVSS.
