"""Recover source coordinates for the two historical packs that lack standalone board traces."""
from pathlib import Path
import sys
import os
import json
import subprocess

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / 'relabel54'))
from pack import corpus, root
sys.path.insert(0, str(here.parent / 'interrupted39'))
from assign import load

dest = Path(sys.argv[1])
dest.mkdir(exist_ok=True, parents=True)
if sys.argv[2] == 'interrupted39':
    rows, manifest = load()
    with (dest / 'interrupted39.jsonl').open('x') as sink:
        for row in rows:
            sink.write(json.dumps(row, separators=(',', ':'))+'\n')
    print('Assigned interruptions', len(rows))
else:
    assert sys.argv[2] == 'exchanges-v1'
    os.environ.update(RELABEL54='bind', AUDIT57='1', WEBMEET_ACK='1')
    events = dest / 'exchanges-v1.jsonl'
    items = corpus('exchanges-v1')
    cmd = ['node', here.parent / 'encode.mjs', 'wireVSS', 'frozen', 'interleaved', '', 'input4', events]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, text=True, cwd=root) as child:
        for row in items:
            child.stdin.write(json.dumps(row, separators=(',', ':'))+'\n')
        child.stdin.close()
        assert child.wait() == 0
    print('Original exchanges', sum(1 for _ in events.open()))
