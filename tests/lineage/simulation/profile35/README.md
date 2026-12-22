# Learned operation weights for the current world

The [protocol](protocol.md) was registered at cce2fe5. The six new policies and two compatibility replays ran through pworker. The [job ledger](jobs.json) retains the commands and logs. The public demo weights are unchanged.

## What the extra input does

Every operation, including STOP, gets a learned contribution from every distinct class of wire in the current world. The operation logit is the ordinary shared operation layer plus the sum of the corresponding matrix rows. Presence is binary. A second wire of the same class has no further effect. No operation is forced or excluded.

The [numeric helper](../../../../models/common/world-operations.mjs) reads only class IDs in the original state segment after the public constants. The [network](../../../../models/common/network.mjs) computes the contribution at the first decision and keeps it for that turn's later decisions. The reading and tool events keep their ordinary path. They cannot add entries to this projection. A new turn supplies a new world. Older archives omit both the extra tensor and the feature declaration. Supplying either alone fails.

## Matched training

The [fit](../../../../tools/simulation/profile35/fit35.py) uses the same 1,605 training turns, 289 blank copies, six fit31 parents, three orders, retention loss and one-sided supervision as the [partial arm](../profile34/) of profile34. The added matrix starts at zero and trains jointly with the operation matrix and bias. All other weights are inherited. A label on a real reply can teach how to close a question. An unmatched blank copy only discourages a closure. It carries no information about the best alternative.

The encoded world is reconstructed from the fixed source-position features of the training archive. There are four possible source IDs and the code verifies they do not collide. The [capture script](../../../../tools/simulation/profile35/capture.mjs) independently extracts class IDs from the physical world boundary before the first operation for each of 345 profile31 inputs. All 345 matched for each architecture. The training ledgers [toolVSS](toolVSS-classes.json) and [wireVSS](wireVSS-classes.json) give identical class counts and digests. The paired 289 live inputs differ from their blank counterparts. Only six class IDs occur in any world of the replay. One ID occurs only on the 289 actual question turns. A model can learn that distinction without learning the meaning of a reply.

## Candidate files

* The [operation deltas](delta/) replace the ordinary operation matrix and bias. The [world tensors](world/) are separate binary matrices with 47 rows and 72 columns. There are 71 callable operations plus STOP. Each file contains 47 little-endian float32 scales, then 47 rows of signed 8-bit weights. Dequantize by multiplying each entry by its row scale. Candidate JSONs contain all component hashes, the ordered class and operation hash, training stats, and the recovered model digest.
* The [assembler](../../../../tools/simulation/profile35/matrix.py) starts from the verified fit31 byte stream and writes only the operation deltas and new projection. It carries the new manifest contract and the training provenance. The extra tensor could be reused with another model only after checking matching class and operation order. The effects of doing so have not been verified by this study.
* The two old-archive replays use order 731 of each architecture. All 168 profile records, including 144 blank counterparts, and all 515 control records per model matched the original profile34 results field for field after excluding the runner's own file hash. The profile35 benchmark in nlu-demo records both runner hashes separately.

## Verification

After following [profile33 setup](../profile33/) for the six parent archives, run these checks from the workspace root. They reconstruct archives, exercise numeric helpers and recount saved predictions. No neural job is started by these checks.

```sh
node --test wireVM-webmeet/tests/lineage/simulation/profile35/operation.test.mjs
python3 -B wireVM-webmeet/tools/simulation/profile35/matrix.py
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile35/compare.py --check
```

For an independent run use fresh output locations in a separate checkout. The compatibility replays also need the archives restored by the [profile34 patch script](../../../../tools/simulation/profile34/patch34.py). Submit neural jobs only through pworker. These job bodies use the training environment for Python.

```sh
python -Bu wireVM-webmeet/tools/simulation/profile35/fit35.py wireVSS
python -Bu wireVM-webmeet/tools/simulation/profile35/fit35.py toolVSS
for mode in toolVSS wireVSS
do
  for seed in 731 732 733
  do
    node nlu-demo/benchmarks/webmeet/scripts/context/profile35/run.mjs "$mode" "$seed" world
  done
  node nlu-demo/benchmarks/webmeet/scripts/context/profile35/run.mjs "$mode" 731 partial
done
```
