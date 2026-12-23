"""Auxiliary training target, never a decoder or a runtime call planner."""
import torch
from torch import nn
from torch.nn import functional as F


@torch.no_grad()
def targets(rows, actions, mask, shape):
    """For each prefix, the empirical distribution of remaining graded actions.

    Include the current step and STOP. A repeated operation carries repeated
    mass. A masked decision neither contributes a target nor supplies a label
    to earlier steps. Each message is a contiguous group in Batches.batch.
    """
    counts = torch.zeros(shape, device=rows.device, dtype=torch.float32)
    counts.scatter_(1, actions[:, None], mask.float()[:, None])
    # Each row's final cumulative count less the cumulative count before this
    # decision. The ends are computed from the grouped integer row labels.
    index = torch.arange(len(rows), device=rows.device)
    end = torch.cat((rows[:-1] != rows[1:], rows.new_ones(1, dtype=torch.bool)))
    bound = torch.where(end, index, len(rows)).flip(0).cummin(0).values.flip(0)
    prefix = counts.cumsum(0)
    left = prefix[bound] - (prefix-counts)
    return left / left.sum(1,keepdim=True).clamp_min(1)


class Suffix(nn.Module):
    """One training-only categorical objective, with no access to later inputs."""
    def __init__(self, op):
        super().__init__()
        # The initial gradient into the joint policy stays equal to the control.
        # This projection has no random initialization and is never exported.
        self.weight = nn.Parameter(torch.zeros_like(op.weight))
        self.bias = nn.Parameter(torch.zeros_like(op.bias))

    def forward(self, state, rows, actions, mask):
        logits = F.linear(state, self.weight, self.bias).float()
        expected = targets(rows, actions, mask, logits.shape)
        return -(expected * logits.log_softmax(1)).sum(1) * mask
