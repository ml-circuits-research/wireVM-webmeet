"""Combine disjoint pack counters, preserving the five original schedules."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import gzip
import json

from audit import (catalogue, digest, encode, files, folder, here, lineage, manifests,
                   methods, node, partition, read, rename, save, selected, token)


def plus(tables,result):
    for name,block in result.items():
        tables[name].update(block)


def rollup(keys,coordinates,measurements):
    totals,activity,coverage,availability=Counter(),Counter(),Counter(),Counter()
    groups=defaultdict(lambda:defaultdict(Counter))
    merged=defaultdict(Counter)
    for key in keys:
        entry=measurements[key]
        totals.update({k:v for k,v in entry['counts'].items() if k!='fixedNameChoices'})
        activity.update(entry['active'])
        details=coordinates[key]['counts']
        coverage.update(details)
        state=('empty' if not details.get('rows') else 'absent' if not details.get('ordered') else
               'partial' if details.get('unavailable') else 'complete')
        availability[state+'/packs']+=1
        availability[state+'/rows']+=details.get('rows',0)
        availability[state+'/missing']+=details.get('unavailable',0)
        for group,result in entry['groups'].items():
            plus(groups[group],result)
            plus(merged,result)
    assert totals['rows']==coverage['rows']==activity['STOP']
    assert totals['rows']==coverage['ordered']+coverage['unavailable']
    assert totals['measuredRows']==merged['events']['sessions']
    assert merged['titles']['arguments']<=activity[node]
    assert merged['renames']['arguments']<=activity[rename]
    strata=dict(rows=totals,availability=availability,coordinates=coverage,
                drawing={k:v for k,v in activity.items() if k.startswith('tool.draw-')},
                measured=merged,groups=groups)
    return strata,activity


def summarize(tag,n):
    out=folder(tag)
    entries,coordinates,pins=manifests(out)
    checks,measured={},{}
    for i in range(n):
        path=out/'audit'/f'{i}.json.gz'
        checks[str(path.relative_to(out))]=digest(path)
        with gzip.open(path) as stream:
            page=json.load(stream)
        assert page['code']==methods(files) and page['manifests']==pins
        assert page['n']==n and page['worker']==i
        assert list(page['packs'])==partition(entries,i,n) and not measured.keys() & page['packs'].keys()
        for k,d in page['packs'].items():
            assert coordinates[k]['coordinates']==d['coordinates']
        measured.update(page['packs'])
    assert entries.keys()==measured.keys()
    docs=dict(catalogue()[0])
    docs['sketch127']=read(lineage/'sketch127/schedule.json')
    combined=docs['sketch127']
    assert combined['contrast']['selection']==read(out/'sketch127.json')['selection']
    assert combined['control']==read(out/'paths100.json')['selection']
    assert set(combined['sources'])==set(docs['paths100']['sources'])|{k for k in entries if k.startswith('mass38/sketch127-')}
    for k,e in combined['sources'].items():
        assert e==entries[k]
    groups={}
    for stage,doc in docs.items():
        keys=doc['sources']
        info,activity=rollup(keys,coordinates,measured)
        assert activity==Counter(doc['operations']) and info['rows']['rows']==doc['rows']
        info['schedule']=digest(lineage/stage/'schedule.json')
        groups[stage]=info
        print(stage,dict(info['coordinates']),dict(info['rows']),dict(info['availability']))
    training=groups['paths100']['groups']['prefix128']
    assert training['events']['sessions']==len(selected())==732
    assert groups['sketch127']['groups']['prefix128']==training
    for name,block in [('prefix128',training),('sketch127 additions',groups['sketch127']['groups']['sketch'])]:
        print(name)
        for key in ('distinctions','candidates','events','titles','creationOrder'):
            print(key,dict(block[key]))
    packs={k:dict(coordinates=coordinates[k]['counts'],measured=measured[k]['counts'],
                  controls=measured[k]['active'].get(node,0),source=coordinates[k]['packed'])
           for k in entries}
    report=dict(version='spans132.training-only.v1',manifests=pins,workers=checks,
                code=methods([*files,here/'summarize.py']),packs=packs,schedules=groups)
    path=out/'summary.json'
    print(path,save(path,encode(report)+b'\n'))


if __name__=='__main__':
    ap=ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('n',type=int)
    args=ap.parse_args()
    summarize(args.tag,args.n)
