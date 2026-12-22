// Reuse the original training probes across all four applications of each projection.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {unpack} from '../../../models/common/archive.mjs'
import {argumentProjection} from '../../../models/common/binding.mjs'
const [mode,tranche]=process.argv.slice(2)
const root=new URL('../../../runs/',import.meta.url)
const get=path=>readFile(new URL(path,root))
const sha=x=>createHash('sha256').update(x).digest('hex')
const metadata=JSON.parse(await get('fit31/input1.json')).menu
const suffix=mode==='toolVSS'?'sum':'copied'
const checks=[]
for(const arm of ['all','linked']){
  const key=[mode,'transfer32',tranche,arm].join('-')
  const raw=await get('transfer32/'+key+'.json')
  const fitted=JSON.parse(raw)
  assert(fitted.parity.length)
  for(const seed of [0,731,732,733]){
    const name=seed?key+'-'+seed:key
    const bytes=await get('transfer32/'+name+'.zip')
    const cfg=JSON.parse(await get('transfer32/'+name+'.json'))
    const files=await unpack(Uint8Array.from(bytes).buffer)
    const parent=seed?'web31/'+mode+'-web31-input1-backward-'+seed+'.zip':
      '../models/'+mode+'/weights/candidates/exchanges-v1/'+mode+'-input1-'+suffix+'.zip'
    const source=await get(parent)
    const body=(await unpack(Uint8Array.from(source).buffer)).get('weights')
    const manifest=files.get('manifest.json')
    assert.equal(sha(bytes),cfg.sha256)
    assert.equal(sha(source),cfg.params.backbone)
    assert.deepEqual(manifest.simulation,cfg.params)
    assert.deepEqual(manifest.binding,fitted.binding.coordinates)
    if(seed)assert.equal(cfg.params.recipe,sha(raw))
    const joined=new Uint8Array(files.get('weights'))
    assert.deepEqual(joined.slice(0,body.byteLength),new Uint8Array(body))
    assert.equal(Buffer.from(joined.slice(body.byteLength)).toString('base64'),fitted.binding.float32le)
    const project=argumentProjection(files,metadata)
    assert.equal(project.ordered,arm==='linked')
    let maxError=0
    for(const {op,slot,query,order,a,b,good,bad,current,prior,gap} of fitted.parity){
      const score=project(query,order)
      const diff=score(op,slot,a,good,current,prior)-score(op,slot,b,bad,current,prior)
      maxError=Math.max(maxError,Math.abs(diff-gap))
      assert(Math.abs(diff-gap)<1e-8)
    }
    checks.push({name,sha256:cfg.sha256,probes:fitted.parity.length,maxError})
  }
}
await writeFile(new URL('transfer32/'+mode+'-'+tranche+'.parity.json',root),JSON.stringify(checks,null,2)+'\n',{flag:'wx'})
console.log(checks)
