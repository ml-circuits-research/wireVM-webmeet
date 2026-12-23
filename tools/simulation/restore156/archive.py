"""Archive stage headers and compact row receipts without copying model inputs."""
from argparse import ArgumentParser
from io import BytesIO
from inventory import folder,save,lineage,sha,token,encode,read,json,digest,gzip,here
from input import manifest,selected,directory,selection
from run import methods
from report import inspect

def archive(tag):
    destination=lineage/'restore156'
    corpus=manifest()
    stage=folder(tag)
    report=read(stage/'report.json')
    assert report['selection']==selection and report['stage']==tag
    assert report['code']==methods() and report['report']==digest(here/'report.py')
    headers={}
    for path in [directory/'inventory.json',stage/'report.json']:
        headers[path.name]=save(destination/path.name,path.read_bytes())
    assert headers['inventory.json']==selection
    records={}
    for rel,pin in report['lanes'].items():
        source=stage/rel
        assert digest(source)==pin
        headers[rel]=save(destination/rel,source.read_bytes())
        lane=read(source)
        for key,entry in lane['packs'].items():
            assert key not in records
            records[key]=(lane['runtime'],entry)
    assert set(records)==set(corpus['packs'])
    buffer=BytesIO()
    count=0
    # One checksum binds the full row to the replay byte stream, another
    # to the original lineage record. Canonical row order is inventory order.
    with gzip.GzipFile(fileobj=buffer,filename='',mode='wb',mtime=0,compresslevel=6)as sink:
        for pack_index,(key,proof)in enumerate(corpus['packs'].items()):
            runtime,info=records[key]
            body=stage/key/'replay.jsonl.gz'
            assert digest(body)==info['data']
            assert proof['inventory']==info['inventory']
            with gzip.open(body,'rb')as rows:
                for e,line in zip(selected(key,proof),rows,strict=True):
                    r=json.loads(line)
                    inspect(r,e,runtime)
                    item=dict(pack=pack_index,i=r['i'],origin=token(e),receipt=sha(line),
                              category=r['category'],form=e['form'],history=e['history'],
                              stage=r['stage'],status=r['status'],ops=r['ops'])
                    if 'issue'in r:item['issue']=r['issue']
                    if 'ancestor'in r:
                        q=r['ancestor']
                        item['ancestor']=[q['ordinal'],q['changed']]
                    if 'projection'in r:
                        p=r['projection']
                        item['offers']=[p['old'],p['mapped'],p['current']]
                    if 'original'in r:
                        item['input']=r['original']
                        item['match']=[r.get('prefix')==r['original'],r.get('baseline',{}).get('final')==r['full']]
                    if 'current'in r:item['projected']=r['current']['prefix']
                    if r['stage']=='verified':
                        item['moved']=[r['current']['moved'],r['mapping']['changed']]
                        item['lengths']=[r['baseline']['positions'],r['current']['positions']]
                        item['presentation']=r['renderChanged']
                        item['targets']=r['remapped']
                    sink.write(encode(item)+b'\n')
                    count+=1
    assert count==report['all']['counts']['rows']
    raw=buffer.getvalue()
    meta=dict(version='restore156.archive.v1',headers=headers,rows=count,
        packKeys=list(corpus['packs']),data=save(destination/'receipts.jsonl.gz',raw),
        bytes=len(raw),archive=digest(here/'archive.py'))
    print(save(destination/'archive.json',encode(meta)+b'\n'),count,len(raw))

if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('tag')
    archive(parser.parse_args().tag)
