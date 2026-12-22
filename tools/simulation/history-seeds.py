"""Matched restarts. Load the corpus once per arm, never select a checkpoint."""
from pathlib import Path
import json
import sys
import torch
from mixed import fit, load, ROOT

SEEDS = range(732, 736)


def read(folder, mode, arm, suffix):
    name = f"{mode}-{arm}-{suffix}.json"
    return json.loads((folder/name).read_text())["params"]


def run(dest, mode):
    assert mode in ("wireVSS", "toolVSS")
    context = "copied" if mode == "wireVSS" else "sum"
    base = ROOT/"models"/mode/"weights/candidates/history-v1"
    torch.set_num_threads(2)
    for arm in ("uniform", "distinct"):
        params = read(base, mode, arm, context)
        corpus = load(mode, arm)
        for seed in SEEDS:
            folder = dest/str(seed)
            folder.mkdir(parents=True, exist_ok=True)
            fit(mode, arm, context, folder, corpus, initialization=seed)
            current = read(folder, mode, arm, context)
            assert current.pop("initialization") == seed
            init = current.pop("init")
            assert current == {k: v for k, v in params.items() if k != "init"}
            if arm == "distinct":
                assert read(folder, mode, "uniform", context)["init"] == init
        del corpus
    hashes = [read(dest/str(seed), mode, "uniform", context)["init"] for seed in SEEDS]
    assert len(set([read(base, mode, "uniform", context)["init"], *hashes])) == 5
    print(mode, "All restarts have matched, distinct initial states")


if __name__ == "__main__":
    run(Path(sys.argv[1]), sys.argv[2])
