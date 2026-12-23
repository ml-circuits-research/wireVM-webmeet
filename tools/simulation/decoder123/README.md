# Conditional argument decoding for one selected operation

This offline diagnostic asks whether the greedy argument tuple has lower
model probability than another legal tuple for the **same** selected operation.
The learned operation and intent heads run exactly once. STOP stays STOP.
The editor only receives the emitted tuple. There is no second execution,
scene inspection, language rule, grading signal or new model.

## Objective and search

For a fixed policy state and operation, the log probability of a tuple is
the sum of its conditional slot log probabilities. Each slot uses the original
causal prefix, legal pointer domain, intent restrictions, learned features,
projection, gains and literal prior. Logits are normalized separately at each
prefix. The operation probability is common to all tuples and cancels.

The original raw-score argmax at every slot gives the initial complete
candidate. Every remaining conditional log probability is at most zero, so
the sum for a partial tuple bounds all its completions from above. Visit
legal siblings in descending probability order. If the prefix cannot strictly
improve on the incumbent, all lower-ranked siblings can be skipped as well.
The final slot needs just its argmax. A winner must strictly improve the
score. A tie with greedy always keeps greedy. No width, cutoff or search
budget is used. Exactness is relative to the numerical logits and JavaScript
floating-point log probabilities. Time can grow exponentially with arity
and broad, nearly uniform domains.

An independent head, zero slots and a single argument use only the control
path. An empty domain emits the original incomplete attempt and raises the
same missing-argument error. Pointer type checks belong to the policy.
Semantic failures still belong to the real executor. For instance, a repeated
arrow endpoint remains a candidate if the declared domain allows it.

## Isolated use

From the original checkout, prepare two clean disposable copies. Install
before importing the network. Send all model executions through pworker.

```sh
node --test tools/simulation/decoder123/*.test.mjs
node tools/simulation/decoder123/install.mjs "$AUDIT_COPY/wireVM-webmeet" audit
node tools/simulation/decoder123/install.mjs "$JOINT_COPY/wireVM-webmeet" joint
```

Each installation prints a JSON receipt with the mode and SHA-256 hashes.
Archive it alongside the exact model, panel and worker receipts. The installer
refuses the working checkout and locks the original network source. It places
the portable runtime in the isolated copy and replaces that copy's network by
rename. No public flag, extra dependency or change in the shared runtime is
needed.

| Code | SHA-256 |
| --- | --- |
| Original network | `96d7cbf59f23eacc80f0cd76a59061ffc93de8057ee8b67b4de7b46a61056fa3` |
| Audit network | `9a9d9daa0fecc0fc3b43931d2ad642a4dbcfcc98af8c8f84f2e70f72ed8b597e` |
| Joint network | `5fb5fd38963db02057435c5871667858276a05ed010109319049fef178e3ea98` |
| Portable decoder | `f550d6fbe87bbb7d59b2bf5a94290d371861cb73df7d25cfabb05877d38dc9f6` |
| Snapshot installer | `cce0f83817f7d09035da9cc5cc5575b485d01d933831a01265d2e73ac2477bf9` |

Import the observer from the **same snapshot** as the evaluated network.
Keep requests sequential within each worker. The observer subscribes only to
the local JavaScript module instance. Concurrent requests need separate
workers to attribute events correctly.

```js
import {subscribe} from './tools/simulation/decoder123/runtime.mjs'

async function measureOne(run) {
  const events = []
  const unsubscribe = subscribe(event => events.push(event))
  try {
    const result = await run()
    return {result, events}
  } finally {
    unsubscribe()
  }
}
```

Each event is a frozen copy. `op` is a numeric index in the original menu.
`status` is `complete`, `missing` or `stop`. `greedy`, `joint` and `emitted`
hold numeric addresses and conditional `logP`. On missing arguments the
partial prefix is retained and `logP` and `gain` are null. `changed` always
means a strictly better tuple exists, including in the audit arm. `gain`
is the joint log probability minus the greedy log probability. The event
also reports arity, dependency, legal domain sizes, number of slot
evaluations, total legal scores computed, terminal distributions evaluated,
prefixes pruned and elapsed decoder milliseconds. Observer delivery time and
the editor are excluded. Original call score traces describe the emitted
path, including the conditional scores at its later slots. Prior-history
channels record the emitted addresses exactly once.

## Interpretation

Use `audit` to measure how often `changed` is true among complete calls
on the unchanged greedy trajectory. Report counts per operation, including
arrows separately, with errors, missing domains and STOP decisions outside
that denominator. Verify exact greedy call and score parity against the
unmodified control. Use `joint` to measure completed requests, directed
edges, extra or destructive edits and latency on the same inputs. Earlier
changes can alter later policy decisions. Compare per-request outcomes and account for discrepancies in the
length and order of the two trajectories.

The synthetic suite exercises the source splice with numeric fixtures and
checks 200 small conditional distributions against exhaustive enumeration.
These are algorithm checks. Higher likelihood does not guarantee better
board edits, and no synthetic score estimates real drawing quality.
