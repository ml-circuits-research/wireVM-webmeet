"""Reconcile every decision with the frozen schedule before a matched fit."""
from argparse import ArgumentParser
from pathlib import Path
import sys
import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from position133.contract import base, stage, methods, validate
from position133.prepare import methods as extractors, dest, sources, receipt, VERSION
from roles103.registry import parent_info, token
from paths100.schedule import control, logs, digest, read, runs


def prepare(tag):
    path=logs/base/'schedule.json'
    spec=read(path)
    inherited=parent_info(spec,'wireVSS')
    assert spec['stage']==base and inherited['argumentContext']=='prefix'
    reference=runs/'mass38'/('wireVSS-mass38-'+base+'-731.json')
    report=read(reference)
    assert digest(reference.with_suffix('.zip'))==report['sha256']
    joint=report['params']['joint']
    assert joint['source']==spec['parents']['wireVSS'] and joint['relabel']==digest(path)
    src=sources/(base+'.json')
    assert digest(src)==receipt and tag.isalnum()
    roster=read(src)['packs']
    assert list(report['coverage'])==list(spec['sources'])==list(roster)
    packs={}
    for key,src in roster.items():
        folder=dest/tag/key
        p=read(folder/'proof.json')
        assert p.pop('methods')==extractors() and p['source']==receipt
        assert p['cache']==digest(folder/'arrays.npz')
        assert p['coordinates']==src['coordinates']==digest(sources/src['file'])
        assert p['packed']==src['packed']==digest(runs/key/'input4.npz')
        assert report['coverage'][key]['decisions']==p['choices']
        assert spec['sources'][key]['rows']==p['rows']
        with np.load(runs/key/'input4.npz',allow_pickle=False) as z:
            assert not z['dev'].any()
            lens,wire,sizes,y=z['lens'],z['wire'],z['sizes'],z['gold']
        markers=np.flatnonzero(sizes[wire]==1)
        assert np.array_equal(markers,(np.cumsum(lens)-lens)[y[:,0]]+y[:,1])
        assert len(markers)==p['choices']
        packs[key]=p
    doc=dict(version=VERSION,tag=tag,control=base,schedule=digest(path),parent=joint['source'],
             reference=report['sha256'],epochs=joint['schedule'],roles=inherited['roles'],
             sources=token(spec['sources']),rows=spec['rows'],methods=methods(),packs=packs,
             choices=sum(p['choices'] for p in packs.values()),coordinates=receipt)
    audit=logs/stage
    control.dump(audit/'packs.json',doc)
    binding=dict(selection=digest(audit/'packs.json'),runtime=digest(here/'runtime.mjs'),
                 reference=doc['reference'],epochs=doc['epochs'])
    out=dict(spec,stage=stage,control=digest(path),position=binding)
    assert validate(audit,out)==doc
    control.verify(out)
    print(stage,{k:sum(p[k] for p in packs.values()) for k in
          ('rows','choices','empty','referenced','published','optionRows','occurrences','cpuBytes')})


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    prepare(cli.parse_args().tag)
