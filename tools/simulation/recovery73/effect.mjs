// The no-visible-difference check failed. Quantify the difference independently
// with the original grade functions, including every stopped and refused turn.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {isDeepStrictEqual as eq} from 'node:util'
import {loadCandidate} from '../load.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {initial,start,add} from '../../../wireVMTools/diagram/scene.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const root=new URL('../../../tests/lineage/simulation/',import.meta.url)
const archive=new URL('../../../models/wireVSS/weights/candidates/mass38/wireVSS-mass38-align66-731.zip',import.meta.url)
const dest=new URL('recovery73/',root)
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const data=(folder,key='wireVSS-align66-transfer')=>{
  const name=folder+'/'+key
  const trace=gunzipSync(readFileSync(new URL(name+'.jsonl.gz',root)))
  const stamp=JSON.parse(readFileSync(new URL(name+'.json',root)))
  assert.equal(sha(trace),stamp.raw)
  assert.equal(sha(readFileSync(archive)),stamp.archive??stamp.weights)
  return {stamp,rows:trace.toString().trimEnd().split('\n').map(JSON.parse)}
}
const atomic=data('lookup41'),partial=data('partial68')
const raw=readFileSync(new URL('lookup41/transfer.jsonl',root))
assert.equal(atomic.stamp.fixtures,sha(raw))
const requests=raw.toString().trimEnd().split('\n').map(JSON.parse)
function board(objects){
  const scene=initial(objects.map(o=>[o.label,o.colour]))
  scene.layout.manual=true
  for(const [i,o] of objects.entries())Object.assign(scene.objects[i],o)
  return scene
}
function transfer(r,scene,own){
  const final=own.session.scene,expected=structuredClone(scene)
  const id=i=>scene.objects[i].id
  const steps=[]
  for(const g of r.goals){
    const target=id(g.target)
    if(g.action==='arrow'){
      const attrs={start:target,end:id(g.to)}
      const [next]=add(expected,'edge','',attrs)
      Object.assign(expected,next)
      steps.push(final.objects.some(o=>o.start===target&&o.end===attrs.end))
    }else if(g.action==='colour'){
      expected.objects[g.target].colour=g.value
      expected.revision++
      steps.push(final.objects.find(o=>o.id===target)?.colour===g.value)
    }else if(g.action==='inspect'){
      steps.push(own.calls.some(t=>t.type==='tool.draw-inspect'&&t.args.target===target))
    }else{
      assert.equal(g.action,'remark')
      steps.push(own.calls.every(t=>t.type==='tool.dialog-reply'&&t.args.choice==='speech.ack')&&own.calls.length===1)
    }
  }
  const changed=!eq(scene,final)
  const success=!own.error&&!own.session.pending
  return {steps,flags:{pass:success&&steps.every(Boolean)&&eq(final,expected),changed,failed:!!own.error,
    succeeded:success?steps.filter(Boolean).length:0,goals:steps.length}}
}
const frozen=readFileSync(new URL('../lookup41/evaluate.mjs',import.meta.url),'utf8')
assert(frozen.includes(transfer.toString())&&frozen.includes(board.toString()))
// Compare unwanted *visible* changes separately. A wrong edit is not made
// legitimate by a successful call or by another requested change.
function stray(r,scene,after){
  const original=new Map(scene.objects.map(o=>[o.id,o]))
  const byId=new Map(after.objects.map(o=>[o.id,o]))
  const gifts=[]
  for(const g of r.goals)if(g.action==='arrow')gifts.push([scene.objects[g.target].id,scene.objects[g.to].id])
  const differences=[]
  for(const [k,o] of original){
    const next=byId.get(k)
    const wanted=r.goals.find(g=>g.action==='colour'&&scene.objects[g.target].id===k)
    if(!eq(o,next)&&(!wanted||!eq({...o,colour:wanted.value},next)))differences.push(k)
  }
  for(const o of after.objects)if(!original.has(o.id)){
    const i=gifts.findIndex(([a,b])=>o.kind==='edge'&&o.start===a&&o.end===b)
    if(i<0)differences.push(o.id)
    else gifts.splice(i,1)
  }
  if(!eq(scene.bars,after.bars))differences.push('bars')
  return differences
}
const {model,runtime}=await loadCandidate('wireVSS',archive,undefined,undefined,{reusePrefix:false,acknowledgement:true,partialResults:true})
const log=[]
try{
  for(const [i,{id,objects}] of requests.entries()){
    const {syntax,base}=atomic.rows[i]
    const prev=partial.rows[i]
    assert.equal(prev.id,id)
    assert.equal(atomic.rows[i].id,id)
    const scene=board(objects)
    const tx=request(runtime,start(scene),sentences(syntax))
    assert.equal(sha(JSON.stringify([tx.enc.features,tx.enc.handles])),base.input)
    const t=performance.now()
    const r=await tx.predict(model)
    const ms=performance.now()-t
    const stop=r.repeatedRejection
    if(stop){
      assert.equal(r.decisions,stop)
      assert(r.interrupted&&r.partial)
      assert.equal(r.calls.length,stop)
      assert.equal(r.receipts.at(-1).status,'skipped')
      assert(r.receipts.at(-2).issue)
      assert.deepEqual(r.calls.at(-1),r.calls.at(-2))
      assert(r.response.includes(r.interrupted))
      assert(!prev.pass)
    }
    assert.deepEqual(JSON.parse(JSON.stringify(r.calls)),prev.calls.slice(0,stop))
    const {steps,flags}=transfer(requests[i],scene,r)
    const other=stray(requests[i],scene,r.session.scene)
    const changed=!eq(r.session.scene,prev.after)
    if(!stop)assert(!changed)
    const pass=flags.pass&&!r.partial&&!r.interrupted
    log.push({id,previous:prev.calls.length,decisions:r.decisions,ms,calls:r.calls,changed,
      before:prev.pass,pass,priorSteps:prev.steps,steps,beforeOther:prev.other,other,
      interrupted:r.interrupted,repeatedRejection:stop,partial:r.partial,error:r.error,
      after:r.session.scene,receipts:r.receipts,reply:r.response})
  }
}finally{await runtime.lib.close();await closeReader()}
const body=log.map(r=>JSON.stringify(r)+'\n').join('')
const sum=fn=>log.reduce((a,b)=>a+Number(fn(b)),0)
const report={archive:partial.stamp.archive,source:partial.stamp.raw,inputs:atomic.stamp.raw,
  raw:sha(body),rows:log.length,interrupted:sum(r=>!!r.interrupted),changed:sum(r=>r.changed),
  repeated:sum(r=>!!r.repeatedRejection),partial:sum(r=>!!r.partial),errors:sum(r=>!!r.error),
  previous:sum(r=>r.before),pass:sum(r=>r.pass),beforeOther:sum(r=>!!r.beforeOther.length),other:sum(r=>!!r.other.length),
  beforeCalls:sum(r=>r.previous),calls:sum(r=>r.calls.length),
  beforeEffects:sum(r=>r.priorSteps.filter(Boolean).length),effects:sum(r=>r.steps.filter(Boolean).length)}
mkdirSync(dest,{recursive:true})
writeFileSync(new URL('effect.jsonl.gz',dest),gzipSync(body),{flag:'wx'})
writeFileSync(new URL('effect.json',dest),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log(report)
