"""Audit the unfiltered historical training edition. Reused names do not merge worlds."""
from pathlib import Path
from collections import Counter
import json,sys
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'models'))
from common.training.data import groups
sessions=Counter();lengths=Counter();targets=Counter();kinds=Counter()
for rows in groups(['train']):
    sessions[(rows[0]['source'],rows[0]['session'])]+=1
    lengths[len(rows)]+=1
    for row in rows:
        kinds[row['example']]+=1
        if row['example']!='context':targets[int(row['turn'])+1]+=1
print(json.dumps(dict(unit='one initial world and its contiguous turns',split='train',sessions=sum(lengths.values()),
    names=len(sessions),repeatedNames=sum(x>1 for x in sessions.values()),rows=sum(kinds.values()),types=kinds,
    lengths=lengths,targetTurns=targets),indent=2))
