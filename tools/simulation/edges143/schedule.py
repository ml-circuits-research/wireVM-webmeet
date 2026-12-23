"""Freeze exactly the control schedule with a new learned representation."""
from argparse import ArgumentParser
from pathlib import Path
import sys
import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from edges143.contract import base, objectives, proofs, methods, validate
from edges143.prepare import methods as extractors, dest, sources, index, pins, VERSION
from edges143.labels import index as targets, PROOF
from roles103.registry import parent_info, token
from paths100.schedule import control, logs, digest, read, runs


def prepare(stage,tag):
    path=logs/base/'schedule.json'
    spec=read(path)
    inherited=parent_info(spec,'wireVSS')
    assert spec['stage']==base and inherited['argumentContext']=='prefix'
    reference=runs/'mass38'/('wireVSS-mass38-'+base+'-731.json')
    report=read(reference)
    assert digest(reference.with_suffix('.zip'))==report['sha256']
    joint=report['params']['joint']
    assert joint['source']==spec['parents']['wireVSS'] and joint['relabel']==digest(path)
    audit=logs/stage
    audit.mkdir(exist_ok=True)
    coverage=read(logs/'edges143/coverage.json')
    assert coverage['features']==extractors() and coverage['proof']==PROOF
    assert coverage['tag']==tag and tag.isalnum()
    assert all(digest(here/p)==h for p,h in coverage['code'].items())
    roster=index()
    labels=targets()
    titles=None
    if objectives[stage]=='titles':
        from nodes146 import targets as nodes
        titles=nodes.index(proofs['titles'])
        assert list(titles)==list(roster)
    assert list(report['coverage'])==list(spec['sources'])==list(roster)
    packs={}
    for key,src in roster.items():
        folder=dest/tag/key
        p=read(folder/'proof.json')
        assert p.pop('methods')==extractors() and p['version']==VERSION
        assert p['cache']==digest(folder/'arrays.npz')
        assert p['coordinates']==src['coordinates']==digest(sources/src['file'])
        assert p['packed']==src['packed']==labels[key]['packed']==digest(runs/key/'input4.npz')
        assert report['coverage'][key]['decisions']==p['choices']==labels[key]['decisions']
        assert spec['sources'][key]['rows']==p['rows']==coverage['packs'][key]['rows']
        with np.load(runs/key/'input4.npz',allow_pickle=False) as z:
            assert not z['dev'].any()
            lens,wire,sizes,y=z['lens'],z['wire'],z['sizes'],z['gold']
        markers=np.flatnonzero(sizes[wire]==1)
        assert np.array_equal(markers,(np.cumsum(lens)-lens)[y[:,0]]+y[:,1])
        assert len(markers)==p['choices']
        if titles is not None:
            assert titles[key]['packed']==p['packed'] and titles[key]['decisions']==p['choices']
            with np.load(folder/'arrays.npz',allow_pickle=False) as z:
                arrays={k:z[k] for k in ('step_ptr','addr','addr_ptr','dynamic_ptr')}
            nodes.load(key,titles[key],arrays,y,p['cache'])
        packs[key]=p
    doc=dict(version=VERSION,stage=stage,objective=objectives[stage],tag=tag,control=base,schedule=digest(path),parent=joint['source'],
             reference=report['sha256'],epochs=joint['schedule'],roles=inherited['roles'],
             sources=token(spec['sources']),rows=spec['rows'],methods=methods(),packs=packs,
             choices=sum(p['choices'] for p in packs.values()),coordinates=pins,
             labels=proofs[objectives[stage]],audit=digest(logs/'edges143/coverage.json'))
    control.dump(audit/'packs.json',doc)
    binding=dict(selection=digest(audit/'packs.json'),runtime=digest(here/'runtime.mjs'),
                 reference=doc['reference'],epochs=doc['epochs'])
    out=dict(spec,stage=stage,control=digest(path),directions=binding)
    assert validate(audit,out)==doc
    control.verify(out)
    print(stage,{k:sum(p[k] for p in packs.values()) for k in ('rows','choices','cpuBytes')})


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    cli.add_argument('stage',choices=tuple(objectives))
    args=cli.parse_args()
    prepare(args.stage,args.tag)
