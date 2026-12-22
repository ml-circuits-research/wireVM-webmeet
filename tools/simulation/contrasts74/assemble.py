"""Preserve writer-level attempts, and group accepted turns by whole training family."""
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import gzip
import json
import os
import sys

from pack import base, collect, lines
from schedule import data, digest, dump, read, runs, save

writers = ('opus','sol','sonnet','haiku','terra','luna')
top = data/'contrasts74/revision77'
destination = top/'replayed'
mixed = data/'mixed72'


def encoded(record):
    return (json.dumps(record,ensure_ascii=False,separators=(',',':'))+'\n').encode()


def assemble(work, lane, *, campaign=None):
    """Pin both the exact receipt and the raw replay. Never omit a refused example."""
    joint = lane != 'contrast'
    connections=campaign is not None
    if connections:assert not joint and campaign in ('connections86','renames86')
    src = data/campaign if connections else mixed if joint else top
    proof = read(src/'allocation.json')
    plans = {r['id']:r for r in lines(src/'plans.jsonl.gz',proof['sha256']) if r['split']=='train'}
    if joint:
        train = read(src/'train'/(lane+'.json'))
        expected = [p['parent'] for p in lines(src/'train'/(lane+'.jsonl.gz'),train['raw'])
                    if plans[p['parent']]['profile']['method']=='infer']
        directory = work/'repaired'
    else:
        order = list(map(json.loads,(src/'order.jsonl').open()))
        assigned = list(map(json.loads,(src/'assignments.jsonl').open()))
        expected = [q['id'] for q in assigned]
        assert len(expected)==len(plans)==proof['count'] and set(plans)==set(expected)
        assert all(q['key']==plans[q['id']]['key'] for q in assigned)
        directory = work/'probe' if connections else work/'revision77'
    assert len(set(expected))==len(expected)
    sources, sizes, errors = [], Counter(), Counter()
    scenes, replay = defaultdict(bytearray), bytearray()
    passed = 0
    contexts = Counter()
    for i in range((len(expected)+99)//100):
        path = directory/(lane+'-'+str(i))
        header = read(path.with_suffix('.json'))
        archive=None
        if connections and (work/'corrections'/(path.name+'.json')).is_file():
            archive=header
            assert header['errors']=={'Missing author wording':100}
            assert sha256(gzip.decompress(path.with_suffix('.jsonl.gz').read_bytes())).hexdigest()==archive['raw']
            for ext in ('.json','.jsonl.gz'):
                save(src/'replayed/original'/(path.name+ext),path.with_suffix(ext).read_bytes())
            path=work/'corrections'/path.name
            header=read(path.with_suffix('.json'))
            assert header['sourceHash']==archive['sourceHash'] and header['receiptCorrections']
            assert header['reader']==archive['reader']
            header['firstAttempt']=archive['raw']
        assert header['plans']==proof['sha256'] and header['slug']==path.name
        if joint:
            assert header['sourceHash']==train['raw']
        else:
            part = order[i]
            dest = data/'backward31/subscription'/part['campaign']
            receipt = (dest/f"part-{part['part']}.jsonl").read_bytes().strip()
            assert header['sourceHash']==sha256(receipt).hexdigest(),path
            assert json.loads(receipt)['ids']==expected[i*100:i*100+100]
            assert read(dest/f"sent-{part['part']}.json")['packet']==part['request']
        body = gzip.decompress(path.with_suffix('.jsonl.gz').read_bytes())
        assert sha256(body).hexdigest()==header['raw']
        replay.extend(body)
        sources.append(header)
        group = list(map(json.loads,body.splitlines()))
        assert [q['id'] for q in group]==expected[i*100:i*100+100],path
        for p in group:
            if not p['accepted']:
                errors[p['error'].split(':')[0].split('\n')[0]]+=1
                continue
            passed+=1
            zone = p['zone']
            slug = 'order74-'+zone+'-'+lane
            if connections:
                assert zone==('K' if campaign=='connections86' else 'R')
                assert p['opening'] in ('board','visitor','assistant')
                contexts[p['opening']]+=1
                slug = campaign+'-'+str(int(p['parent'].rsplit('-',1)[1])//50)
            if zone=='B':
                # Keep both variants and every preceding turn in the same shard.
                slug += '-'+str(int(p['parent'].rsplit('-',1)[1])//500)
            for r in collect(p,lane,plans[p['id']],joint):
                scenes[slug].extend(encoded(r))
                sizes[slug]+=1
    assert len(expected)==passed+sum(errors.values()) and sizes
    info = dict(lane=lane,attempts=len(expected),verified=passed,errors=errors,turns=sizes,
                plans=proof['sha256'],raw=sha256(replay).hexdigest(),packets=sources,scenes={})
    if connections:info['openings']=contexts
    for slug,body in sorted(scenes.items()):
        path = runs/slug/'scene.jsonl'
        save(path,body)
        info['scenes'][slug]=digest(path)
    dest=src/'replayed' if connections else destination
    save(dest/(lane+'.jsonl.gz'),gzip.compress(bytes(replay),compresslevel=5,mtime=0))
    dump(dest/(lane+'.json'),info)
    print(lane,len(expected),passed,dict(sizes),dict(errors),flush=True)


def encode(suffix, *, campaign=None):
    connections=campaign is not None
    if connections:assert campaign in ('connections86','renames86')
    name = campaign+'-' if connections else 'order74-'
    dest = data/campaign/'replayed' if connections else destination
    proof = read(dest/('contrast.json' if not suffix.startswith('A-') else suffix[2:]+'.json'))
    slug = name+suffix
    src = runs/slug/'scene.jsonl'
    assert proof['scenes'][slug]==digest(src)
    if connections and os.environ.get('WEBMEET_SEGMENTS')=='1':
        segmented='segments81-'+slug
        save(runs/segmented/'scene.jsonl',src.read_bytes())
        proof['turns'][segmented]=proof['turns'][slug]
        slug=segmented
    packed = runs/'mass38'/slug
    if not (packed/'input4.json').exists():
        base.run(slug)
    info = read(packed/'input4.json')
    assert info['accepted']==digest(src) and info['trace']==digest(packed/'input4.jsonl')
    assert proof['turns'][slug]==read(packed/'overlap.json')['rows']
    print(slug,'verified',info['rows'],info['decisions'],info['withHistory'],info['trace'],flush=True)


if __name__=='__main__':
    os.environ.update(WEBMEET_ACK='1',WEBMEET_NOMINAL_SPANS='1',WEBMEET_ORDERED='1')
    assert not os.environ.get('RELABEL54')
    if sys.argv[1]=='encode':
        for suffix in sys.argv[2:]:
            encode(suffix)
    elif sys.argv[1] in ('connections86','renames86'):
        assemble(runs/sys.argv[1],'contrast',campaign=sys.argv[1])
    elif sys.argv[1]=='encode86':
        for suffix in sys.argv[3:]:
            encode(suffix,campaign=sys.argv[2])
    else:
        for lane in sys.argv[2:]:
            assert lane in (*writers,'contrast')
            assemble(Path(sys.argv[1]),lane)
