"""Balance the two verified operations that follow an observation. No inference changes."""
import argparse
import numpy as np
from abstain import evidence, LEDGER
from continue_fit import train
import json


def balance(menu, gold, mask, weights, ids, prior, ledger):
    # Count each original decision once. An unverified end remains marginalized.
    n = len(ledger["rows"]) + 510
    assert n == 1372
    a = gold[:-1]
    b = gold[1:]
    following = (b[:,0]<n) & (a[:,0]==b[:,0]) & np.isin(a[:,2], ids)
    second = following & np.isin(b[:,2],ids)
    boundary = following & (b[:,2]==menu["ops"].index("tool.profile-ask"))
    assert np.array_equal(second | boundary,following)
    exact = mask[1:].astype(bool)
    assert exact[second].all()
    middle = np.flatnonzero(second)+1
    last = np.flatnonzero(boundary & exact)+1
    partial = np.flatnonzero(boundary & ~exact)+1
    assert (len(middle),len(last),len(partial)) == (1425,705,378)
    original = [float(weights[a].sum(dtype=float)) for a in (middle,last)]
    revised = weights.copy()
    mean = sum(original)/2
    for indices,mass in zip((middle,last),original):
        revised[indices] *= mean/mass
        np.testing.assert_allclose(revised[indices].sum(dtype=float),mean,rtol=1e-6)
    np.testing.assert_allclose(weights.sum(dtype=float),revised.sum(dtype=float),rtol=1e-6)
    np.testing.assert_array_equal(revised[partial],weights[partial])
    assert np.array_equal(np.flatnonzero(revised!=weights),np.sort(np.concatenate([middle,last])))
    details = dict(scope="verified decisions immediately after a profile observation",
                   nextObservation=len(middle),nextQuestion=len(last),unknown=len(partial),
                   originalMass=original,balancedMass=mean)
    return revised, prior, details


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("mode",choices=["wireVSS","toolVSS"])
    args=parser.parse_args()
    ledger=evidence()
    assert json.loads(LEDGER.read_bytes())==ledger
    train(args.mode,ledger,balance,continuation=("finish-v1","finish16"))
