// Publish every action result and every failure with the original request provenance.
import assert from 'node:assert/strict'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {digest,file,load,mk} from '../backward31/core.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {byId,lines,publish,text} from './pool.mjs'
import {source,destination,packets,cache,cohort,completed,runs,valid} from './records.mjs'
import {pathToFileURL} from 'node:url'
import {contract} from './menu.mjs'
const brief=load(source+'plans.jsonl')
const messages=load(source+'messages.jsonl')
const authored=packets.flatMap(packet=>completed(packet))
assert.deepEqual(messages,authored.map(r=>r.row))
const records=packets.flatMap(p=>lines(readFileSync(cache(p),'utf8')))
assert.equal(records.length,messages.length)
assert.equal(new Set(records.map(q=>q.id)).size,valid.length)
assert.equal(new Set(records.map(q=>q.reader)).size,1)
assert.equal(new Set(records.map(q=>q.menu)).size,1)
const groups=new Map(),seen=new Map()
const byRequest=new Map(messages.map((q,i)=>[q.id,i]))
const outputs={accepted:[],procedural:[],compositions:[],'action-only':[],failed:[]}
const totals={},operations={},byWidth={},byReference={},exposure={},errors={}
const count=(a,k)=>a[k]=(a[k]??0)+1
const hist=a=>a?Object.entries(a).sort((x,y)=>y[1]-x[1]):[]
function add(table,key,tag){
  const v=table[key]??={attempted:0}
  v.attempted++
  count(v,tag)
}
function shape(syntax){
  return digest(sentences(syntax).map(sentence=>{
    const index=new Map(sentence.map((w,i)=>[w.id,i]))
    return sentence.map(w=>[w.type,w.slots.map(([k,t,v])=>{
      if(t==='str')return [k,t]
      if(t==='atom')return [k,t,v]
      assert(index.has(v))
      return [k,t,index.get(v)]
    })])
  }))
}
function targets(w){
  const handles=new Map(w.scene.objects.map(o=>[o.id,o.label]))
  const names=[...new Set(Object.values(w.call.args).filter(key=>handles.has(key)).map(key=>handles.get(key)))]
  const op=w.call.type
  if(names.length){
    const record=exposure[op]??={texts:0,anySeen:0,allSeen:0,distinct:0,occurrences:{}}
    const prior=seen.get(op)??new Set()
    record.texts++
    if(names.some(name=>prior.has(name)))record.anySeen++
    if(names.every(name=>prior.has(name)))record.allSeen++
    for(const name of names){
      prior.add(name)
      count(record.occurrences,name)
    }
    seen.set(op,prior)
    record.distinct=prior.size
  }
  return names
}
function compile(w,q,log){
  const emitted=[]
  let scene=w.scene,focus='',pending=null
  const program=[...w.history,w.composed??w.direct]
  const requests=[...(q.prior??[]),q.say]
  assert.equal(program.length,requests.length)
  assert.equal(log.turns.length,program.length)
  for(const [k,step] of program.entries()){
    const r=log.turns[k]
    assert.equal(r.targets.length,step.calls.length+1)
    assert.equal(r.targets.at(-1)[1],0)
    assert.equal(r.reply,step.reply)
    assert(r.replySyntax||log.status==='action-only'&&k===w.history.length)
    emitted.push({scene,focus,pending,say:requests[k],syntax:r.syntax,calls:step.calls,after:step.goal,
      reply:r.reply,replySyntax:r.replySyntax??null,targets:r.targets})
    scene=step.goal
    focus=step.focus
    pending=step.pending
  }
  const current=emitted.pop()
  assert.deepEqual({scene:current.scene,focus:current.focus,pending:current.pending},w.before)
  return {id:w.id,parent:w.parent,split:'train',writer:'opus',writerModel:log.author,receipt:q.receipt,
    group:log.group,requestedStyle:w.mode,history:emitted,...current}
}
for(const w of valid){
  const index=byRequest.get(w.id),q=messages[index],log=records[index]
  assert.equal(log.id,w.id)
  assert.equal(q.parent,w.parent)
  assert.equal(log.group,cohort(w))
  assert.equal(log.draft,digest(q))
  assert.equal(log.author,authored[index].model)
  assert.equal(log.request,authored[index].request)
  const parent=byId.get(w.parent),op=parent.op
  if(!groups.has(parent.id))groups.set(parent.id,{parent:parent.id,key:parent.key,identity:parent.identity,
    subtype:parent.subtype,split:'train',rows:[],counts:{}})
  const group=groups.get(parent.id)
  const tag=log.status==='complete'?log.group:log.status
  const width=packets[q.receipt.index].ids.length
  count(totals,tag)
  count(group.counts,tag)
  add(operations,op,tag)
  add(byWidth,width,tag)
  add(byReference,w.mode,tag)
  const item={id:w.id,width,status:tag,mode:w.mode}
  if(log.status!=='complete'){
    const key=log.stage==='pointer'?log.error:log.stage
    count(errors,key)
    item.stage=log.stage
  }
  if(log.status==='failed')outputs.failed.push({id:w.id,parent:w.parent,receipt:q.receipt,stage:log.stage,error:log.error})
  else{
    const label=compile(w,q,log)
    item.shape=shape(label.syntax)
    if(tag==='accepted')item.targets=targets(w)
    outputs[tag].push(label)
  }
  group.rows.push(item)
}
const distribution={},admissions={},allShapes=new Set()
for(const g of groups.values()){
  const complete=g.rows.filter(r=>r.status==='accepted')
  const shapes=new Set(complete.map(r=>r.shape))
  for(const s of shapes)allShapes.add(s)
  g.distinctAdmitted=shapes.size
  g.distinctExecuted=new Set(g.rows.filter(r=>!!r.shape).map(r=>r.shape)).size
  if(cohort(valid.find(w=>w.parent===g.parent))==='accepted'){
    count(distribution,shapes.size)
    count(admissions,complete.length)
  }
}
for(const v of Object.values(exposure)){
  v.mostFrequent=hist(v.occurrences).slice(0,5)
  delete v.occurrences
}
mk(destination)
const dir=pathToFileURL(file(destination)+'/')
const hashes={}
function put(name,data){
  publish(name,data,dir)
  hashes[name]=digest(data)
}
for(const [name,rows] of Object.entries(outputs)){
  if(rows.length)put(name+'.jsonl',text(rows))
}
put('groups.jsonl',text([...groups.values()]))
const audit=text(records),logfile=file(destination+'replay.jsonl.gz')
if(!existsSync(logfile))writeFileSync(logfile,gzipSync(audit,{level:9}),{flag:'wx'})
assert.equal(digest(gunzipSync(readFileSync(logfile)).toString()),digest(audit))
hashes['replay.jsonl']=digest(audit)
const training=text([...outputs.accepted,...outputs.procedural,...outputs.compositions])
hashes['scene.jsonl']=digest(training)
const report={contract,reader:records[0].reader,menu:records[0].menu,briefs:digest(brief),drafts:digest(messages),
  semantics:'Unjudged author labels. Verified pointer reachability, scene, focus, pending question and exact reply.',
  worlds:valid.length,plans:groups.size,totals,operations,byReference,byWidth,errors,
  admittedWithinPlan:admissions,shapesWithinPlan:distribution,admittedShapes:allShapes.size,exposure,hashes}
publish('report.json',JSON.stringify(report,null,2)+'\n',dir)
publish('scene.jsonl',training,runs)
console.log({totals,byWidth,errors,admissions,distribution,hashes})
