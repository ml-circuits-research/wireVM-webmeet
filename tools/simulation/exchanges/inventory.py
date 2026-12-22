"""Inspect stored turns, including unfinished attempts, before any re-encoding."""
import collections, gzip, hashlib, json, sys
from pathlib import Path
root=Path(__file__).resolve().parents[3]
home=root.parent/'sop-llm-dataset/datasets/common/simulation/batches'
out=root/'tests/lineage/simulation/exchanges/inventory.json'
def count(files):
    c=collections.Counter()
    ids=set()
    source={}
    for path in files:
        source[path.parent.name]=hashlib.sha256(path.read_bytes()).hexdigest()
        for line in gzip.open(path):
            row=json.loads(line)
            ids.add(row['visitor'])
            c['attempts']+=1
            done=row.get('completed',row.get('accepted',False))
            c['complete']+=done
            turns=row.get('pack',row).get('turns',[])
            c['completedTurns']+=len(turns)*done
            c['retainedTurns']+=len(turns)
            c['longestComplete']=max(c['longestComplete'],len(turns)*done)
            for i,t in enumerate(turns):
                c['withResponse']+=bool(t.get('response'))
                c['withOutputs']+=bool(t['steps']) and all(bool(k.get('outputs')) for k in t['steps'])
                tags=t['visible']['markers']
                c['withQuestionSyntax']+=any(' profile.open-reading ' in v for v in tags)
                c['withNonQuestionAssistantSyntax']+=any(' channel.turn speaker=assistant ' in v and not v.startswith('@profile.question.') for v in tags)
                kinds={k['call']['type'].split('.')[1].split('-')[0] for k in t['steps']}
                for kind in sorted(kinds):c[kind+'Turns']+=1
                c['bothProfileAndDraw']+=('profile' in kinds and 'draw' in kinds)
                if i and turns[i-1].get('response'):
                    c['followingATextResponse']+=1
    return dict(c,visitors=len(ids),files=source)
result={g:count(sorted(home.glob(g+'/records.jsonl.gz'))) for g in ['consensus-v1','tables-v1-*','live-v*','mixed-v2','profile-v1']}
text=json.dumps(result,indent=2)+'\n'
if '--check' in sys.argv:assert out.read_text()==text
else:
    with out.open('x') as f:f.write(text)
print(json.dumps({k:{a:b for a,b in v.items() if a!='files'} for k,v in result.items()}))
