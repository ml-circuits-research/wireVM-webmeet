"""Audit all teacher-forced predictions and join the original plan factors.

No model invocation. Each probability refers to exactly one labelled decision,
given the preceding correct choices. Success here is not execution success.
"""
from collections import Counter, defaultdict
import gzip
import json
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from roles103.registry import digest, dump, lineage, read, runs


def lines(path):
    with gzip.open(path,'rb') as src:
        yield from map(json.loads,src)


def merge(folder):
    folder=Path(folder)
    inputs=lineage/'consistency114'
    packed=read(inputs/'packs.json')
    manifest=read(inputs/'input.json')
    assert digest(inputs/'input.json')==packed['input']
    headers=sorted(folder.glob('part-*.json'))
    assert len(headers)==len(packed['sources'])
    identity=None
    results=defaultdict(Counter)
    sources={}
    processed=set()
    for h in headers:
        q=read(h)
        raw=h.with_suffix('.jsonl.gz')
        assert digest(raw)==q['trace']
        sources[h.name]=digest(h)
        sources[raw.name]=q['trace']
        key={k:q[k] for k in ['stage','archive','tag','control','paired','scripts','scope']}
        if identity is None:
            identity=key
            index=runs/'consistency114'/identity['tag']/'index.jsonl.gz'
            assert digest(index)==manifest['index'] and digest(inputs/'packs.json')==q['paired']
            labels={(a['source'],a['index']):a for a in lines(index) if a['purpose']=='pair'}
        assert key==identity
        rows=defaultdict(list)
        for v in lines(raw):
            rows[v['row']].append(v)
        assert len(rows)==q['rows']
        for row,seq in rows.items():
            uid=(q['source'],row)
            assert uid not in processed
            processed.add(uid)
            label=labels[uid]
            prefix=True
            seen=set()
            category=label['orderCell']
            for v in seq:
                assert v['earlierExact']==prefix
                prefix=prefix and v['full'] and v['bare']
                addr=(v['step'],v['slot'])
                assert addr not in seen
                seen.add(addr)
                k=v['operation']+'.'+v['slot']
                group='action' if v['slot']=='action' else 'pointer'
                keys=['all/'+group, 'kind/'+v['kind']+'/'+group, 'field/'+k,
                      'order/'+category+'/'+k, 'writer/'+label['writer']+'/'+k]
                if v['step']==0:
                    keys.append('first/'+k)
                for key in keys:
                    c=results[key]
                    c['count']+=1
                    for f in ('full','bare','bareOK','extraWin','earlierExact','complete',
                              'bareP','fullP','extraMass','nonGoldMass'):
                        c[f]+=v[f]
                    c['fullOnly']+=v['full'] and not v['bare']
                    c['bareOnly']+=v['bare'] and not v['full']
                    c['bareOnlyExtra']+=v['bare'] and v['extraWin']
                    c['cleanBareOnly']+=v['bareOK'] and not v['full'] and v['earlierExact']
                    c['cleanBareOK']+=v['bareOK'] and v['earlierExact']
                    c['cleanTeacherMassElsewhere']+=v['nonGoldMass']*v['earlierExact']
            for group in ('all',category,label['kind']):
                c=results['program/'+group]
                c['count']+=1
                both=[]
                for name in ('full','bare'):
                    ok=all(v[name] for v in seq)
                    c[name]+=ok
                    both.append(ok)
                c['bareOnly']+=both[1] and not both[0]
                c['fullOnly']+=both[0] and not both[1]
    assert len(labels)==packed['counts']['paired'] and processed==set(labels)
    assert results['all/action']['count']==packed['counts']['decisions']
    assert results['all/pointer']['count']==packed['counts']['slots']
    result={**identity,'parts':sources,'index':manifest['index'],'merge':digest(__file__),
            'metrics':dict(sorted(results.items()))}
    print(dump(folder/'report.json',result))
    for key in ['program/all','all/action','field/tool.draw-find.query','field/tool.draw-find.action']:
        print(key,dict(results[key]))


if __name__=='__main__':
    merge(sys.argv[1])
