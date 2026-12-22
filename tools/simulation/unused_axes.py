"""Train a partial-label objective. No constraint is applied to predictions."""
import torch


def prefixes(menu, gold, ids, exact):
    """Earlier observations in this training message only, indexed by decision."""
    for op in ids:
        assert menu["slots"][op][0] == "axis"
    last, used, rows = None, set(), {}
    for j, (turn, _, op, first, *_) in enumerate(gold):
        if turn != last:
            last, used = turn, set()
        if not exact[j] and used:
            rows[j] = tuple(sorted(used))
        if op in ids:
            assert 0 <= first < menu["constants"] and first not in used
            used.add(int(first))
    return rows


def select(prefix, indices):
    rows = [(i, prefix[j]) for i, j in enumerate(indices) if j in prefix]
    return rows or None


def remaining(model, ops, prior, state, keys, available, types):
    """Log mass of first arguments other than a dimension already recorded.

    The first pointer uses no earlier arguments. For each alternative operation
    it is evaluated on exactly the same state as the recorded next operation.
    All possible arguments are included in the normalizer, even repeated ones.
    """
    device = state.device
    rows = torch.tensor([i for i, _ in prior], device=device)
    role = model.role(model.arity*ops)
    query = model.query(torch.cat([state[rows, None].expand(-1, len(ops), -1),
                                   role[None].expand(len(prior), -1, -1)], dim=-1))
    logits = torch.bmm(query, keys[rows].transpose(1, 2)).float()/keys.size(-1)**.5
    legal = model.domain[ops, 0][None].expand(len(rows), -1, -1)
    allowed = legal.gather(2, types[rows, None].expand_as(logits).long()) & available[rows, None]
    used = torch.zeros_like(available[rows])
    for i, (_, seen) in enumerate(prior):
        used[i, list(seen)] = True
    return rows, log_unused(logits, allowed, used)


def log_unused(logits, allowed, used):
    all_scores = logits.masked_fill(~allowed, -torch.inf)
    remaining = all_scores.masked_fill(used[:, None], -torch.inf)
    # Ground-truth clips have fewer observations than the 54 legal dimensions.
    return remaining.logsumexp(-1) - all_scores.logsumexp(-1)
