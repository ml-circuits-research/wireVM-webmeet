"""Offline lexical strata requested in R98. Training only, never imported by a model."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
import re

from typed import catalogue, digest, encode, folder, here, lineage, parts, pins, read, recover, root, runs, save, versions
from quantity100.training import legacy_files, hashes

baseWords = ('arrow','connect','draw','node')
inflections = ('arrows','arrowed','arrowing','connects','connecting','connected',
               'draws','drawing','drew','drawn','nodes')
wantedWords = set(baseWords + inflections)
legacyPin = '437532734682a0142cf107b2fb13f63e31cf3ed8391358424e640451c4da1256'
patchPin = 'd328c6784b1a6a1245ca72be3aaeec031194806f0c793b106613729a86e0a60c'


def measure(text):
    if not isinstance(text,str) or not text.strip():
        return 'unknown',{}
    hits = Counter(w for w in re.findall(r'[^\W_]+',text.casefold()) if w in wantedWords)
    name = 'exact' if any(w in hits for w in baseWords) else 'inflectedOnly' if hits else 'neither'
    return name, dict(sorted(hits.items()))


def recorded(turn):
    raw = turn.get('say',turn.get('text'))
    if not isinstance(raw,str) or not raw.strip():
        return None
    surface,words = measure(raw)
    tokens = turn.get('sourceOrder')
    sop = None
    if tokens and all(isinstance(t,dict) and isinstance(t.get('value'),str) for t in tokens):
        sop = ' '.join(t['value'] for t in tokens)
    projection,sopWords = measure(sop)
    return dict(text=sha256(raw.encode()).hexdigest(),wording=surface,words=words,
                ordered=projection,orderedWords=sopWords,initialQuestion=bool(turn.get('initialQuestion')))


def select(item, choices):
    # Never choose between two different surface texts on the basis of a word,
    # an action, an author field, or their position in the source files.
    reason = 'syntaxOnly'
    count = len(choices)
    if item.get('message'):
        reduced = [x for x in choices if item['message'] in x['messages']]
        if not reduced:
            return dict(wording='unknown',ordered='unknown',reason='noMessageHashJoin',candidates=count)
        choices,reason = reduced,'syntaxAndMessage'
    if item.get('id'):
        exact = [x for x in choices if item['id']==x['id']]
        if exact:
            choices,reason = exact,reason+'AndId'
    if not choices or len({x['evidence']['text'] for x in choices})!=1:
        return dict(wording='unknown',ordered='unknown',
                    reason='nonUniqueSurface' if choices else 'missingSurface',candidates=count)
    ev = dict(choices[0]['evidence'])
    if len({(x['evidence']['ordered'],encode(x['evidence']['orderedWords'])) for x in choices})>1:
        ev.update(ordered='unknown',orderedWords={})
    if len({x['evidence']['initialQuestion'] for x in choices})>1:
        ev['initialQuestion']=None
    return dict(**ev,reason=reason,candidates=count,matches=len(choices),source=choices[0]['source'])


def source(path,pin,receipt):
    name = path.relative_to(root.parent).as_posix()
    assert digest(path)==pin,(name,'changed source')
    receipt['sources'][name]=pin
    return name


def legacy(wanted, receipt):
    manifest = lineage/'quantity100/overlay.json'
    source(manifest,legacyPin,receipt)
    pinned = read(manifest)['inputReadings']
    matches = defaultdict(list)
    for path in legacy_files():
        name = path.relative_to(root.parent).as_posix()
        source(path,pinned[name],receipt)
        with (gzip.open if path.suffix=='.gz' else open)(path,'rb') as stream:
            for i,line in enumerate(stream):
                doc = json.loads(line)
                cases = doc if isinstance(doc,list) else doc.get('commands',[doc])
                for j,case in enumerate(cases):
                    if case.get('split')!='train' or not case.get('accepted',True):
                        continue
                    multi = isinstance(case.get('turns'),list)
                    turns = case['turns'] if multi else [case]
                    for k,turn in enumerate(turns):
                        if turn.get('split','train')!='train':
                            continue
                        for key in hashes(turn['syntax']):
                            if key not in wanted:
                                continue
                            ev = recorded(turn)
                            if ev is None:
                                continue
                            uid = case.get('id')
                            if multi and uid:
                                uid += '#'+str(k)
                            raw = turn.get('say',turn.get('text'))
                            matches[key].append(dict(id=uid,evidence=ev,messages=tuple(hashes(raw)),
                                                     source=[name,i,j,k]))
    return matches


def patched(union, receipt):
    path = lineage/'long102/packs.json'
    source(path,patchPin,receipt)
    proof = read(path)
    collection = runs/'long102/a/collected/collection.json'
    source(collection,proof['collection'],receipt)
    index = read(collection)['shards']
    for key,e in union.items():
        if not key.startswith('long102/'):
            continue
        doc = index[e['original']]
        assert doc['stem']==key.split('/')[-1] and len(doc['indices'])==e['replaced']
        assert doc['control']==union[e['original']]['trace']
        path = collection.parent/doc['stem']/'scene.jsonl'
        name = source(path,doc['accepted'],receipt)
        values={}
        with path.open('rb') as f:
            for j,(idx,raw) in enumerate(zip(doc['indices'],f,strict=True)):
                case=json.loads(raw)
                assert case['split']=='train' and idx not in values
                values[idx]=(case,[name,j])
        yield key,values


def direct(key,entry,receipt):
    pack = runs/key
    h = read(pack/'input4.json')
    path = runs/h.get('selection',{}).get('scene',pack.name+'/scene.jsonl')
    if pack.name.startswith('relation107-'):
        path = runs/'relation107/replay'/pack.name.removeprefix('relation107-')/'scene.jsonl'
    wanted = entry['accepted']
    name = source(path,wanted,receipt)
    source(pack/'overlap.json',h['overlap'],receipt)
    lock = read(pack/'overlap.json')
    assert lock['accepted']==h['accepted']==wanted
    excluded=set(lock['excludeParents'])
    mapping = None
    if excluded and not lock.get('alreadyFiltered'):
        index = pack/'source-indices.jsonl'
        source(index,h['selection']['mapping'],receipt)
        with index.open('rb') as f:
            mapping = list(map(json.loads,f))
    rows=0
    with path.open('rb') as stream:
        for i,line in enumerate(stream):
            if mapping is not None:
                address=mapping[i]
                assert address['sceneIndex']==i and address['sceneHash']==sha256(line).hexdigest()
                if address['split']!='train':
                    assert address['trainIndex'] is None
                    continue
                assert address['trainIndex']==rows
            case = json.loads(line)
            assert case['split']=='train' and case['parent'] not in excluded
            rows+=1
            yield case,[name,i]
    assert rows==entry['rows']


def joined(item,case,location,method):
    assert item['syntax'] in hashes(case['syntax']), (location,item['i'])
    assert item['id']==case['id'], (location,item['id'],case['id'])
    if method=='ordered':
        for k in ('parent','writer'):
            assert item[k]==case[k],(location,k)
    ev=recorded(case)
    if not ev:
        return dict(wording='unknown',ordered='unknown',reason='noSurface',source=location)
    if item.get('message'):
        assert item['message'] in hashes(case['say'])
    result = dict(**ev,reason=method,source=location)
    if case.get('kind') in ('whole','pieces'):
        result.update(unit=case['kind'],situation=case['situation'],turn=case['turn'])
    return result


def partition(union,worker,n):
    accepted=[k for k,e in union.items() if 'accepted' in e]
    if worker==0:
        return [k for k,e in union.items() if 'accepted' not in e]
    return accepted[worker-1::n-1]


def data(tag,n):
    _,union,_=catalogue()
    structural=parts(tag,n)
    directory=folder(tag)/'words'
    arrived={}
    for i in range(n):
        receipt=read(directory/f'{i}.json')
        assert receipt['code']==versions([here/'wording.py'])
        assert receipt['worker']==i and receipt['n']==n and receipt['pins']==pins
        assert list(receipt['packs'])==partition(union,i,n)
        for k,v in receipt['packs'].items():
            assert v['typed']==structural[k]['data'] and digest(directory/v['file'])==v['data']
            arrived[k]=v
    for key,proof in structural.items():
        with gzip.open(directory/arrived[key]['file']) as stream:
            rows=[]
            for i,(typed,words) in enumerate(zip(recover(tag,proof),map(json.loads,stream),strict=True)):
                assert typed['i']==words['i']==i and typed['syntax']==words['syntax']
                rows.append({**typed,**words})
        yield key,proof,rows


def main():
    ap = ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('worker',type=int)
    ap.add_argument('n',type=int)
    args=ap.parse_args()
    tag,worker,n=args.tag,args.worker,args.n
    assert n>1 and 0<=worker<n
    _,union,_=catalogue()
    proof=parts(tag,n)
    work=partition(union,worker,n)
    output=folder(tag)/'words'
    receipt=dict(worker=worker,n=n,pins=pins,code=versions([here/'wording.py']),sources={},packs={})
    if worker==0:
        remap=dict(patched(union,receipt))
        wanted={x['syntax'] for k in work for x in recover(tag,proof[k]) if x['i'] not in remap.get(k,{})}
        originals=legacy(wanted,receipt)
    for key in work:
        typed=recover(tag,proof[key])
        if worker==0:
            rows=[joined(x,*remap[key][x['i']],'long102') if x['i'] in remap.get(key,{})
                  else select(x, originals.get(x['syntax'],[])) for x in typed]
        else:
            rows=[joined(x,*loc,'ordered') for x,loc in zip(typed,direct(key,union[key],receipt),strict=True)]
        for x,y in zip(typed,rows,strict=True):
            y.update(i=x['i'],syntax=x['syntax'])
            if 'unit' not in y:
                y['unit']='ordinary' if y.get('text') else 'unknown'
        item=dict(rows=len(rows),typed=proof[key]['data'],file=proof[key]['file'],
                  wording=dict(Counter(x['wording'] for x in rows)),
                  ordered=dict(Counter(x['ordered'] for x in rows)),
                  reason=dict(Counter(x['reason'] for x in rows)))
        item['data']=save(output/item['file'],gzip.compress(b''.join(encode(x)+b'\n' for x in rows),compresslevel=3,mtime=0))
        receipt['packs'][key]=item
        print(key,item['wording'],item['reason'],flush=True)
    assert receipt['code']==versions([here/'wording.py'])
    print(save(output/f'{worker}.json',encode(receipt)+b'\n'))


if __name__=='__main__':
    main()
