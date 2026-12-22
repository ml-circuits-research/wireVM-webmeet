// Measure full-name pointer availability without retokenizing or repairing any user wording.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {sentences} from '../../../models/common/training/translate.mjs'
import {digest,file,mk,load} from '../backward31/core.mjs'
import {publish,text,lines} from '../drawPlans38/pool.mjs'

const lineage=new URL('../../../tests/lineage/simulation/rename39/',import.meta.url)
const runs=new URL('../../../runs/rename39/',import.meta.url)
const raw=gunzipSync(readFileSync(new URL('fresh-witnesses.jsonl.gz',lineage))).toString()
const manifest=JSON.parse(readFileSync(new URL('fresh.json',lineage),'utf8'))
assert.equal(manifest.witnesses,digest(raw))
const author='subscription/renameauthor39/'
const supplement=process.argv.includes('--codex-missing')
const destination=supplement?'rename39-codex':'subscription/rename39'
const original=load(author+'messages.jsonl')
const packets=load(author+'inputs.jsonl')
const selected=packets.filter(p=>!supplement||existsSync(file(destination+'/part-'+p.i+'.jsonl')))
const source=supplement?selected.flatMap(p=>{
  const items=load(destination+'/part-'+p.i+'.jsonl')
  assert.deepEqual(items.map(r=>r.id),p.ids)
  return items.map((item,key)=>({...item,receipt:{campaign:destination,index:p.i,key}}))
}):original
const drafts=new Map(source.map(q=>[q.id,q]))
const logs=selected.flatMap(p=>lines(readFileSync(new URL((supplement?'codex-read-':'read-')+p.i+'.jsonl',runs),'utf8')))
const byId=new Map(logs.map(r=>[r.id,r]))
if(supplement){
  assert(byId.size>0)
  assert(!original.some(row=>byId.has(row.id)&&row.say))
}else assert.equal(byId.size,manifest.worlds)
assert.equal(byId.size,logs.length)
assert.equal(drafts.size,byId.size)
const accepted=[],failed=[],groups=new Map(),counts={},sources={},errors={},seen=new Set()
const tick=(t,k)=>t[k]=(t[k]??0)+1
const shape=syntax=>digest(sentences(syntax).map(sentence=>sentence.map(w=>[w.type,
  w.slots.map(([k,t,v])=>t==='str'?[k,t]:[k,t,t==='ref'?sentence.findIndex(q=>q.id===v):v])])))
const exposure={texts:0,repeated:0}
for(const w of lines(raw)){
  if(supplement&&!drafts.has(w.id))continue
  const r=byId.get(w.id),draft=drafts.get(w.id)
  assert.equal(r.parent,w.parent)
  assert.equal(r.say,draft.say)
  assert.deepEqual(r.receipt,draft.receipt)
  const complete=!!r.direct?.after
  if(!groups.has(w.parent))groups.set(w.parent,{parent:w.parent,size:w.size,how:w.how,theme:w.theme,
    split:'train',variants:[]})
  const variant={id:w.id,words:w.words,quoted:w.quoted,complete}
  groups.get(w.parent).variants.push(variant)
  for(const k of ['all','words/'+w.words,'quoted/'+w.quoted,'reference/'+w.how,'size/'+w.size,
    'phrase/'+w.words+'/'+w.quoted,'theme/'+w.theme]){
    const item=counts[k]??={requests:0,read:0,whole:0,everyPartOnly:0,somePartOnly:0,noCandidate:0,accepted:0}
    item.requests++
    if(!r.names)continue
    item.read++
    if(r.names.whole)item.whole++
    else if(r.names.parts.every(Boolean))item.everyPartOnly++
    else if(r.names.parts.some(Boolean))item.somePartOnly++
    else item.noCandidate++
    if(complete)item.accepted++
  }
  if(!complete){
    const stage=r.direct?.stage??'draft or reading'
    tick(errors,r.direct?.error??stage)
    failed.push({id:w.id,parent:w.parent,receipt:r.receipt,stage,reason:r.direct?.error??r.error,names:r.names})
    continue
  }
  assert.equal(r.direct.after,digest(w.after))
  assert.equal(r.direct.targets.length,2)
  assert(r.names.whole&&r.direct.replySyntax)
  tick(sources,r.names.source)
  const old=w.scene.objects.find(n=>n.id===w.target).label
  if(seen.has(old))exposure.repeated++
  seen.add(old)
  exposure.texts++
  variant.shape=shape(r.syntax)
  accepted.push({id:w.id,parent:w.parent,split:'train',writer:supplement?'codex':'opus',writerModel:r.author,receipt:r.receipt,
    size:w.size,how:w.how,theme:w.theme,words:w.words,quoted:w.quoted,history:[],scene:w.scene,focus:'',
    say:r.say,syntax:r.syntax,calls:w.calls,after:w.after,reply:w.reply,replySyntax:r.direct.replySyntax,targets:r.direct.targets})
}
assert.equal(accepted.length+failed.length,source.length)
if(!supplement)assert.equal(groups.size,100)
const admissions={},diversity={}
for(const g of groups.values()){
  if(!supplement)assert.equal(g.variants.length,8)
  const positive=g.variants.filter(v=>v.complete)
  g.distinctShapes=new Set(positive.map(v=>v.shape)).size
  tick(admissions,positive.length)
  tick(diversity,g.distinctShapes)
}
mk(destination)
const dir=pathToFileURL(file(destination)+'/')
const hashes={}
function put(name,rows){
  const body=text(rows)
  publish(name,body,dir)
  hashes[name]=digest(body)
}
put('groups.jsonl',[...groups.values()])
put('accepted.jsonl',accepted)
if(failed.length)put('failed.jsonl',failed)
const trace=text(logs),path=new URL('replay.jsonl.gz',dir)
if(!existsSync(path))writeFileSync(path,gzipSync(trace,{level:9}),{flag:'wx'})
assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(trace))
hashes['replay.jsonl']=digest(trace)
const report={witnesses:manifest.witnesses,counts,sources,errors,exposure,admissions,diversity,hashes}
publish('report.json',JSON.stringify(report,null,2)+'\n',dir)
publish('scene.jsonl',text(accepted),supplement?new URL('../rename39-codex/',runs):runs)
console.log({all:counts.all,admissions,sources,errors,hashes})
