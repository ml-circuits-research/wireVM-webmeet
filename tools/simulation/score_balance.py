"""Training coefficients for the registered score emphasis comparison."""
import numpy as np


def score_masks(calls, asked, menu, gold):
    """Align the executor's gold argument roles to packed pointer targets."""
    assert len(asked) == len(calls) == 510
    all_slots = np.zeros_like(gold[:, 3:], dtype=bool)
    primary = np.zeros_like(all_slots)
    i = 0
    for turn, row in enumerate(calls):
        for call in row:
            op = gold[i, 2]
            assert turn == gold[i, 0] and menu["ops"][op] == call["type"]
            args = call["args"]
            if "score" in args:
                slot = menu["slots"][op].index("score")
                assert gold[i, slot + 3] != -1
                all_slots[i, slot] = True
                primary[i, slot] = args["axis"] == asked[turn]
            i += 1
        assert turn == gold[i, 0] and (gold[i, 3:] == -1).all()
        i += 1  # STOP
    assert i == 2855 and gold[i, 0] == len(calls)
    assert all_slots.sum() == 1325 and primary.sum() == 402
    return all_slots, primary


def coefficients(arm, gold, weights, masks, turns):
    """Average the original interview objective with the score-only one."""
    assert arm in ("allscore", "askedscore")
    interview = gold[:, 0] < turns
    slots = gold[:, 3:] != -1
    counts = 1 + slots.sum(axis=1)
    mass = (weights[interview] * counts[interview]).sum()
    all_slots, primary = masks
    assert not np.any(primary & ~all_slots)
    assert not np.any(all_slots & (~slots | ~interview[:, None]))
    extra = all_slots * weights[:, None] if arm == "allscore" else primary
    bonus = (extra * (mass / (2 * extra.sum()))).astype(np.float32)
    common = weights.copy()
    common[interview] *= .5
    restored = (common[interview] * counts[interview]).sum() + bonus.sum(dtype=float)
    np.testing.assert_allclose(mass, restored, rtol=1e-6)
    info = dict(objective=arm, interviewMass=float(mass), extraMass=float(bonus.sum(dtype=float)),
                extraLabels=int(np.count_nonzero(bonus)), replay="target")
    return common, bonus, info
