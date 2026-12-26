"""Prepare a matched input from verified training scenes only. Submit via pworker."""
from collections import Counter
from pathlib import Path
import json
import os
import subprocess
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from fit import ROOT, digest, pack, read

training = ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/accepted.jsonl'
out = ROOT/'runs/fit31'


def dump(path, data):
    with path.open('x') as f:
        json.dump(data, f, indent=2)
        f.write('\n')


def prepare(condition, data=training, folder=out, *, joint=False):
    assert condition in ('input1','input4','input5')
    lock = json.loads((folder/'overlap.json').read_bytes())
    assert digest(data) == lock['accepted']
    raw = list(map(json.loads, data.read_bytes().splitlines()))
    assert len(raw) == len({q['id'] for q in raw}) == lock['rows'] and raw
    assert all(q['parent'] is not None and q['writer'] and q['split'] == 'train' for q in raw)
    rows = [q for q in raw if q['parent'] not in lock['excludeParents']]
    assert rows
    prefix = folder/condition
    audit = prefix.with_suffix('.jsonl')
    memory = []
    with subprocess.Popen(['node',here/'encode.mjs',condition,audit,*(['joint'] if joint else [])], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True) as child:
        header = read(child)
        skipped = [] if os.environ.get('WEBMEET_SKIP') == '1' else None
        arrays = pack(child, header, rows, memory=memory, retain_atoms=True, skipped=skipped)
        child.stdin.close()
        if child.wait():
            raise RuntimeError('Replay worker failed')
    assert digest(data) == lock['accepted']
    if skipped:
        # Rows of an earlier day that the tools of today do not carry out as recorded.
        prefix.with_suffix('.skipped.jsonl').write_text(''.join(json.dumps(q)+'\n' for q in skipped))
        gone = {q['skipped'] for q in skipped}
        rows = [q for q in rows if q['id'] not in gone]
        assert len(skipped) < .02*len(raw), 'More than two rows of a hundred are not carried out as recorded'
    replay = list(map(json.loads,audit.read_bytes().splitlines()))
    assert len(replay) == len(rows) == len(memory)
    for row, rec in zip(rows,replay,strict=True):
        assert all(row[k] == rec[k] for k in ('id','parent','writer'))
        assert rec['context']['condition'] == condition
        if condition == 'input1':
            assert not rec['context']['history']
        if rec['turns'] and condition != 'input1':
            if (header.get('view') or {}).get('requests') is False:
                # A version of execution that shows no earlier message: none may reach the policy.
                assert not rec['context']['turns'] and not rec['context']['history']
            else:
                assert 'user' in rec['context']['turns']
                assert ('assistant' in rec['context']['turns']) == (condition == 'input4')
    counts = Counter(e['reason'] for r in replay for e in r['excluded'])
    slots = [s for r in replay for s in r['candidates']]
    info = dict(menu=header['config'],input=condition,accepted=lock['accepted'],overlap=digest(folder/'overlap.json'),
                trace=digest(audit),encoder=digest(here/'encode.mjs'),
                rows=len(rows),parents=len({q['parent'] for q in rows}),withHistory=sum(bool(q['history']) for q in rows),
                writer=dict(Counter(q['writer'] for q in rows)),excluded=counts,
                rowsWithContrasts=sum(bool(r['candidates']) for r in replay),arguments=len(slots),
                fixedCompetitor=sum(len(s['others'])==1 for s in slots),
                competitors=sum(len(s['others']) for s in slots),decisions=len(arrays['gold']))
    with prefix.with_suffix('.npz').open('xb') as f:
        (np.savez_compressed if joint else np.savez)(f,**arrays,memory=np.array(memory,dtype=np.int64))
    dump(prefix.with_suffix('.json'), info)
    print({k:v for k,v in info.items() if k!='menu'})


if __name__ == '__main__':
    prepare(sys.argv[1])
