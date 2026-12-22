"""Rebuild all verified component exchanges. Training and evaluation stay separate."""
from collections import Counter,defaultdict
from hashlib import sha256
from pathlib import Path
import json,os,sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from openings86.blend import public_messages,normalized
from fit31.prepare import digest,dump,ROOT,prepare

run=ROOT/'runs'
lineage=ROOT/'tests/lineage/simulation'
directory=lineage/'circuit91'
dataset=ROOT.parent/'sop-llm-dataset/datasets/common/simulation/batches/circuit91'
manifest=dataset/'manifest.json'
read=lambda p:json.loads(p.read_bytes())
assert digest(manifest)=='09f83db2d958d5ad4c34bf872ae7bdbb13544b8f0300af5c41cd4e2efd9effe8'
info=read(manifest)
lock=directory/'screen.json'
target=lambda name:run/'mass38'/name
scene=lambda name:run/name/'scene.jsonl'
def save(path,obj):
    if path.exists():assert read(path)==obj,path
    else:dump(path,obj)

def screen():
    # Check full current messages and the visible diagnostic subrequests too.
    # Hold out the entire original family if an additional view collides.
    files,public=public_messages()
    web=ROOT.parent/'nlu-demo/benchmarks/webmeet/cases'
    def signature(s):return sha256(normalized(s).encode()).hexdigest()
    for rel in sorted(files):
        if rel.startswith('context/decomposition90/') and rel.endswith('.jsonl'):
            for i,row in enumerate(map(json.loads,(web/rel).open()),1):
                for j,p in enumerate(row['parts'],1):
                    public[signature(p)].add((rel,i,j,'author piece'))
    hits=defaultdict(set)
    episodes=Counter()
    families=Counter()
    sources=defaultdict(Counter)
    ops=Counter()
    for k,expected in info['scenes'].items():
        assert digest(scene(k))==expected
        for r in map(json.loads,scene(k).open()):
            p=r['parent']
            families[p]+=1
            episodes[r['episode']]+=1
            sources[k][p]+=1
            code=signature(r['say'])
            if code in public:hits[p].update((code,t[0]) for t in public[code])
            ops.update(c['type'] for c in r['calls'])
    assert episodes.total()==info['counts']['units'] and len(episodes)==info['counts']['acceptedSplit']
    blocked=sum(families[p] for p in hits)
    report=dict(manifest=digest(manifest),origins=len(episodes),families=len(families),
                rows=episodes.total(),decisions=episodes.total()+ops.total(),operations=ops,
                development={p:[list(v) for v in sorted(h)] for p,h in sorted(hits.items())},
                held=blocked,kept=episodes.total()-blocked,public=files,
                note='No new derived row from a matching family enters training. No original training plan was changed.')
    for k,f in sources.items():
        folder=target(k)
        folder.mkdir(parents=True,exist_ok=True)
        assert info['turns'][k]==sum(f.values())
        save(folder/'overlap.json',dict(accepted=info['scenes'][k],rows=sum(f.values()),
             excludeParents=sorted(f.keys()&hits.keys()),development=files,manifest=digest(manifest)))
    save(lock,report)
    print('circuit91',len(sources),'sources',len(episodes),'episodes',episodes.total(),'rows',
          len(hits),'development families',blocked,'reserved',report['kept'],'for replay')

def build(name):
    assert digest(scene(name))==info['scenes'][name]
    folder=target(name)
    key=folder/'input4.json'
    if not key.exists():
        prepare('input4',scene(name),folder,joint=True)
    meta=read(key)
    assert meta['accepted']==info['scenes'][name] and meta['trace']==digest(folder/'input4.jsonl')
    assert meta['overlap']==digest(folder/'overlap.json')
    assert meta['encoder']==digest(here.parent/'fit31/encode.mjs')
    assert meta['rows']==sum(r['parent'] not in blocked for r in map(json.loads,scene(name).open()))
    counters=Counter()
    for r in map(json.loads,(folder/'input4.jsonl').open()):
        assert r['parent'] not in blocked and r['circuit91']['unit']==r['turns']
        assert r['context']['turns']==['user','assistant']*r['turns']
        counters['units']+=1
        counters['history']+=int(r['turns']>0)
        counters['decisions']+=r['prefix']+2
    assert counters['decisions']==meta['decisions']
    save(folder/'units.json',dict(origin=info['scenes'][name],screen=digest(lock),
        encoder=digest(here/'encode.mjs'),loader=meta['encoder'],packed=digest(folder/'input4.npz'),
        metadata=digest(key),trace=meta['trace'],counts=counters))
    print('verified',name,counters,flush=True)

if __name__=='__main__':
    if sys.argv[1]=='screen':screen()
    else:
        os.environ.update(WEBMEET_ACK='1',WEBMEET_ORDERED='1',WEBMEET_NOMINAL_SPANS='1',WEBMEET_CIRCUIT_REPLAY='1')
        assert read(lock)['manifest']==digest(manifest)
        blocked=set(read(lock)['development'])
        if sys.argv[1]=='groups':
            i,n=map(int,sys.argv[2:])
            assert 0<=i<n
            order=sorted(info['turns'],key=lambda k:-info['turns'][k])
            for k in order[i::n]:build(k)
        else:
            for k in sys.argv[1:]:build(k)
