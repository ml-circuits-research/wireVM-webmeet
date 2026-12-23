// Offline release checks. Point WIREVSS_REVIEW_ROOT at the staged nlu-demo overlay.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const stage='progress122'
const review=resolve(process.env.WIREVSS_REVIEW_ROOT??join(root,'../nlu-demo'),
  'benchmarks/webmeet/scripts/context')
const {releasedLinks}=await import(pathToFileURL(join(review,'learned-links.mjs')).href)
const hash=s=>createHash('sha256').update(s).digest('hex')
const read=async name=>JSON.parse(await readFile(join(root,'tests/lineage/simulation',stage,name)))
const schedule=await read('schedule.json')
const doc=await read('packs.json')
const study={kind:'progress',control:'paths100'}
const metadata={registry:hash(JSON.stringify(doc)),version:doc.version,features:doc.features,
  hidden:24,width:8*Math.ceil(doc.features.length/8)}
const menu=JSON.parse(await readFile(join(root,'tests/lineage/simulation/product38/menu.json')))
const n=menu.operations.length
const info={mode:'wireVSS',variant:'twice',roles:doc.roles,
  simulation:{progress:structuredClone(metadata),
    joint:{source:doc.parent,schedule:doc.epochs,progress:structuredClone(metadata)}},
  tensors:{'op.weight':{shape:[n,192]},
    'progress.0.weight':{shape:[24,metadata.width]},'progress.0.bias':{shape:[24]},
    'progress.2.weight':{shape:[n,24]},'progress.2.bias':{shape:[n]}}}

test('Review activates only the progress module for its registered continuation',async()=>{
  const src=await readFile(join(review,'build-review.mjs'),'utf8')
  assert(src.includes("for(const kind of ['agreement','outcomes','progress'])"))
  const asset=await releasedLinks(root,study,schedule,info)
  assert.equal(asset.path,'tools/simulation/progress122/runtime.mjs')
  assert.equal(hash(asset.bytes),schedule.progress.runtime)
  assert.deepEqual(Object.keys(asset).sort(),['bytes','path'])
  assert.equal(await releasedLinks(root,{kind:'contrast'},null,null),undefined)
})

test('Review rejects a different feature order, source or hidden tensor shape',async()=>{
  for(const alter of [
    x=>x.simulation.progress.features.reverse(),
    x=>x.simulation.joint.progress.width++,
    x=>x.simulation.joint.schedule.reverse(),
    x=>x.roles.reverse(),
    x=>x.tensors['progress.0.weight'].shape[1]--,
    x=>x.tensors['progress.0.bias'].shape[0]++,
    x=>x.tensors['progress.2.weight'].shape[0]--,
    x=>x.tensors['progress.2.bias'].shape[0]++,
    x=>x.mode='toolVSS'
  ]){
    const bad=structuredClone(info)
    alter(bad)
    await assert.rejects(releasedLinks(root,study,schedule,bad))
  }
  await assert.rejects(releasedLinks(root,{...study,control:'pairs96'},schedule,info))
  for(const key of ['runtime','selection','reference']){
    const bad=structuredClone(schedule)
    bad.progress[key]='substitution'
    await assert.rejects(releasedLinks(root,study,bad,info))
  }
})
