// Audit the local training proposal without inferring any labels from language.
import {gzipSync,gunzipSync} from 'node:zlib'
import {writeFile} from 'node:fs/promises'
import {assert,root,audit,join,read,readFile,digest,hash,put} from '../profile31/common.mjs'
import {entries,vocabulary,facts,outcomes} from './facts.mjs'

const [mode,cohort]=process.argv.slice(2)
assert(['write','check'].includes(mode))
const names={original:[''],paired:['','pairs/'],extended:['','pairs/','extension/'],
  all:['','pairs/','extension/','annotation/']}
assert(Object.hasOwn(names,cohort))
const evidence=join(audit,'../mixed35')
const menu=await read(join(evidence,'menu.json'))
const folder=join(root('train'),'../mixed35')
const data=[],parents=new Map(),files={}
for(const dir of names[cohort]){
  const path=dir+'records.jsonl.gz'
  const raw=gunzipSync(await readFile(join(folder,path)))
  files[path]=digest(raw)
  for(const text of raw.toString().trimEnd().split('\n')){
    const doc=JSON.parse(text)
    assert(doc.policy==='none'&&doc.complete&&doc.split==='train'&&doc.menu===menu.dataset)
    assert(!parents.has(doc.id))
    assert(!doc.parent||doc.prefix===hash(parents.get(doc.parent).turns.slice(0,doc.fork)))
    data.push(doc)
    parents.set(doc.id,doc)
  }
}
const rows=data.flatMap(d=>[...entries(d,parents)])
const vocab=vocabulary(rows,menu)
const n=rows.length
const width=Math.max(...rows.map(r=>r.turn.targets.length))
const programs=[],meta=[],indices=new Map()
function add(name,descriptor){
  assert(!indices.has(name))
  indices.set(name,programs.length)
  programs.push(name)
  meta.push(descriptor)
}
for(const name of outcomes)add(name,{name})
const opName=op=>op??'STOP'
for(const [index,{op,args}] of menu.operations.entries()){
  const name=opName(op)
  add(name,{index})
  if(op){
    add('first.'+op,{index,edge:'first'})
    add('last.'+op,{index,edge:'last'})
  }
  for(const arg of args){
    const key=name+'.'+arg.slot
    add(key+'=<pointer>',{index,slot:arg.slot,value:null})
    for(const v of arg.options)add(key+'='+v,{index,slot:arg.slot,value:v})
  }
}
for(let i=1;i<=width;i++)add('decision.'+i,{position:i})
const positions=Array.from({length:width},()=>Array(programs.length).fill(0))
const counts=Array.from({length:vocab.situations.length},()=>Array(programs.length).fill(0))
const situationIndex=new Map(vocab.situations.map((s,i)=>[s,i]))
const denominator=counts.map(()=>0),appearances=programs.map(()=>0)
const axis=Object.fromEntries(menu.operations.find(o=>o.op==='tool.profile-infer').args.find(a=>a.slot==='axis').options
  .map(key=>[key.slice(5),{high:0,low:0,unknown:0,distinctHigh:0,distinctLow:0,distinctUnknown:0}]))
const sourceKeys=new Set(),seenMessages=new Set(),seenContexts=new Set()
const distribution={},speakerCounts={user:0,assistant:0},scoreCounts={observed:{},inferred:{}}
const increment=(obj,k)=>{obj[k]=(obj[k]??0)+1}
for(const row of rows){
  const t=row.turn
  const {situations,labels}=facts(row,menu,vocab)
  assert.equal(new Set(situations).size,situations.length)
  const factsInTurn=new Set(labels.map(s=>indices.get(s)))
  for(const i of factsInTurn)appearances[i]++
  const note=(s,pos)=>{
    const i=indices.get(s)
    assert(Number.isInteger(i),s)
    factsInTurn.add(i)
    appearances[i]++
    positions[pos][i]++
  }
  for(const [k,[,op,...addresses]] of t.targets.entries()){
    const {op:name,args}=menu.operations[op]
    note('decision.'+(k+1),k)
    note(opName(name),k)
    if(!op){
      assert.equal(k,t.calls.length)
      continue
    }
    const c=t.calls[k]
    assert.equal(name,c.type)
    if(!k)note('first.'+name,k)
    if(k===t.calls.length-1)note('last.'+name,k)
    for(const [j,arg] of args.entries()){
      const k0=addresses[j]
      const v=menu.constants[k0]??'<pointer>'
      if(k0<menu.constants.length)assert.equal(v,c.args[arg.slot])
      note(name+'.'+arg.slot+'='+v,k)
    }
    if(name==='tool.profile-observe')increment(scoreCounts.observed,c.args.score)
    if(name==='tool.profile-infer')increment(scoreCounts.inferred,c.args.score)
  }
  for(const s of situations){
    const i=situationIndex.get(s)
    assert(Number.isInteger(i))
    denominator[i]++
    for(const j of factsInTurn)counts[i][j]++
  }
  const o=t.origin
  if(o?.axis){
    const a=axis[o.axis]
    a[o.branch]++
    if(!sourceKeys.has(o.key))a['distinct'+o.branch[0].toUpperCase()+o.branch.slice(1)]++
    sourceKeys.add(o.key)
  }
  increment(distribution,t.calls.length)
  seenMessages.add(digest(t.say))
  seenContexts.add(hash([t.before,t.syntax,t.context.history]))
  speakerCounts.user++
  speakerCounts.assistant++
}
assert.equal(denominator[0],n)
const reasons={
  disabled:['impossible','The active executor rejects this operation before execution.'],
  stop:['impossible','STOP is required exactly once after the last real call. Empty transactions fail.'],
  close:['impossible','A close requires a real open question from an earlier turn.'],
  reuse:['impossible','An existing or previously touched node cannot be reused when none is present.'],
  first:['impossible','For an opening there is no previous node, question or observation to reference.'],
  task:['wanted','These outcomes exercise the mixed drawing and interview task. Missing examples require collection before fitting.'],
  direction:['wanted','An inferred direction needs a confirmed answer to the open question. A stated number is counted separately.'],
  editor:['wanted','Check the wider drawing training mix for this operation. This cohort alone does not cover the editor.'],
  dynamic:['not wanted','Name, value and endpoint arguments use live request or object pointers here. Unrelated broad vm.value constants are outside these annotations.'],
  constant:['not wanted','A public constant fills this field. Dynamic references to fixed profile or property constants are not the supervised convention.'],
  calibration:['not wanted','Inferred evidence has two directions. Uninformative replies abstain. Numeric self-ratings use observe.'],
  peripheral:['not wanted','This small cohort is limited to interview and drawing. Knowledge, dialogue and frame operations need their own training data.'],
  axis:['not wanted','This cohort asks visitors to state only ratings they explicitly volunteered. It does not force numeric self-ratings on every axis.'],
  cross:['not wanted','No quota for this specific cross-product. Object property values, turn ordinals and question topics follow the stories. This is not a contract exclusion.'],
  order:['not wanted','The instruction determines the order and count of calls. No quota for placing every operation and argument at every offset.'],
  eligibility:['not wanted','This cohort uses an answer for inference and an explicit new numeric span for observe. It never scores a drawing alone.'],
  edge:['not wanted','First and last call are descriptive. This cohort does not impose an order quota on every tool.']
}
const workflow=new Set(['tool.draw-node','tool.draw-set','tool.draw-scale','tool.draw-arrow','tool.draw-rename'])
const keyFacts=new Set(['questionOpen=yes','previousDraw=yes','previousNodePresent=yes','hasNodes=yes'])
function verdict(s,d){
  const def=menu.operations[d.index]
  const op=def?.op
  if(def?.disabled)return 'disabled'
  if(d.index===0)return 'stop'
  const close=op==='tool.profile-close'||['answerWithDrawing','declined','answerWithoutScore','answered',
    'closedAndAsked','closeFirst','drawLeavesQuestionOpen'].includes(d.name)
  if(close&&['questionOpen=no','turn=0','class.40.profile.question=no'].includes(s))return 'close'
  if(d.name==='reusePreviousNode'&&s==='previousNodePresent=no')return 'reuse'
  if(['reusePreviousNode','touchExistingNode','shapeExistingNode'].includes(d.name)&&
    ['hasNodes=no','nodes=0','class.11.draw.node=no'].includes(s))return 'reuse'
  if(s==='turn=0'&&['reusePreviousNode','touchExistingNode','shapeExistingNode','repeatScore'].includes(d.name))return 'first'
  if(s!=='all'){
    if(d.name&&keyFacts.has(s)&&['draw','drawingOnly','mixed','shapeExistingNode','touchExistingNode'].includes(d.name))return 'task'
    if(s==='previousNodePresent=yes'&&d.name==='reusePreviousNode')return 'task'
    if(s==='questionOpen=yes'&&['inferredHigh','inferredLow','noScore','answerWithoutScore','drawLeavesQuestionOpen','declined'].includes(d.name))return 'task'
    if(s==='questionOpen=no'&&(op==='tool.profile-infer'||d.name==='inferredHigh'||d.name==='inferredLow'))return 'eligibility'
    return 'cross'
  }
  if(d.position)return 'order'
  if(d.name)return 'task'
  if(d.edge)return 'edge'
  if(op.startsWith('tool.profile-')){
    if(!d.slot)return 'task'
    if(d.value===null&&['score','axis','action','status'].includes(d.slot))return 'constant'
    if(op==='tool.profile-infer'){
      if(d.slot==='score'&&!['score.2','score.4'].includes(d.value))return 'calibration'
      return 'direction'
    }
    if(op==='tool.profile-observe'&&d.slot==='axis')return 'axis'
    return 'task'
  }
  if(op.startsWith('tool.draw-')){
    if(d.slot){
      const policy=d.slot==='property'?['p.shape','p.colour']:d.slot==='direction'&&op==='tool.draw-scale'?['p.grow','p.shrink']:null
      if(policy)return policy.includes(d.value)?'task':d.value===null?'constant':'dynamic'
      if(d.value!==null)return 'dynamic'
    }
    return workflow.has(op)?'task':'editor'
  }
  return 'peripheral'
}
const flagged=(hits,total)=>total>=100&&(100*hits<2*total||100*hits>98*total)
const totals={},pending=[],reasonsByPair=[]
function review(s,d,count,total,position=false){
  if(!flagged(count,total))return ''
  const reason=position?'order':verdict(s,d)
  increment(totals,reason)
  return reason
}
for(const [i,s] of vocab.situations.entries()){
  const decisions=meta.map((d,j)=>{
    const code=review(s,d,counts[i][j],denominator[i])
    if(!counts[i][j]&&reasons[code]?.[0]==='wanted')pending.push([s,programs[j],code])
    return code
  })
  reasonsByPair.push(decisions)
}
const absolute=meta.map((d,i)=>({fact:programs[i],turns:counts[0][i],occurrences:appearances[i],
  verdict:reasonsByPair[0][i]}))
const argumentsWithinOp=meta.flatMap((d,j)=>{
  if(!d.slot)return []
  const total=counts[0][indices.get(menu.operations[d.index].op)],count=counts[0][j]
  const code=review('all',d,count,total)
  return [{fact:programs[j],turns:count,eligible:total,verdict:code}]
})
const positionFacts=meta.flatMap((d,j)=>d.index===undefined||d.edge?[]:[j])
const byPosition=positions.map((row,k)=>{
  const eligible=counts[0][indices.get('decision.'+(k+1))]
  const numbers=positionFacts.map(j=>row[j])
  const codes=positionFacts.map(j=>{
    if(!flagged(row[j],n)&&!flagged(row[j],eligible))return ''
    const code=menu.operations[meta[j].index].disabled?'disabled':!k&&!meta[j].index?'stop':'order'
    increment(totals,code)
    return code
  })
  return {position:k+1,eligible,numbers,codes}
})
const ledger={files,menu:hash(menu),n,reasons,absolute,argumentsWithinOp,byPosition,positionFacts,
  unseenPositions:{from:width+1,to:menu.positions,allCounts:0,verdict:'order'},
  situations:vocab.situations,programs,denominator,counts,reasonsByPair}
const stats={cohort,n,fictional:true,policyDecisions:0,files,menu:hash(menu),trainingEligible:false,
  visitors:new Set(data.map(d=>d.visitor)).size,trajectories:data.filter(d=>!d.parent).length,
  alternateSuffixes:data.filter(d=>d.parent).length,speakerCounts,distinctUtterances:seenMessages.size,
  distinctStateSyntaxHistoryLength:seenContexts.size,distribution,scoreCounts,axis,
  missingDirections:Object.entries(axis).flatMap(([a,v])=>['high','low'].filter(k=>!v[k]).map(k=>a+'.'+k)),
  operations:Object.fromEntries(menu.operations.map(({op})=>[opName(op),appearances[indices.get(opName(op))]])),
  outcomes:Object.fromEntries(outcomes.map(name=>[name,counts[0][indices.get(name)]])),
  situations:vocab.situations.length,programs:programs.length,risks:totals,wantedEmpty:pending,
  keySituations:Object.fromEntries(['questionOpen=yes','questionOpen=no','scoredQuestionOpen=yes','previousDraw=yes',
    'previousNodePresent=yes','turn=0','hasNodes=yes'].map(s=>{
    const i=situationIndex.get(s)
    return [s,{n:denominator[i],...Object.fromEntries(outcomes.map(x=>[x,counts[i][indices.get(x)]]))}]
  }))}
const path=join(evidence,cohort)
const bytes=Buffer.from(JSON.stringify(ledger)+'\n')
stats.ledgerDigest=digest(bytes)
if(mode==='write'){
  await writeFile(path+'.json.gz',gzipSync(bytes,{level:9}),{flag:'wx'})
  await put(path+'.json',stats)
}else{
  const input=gunzipSync(await readFile(path+'.json.gz'))
  assert(input.equals(bytes))
  assert.deepEqual(await read(path+'.json'),stats)
}
console.log(cohort,'turns',n,'direction gaps',stats.missingDirections.length,'wanted zeros',pending.length,
  'status: data audit only, no fitting')
