"""Add verified joint conversations and diagram edits, preserving family weights within a zone."""
from collections import Counter, defaultdict
from pathlib import Path
import gzip
import json

import numpy as np

from schedule import data, digest, logs, read, runs, save

destination = data/'contrasts74/revision77/replayed'
lanes = ('opus','sol','sonnet','haiku','terra','luna','contrast')


def extend(out):
    sources = out['sources']
    additions = {}
    owners = defaultdict(set)
    blocked = set()
    for lane in lanes:
        report = read(destination/(lane+'.json'))
        assert report['lane']==lane and report['attempts']==report['verified']+sum(report['errors'].values())
        assert all(q['reader']==out['reader'] for q in report['packets'])
        for slug,key in report['scenes'].items():
            pack = runs/'mass38'/slug
            lock = read(pack/'overlap.json')
            assert digest(runs/slug/'scene.jsonl')==key==lock['accepted']
            assert lock['rows']==report['turns'][slug]
            blocked.update(lock['excludeParents'])
            additions[slug]=(lane,key)
    by_source, groups, counted, observations = {}, Counter(), Counter(), Counter()
    histories, writers, operations, wording = Counter(), defaultdict(Counter), defaultdict(Counter), defaultdict(set)
    finals = Counter()
    for slug,(lane,sha) in additions.items():
        key = 'mass38/'+slug
        assert key not in sources
        folder = runs/key
        meta = read(folder/'input4.json')
        assert meta['input']=='input4' and meta['accepted']==sha
        assert meta['trace']==digest(folder/'input4.jsonl')
        assert meta['overlap']==digest(folder/'overlap.json')
        assert not meta['excluded']
        zone = slug.split('-')[1]
        paths = []
        def verified():
            for r in map(json.loads,(runs/slug/'scene.jsonl').open()):
                if r['parent'] not in blocked:
                    yield r
        with np.load(folder/'input4.npz') as z, (folder/'input4.jsonl').open() as stream:
            assert len(z['lens'])==meta['rows'] and not z['dev'].any() and 'mask' not in z
            gold = z['gold']
            assert len(gold)==meta['decisions']
            ops = Counter(meta['menu']['ops'][k] or 'STOP' for k in gold[:,2])
            operations[zone].update(ops)
            out['operations'].update(ops)
            lengths = np.bincount(gold[:,0])
            for r,t,n in zip(verified(),map(json.loads,stream),map(int,lengths),strict=True):
                assert all(r[k]==t[k] for k in ('id','parent','writer'))
                assert n==1+len(r['calls']) and r['zone']==zone and r['split']=='train'
                assert len(r['history'])==t['turns']
                owner = (zone,r['parent'])
                variant = (owner,r['situation'],r['writer'])
                if r['isFinal']:
                    assert variant not in owners[owner],r['id']
                    owners[owner].add(variant)
                    finals[lane]+=1
                writers[zone][r['writer']]+=1
                wording[zone].add(r['say'].strip().casefold())
                histories[zone]+=bool(r['history'])
                counted[zone]+=n
                observations[zone]+=1
                groups[variant]+=n
                paths.append(variant)
        assert len(paths)==meta['rows']==ops['STOP']
        by_source[key]=paths
        sources[key]=dict(rows=len(paths),trace=meta['trace'],packed=digest(folder/'input4.npz'),
                          accepted=sha,writer=lane,zone=zone)
    families=Counter(zone for zone,parent in owners)
    assert sum(map(len,owners.values()))==len(groups)==sum(finals.values())
    for key,paths in by_source.items():
        zone=sources[key]['zone']
        # Allocate one share per family, divided equally across its actual variants.
        # The denominator covers every step in that conversation, including STOPs.
        share = counted[zone]/families[zone]
        weights = [share/len(owners[v[0]])/groups[v] for v in paths]
        file=logs/out['stage']/(Path(key).name+'.f32')
        save(file,np.asarray(weights,dtype='<f4').tobytes())
        sources[key].update(weightFile=str(file.relative_to(logs)),weights=digest(file))
    summary={}
    for zone in sorted(counted):
        variants=Counter(len(k) for (z,parent),k in owners.items() if z==zone)
        summary[zone]=dict(families=families[zone],variants=dict(sorted(variants.items())),turns=observations[zone],
                           decisions=counted[zone],withHistory=histories[zone],distinctTexts=len(wording[zone]),
                           operations=dict(sorted(operations[zone].items())),writers=writers[zone])
    reports={lane:digest(destination/(lane+'.json')) for lane in lanes}
    out.update(added=sum(observations.values()),decisionsAdded=sum(counted.values()),zones=summary,
               excludedParents=sorted(blocked),finals=finals,replayReports=reports)
    out['rows']+=out['added']
    out['weightedDecisions']+=out['decisionsAdded']
    print('Added',out['added'],'turns',sum(finals.values()),'situations',sum(families.values()),'families',flush=True)
