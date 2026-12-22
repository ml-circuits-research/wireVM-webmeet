"""Repeat the full control16 continuation with read-only split world attention."""
from continue_fit import train


def unchanged(menu, gold, mask, weights, ids, prior, ledger):
    return weights,prior,None


if __name__=="__main__":
    train("wireVSS",None,unchanged,continuation=("split-control","control16"),split=True)
