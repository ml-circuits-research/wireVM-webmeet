"""Additional opening audit with the encoded default layout and story identities."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import gzip
import json

import numpy as np

from typed import catalogue, digest, encode, field, folder, here, kind, pins, read, root, runs, save, token, versions
from wording import data, hashes
from board import columns, corrected
from report import cohort, fact, groupnames, scopes, wording

control = '851376c8eec64cdf356089e3eaf82359bdc26f47c03689ed73fd31806909b44e'


def default_layout(a):
    """Check the exact drawing supplied by initial([]), independently of the source JSON."""
    controls=columns(a)
    sizes=a['sizes']
    starts=np.cumsum(sizes)-sizes
    atoms=a['atoms']
    def feature(delta):
        return atoms[np.minimum(starts+delta,len(atoms)-1)]
    metadata=feature(0)[:,1]==kind('draw.layout')
    metadata&=feature(1)[:,1]==kind('state')
    metadata&=sizes==7  # type, source, address, axis pair, manual pair, no order refs
    metadata&=np.all(feature(3)==[field('draw.layout','axis','str'),kind('row')],axis=1)
    metadata&=np.all(feature(5)==[field('draw.layout','manual','atom'),kind('false')],axis=1)
    layout=np.add.reduceat(metadata[a['wire']],np.cumsum(a['lens'])-a['lens'])
    expected=[0,0,0,0,1,1,0,0,0,1,1,1,1,1,1,1]
    return (layout==1)&np.all(controls==expected,axis=1)


def records(tag,n):
    _,union,_=catalogue()
    boards=corrected(tag,n)
    receipt=read(folder(tag)/'board/receipt.json')
    index=defaultdict(list)
    sources=defaultdict(lambda:defaultdict(list))
    for k,proof,rows in data(tag,n):
        assert proof['data']==receipt['packs'][k]['typed']
        origin=cohort(k,union[k])
        selected=[]
        for x,b in zip(rows,boards[k],strict=True):
            if any(x['initial']):
                continue
            f=fact(x,b,origin)
            if 'opening' in scopes(f):
                selected.append((x,f))
        if not selected:
            continue
        path=runs/k/'input4.npz'
        assert digest(path)==proof['packed']
        with np.load(path,allow_pickle=False) as z:
            assert not z['dev'].any()
            defaults=default_layout({name:z[name] for name in ('lens','sizes','atoms','wire')})
        for x,f in selected:
            row=dict(default=bool(defaults[x['i']]),fact=f,text=x['text'],idx=x['i'],situation=None)
            index[k].append(row)
            if f.edges:
                file,number,*inner=x['source']
                sources[file][number].append((x,row,inner))
    paths={}
    for i in range(n):
        for file,pin in read(folder(tag)/'words'/f'{i}.json')['sources'].items():
            assert paths.setdefault(file,pin)==pin
    for file,lines in sources.items():
        path=root.parent/file
        assert digest(path)==paths[file]
        with (gzip.open if path.suffix=='.gz' else open)(path,'rb') as stream:
            for j,line in enumerate(stream):
                if j not in lines:
                    continue
                doc=json.loads(line)
                for x,row,inner in lines.pop(j):
                    case=doc
                    if inner:
                        cases=doc if isinstance(doc,list) else doc.get('commands',[doc])
                        case=cases[inner[0]]
                    assert case['split']=='train'
                    turn=case['turns'][inner[1]] if isinstance(case.get('turns'),list) else case
                    assert x['syntax'] in hashes(turn['syntax'])
                    assert x['text'] in hashes(turn.get('say',turn.get('text')))
                    # IDs are recorded upstream. No inference from a message,
                    # goal, row position, fold, or textual similarity.
                    if case.get('situation'):
                        row.update(identity='situation',situation=case['situation'])
                    elif x.get('key')=='stories35/scene' or '/stories35/scene.jsonl' in file:
                        row.update(identity='stories35.parent',situation=case['parent'])
                    elif x.get('reason')=='long102':
                        row.update(identity='long102.parent',situation=case['parent'])
                    else:
                        row['identity']='missing'
                    row['family']=case.get('parent')
        assert not lines
    return index


def summarise(rows):
    return dict(rows=len(rows),uniqueTexts=len({r['text'] for r in rows}),
                situationSource=dict(Counter(r['identity'] for r in rows)),
                situations=len({r['situation'] for r in rows if r['situation'] is not None}),
                parents=len({r['family'] for r in rows if r['family'] is not None}),
                first=dict(sorted(Counter(r['fact'].first for r in rows).items())),
                firstGraded=dict(sorted(Counter(r['fact'].active for r in rows).items())),
                third=dict(sorted(Counter(r['fact'].third for r in rows).items())),
                nodeEdgeCounts=dict(sorted(Counter(f"{r['fact'].nodes}:{r['fact'].edges}" for r in rows).items())))


def main():
    ap=ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('n',type=int)
    a=ap.parse_args()
    d=folder(a.tag)
    assert digest(d/'report/receipt.json')==control
    report=read(d/'report/receipt.json')
    assert all(digest(d/p)==pin for p,pin in report['inputs'].items())
    for p,pin in report['code'].items():
        assert digest(root/p)==pin
    specs,_,_=catalogue()
    files=[here/'default.py',root/'wireVMTools/common/vm.mjs',root/'wireVMTools/common/state.mjs',
           root/'wireVMTools/diagram/scene.mjs',here.parent/'stories35/replay.mjs']
    out=dict(schedules=pins,code=versions(files),report=control,stages={})
    table=records(a.tag,a.n)
    evidence=[]
    for k,items in table.items():
        for r in items:
            if r['fact'].edges:
                evidence.append([k,r['idx'],r['default'],r.get('identity'),r['situation'],r.get('family'),r['text']])
    out['evidence']=save(d/'default/graph.jsonl.gz',gzip.compress(b''.join(encode(x)+b'\n' for x in evidence),mtime=0))
    for name,spec in specs.items():
        path=d/'report'/f'{name}.json'
        assert digest(path)==report['stages'][name]
        cells=read(path)['cells']
        rows=[r for k in spec['sources'] for r in table.get(k,[])]
        assert len(rows)==cells['opening/all/all']['rows']
        arm=dict(openings=len(rows),defaultLayout=sum(r['default'] for r in rows),
                 groups={},first={},sharedByWholeAndPiece={})
        out['stages'][name]=arm
        for key in ('all','exact','inflectedOnly','withoutExact','neither'):
            included=[r for r in rows if key in wording(r['fact'])]
            actual=[r for r in included if r['default']]
            arm['first'][key]=dict(sorted(Counter(r['fact'].first for r in actual).items()))
            selected={}
            for group in ('graph','graphThreePlus','intactGraph','intactGraphThreePlus','pieceGraph'):
                members=[r for r in included if group in groupnames(r['fact'])]
                c=cells[f'opening/{key}/{group}']
                assert len(members)==c['rows']
                assert len({r['text'] for r in members})==c['uniqueTexts']['all']
                selected[group]=[r for r in members if r['default']]
                arm['groups'][key+'/'+group]=summarise(selected[group])
            ids=lambda group:{r['situation'] for r in selected[group] if r['situation'] is not None}
            arm['sharedByWholeAndPiece'][key]=len(ids('intactGraph')&ids('pieceGraph'))
        print(name,arm['openings'],arm['defaultLayout'],arm['groups']['neither/intactGraph'],
              arm['groups']['neither/intactGraphThreePlus'],flush=True)
    print(save(d/'default/check.json',encode(out)+b'\n'))


if __name__=='__main__':
    main()
