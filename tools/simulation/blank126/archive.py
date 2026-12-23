"""Publish only compact supervision evidence. Keep all local per-row sources intact."""
from argparse import ArgumentParser

from typed import digest, encode, folder, here, lineage, pins, read, root, save
from default import control


def main():
    ap=ArgumentParser()
    ap.add_argument('tag')
    ap.add_argument('n',type=int)
    args=ap.parse_args()
    source=folder(args.tag)
    target=lineage/'blank126'/args.tag
    manifest=dict(tag=args.tag,pins=pins,archiver=digest(here/'archive.py'),retained={},files={})

    def copy(name,key=None):
        f=source/name
        if key is not None:
            assert digest(f)==key, name
        manifest['files'][name]=save(target/name,f.read_bytes())

    def retain(name,key):
        assert digest(source/name)==key, name
        manifest['retained'][name]=key

    report=read(source/'report/receipt.json')
    assert report['pins']==pins
    for k,v in pins.items():
        assert digest(lineage/k/'schedule.json')==v
    copy('report/receipt.json',control)
    copy('report/matrix.jsonl.gz',report['matrix'])
    for stage,pin in report['stages'].items():
        copy('report/'+stage+'.json',pin)
    for name,key in report['inputs'].items():
        copy(name,key)
    for group in ('typed','words'):
        for i in range(args.n):
            name=f'{group}/{i}.json'
            assert manifest['files'][name]==report['inputs'][name]
            d=read(source/name)
            assert d['n']==args.n and d['worker']==i
            for item in d['packs'].values():
                retain(group+'/'+item['file'],item['data'])
    board=read(source/'board/receipt.json')
    copy('board/rows.json.gz',board['rows'])
    extra=read(source/'default/check.json')
    assert extra['report']==control and extra['schedules']==pins
    copy('default/check.json')
    copy('default/graph.jsonl.gz',extra['evidence'])
    for record in (extra,report):
        for name,pin in record['code'].items():
            assert digest(root/name)==pin,name
    manifest['retainedRoot']=str(source.relative_to(root))
    total=sum((target/k).stat().st_size for k in manifest['files'])
    print(len(manifest['retained']),'local row files,',len(manifest['files']),'archived files,',total,'bytes')
    print(target,save(target/'manifest.json',encode(manifest)+b'\n'))


if __name__=='__main__':
    main()
