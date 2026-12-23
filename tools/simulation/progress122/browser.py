"""Prepare two guarded review-builder files in a fresh directory."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path

folder = Path('benchmarks/webmeet/scripts/context')
baseline = {
    'build-review.mjs':'243580790f0188f5dfa4ab42af6c2f6bca96911ce71c745313939dc87ff9a67e',
    'learned-links.mjs':'3ae4a5c12fbea9fc2a3fc097707d8bb81195f1bc9131950d157cbb61abd7a03b',
}


def render(root):
    patched = {}
    for name,pin in baseline.items():
        raw = (root/folder/name).read_bytes()
        if sha256(raw).hexdigest()!=pin:
            raise ValueError('Unrecognized review builder source '+name)
        patched[name] = raw.decode()

    def edit(name,anchor,new):
        if patched[name].count(anchor)!=1:
            raise ValueError('Missing or repeated patch anchor in '+name)
        patched[name] = patched[name].replace(anchor,new)

    edit('build-review.mjs',"['agreement','outcomes']","['agreement','outcomes','progress']")
    module = 'learned-links.mjs'
    edit(module,'const configs={',"""const configs={
  progress:{folder:'progress122',table:'features',version:'progress122.visible.v1'},""")
    edit(module,'  assert.deepEqual(params[study.kind],metadata)',"""  if(study.kind==='progress'){
    assert.equal(schedule.stage,'progress122')
    assert.equal(study.control,'paths100')
    assert.equal(slot.reference,doc.reference)
    assert.deepEqual(slot.epochs,doc.epochs)
    assert.deepEqual(Object.keys(doc.packs),Object.keys(schedule.sources))
    assert.equal(new Set(doc.features).size,doc.features.length)
    metadata.width=8*Math.ceil(doc.features.length/8)
    assert(metadata.width<=2048)
    metadata.hidden=24
  }
  assert.deepEqual(params[study.kind],metadata)""")
    edit(module,"  if(study.kind==='agreement'){","""  if(study.kind==='progress'){
    assert.deepEqual(info.roles,doc.roles)
    const n=tensors['op.weight'].shape[0]
    assert.deepEqual(tensors['progress.0.weight'].shape,[metadata.hidden,metadata.width])
    assert.deepEqual(tensors['progress.0.bias'].shape,[metadata.hidden])
    assert.deepEqual(tensors['progress.2.weight'].shape,[n,metadata.hidden])
    assert.deepEqual(tensors['progress.2.bias'].shape,[n])
  }else if(study.kind==='agreement'){""")
    return patched


if __name__=='__main__':
    cli = ArgumentParser()
    cli.add_argument('--check',action='store_true')
    cli.add_argument('destination',type=Path)
    cli.add_argument('source',type=Path,help='nlu-demo root')
    args = cli.parse_args()
    result = render(args.source)
    if not args.check:
        args.destination.mkdir(parents=True,exist_ok=False)
        (args.destination/folder).mkdir(parents=True,exist_ok=False)
    for key,text in result.items():
        print(folder/key,baseline[key],sha256(text.encode()).hexdigest())
        if not args.check:
            with (args.destination/folder/key).open('x') as f:
                f.write(text)
