"""Canonical editor recipes. Rebuild and verify directly from a dataset checkout."""
import csv
import gzip
from heapq import merge
from hashlib import sha256
import io
import json
import os
from pathlib import Path
from collections import Counter
from itertools import groupby
import re

HERE=Path(__file__).resolve().parent
ROOT=Path(os.environ.get('SOP_LLM_DATASET',HERE.parents[3]/'sop-llm-dataset')).resolve()
PIN=json.loads((HERE/'sources.json').read_text())
DATA=ROOT/'datasets/common/assistant/editor-circuits-v1'

def locate(name):
    # Keep logical contract names stable for existing checksums.
    if name=='browser/effect-profile.mjs':
        return HERE.parents[2]/'wireVMTools/common/effect-profile.mjs'
    kind,path=name.split('/',1)
    hits=[d/path for d in (ROOT/kind).iterdir() if (d/path).exists()]
    if len(hits)!=1: raise ValueError(f'Expected one owner of {name}, got {hits}')
    return hits[0]

FIELDS='order split source session turn example paired_board initial_world text syntax calls'.split()
INDEX='source split part rows sha256 schema_sha256 menu_sha256'.split()
SPLITS=('train','dev','test')


def digest(raw):
    return sha256(raw).hexdigest()


def contracts():
    config=json.loads(locate('worlds/editor/application.json').read_text())
    assembly=json.loads((ROOT/'schemas/common/assembly.json').read_text())
    def original(name):
        # editor-circuits-v1 predates the optional connector fields. Rebuild
        # its exact contract, including the original browser effect table.
        if name in ('browser/effect-profile.mjs','schemas/worlds/editor/drawing.sop'):
            return (HERE/'archive'/Path(name).name).read_bytes()
        if name not in assembly:return locate(name).read_bytes()
        return b''.join((ROOT/p).read_bytes() for p in assembly[name])
    def stamp(files):
        h=sha256()
        for name in files:
            h.update((name+'\0'+digest(original(name))+'\n').encode())
        return h.hexdigest()
    schema=['schemas/wirevm.sop',*('schemas/worlds/editor/'+k+'.sop' for k in config['schemas']),
            *('schemas/tools/'+k+'.sop' for k in config['tools']),
            'worlds/editor/modules.sop','worlds/editor/effects.sop','worlds/editor/state.sop','browser/effect-profile.mjs']
    menu=['worlds/editor/application.json',*('worlds/editor/'+k+'.sop' for k in config['catalogs']),
          'worlds/editor/domains.sop','worlds/editor/palette.csv','worlds/drawing/catalog.csv']
    return stamp(schema),stamp(menu+schema)


def line(values):
    out=io.StringIO()
    csv.writer(out,lineterminator='\n').writerow(values)
    data=out.getvalue().encode()
    if data.count(b'\n')!=1 or b'\r' in data:raise ValueError('A recipe occupies one physical line')
    return data


def metadata(root=DATA):
    schema,menu=contracts()
    index=root/'manifest.csv'
    spec=json.loads((root/'edition.json').read_text())
    if spec['manifest']!=digest(index.read_bytes()) or spec['schema']!=schema or spec['menu']!=menu:
        raise ValueError('Editor recipe contract or index changed')
    if root==DATA and spec!=PIN['edition']:
        raise ValueError('Recipe edition differs from the pinned source')
    return spec


def rows(root=DATA,splits=SPLITS):
    """Stream the entire edition in original sequence order, checking every shard."""
    spec=metadata(root)
    parts={}
    with (root/'manifest.csv').open() as f:
        for m in csv.DictReader(f):
            source,split,part=m['source'],m['split'],m['part']
            paths=parts.setdefault((source,split),[])
            if not source.replace('-','').isalnum() or split not in SPLITS or part!=f'{len(paths):05}.csv.gz':
                raise ValueError(m)
            if (m['schema_sha256'],m['menu_sha256'])!=(spec['schema'],spec['menu']):raise ValueError(m)
            paths.append(m)
    def module(files):
        for m in files:
            path=locate('datasets/assistant/editor-circuits-v1/'+m['source'])/m['split']/m['part']
            with gzip.open(path,'rb') as fp:
                data=fp.read()
            lines=data.splitlines(keepends=True)
            if digest(data)!=m['sha256'] or lines[0]!=line(FIELDS) or not 1<=int(m['rows'])==len(lines)-1<=999:
                raise ValueError(path)
            for raw in lines[1:]:
                row=dict(zip(FIELDS,next(csv.reader([raw.decode()])),strict=True))
                if row['source']!=m['source'] or row['split']!=m['split']:raise ValueError(path)
                yield int(row.pop('order')),raw,row
    h=sha256(line(FIELDS))
    selected=set(splits)
    if not selected or not selected.issubset(SPLITS):raise ValueError('Unknown split')
    full=selected==set(SPLITS)
    seen=Counter()
    last=-1
    streams=(module(part) for (_,split),part in parts.items() if split in selected)
    for i,(at,raw,row) in enumerate(merge(*streams,key=lambda r:r[0])):
        if at<=last or (full and at!=i):raise ValueError('Broken sequence')
        seen[row['split']]+=1
        last=at
        if full:h.update(raw)
        yield raw,row
    if any(seen[split]!=spec['rows'][split] for split in selected):raise ValueError('Split size changed')
    if full and h.hexdigest()!=spec['stream']:raise ValueError('Changed recipe stream')


def groups(splits,root=DATA):
    current=[]
    for _,row in rows(root,splits):
        if row['split'] not in splits:continue
        if row['turn']=='0':
            if current:yield current
            current=[]
        if row['paired_board']=='1':row['paired_board']=True
        elif row['paired_board']=='0':row.pop('paired_board')
        else:raise ValueError('Unknown board marker')
        if not row['initial_world']:row.pop('initial_world')
        if (not current)!=('initial_world' in row) or int(row['turn'])!=len(current):
            raise ValueError('Incomplete session')
        if current and any(row[k]!=current[0][k] for k in ('split','source','session')):
            raise ValueError('Mixed session')
        current.append(row)
    if current:yield current


# Keep the original comparison exclusions at session boundaries.
RESERVED=re.compile(r'\$(field\.hobby|kind\.group)(?![\w.-])')

def extras(name, splits):
    root=locate('datasets/assistant/editor-capabilities-v1/'+name)
    index=(root/'manifest.csv').read_bytes()
    if digest(index)!=PIN['supplements'][name]:
        raise ValueError('Unverified supplement '+name)
    def stream():
        for part in csv.DictReader(io.StringIO(index.decode())):
            if part['split'] not in splits: continue
            raw=gzip.decompress((root/part['path']).read_bytes())
            if digest(raw)!=part['sha256'] or raw.count(b'\n')!=int(part['rows'])+1:
                raise ValueError(part)
            for row in csv.DictReader(io.StringIO(raw.decode())):
                if row['split']!=part['split']:raise ValueError('Unexpected split')
                yield dict(row,module=name,source=name)
    for _,rows in groupby(stream(),key=lambda r:(r['split'],r['session'])):
        session=list(rows)
        if any(int(r['turn'])!=i for i,r in enumerate(session)):raise ValueError('Incomplete supplement')
        yield session

def training_groups(enabled,splits=('train','dev'),probe=False):
    if not set(splits)<=set(('train','dev')):raise ValueError('Evaluation data excluded')
    owners={name:locate('datasets/assistant/editor-circuits-v1/'+name).parents[2].name
            for name in {m['source'] for m in csv.DictReader((DATA/'manifest.csv').read_text().splitlines())}}
    for part in splits:
        sampled=set()
        wanted=set(owners.values()).intersection(enabled)
        for group in groups([part]):
            first=group[0]
            owner=owners[first['source']]
            if owner not in enabled or (probe and owner in sampled):continue
            if part!='train' and first['source'] in PIN['weak_labels']:continue
            if any(RESERVED.search(r['calls']) for r in group):continue
            # Keep complete histories. If a module is absent, do not replay a
            # session that depends on its effects as though it were complete.
            if 'misc' not in enabled and any('tool.dialog-reply' in r['calls'] for r in group):continue
            if 'diagram' not in enabled and any('tool.draw-' in r['calls'] for r in group):continue
            if 'profiling' not in enabled and any(re.search(r'tool.dialog-(?!reply)',r['calls']) for r in group):continue
            if probe and (len(group)>20 or not any(r['example']!='context' for r in group)):continue
            sampled.add(owner)
            yield group
            if probe and sampled==wanted:break
        for name in PIN['supplements']:
            root=locate('datasets/assistant/editor-capabilities-v1/'+name)
            owner=root.parents[2].name
            if owner=='common':
                if not {'knowledge','profiling'}<=set(enabled):continue
            elif owner not in enabled:continue
            for group in extras(name,[part]):
                if any(RESERVED.search(r['calls']) for r in group):raise ValueError('Reserved target')
                yield group
                if probe:break

if __name__=='__main__':
    seen=Counter()
    for g in groups(SPLITS):
        for r in g:seen[r['split']]+=r['example']!='context'
    for k in PIN['supplements']:
        print(k,sum(len(g) for g in extras(k,SPLITS)))
    print('Verified',metadata()['stream'],dict(seen))
