# Paired continuation with verified drawing requests

[Protocol](../../../tests/lineage/simulation/web31/README.md) · [Training inputs](../fit31/README.md) · [Public development traces](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/web31)

The shipped research archives are compressed differences under each mode's weights/candidates/web31. The parents are the exchanges-v1 archives. The following command reconstructs each manifest and weight buffer in memory and verifies the exact ZIP hash without any inference. Use `--rebuild` instead to write the verified ZIP files under runs/web31.

```sh
python3 -B tools/simulation/web31/archive.py --check
```

For an independent fit, prepare the original exchanges-v1 inputs and the three fit31 packs first. Submit the following from the workspace root via pworker using the training environment and a fresh runs/web31. The example is one of eighteen matched training jobs. Replace the mode, condition and seed for the remaining runs. Each job trains both continuations. The check panel confirms four browser sessions before scoring. Use the matching web31 evaluation script from nlu-demo for the diagram panel and for the previous panel on input1 only.

```sh
bash wireVM-webmeet/tools/simulation/web31/run.sh wireVSS input1 731
bash nlu-demo/benchmarks/webmeet/scripts/context/web31/run.sh wireVSS input1 731 diagram
bash nlu-demo/benchmarks/webmeet/scripts/context/web31/run.sh wireVSS input1 731 previous
```

All inputs and outputs are development evidence. No study choice changes the public release. Packaged differences reconstruct the original candidates without relying on numerical reproducibility of another hardware environment.
