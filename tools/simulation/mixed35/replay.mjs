// Offline supervision only. No policy or routing reads these storyboards.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {policy} from '../arms.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {call,empty,nodes,target} from '../backward31/core.mjs'
import {root,audit,read,digest,hash} from '../profile31/common.mjs'
import {variations} from './variations.mjs'
import {confirmed} from './annotation.mjs'

const [round,...ids]=process.argv.slice(2)
const paired=ids[0]==='--pairs'
const extension=ids[0]==='--extension'
const annotation=ids[0]==='--annotation'
if(paired||extension||annotation)ids.shift()
assert((round==='check'||Number.isInteger(+round))&&ids.length)
const train=root('train')
const folder=join(train,'../mixed35',extension?'extension':annotation?'annotation':'')
const {inputs,decisions}=await read(join(audit,'toolVSS-packed.json'))
assert.deepEqual(decisions,(await read(join(audit,'wireVSS-packed.json'))).decisions)
for(const [key,sha] of Object.entries(inputs))assert.equal(digest(await readFile(join(train,key+'.json'))),sha)
const {result}=await read(join(train,'replies.json'))
const {records}=await read(join(train,'syntax.json'))
const {labels}=await read(join(train,'labels.json'))
const questionData=new Map(policyConfig.questions.readings.map(q=>[q.id,q]))
const available=[...policyConfig.bank]
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen',available)
const cfg=active.lib.config

function plan(scene,edits){
  let next=scene
  const calls=[]
  for(const [field,label,v] of edits){
    const objects=nodes(next)
    const pos=name=>{
      const i=objects.findIndex(o=>o.label===name)
      assert(i>=0,'No such authored node '+name)
      return i
    }
    const index=field==='add'?-1:pos(label)
    const value=field==='arrow'?pos(v):field==='add'?label:v
    calls.push(call(objects[index],field,field==='arrow'?objects[value]:value))
    next=target(next,[[index,field,value]])
  }
  return {calls,next}
}

function entry(s){
  const interview=s.interview??active.interview.initial
  return {index:s.index,scene:s.scene,focus:s.focus,sessionSOP:dump(active.host,s),
    profileSOP:interview.toSOP(),profile:active.interview.snapshot(interview)}
}

function source(i,visitor){
  if(i===undefined)return
  const sample=result[i],receipt=decisions[i],label=labels[i]
  assert(sample.split==='train'&&sample.visitor===visitor)
  assert(receipt.accepted&&receipt.key===sample.key&&label.key===sample.key)
  assert(records[i].input===digest(sample.say)&&records[i].reader===readerHash)
  if(sample.axis){
    assert(label.supported&&!label.readerError&&!label.reason)
    assert(['direction','abstain'].includes(receipt.kind))
    assert.equal(receipt.calls.length,label.intended?3:2)
  }else assert.equal(sample.category,'interview')
  return sample
}

function annotated(beat,sample,state,tx){
  const profile=active.interview.snapshot(state.interview)
  const open=profile.questions.filter(q=>!q.status)
  assert(open.length<=1)
  const calls=[],evidence=[]
  if(sample?.axis||beat.decline){
    assert.equal(open.length,1,'Expected an open question')
    const q=open[0]
    if(beat.decline){
      assert(!sample)
      calls.push({type:'tool.profile-close',args:{question:q.id,status:'status.declined'}})
    }else{
      assert.equal(q.prompt,sample.question,sample.axis+' expected, actually '+q.axis)
      assert.equal(q.axis,sample.axis)
      const [close,...rest]=beat.proof?[
        {type:'tool.profile-close',args:{status:'status.answered'}},
        ...sample.direction?[{type:'tool.profile-infer',args:{axis:'axis.'+q.axis,score:'score.'+(3+sample.direction)}}]:[]
      ]:decisions[beat.index].calls
      assert.equal(close.type,'tool.profile-close')
      assert.equal(close.args.status,'status.answered')
      calls.push({...close,args:{...close.args,question:q.id}})
      if(!beat.proof)assert.equal(rest.pop().type,'tool.profile-ask')
      if(rest.length){
        const [score]=rest
        assert.equal(score.type,'tool.profile-infer')
        assert.equal(score.args.axis,'axis.'+q.axis)
        assert.equal(score.args.score,'score.'+(3+(sample.direction??labels[beat.index].intended)))
        calls.push(score)
      }
    }
  }
  for(const [axis,value] of [...beat.correct??[],...beat.stated??[]]){
    const found=profile.observations.filter(o=>o.axis===axis)
    if(beat.stated){
      assert(!beat.correct&&open.length===1&&open[0].axis===axis&&!found.length)
    }else{
      assert.equal(found.length,1,'Correction requires one actual previous observation on '+axis)
      calls.push({type:'tool.profile-retract',args:{observation:found[0].id}})
    }
    if(value===null)continue
    // The author supplied an exact numeric evidence span as part of the annotation.
    // Check its location in the SOP reading. Never infer a value from the wording.
    assert(Number.isInteger(value)&&value>=1&&value<=5)
    const ids=tx.inputWires.filter(w=>w.type.startsWith('syntax.')&&
      w.slots.some(([,kind,v])=>kind==='str'&&v===String(value))).map(w=>w.id)
    assert.equal(ids.length,1,'An unambiguous numeric source is required for '+value)
    const live=tx.markers.find(w=>w.type==='profile.live-source'&&get(w,'wire')===ids[0])
    assert(live,'Missing live SOP argument')
    calls.push({type:'tool.profile-observe',args:{axis:'axis.'+axis,score:'score.'+value,source:live.id}})
    evidence.push({axis,value,syntax:ids[0],source:live.id})
  }
  const p=plan(state.scene,beat.edits??[])
  if(beat.lead)calls.unshift(...p.calls)
  else calls.push(...p.calls)
  if(beat.ask){
    assert(!open.length||sample?.axis||beat.decline,'Cannot ask twice')
    calls.push({type:'tool.profile-ask',args:{action:'action.'+beat.ask}})
  }
  assert(calls.length)
  return {calls,evidence,goal:p.next}
}

function validate(t,beat,sample,previous,after){
  assert.deepEqual(after.scene,t.goal)
  const a=after.profile,b=previous.profile
  assert.equal(a.questions.length,b.questions.length+Number(!!beat.ask))
  assert.equal(a.questions.filter(q=>!q.status).length,Number(!!beat.ask||
    !!b.questions.some(q=>!q.status)&&!sample?.axis&&!beat.decline))
  if(sample?.axis||beat.decline){
    const old=b.questions.find(q=>!q.status)
    const closed=a.questions.find(q=>q.id===old.id)
    assert.equal(closed.status,beat.decline?'declined':'answered')
  }
  const expected={...b.axes}
  for(const [key,v] of [...beat.correct??[],...beat.stated??[]]){
    if(v===null)delete expected[key]
    else expected[key]=v
    const original=b.observations.find(o=>o.axis===key)
    if(beat.stated)assert(!original)
    else assert(!a.observations.some(o=>o.id===original.id))
    if(v!==null){
      const fresh=a.observations.find(o=>o.axis===key)
      assert(fresh&&fresh.basis==='stated'&&fresh.source===t.evidence.find(e=>e.axis===key).syntax)
    }
  }
  if(sample?.axis&&(sample.direction??labels[beat.index].intended)){
    const values=b.observations.filter(o=>o.axis===sample.axis).map(o=>o.score)
    const score=3+(sample.direction??labels[beat.index].intended)
    values.push(score)
    expected[sample.axis]=values.reduce((n,x)=>n+x,0)/values.length
    const o=a.observations.find(o=>o.axis===sample.axis&&o.turn===after.index/2)
    assert(o.answer&&o.basis==='inferred'&&o.score===score)
  }
  assert.deepEqual(a.axes,expected)
}

async function conversation(script,{capture,prefix}={}){
  const {id,visitor,turns}=script
  assert.equal(script.split,'train')
  const seeds=turns.map(t=>{
    if(t.proof)assert(annotation&&prefix)
    return t.proof??source(t.index,visitor)
  })
  // Preserve all 54 options. Order ties once per visitor, before any transaction.
  const order=prefix?.bank??(annotation?script.axisOrder:seeds.flatMap(s=>s?.axis?[s.axis]:[]))
  assert.equal(new Set(order).size,order.length)
  const priority=new Map(order.map((k,i)=>[k,i]))
  available.splice(0,available.length,...[...policyConfig.bank].sort((a,b)=>
    (priority.get(a.id)??order.length)-(priority.get(b.id)??order.length)))
  let state=prefix?.state??start(empty())
  const offset=state.index/2
  const initial=entry(state)
  const doc={id,visitor,split:'train',title:script.title,authored:hash(script),condition:'input4',
    policy:'none',menu:cfg.dataset,readerHash,bank:available.map(a=>a.id),initial,
    turns:[],dialogue:[],complete:false}
  let previous=initial,current
  try{
    for(const [i,beat] of turns.entries()){
      const j=i+offset
      if(capture?.turn===j)Object.assign(capture,{state,bank:doc.bank})
      const sample=seeds[i]
      const say=(beat.lead?[beat.body,sample?.say]:[sample?.say,beat.body]).filter(Boolean).join(' ')
      assert(say&&say.trim()===say)
      const rec=current={id:id+'-'+j,parent:id,turn:j,split:'train',before:hash(previous),say}
      if(sample)rec.origin={key:sample.key,index:beat.index,writer:sample.writer,hash:sample.hash,
        branch:sample.branch,category:sample.category,axis:sample.axis,question:sample.question,
        unchanged:say===sample.say}
      rec.syntax=await readReply(say)
      if(rec.origin?.unchanged&&!beat.proof)assert.equal(rec.syntax,records[beat.index].syntax)
      const tx=request(active,state,sentences(rec.syntax))
      const enc=tx.enc
      assert.equal(enc.context.condition,'input4')
      rec.context={...enc.context,positionsBefore:enc.features.length}
      rec.worldClasses=enc.types.slice(cfg.public.length,cfg.public.length+enc.worldCount)
      Object.assign(rec,annotated(beat,sample,state,tx))
      rec.targets=[]
      rec.published=tx.observations
      for(const item of rec.calls){
        rec.targets.push(wireTarget(cfg,enc,item))
        await tx.step(item)
      }
      rec.targets.push(wireTarget(cfg,enc,null))
      rec.context.positionsAfter=enc.features.length
      const outcome=await active.remember({...tx.finish(),calls:rec.calls,observations:tx.observations})
      const {session,presentation,interviewQuestion}=outcome
      assert(!session.pending&&session.transcript.length===j+1)
      const after=entry(session)
      rec.after=after
      validate(rec,beat,sample,previous,after)
      const reply=presentation.text
      assert(reply&&reply.trim())
      const pieces=[]
      if(presentation.body){
        assert(outcome.replySyntax)
        pieces.push({kind:'body',text:presentation.body,syntax:outcome.replySyntax})
      }
      if(beat.ask){
        const question=questionData.get(after.profile.questions.at(-1).axis)
        assert.equal(interviewQuestion,question.prompt)
        pieces.push({kind:'question',text:question.prompt,syntax:question.syntax})
      }else assert(!interviewQuestion)
      assert.equal(pieces.map(p=>p.text).join('\n'),reply)
      rec.reply=reply
      rec.replySyntax=pieces.map(p=>p.syntax).join(' || ')
      const exchange=session.transcript.at(-1)
      assert(exchange.request.length&&exchange.reply.length)
      rec.exchange=exchange
      doc.dialogue.push({speaker:'user',turn:j,text:say,syntax:rec.syntax},
                        {speaker:'assistant',turn:j,text:reply,syntax:rec.replySyntax,parts:pieces})
      delete rec.goal
      doc.turns.push(rec)
      previous=after
      state=session
      current=null
    }
    if(!prefix)assert.equal(previous.profile.questions.some(q=>!q.status),annotation)
    assert.equal(doc.turns.length,turns.length)
    assert.deepEqual(state.transcript.slice(offset),doc.turns.map(t=>t.exchange))
    if(capture?.turn===state.index/2)Object.assign(capture,{state,bank:doc.bank})
    doc.complete=true
  }catch(e){
    doc.failure={turn:doc.turns.length,error:e.message,trace:e.stack,partial:current,script}
  }
  return doc
}

try{
  const check=round==='check'
  const accepted=check||paired?new Map(gunzipSync(await readFile(join(folder,'records.jsonl.gz')))
    .toString().trimEnd().split('\n').map(t=>{const d=JSON.parse(t);return [d.id,d]})):null
  const matched=check&&paired?new Map(gunzipSync(await readFile(join(folder,'pairs','records.jsonl.gz')))
    .toString().trimEnd().split('\n').map(t=>{const d=JSON.parse(t);return [d.id,d]})):null
  for(const id of ids){
    const script=await read(join(folder,'authored',id+'.json'))
    assert.equal(script.id,(extension?'mixed35-extension-':annotation?'mixed35-annotation-':'mixed35-')+id)
    const started=performance.now()
    const row=paired?await read(join(folder,'pairs','authored',id+'.json')):null
    const capture=row?{turn:row.turn}:annotation?{turn:script.turns.length}:null
    const result=await conversation(script,{capture})
    const body=JSON.stringify(result)
    if(check||paired)assert.equal(hash(accepted.get(result.id)),digest(body))
    else{
      const dir=join(folder,'attempts',round)
      await mkdir(dir,{recursive:true})
      await writeFile(join(dir,id+'.json.gz'),gzipSync(body+'\n',{level:9}),{flag:'wx'})
    }
    console.log(id,result.complete?'accepted':'rejected',result.turns.length,script.turns.length,
      Math.round(performance.now()-started),result.failure?.error?.slice(0,150)??'')
    if(annotation){
      const prefix=JSON.parse(gunzipSync(await readFile(join(folder,'attempts','01',id+'.json.gz'))))
      assert.equal(hash(result),hash(prefix))
      const {branches,decisions}=await confirmed(folder)
      const alternatives=[]
      for(const [kind,turns] of branches){
        const alternate={id:script.id+'-'+kind,title:script.title,visitor:script.visitor,split:'train',turns}
        const branch=await conversation(alternate,{prefix:capture})
        branch.parent=result.id
        branch.fork=script.turns.length
        branch.kind=kind
        branch.prefix=hash(result.turns)
        assert.equal(hash(branch.initial),hash(result.turns.at(-1).after))
        if(check)assert.equal(hash(accepted.get(branch.id)),hash(branch))
        console.log(kind,branch.complete?'accepted':'rejected',branch.failure?.error??'')
        alternatives.push(branch)
      }
      if(!check){
        const dir=join(folder,'attempts',round)
        const receipt={decisions,alternatives}
        await writeFile(join(dir,'votes.json.gz'),gzipSync(JSON.stringify(receipt)+'\n',{level:9}),{flag:'wx'})
      }
    }
    if(paired){
      assert.equal(row.parent,result.id)
      const open=result.turns[row.turn-1].after.profile.questions.at(-1)
      assert(open&&open.axis===row.axis&&!open.status)
      const alternatives=[]
      for(const [kind,turns] of variations(row)){
        const alternate={id:script.id+'-'+kind,title:script.title,visitor:script.visitor,split:'train',turns}
        const branch=await conversation(alternate,{prefix:capture})
        branch.parent=result.id
        branch.fork=row.turn
        branch.kind=kind
        branch.prefix=hash(result.turns.slice(0,row.turn))
        assert.equal(hash(branch.initial),result.turns[row.turn].before)
        assert.deepEqual(branch.bank,result.bank)
        if(check)assert.equal(hash(matched.get(branch.id)),hash(branch))
        if(!branch.complete)console.log(branch.id,'rejected',branch.failure.error)
        alternatives.push(branch)
      }
      console.log(id,'branches',alternatives.filter(b=>b.complete).length,alternatives.length)
      if(!check){
        const dir=join(folder,'pairs','attempts',round)
        await mkdir(dir,{recursive:true})
        const receipt={row,alternatives}
        await writeFile(join(dir,id+'.json.gz'),gzipSync(JSON.stringify(receipt)+'\n',{level:9}),{flag:'wx'})
      }
    }
  }
}finally{await closeReader();await runtime.lib.close()}
