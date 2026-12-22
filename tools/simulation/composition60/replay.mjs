// Offline authoring only. Keep failed bindings, wrong effects and both sides of the exchange.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {openModel} from '../../../models/common/release.mjs'
import {exchangeProjection} from '../../../models/common/exchanges.mjs'
import {policy} from '../arms.mjs'
import {replay} from '../lookup41/replay-plan.mjs'
import {load,digest,file} from '../backward31/core.mjs'

const [writer,out]=process.argv.slice(2)
assert(['opus','sol'].includes(writer))
const folder='subscription/composeauthor60/'
const packets=load(folder+'inputs.jsonl')
const allocation=load(folder+'allocation.json')[0]
assert.equal(digest(packets),allocation.inputs)
const raw=gunzipSync(readFileSync(file('../composition60/plans.jsonl.gz'))).toString()
assert.equal(digest(raw),allocation.source)
const plans=new Map(raw.trimEnd().split('\n').map(JSON.parse).filter(x=>x.split==='train').map(x=>[x.id,x]))
assert.equal(plans.size,allocation.n)
const inputs=[]
for(const packet of packets){
  const name=writer==='opus'?(packet.i===1?'subscription/composeretry60/part-0':folder+'part-'+packet.i):folder+'sol-'+packet.i
  const result=load(name+'.jsonl')[0]
  assert.equal(result.request,digest(packet.body))
  assert.deepEqual(result.ids,packet.ids)
  if(writer==='opus')assert.equal(result.num_turns,1)
  assert.equal(result.output.length,result.ids.length)
  for(const [i,parent] of result.ids.entries()){
    const response=result.output[i]
    inputs.push({id:parent+'-'+writer,origin:parent,parent,writer:result.model,say:response.say,packet:packet.i,index:i})
  }
}
assert.equal(new Set(inputs.map(r=>r.parent)).size,plans.size)
const web=new URL('../../../../nlu-demo/docs/build/nlu/',import.meta.url)
const bundle=new URL('../../../../soplang-nlu/portableLib/dist/soplang-nlu.mjs',import.meta.url)
const sha=b=>createHash('sha256').update(b).digest('hex')
const readerInfo=JSON.parse(readFileSync(new URL('../../../../soplang-nlu/tests/fixtures/webmeet/after.json',import.meta.url)))
const model=readFileSync(new URL('rvss.zip',web))
assert.equal(sha(model),readerInfo.model)
assert.equal(sha(readFileSync(bundle)),readerInfo.bundle)
const old=globalThis.fetch
globalThis.fetch=async loc=>{
  const u=new URL(loc)
  assert.equal(u.protocol,'file:')
  return new Response(readFileSync(new URL(u.pathname.split('/').at(-1),web)))
}
const lib=await import(bundle)
const reader=await lib.createReader({strategy:lib.rvss,readings:1,modelUrl:Uint8Array.from(model).buffer})
globalThis.fetch=old
const cache=new Map()
async function read(text){
  if(!cache.has(text)){
    const r=await reader.propose(text)
    if(!r.candidates.length)throw Error('Rejected reading')
    cache.set(text,r.candidates[0].sop)
  }
  return cache.get(text)
}
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.nominalSpans=true
const active=exchangeProjection(await policy(runtime,'frozen'),'input4',read)
const counts={},failures={}
try{
  for(const row of inputs){
    const plan=plans.get(row.parent)
    assert(plan)
    const group=counts[plan.intents.length]??={attempted:0,accepted:0}
    group.attempted++
    try{
      if(!row.say?.trim())throw Error('Missing wording')
      await replay(active,plan,row,await read(row.say))
      assert.equal(digest(row.after),plan.effect,'different effect')
      assert(row.accepted)
      group.accepted++
    }catch(e){
      row.accepted=false
      row.error=e.message.slice(0,160)
      const code=row.error.split('\n')[0]
      failures[code]=(failures[code]??0)+1
    }
    if((counts[4]?.attempted??0)%200===1&&plan.intents.length===4)console.log(counts)
  }
}finally{await reader.close();await runtime.lib.close()}
const body=inputs.map(r=>JSON.stringify(r)+'\n').join('')
const info={writer,plans:allocation.source,packets:allocation.inputs,reader:readerInfo.model,bundle:readerInfo.bundle,
  raw:digest(body),counts,failures}
writeFileSync(join(out,writer+'.jsonl.gz'),gzipSync(body),{flag:'wx'})
writeFileSync(join(out,writer+'.json'),JSON.stringify(info,null,2)+'\n',{flag:'wx'})
console.log(info)
