"""Archive diagnostics and traces, leaving the development-only tensors local."""
from argparse import ArgumentParser

from sources import digest,encode,epochs,files,folder,here,lineage,read,root,save
from collect import records

fixed={
  'pairs96-paths100.json':'ae8b80d8eea8e6e37cb88d65bf17f3f93d460c94e4e464e67acb249233463fb7',
  'development/proof.json':'cd09ff5ce5aa7178b2fa57df1eef121435704db723b9ef8e41d292ae8a72ba9d',
  'mentions/pairs96-paths100/report.json':'15b4dd20c5e6f6d152f110c624e7dc32bb72f27694cc85dcbcd47c81ec000eb3',
  'unsplit/report.json':'3629962c4c2270ae0d8bd367530169f58a4a86a1593ce42a256c43046b21c731'}


def main():
    cli=ArgumentParser()
    cli.add_argument('tag')
    tag=cli.parse_args().tag
    local=folder(tag)
    target=lineage/'prefix128'/tag
    meta=dict(stage='prefix128',tag=tag,source=str(local.relative_to(root)),files={},retained={},
              scripts=files(sorted(p for p in here.rglob('*') if p.suffix in ('.py','.mjs','.txt'))))

    def copy(name,expected):
        original=local/name
        assert digest(original)==expected,name
        meta['files'][name]=save(target/name,original.read_bytes())

    for name,expected in fixed.items():
        copy(name,expected)
    master,dev,order,live=[read(local/x) for x in fixed]
    assert master['assembler']==digest(here/'collect.py')
    assert master['stages']==['pairs96','paths100']
    assert order['receipts']==master['parts'] and live['probes']==master['parts']['dev']
    assert live['cohort']['proof']==fixed['development/proof.json']
    for receipt in (order['method'],live['code'],dev['encoding']):
        for name,pin in receipt.items():
            assert digest(root/name)==pin,name
    for name,h in dev['outputs'].items():
        name='development/'+name
        assert digest(local/name)==h
        meta['retained'][name]=h
    for split,scope in order['folds'].items():
        copy('mentions/pairs96-paths100/'+split+'.jsonl.gz',scope['trace'])
    copy('unsplit/development.jsonl.gz',live['trace'])
    for part,stages in master['parts'].items():
        split='development' if part=='dev' else 'train'
        for stage,pin in stages.items():
            _,proof,receipt=records(tag,stage,part)
            assert receipt==pin and proof['archive']==epochs[stage]
            key=f'{split}/{stage}/part-{part}'
            copy(key+'.json',pin)
            copy(key+'.jsonl.gz',proof['trace'])
    print('Archived',len(meta['files']),'files,',sum((target/name).stat().st_size for name in meta['files']),
          'bytes with',len(meta['retained']),'local artifacts')
    print(target,save(target/'manifest.json',encode(meta)+b'\n'))


if __name__=='__main__':
    main()
