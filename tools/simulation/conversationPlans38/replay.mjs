// Usage via pworker: node replay.mjs infer|observe|knowledge|plans|multi|neutral|refusal|entry input.jsonl outputdir [--check]
import {createGzip,gunzipSync} from 'node:zlib'
import {createWriteStream} from 'node:fs'
import {mkdir} from 'node:fs/promises'
import {once} from 'node:events'
import {finished} from 'node:stream/promises'
import {suite,contract,opening,close,score,ask,knowledge} from './run.mjs'
import {assert,hash,join,lines,put,read,readFile,digest} from '../profile31/common.mjs'
const [kind,source,out,flag]=process.argv.slice(2)
const check=flag==='--check'
assert(['observe','infer','knowledge','plans','multi','neutral','refusal','entry'].includes(kind)&&source&&out)
const inputs=await lines(source)
const interactive=!check||(await read(join(out,'summary.json'))).initial==='initial([])'
const {run,close:end}=await suite({interactive})
const path=join(out,'records.jsonl.gz')
await mkdir(out,{recursive:true})
async function output(){
  if(check){
    const saved=gunzipSync(await readFile(path)).toString().trimEnd().split('\n')
    assert.equal(saved.length,inputs.length)
    return {write:async (s,i)=>assert.equal(digest(s),digest(saved[i])),finish:async()=>{}}
  }
  const zip=createGzip({level:6}),sink=createWriteStream(path,{flags:'wx'})
  zip.pipe(sink)
  return {write:async s=>{if(!zip.write(s+'\n'))await once(zip,'drain')},finish:async()=>{zip.end();await finished(sink)}}
}
function proposal(input){
  if(kind==='plans')return input
  const {id,axis,score:value,question,say,opening:start}=input
  const origin={hash:hash(input),source:input.origin}
  if(kind==='entry'){
    assert(contract.bank.some(b=>b.id===axis&&b.question===question))
    assert(['greet','interview'].some(intent=>input.parent==='entry49.'+axis+'.'+intent))
    return {id,parent:input.parent,kind,axis,question,origin,steps:[opening(id,say)]}
  }
  if(kind==='neutral'||kind==='refusal'){
    assert(contract.bank.some(b=>b.id===axis&&b.question===question))
    const response=kind==='neutral'?[close('answered'),ask('continue')]:[close('declined'),ask('switch')]
    return {id,parent:kind+'.'+axis,kind,axis,question,origin,steps:[opening(id,start),{say,calls:response}]}
  }
  if(kind==='multi'){
    const {assignments,parent}=input
    assert.equal(assignments.length,parent==='multi.pair'?2:3)
    assert.equal(assignments[0].axis,axis)
    assert.equal(new Set(assignments.map(a=>a.axis)).size,assignments.length)
    const calls=assignments.map(a=>{
      assert(contract.profiles.some(p=>p.method==='infer'&&p.axis===a.axis&&p.score===a.score))
      return score('infer',a.axis,a.score)
    })
    return {id,parent,kind,axis,question,origin,steps:[opening(id,start),{say,calls:[close(),...calls,ask()]}]}
  }
  if(kind==='knowledge'){
    const entry=contract.knowledge.find(row=>row.id===input.parent)
    assert(entry?.supportedDirection&&entry.relevantSource)
    for(const key of ['field','direction','source'])assert.equal(entry[key],input[key])
    return {kind,id,origin,parent:input.parent,steps:[{say,calls:knowledge(input)}]}
  }
  const parent=contract.profiles.find(t=>t.method===kind&&t.axis===axis&&t.score===+value)
  assert(parent,'Source is not in the frozen axis and score product')
  return {id,parent:parent.id,kind,axis,question,origin,steps:[opening(id,start),
    {say,calls:[close(),score(kind,axis,value),ask()]}]}
}
function bucket(id){return {id,n:0,admitted:0,committed:0,withUnreachablePointer:0,silentCommits:0,shapes:new Set(),texts:new Set(),failures:{}}}
function finish(b){return {...b,shapes:b.shapes.size,texts:b.texts.size}}
function update(b,doc){
  b.n++
  if(doc.committed)b.committed++
  if(!doc.reachable)b.withUnreachablePointer++
  if(doc.committed&&!doc.spoken)b.silentCommits++
  if(doc.accepted){
    b.admitted++
    const target=doc.turns.at(-1)
    b.shapes.add(target.shape)
    b.texts.add(target.say)
  }else{
    const key=doc.failure?doc.failure.stage+' '+doc.failure.error.split('\n')[0].slice(0,150):
      doc.reachable?'Unspoken reply':'Unreachable pointer'
    b.failures[key]=(b.failures[key]??0)+1
  }
}
try{
  const writer=await output()
  const total=bucket('all')
  const groups=new Map(),ids=new Set()
  const expected=kind==='multi'?[{id:'multi.pair'},{id:'multi.triple'}]:
    kind==='entry'?contract.bank.flatMap(b=>['greet','interview'].map(intent=>({id:'entry49.'+b.id+'.'+intent}))):
    kind==='neutral'||kind==='refusal'?contract.bank.map(b=>({id:kind+'.'+b.id})):
    kind==='knowledge'?contract.knowledge.filter(t=>t.relevantSource&&t.supportedDirection):
    contract.profiles.filter(t=>t.method===kind)
  for(const {id} of expected)groups.set(id,bucket(id))
  for(const [i,row] of inputs.entries()){
    assert(row.id&&!ids.has(row.id))
    ids.add(row.id)
    const doc=await run(proposal(row))
    if(!groups.has(doc.parent))groups.set(doc.parent,bucket(doc.parent))
    update(total,doc)
    update(groups.get(doc.parent),doc)
    await writer.write(JSON.stringify(doc),i)
    if((i+1)%250===0)console.log('processed',kind,i+1,total.admitted)
  }
  await writer.finish()
  const rows=[...groups.values()].map(finish)
  const summary={kind,contract:hash(contract),inputs:digest(await readFile(source)),archive:digest(await readFile(path)),
    total:finish(total),empty:rows.filter(r=>!r.admitted).map(r=>r.id),rows}
  if(interactive)summary.initial='initial([])'
  const file=join(out,'summary.json')
  if(check)assert.deepEqual(summary,await read(file))
  else await put(file,summary)
  console.log(check?'verified':'written',kind,hash(summary),'total',JSON.stringify(summary.total).slice(0,800),'empty',summary.empty.length)
}finally{await end()}
