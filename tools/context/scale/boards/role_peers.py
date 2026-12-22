"""Extend the existing training draws with other admissible arguments in the same call."""
import torch
from role_probe import ROOT, pairs, fit


if __name__=="__main__":
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    dest = ROOT/"runs/role-peers-v1"
    dest.mkdir(exist_ok=False)
    examples = list(pairs(True,dest))
    print("all comparisons",len(examples),flush=True)
    for arm in ("peers","linked"):
        fit(examples,arm,dest)
