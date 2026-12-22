"""Submit using pworker. No training or benchmark inputs are needed here."""
from pathlib import Path
import sys
import torch
sys.path.insert(0, str(Path(__file__).resolve().parents[3]/"models"))
from common.training.policy import EditorPolicy, WIDTH

torch.manual_seed(731)
torch.set_num_threads(1)
model = EditorPolicy.__new__(EditorPolicy)
torch.nn.Module.__init__(model)
model.keys = torch.nn.Linear(WIDTH, WIDTH)
model.arity = 4
model.enable_argument_context()
keys = torch.randn(2, 10, WIDTH, requires_grad=True)
roles = torch.randn(2, 4, WIDTH, requires_grad=True)
pointers = torch.tensor([[1, 7, 2], [4, 3, -1]])
first = model.conditioned_roles(roles, keys, pointers)
assert torch.equal(first, roles)
first.square().sum().backward()
assert torch.count_nonzero(model.previous.weight.grad)
with torch.no_grad():
    model.previous.weight.copy_(torch.eye(WIDTH))
    conditioned = model.conditioned_roles(roles, keys, pointers)
    assert torch.equal(conditioned[:, 0], roles[:, 0])
    assert torch.equal(conditioned[1, 3], roles[1, 3])
    for i in range(3):
        modified = pointers.clone()
        modified[0, i] = 5
        out = model.conditioned_roles(roles, keys, modified)
        assert torch.equal(out[1], conditioned[1])
        assert torch.equal(out[0, i+1], roles[0, i+1] + keys[0, 5])
        changed = (out[0] != conditioned[0]).any(dim=-1).nonzero().flatten().tolist()
        assert changed == [i+1]
print("Initial parity, gradient, one-slot shift and padding passed")
