"""Which earlier rows can be packed for a version of execution, with the turns before them replayed as recorded.
usage: packable.py IN.jsonl[.gz] KEPT.jsonl REJECTED.jsonl [EVERY]      WEBMEET_EXECUTION names the version, 20 if not set
Unlike recheck.mjs this keeps the turns before a row: a profile or Knowledge row needs the state of its conversation.
A row is kept when the packer reaches its end: the earlier turns give the recorded replies and drawings, and the
taught steps of the row itself run with the tools of the version and give the recorded drawing."""
from pathlib import Path
import gzip, json, os, subprocess, sys, tempfile
here = Path(__file__).resolve().parent
source, kept, rejected = sys.argv[1:4]; every = int(sys.argv[4]) if len(sys.argv) > 4 else 1
os.environ.update(WEBMEET_ACK='1', WEBMEET_ORDERED='1', WEBMEET_NOMINAL_SPANS='1', WEBMEET_COMPOSE_KNOWLEDGE='1',
                  WEBMEET_COMMITTED_HISTORY='1', WEBMEET_EXECUTION=os.environ.get('WEBMEET_EXECUTION', '20'), WEBMEET_CHECK='1',
                  NODE_OPTIONS='--import '+str(here/'hooks.mjs'))
rows = [json.loads(l) for l in (gzip.open(source, 'rt') if source.endswith('.gz') else open(source))][::every]
audit = Path(tempfile.mkdtemp())/'audit.jsonl'
counts = {}
with subprocess.Popen(['node', here.parent/'fit31/encode.mjs', 'input4', audit, 'joint'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as child, \
     open(kept, 'w') as good, open(rejected, 'w') as bad:
    json.loads(child.stdout.readline())        # the header of the packer
    for row in rows:
        child.stdin.write(json.dumps(row)+'\n'); child.stdin.flush()
        line = child.stdout.readline()
        if not line: raise SystemExit('the packer stopped at '+row['id'])
        answer = json.loads(line)
        why = 'kept' if answer['ok'] else answer['why']+' @ '+answer.get('at', '')
        counts[why] = counts.get(why, 0)+1
        if answer['ok']: good.write(json.dumps(row)+'\n')
        else: bad.write(json.dumps(dict(id=row['id'], why=why, **({'differs': answer['differs']} if 'differs' in answer else {})))+'\n')
    child.stdin.close()
print(json.dumps(dict(source=Path(source).name, **dict(sorted(counts.items(), key=lambda x: -x[1])))))
