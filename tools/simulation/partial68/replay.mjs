// An extra paired evaluation. The frozen transfer benchmark and its original
// decisions are read-only. Every prediction starts from the original board.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as eq} from 'node:util'
import assert from 'node:assert/strict'
import {loadCandidate} from '../load.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start,add} from '../../../wireVMTools/diagram/scene.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const [mode,stage]=process.argv.slice(2)
assert(['wireVSS','toolVSS'].includes(mode)&&/^[a-z]+[0-9]+$/.test(stage))
const name=mode+'-'+stage+'-transfer'
const hash=data=>createHash('sha256').update(data).digest('hex')
const source=new URL('../../../tests/lineage/simulation/lookup41/',import.meta.url)
const out=new URL('../partial68/',source)
mkdirSync(out,{recursive:true})
const fixture=readFileSync(new URL('transfer.jsonl',source))
const baseline=gunzipSync(readFileSync(new URL(name+'.jsonl.gz',source)))
const proof=JSON.parse(readFileSync(new URL(name+'.json',source)))
const archive=new URL('../../../models/'+mode+'/weights/candidates/mass38/'+mode+'-mass38-'+stage+'-731.zip',import.meta.url)
assert.equal(proof.fixtures,'e4f28023454bf5f6435527a10807325562549fa71e97ec7e54d66d4026b5c170')
assert.equal(hash(fixture),proof.fixtures)
assert.equal(hash(baseline),proof.raw)
assert.equal(hash(readFileSync(archive)),proof.weights)
const requests=fixture.toString().trimEnd().split('\n').map(JSON.parse)
const reference=baseline.toString().trimEnd().split('\n').map(JSON.parse)
assert.deepEqual(reference.map(r=>r.id),requests.map(r=>r.id))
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
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,{reusePrefix:false,acknowledgement:true,partialResults:true})
const log=[]
try{
  for(const [i,r] of requests.entries()){
    const {base,syntax,error}=reference[i]
    const scene=board(r.objects)
    const prev={calls:base.calls,error:base.error,session:{scene:base.after,pending:base.pending}}
    const previous=transfer(r,scene,prev)
    assert.deepEqual(previous.flags,base.flags)
    const tx=syntax&&request(runtime,start(scene),sentences(syntax))
    assert.equal(hash(JSON.stringify([tx?.enc.features,tx?.enc.handles])),base.input)
    const own=tx?await tx.predict(model):{calls:[],observations:[],error,session:start(scene)}
    const {flags,steps}=transfer(r,scene,own)
    const pass=flags.pass&&!own.partial&&!own.interrupted
    const beforeOther=stray(r,scene,base.after)
    const other=stray(r,scene,own.session.scene)
    const prefix=own.calls.findIndex((call,i)=>!eq(call,base.calls[i]))
    if(!base.error)assert.deepEqual(own.calls,base.calls)
    log.push({id:r.id,prefix,goals:r.goals.length,previous:previous.flags.pass,
      priorSteps:previous.steps,beforeOther,other,pass,steps,flags,
      calls:own.calls,partial:own.partial,interrupted:own.interrupted,error:own.error,
      receipts:own.receipts,reply:own.response,after:own.session.scene,pending:own.session.pending})
  }
}finally{await runtime.lib.close();await closeReader()}
const raw=log.map(r=>JSON.stringify(r)+'\n').join('')
const sum=f=>log.reduce((n,r)=>n+Number(f(r)),0)
const summary={mode,stage,archive:proof.weights,source:proof.raw,raw:hash(raw),rows:log.length,
  before:sum(r=>r.previous),after:sum(r=>r.pass),priorEffects:sum(r=>r.priorSteps.filter(Boolean).length),
  effects:sum(r=>r.steps.filter(Boolean).length),goals:sum(r=>r.goals),partial:sum(r=>!!r.partial),
  errors:sum(r=>!!r.error),interrupted:sum(r=>!!r.interrupted),unwantedBefore:sum(r=>!!r.beforeOther.length),
  unwantedAfter:sum(r=>!!r.other.length),gainedEffect:sum(r=>r.steps.some((x,i)=>x&&!r.priorSteps[i])),
  lostEffect:sum(r=>r.steps.some((x,i)=>!x&&r.priorSteps[i]))}
writeFileSync(new URL(name+'.jsonl.gz',out),gzipSync(raw),{flag:'wx'})
writeFileSync(new URL(name+'.json',out),JSON.stringify(summary,null,2)+'\n',{flag:'wx'})
console.log(summary)
