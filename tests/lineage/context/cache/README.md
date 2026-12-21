# Causal prefix reuse

Job gpu-430c012c3e11 used the [first 16 short and four expanded training boards](../../../../tools/context/cache-check.mjs), repeated with the original computation and with key and value reuse enabled. The test alternates execution order. The 60 paired requests produced identical calls, scores for every eligible pointer, operation logits, errors, replies and final serialized state across 120 decisions. This includes the two rejected transactions.

For each tool step the two graph passes are recomputed on visible wires. Appending an edge can change older activations. The implementation compares the propagated updates channel by channel, and stops reusing keys at the first changed wire. The attention routine also stores key and value blocks consecutively. The measurement covers both optimizations together. Every decision still runs the selected policy. No activation survives a transaction. No words or call labels enter this comparison.

[Per-decision times](decisions.jsonl) are from a loaded Node process under concurrent work, including score tracing. The encoding field starts after the executor built the wire representation. The catalog field includes graph propagation, key preparation and the unchanged prefix check. The layer field also includes per-wire key projections. One large example per archive is a feasibility measurement only. These are training prompts, not browser performance or model quality results.

Only experimental large-world wireVSS exports explicitly set `keyCache` to `exact-prefix`. Older weights keep their existing path by default. The check exercises both settings explicitly.
