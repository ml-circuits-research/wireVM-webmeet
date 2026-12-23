"""Append one verified supervised row per selected plan, with both pair roles accounted for."""
from collections import Counter
from pathlib import Path
import sys

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from paths100.schedule import control, read, digest, logs, runs
from contrast138.collect import stage, control_hash, categories, shards, packets

audit=logs/stage
source=logs/'repair112/schedule.json'


def compose():
    assert digest(source)==control_hash
    out=read(source)
    c=read(audit/'collection.json')
    graph=read(audit/'packs.json')
    assert out['stage']==c['parent']=='repair112'
    assert c['forced'] and not c['policyInference'] and c['probe'] is None
    assert graph['stage']==graph['zone']==graph['source']==c['stage']==stage
    assert graph['control']==c['control']==control_hash
    assert graph['collection']==digest(audit/'collection.json')
    assert out['parent']=='order74' and out['prior']==digest(logs/'order74/schedule.json')
    assert out['parents']['wireVSS']==digest(runs/'mass38/wireVSS-mass38-order74-731.zip')
    assert graph['menu']==out['menu']==digest(logs/'product38/menu.json')
    assert graph['reader']==out['reader']
    assert graph['packing']['tools/simulation/paths100/recorded.mjs']==digest(here.parent/'paths100/recorded.mjs')
    for field in ['pairs','priorInputs','priorThemeExposure','priorWords','inputConflicts','counts',
                  'lexicalOverlap','heldViolation','internalOverlap','dispositions','pairLedger']:
        assert graph[field]==c[field]
    assert not c['heldViolation'] and not c['internalOverlap']['distinct']
    assert not c['priorInputs']['heldInputs']
    assert c['priorInputs']['scanned']==out['rows']
    assert set(c['priorInputs']['shards'])==set(out['sources'])
    dev=set(graph['developmentParents'])
    assert dev==set(read(logs/'rectangle108/packs.json')['developmentParents']) and len(dev)==69
    assert not (dev|set(graph['excludedParents'])).intersection(graph['families'])
    assert set(out['excludedParents'])<=set(graph['excludedParents'])
    assert graph['summary']['attempts']==graph['counts']['all']['attempts']==packets*100
    pairs=graph['pairs']
    assert pairs['all']['assigned']==packets*50
    assert pairs['train']['assigned']+pairs['development']['assigned']==pairs['all']['assigned']
    for category in categories:
        assert pairs['byCategory']['all/'+category]['assigned']==packets*50//len(categories)
    assert not pairs['development']['editRetained'] and not pairs['development']['remarkRetained']
    assert stage not in out['zones'] and not graph['sources'].keys() & out['sources'].keys()
    assert set(graph['sources'])=={'mass38/'+s for s in shards}
    for key,meta in graph['sources'].items():
        path=runs/key
        assert meta['zone']==stage and digest(path/'proof.json')==graph['proofs'][key]
        assert digest(path/'input4.json')==meta['metadata']
        assert read(path/'proof.json')['implementation']==graph['packing']
        assert meta['encoder']==graph['packing']['tools/simulation/fit31/encode.mjs']
    info=graph['summary']
    n=graph['rows']
    counts=Counter(graph['operations'])
    assert n==info['turns']==info['retained']==counts['STOP']==graph['counts']['train']['whole']
    assert n==pairs['train']['editRetained']+pairs['train']['remarkRetained']
    assert n==2*pairs['train']['bothRetained']+pairs['train']['retainedSingly']
    assert n==sum(m['rows'] for m in graph['sources'].values())
    assert counts.total()==graph['decisions']==info['decisions']
    assert counts['tool.dialog-reply']==pairs['train']['remarkRetained']
    assert counts['tool.draw-find']==pairs['train']['editRetained']+counts['tool.draw-arrow']
    assert sum(counts['tool.draw-'+k] for k in ('set','rename','arrow'))==pairs['train']['editRetained']
    out['contrast']=dict(selection=digest(audit/'packs.json'),controlRows=out['rows'],added=n,
        decisions=counts.total(),coverage=graph['coverage'],implementation=digest(Path(__file__)),
        lanes=['whole'],previous=out['contrast'],publicQuarantine=graph['excludedParents'],
        oldTopicExposure=graph['inheritedTrainingRows'],internal=graph['developmentParents'],
        pairs=graph['pairLedger'],priorThemeExposure=graph['priorThemeExposure'],
        unit='One verified command or near-command on an independent drawing.',
        scope='Keep twins together by fold before authorship. Never add the alternative witness.')
    out['stage'],out['control']=stage,control_hash
    out['sources'].update(graph['sources'])
    out['zones'][stage]=info
    out['finals'][stage]=n
    out['replayReports'][stage]=graph['collection']
    out['operations']=Counter(out['operations'])+counts
    out['rows']+=n
    out['added']+=n
    out['decisionsAdded']+=counts.total()
    assert read(logs/'compose71/schedule.json')['rows']+out['added']==out['rows']
    assert sum(x['turns'] for x in out['zones'].values())==out['added']
    assert sum(x['decisions'] for x in out['zones'].values())==out['decisionsAdded']
    assert not set(counts).intersection(out['missing'])
    return out


if __name__=='__main__':
    control.verify(compose())
