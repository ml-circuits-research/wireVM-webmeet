"""Check the concurrent staging run against the persistent single-worker archive."""
from pathlib import Path
from hashlib import sha256
import json, gzip, sys

repo = Path(__file__).resolve().parents[3]
stable = repo.parent/"sop-llm-dataset/datasets/common/simulation/batches/conversationPlans38/observe"
temporary = Path(sys.argv[1])
folder = repo/"runs/conversationPlans38"
ledger = repo/"tests/lineage/simulation/conversationPlans38/parity.json"


def digest(data):
    return sha256(data).hexdigest()


def verify(path, name):
    summary = json.loads((path/"summary.json").read_bytes())
    packed = json.loads((folder/name/"input4.json").read_bytes())
    records = (path/"records.jsonl.gz").read_bytes()
    assert summary["archive"] == packed["accepted"] == digest(records)
    assert packed["trace"] == digest((folder/name/"input4.jsonl").read_bytes())
    assert packed["packed"] == digest((folder/name/"input4.npz").read_bytes())
    return dict(source=summary["inputs"],compressed=summary["archive"],decoded=digest(gzip.decompress(records)),
                encoded=packed["packed"],trace=packed["trace"],decisions=packed["decisions"])


rows = [verify(stable,"observe"),verify(temporary,"observeFast")]
for k in ["source","decoded","encoded","trace","decisions"]:
    assert rows[0][k] == rows[1][k]
if "--check" in sys.argv:
    assert json.loads(ledger.read_bytes()) == rows
else:
    with ledger.open("x") as f:
        json.dump(rows,f,indent=2)
        f.write("\n")
print(rows[0])
