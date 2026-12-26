"""The conversations in which an operation works on a node that its message does not name ("the last two", "it").
usage: unnamed.py OUT.jsonl IDS.txt

They are built again under version 16 of execution, where a lookup finds such a node by its description. The rows
built from them before pointed at a node that the policy is not shown, and half of the boards held neighbours that
the writer had not seen, so that "the last two" were others. IDS.txt holds their ids as rows carry them: whole.py
leaves the earlier rows of these conversations out (REPLACED=IDS.txt)."""
import json, re, sys
from pathlib import Path
authored = Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches/starts162/authored'
letter = re.compile('[A-H]')
def unnamed(turns):
    for t in turns:
        text = ''.join(s['text'] for s in t)
        if any(isinstance(x, str) and letter.fullmatch(x) and '{'+x+'}' not in text for s in t for o in s['do'] if o[0] != 'node' for x in o[1:]): return True
rows, ids = [], []
for f in sorted(authored.glob('conv-*.jsonl')):
    # Left out of every fit: deletions said without a word of removing (whole.py, WITHOUT).
    if f.name.startswith(('conv-n', 'conv-9c')): continue
    for l in f.open():
        d = json.loads(l)
        if 'turns' in d and unnamed(d['turns']): rows.append(l); ids.append('starts162-'+d['id'])
Path(sys.argv[1]).write_text(''.join(rows)); Path(sys.argv[2]).write_text('\n'.join(ids)+'\n'); print(len(rows), 'conversations')
