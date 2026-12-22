// Read structured author output only. Check keys, presence and order, without another model.
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {file,load,put,digest} from '../backward31/core.mjs'
import {answer} from './result.mjs'
const [mode,flag]=process.argv.slice(2)
const campaign={infer:'inferauthor38',draw:'drawauthor38'}[mode]
assert(campaign)
const path='subscription/'+campaign+'/'
const packets=load(path+'inputs.jsonl')
const plans=load(path+'plans.jsonl')
const index=new Map(plans.map(t=>[t.id,t]))
const [allocation]=load(path+'allocation.json')
assert.equal(digest(packets),allocation.inputs)
assert.equal(digest(plans),allocation.plans)
let complete=0
const result=[],valid=[],stats=[],pending=[]
const groups={}
const slot=(i,n)=>Math.min(4,Math.floor(i*5/n))
for(const p of packets){
  const src=path+'part-'+p.i+'.jsonl'
  if(!existsSync(file(src))){pending.push(p.i);continue}
  const [record]=load(src)
  assert.equal(record.request,digest(p.body))
  assert.deepEqual(record.ids,p.ids)
  const n=p.ids.length
  const {items,format}=answer(record,p.ids)
  const ok=items.filter(a=>typeof a?.say==='string'&&a.say.trim()).length
  const g=groups[n]??={packets:0,offered:0,returned:0,priorRequired:0,priorReturned:0,ms:0,positions:Array.from({length:5},()=>[0,0])}
  g.packets++;g.offered+=n;g.returned+=ok;g.ms+=record.ms
  stats.push({packet:p.i,width:n,model:record.model,request:record.request,elapsed:record.ms,valid:ok,format})
  complete++
  for(const [key,id] of p.ids.entries()){
    const v=items[key]
    const spec=index.get(id)
    const meta={id,parent:spec.parent,receipt:{campaign,index:p.i,key}}
    const pair=g.positions[slot(key,n)]
    pair[1]++
    if(spec.history?.length)g.priorRequired++
    if(typeof v?.say!=='string'||!v.say.trim()){
      result.push({...meta,error:v?.error??record.error??'missing reply'})
      continue
    }
    pair[0]++
    const row={...meta,say:v.say.trim()}
    if(mode==='infer'){
      const [,axis,score]=spec.parent.split('-')
      assert(Number(score)>=1&&Number(score)<=5)
      Object.assign(row,{axis,score:Number(score),question:spec.question})
    }else{
      if(Array.isArray(v.prior)&&v.prior.every(s=>typeof s==='string'))row.prior=v.prior
      if(spec.history?.length&&row.prior?.length===spec.history.length)g.priorReturned++
    }
    result.push(row)
    valid.push(row)
  }
}
for(const g of Object.values(groups))g.msPerReturned=g.returned?Math.round(g.ms/g.returned):null
console.log(JSON.stringify({campaign,complete,total:packets.length,valid:valid.length,pending:pending.length,groups}))
if(flag==='--progress')process.exit(0)
assert(!pending.length&&result.length===plans.length)
function save(path,items){
  if(existsSync(file(path))||flag==='--check')assert.deepEqual(load(path),items)
  else put(path,items)
}
save(path+'messages.jsonl',result)
save(path+'timings.jsonl',stats)
save(path+'counts.json',[{campaign,groups,total:result.length,valid:valid.length}])
const destination=new URL('../../../runs/'+(mode==='draw'?'drawPlans38':'infer38')+'/',import.meta.url)
mkdirSync(destination,{recursive:true})
const filename=new URL('messages.jsonl',destination)
const data=(mode==='draw'?result:valid).map(t=>JSON.stringify(t)).join('\n')+'\n'
if(existsSync(filename))assert.equal(readFileSync(filename,'utf8'),data)
else if(flag!=='--check')writeFileSync(filename,data,{flag:'wx'})
