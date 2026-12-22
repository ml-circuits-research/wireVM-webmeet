"""Attach the actual training messages to the frozen training-state diagnostic by ID."""
from collections import defaultdict
from pathlib import Path
from hashlib import sha256
import json,gzip,sys
from schedule import root,logs,runs,save,digest

for cohort in ('trunk59','compose71'):
    addr=logs/'train70'
    data=Path(sys.argv[1])/(cohort+'-scenes.jsonl')
    frozen=gzip.decompress((addr/('inputs-'+cohort+'.jsonl.gz')).read_bytes())
    present=defaultdict(set)
    for batch in map(json.loads,(runs/'lexical-v1/rehearsal.jsonl').open()):
        for turn in batch:
            assert turn['split']=='train'
            present[turn['syntax']].add(turn['text'])
    for row in map(json.loads,(runs/'interleaved-sources/cases.jsonl').open()):
        for turn in row['commands']:
            assert turn['split']=='train'
            present[turn['syntax']].add(turn['text'])
    entries={}
    for record,prior in zip(map(json.loads,data.open()),map(json.loads,frozen.splitlines()),strict=True):
        s=record['source']
        uid=record['sample']['uid']
        assert s['syntax']==prior['syntax'] and uid==prior['uid'] and uid not in entries
        if 'say' in s:say=s['say']
        else:
            assert s['kind']=='exchange' and len(present[s['syntax']])==1
            say,=present[s['syntax']]
        assert say and isinstance(say,str)
        entries[uid]=say
    output=dict(inputs=sha256(frozen).hexdigest(),join=digest(data),messages=entries)
    save(addr/('messages-'+cohort+'.json'),(json.dumps(output,indent=2)+'\n').encode())
    print(cohort,len(entries))
