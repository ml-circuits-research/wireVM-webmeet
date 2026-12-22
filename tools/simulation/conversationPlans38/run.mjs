// The offline author supplies every typed target. This never predicts an action.
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {policyConfig} from '../../../models/profiling/interview/policy-config.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {dump} from '../../../wireVMTools/common/state.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {policy} from '../arms.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {literal,empty} from '../backward31/core.mjs'
import {assert,join,read,audit,hash,readFile,digest} from '../profile31/common.mjs'

export const folder=join(audit,'../conversationPlans38')
export const contract=await read(join(folder,'contract.json'))
export const openings=(await readFile(new URL('openings.txt',import.meta.url),'utf8')).trimEnd().split('\n')
export const choose=(pool,id)=>pool[parseInt(digest(id).slice(0,8),16)%pool.length]
export const op=(type,args)=>({type:'tool.'+type,args})
export const ask=(action='continue')=>op('profile-ask',{action:'action.'+action})
export const close=(status='answered',question='@question')=>op('profile-close',{question,status:'status.'+status})
export const score=(method,axis,n)=>op('profile-'+method,{axis:'axis.'+axis,score:'score.'+n,
  ...method==='observe'?{source:'@evidence.'+n}:{}})
export const retract=(observation='@observation')=>op('profile-retract',{observation})
export const find=({source,term})=>op('knowledge-find',{query:literal(term),source})
export const answer=({field,direction},batch='batch.t1')=>op('knowledge-get',{batch,field,direction})
export const knowledge=t=>[find(t),answer(t)]
export const opening=(id,text)=>({say:text??choose(openings,id),calls:[ask()]})

function bind(item,tx,before,record){
  const args={}
  for(const [key,v] of Object.entries(item.args)){
    let pointer=v
    if(v==='@question')pointer=before.profile.questions.find(q=>!q.status)?.id
    if(v==='@observation')pointer=before.profile.observations.at(-1)?.id
    if(v.startsWith('@evidence.')){
      // Match only a preassigned typed supervision span. Never infer its label from words.
      const value=v.slice('@evidence.'.length)
      const spans=tx.inputWires.filter(w=>w.type.startsWith('syntax.')&&
        w.slots.some(([,t,a])=>t==='str'&&a===value))
      if(spans.length!==1)throw Error('Expected one current score span, found '+spans.length)
      const syntax=spans[0].id
      pointer=tx.markers.find(w=>w.type==='profile.live-source'&&get(w,'wire')===syntax)?.id
      record.evidence={value,syntax,source:pointer}
    }
    if(!pointer)throw Error('Missing dynamic binding '+v)
    args[key]=pointer
  }
  return {type:item.type,args}
}
export function shape(syntax){
  return hash(sentences(syntax).map(row=>row.map(w=>[w.type,w.slots.map(([key,kind,value])=>
    [key,kind,kind==='str'?null:value])])))
}

export async function suite({interactive=true}={}){
  assert.equal(policyConfig.questions.reader,readerHash)
  const bank=[...policyConfig.bank]
  const questions=new Map(policyConfig.questions.readings.map(q=>[q.id,q]))
  const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
  runtime.inputCondition='input4'
  const active=await policy(runtime,'frozen',bank),cfg=active.lib.config
  assert.equal(cfg.dataset,contract.dataset)
  const original=new Set([...active.interview.initial].map(w=>w.id))
  const entry=s=>{
    const state=s.interview??active.interview.initial
    return {index:s.index,scene:s.scene,focus:s.focus,pending:s.pending,
      profile:active.interview.snapshot(state),sessionSOP:dump(active.host,s),
      profileSOP:[...state].filter(w=>!original.has(w.id))}
  }
  async function run({id,parent,axis,question,steps,origin,kind,bankOrder},archive){
    // Stable tie order is the only intervention. Never remove an alternative from the bank.
    const priority=policyConfig.bank.filter(b=>b.id===axis)
    bank.splice(0,bank.length,...priority,...policyConfig.bank.filter(b=>b.id!==axis))
    if(bankOrder){
      assert.equal(bankOrder[0],axis)
      assert.deepEqual([...bankOrder].sort(),policyConfig.bank.map(b=>b.id).sort())
      bank.splice(0,bank.length,...bankOrder.map(id=>policyConfig.bank.find(b=>b.id===id)))
    }
    const live=archive?.restoreInitial?Boolean(archive.restoreInitial.scene.layout):interactive
    let state=live?trainingSession():start(empty()),before=entry(state),record,stage='spec'
    const doc={id,parent,kind,split:'train',origin,policyUsed:false,axisFirst:axis,reader:readerHash,
      contract:cfg.dataset,initial:before,turns:[],committed:false,reachable:true,spoken:true}
    if(bankOrder)doc.bankOrder=bank.map(b=>b.id)
    try{
      if(axis){
        assert.equal(priority.length,1)
        assert.equal(question,priority[0].question)
      }
      let historyLength=0
      for(const [turn,step] of steps.entries()){
        stage='source'
        const {say,calls}=step
        record={turn,say,before:hash(before),calls:[],targets:[],pointers:[]}
        if(!say||typeof say!=='string'||!say.trim())throw Error('Missing authored visitor message')
        stage='soplang-nlu'
        const saved=archive?.turns?.[turn]
        if(saved){
          assert.equal(saved.say,say)
          record.syntax=saved.syntax
        }else record.syntax=await readReply(say)
        record.shape=shape(record.syntax)
        stage='request'
        const tx=request(active,state,sentences(record.syntax)),enc=tx.enc
        if(live)verifyWorld(state,tx)
        record.context={...enc.context,positionsBefore:enc.features.length}
        assert.equal(enc.context.condition,'input4')
        assert.equal(enc.context.history,historyLength)
        record.published=tx.observations
        for(const item of calls){
          stage='binding'
          const call=bind(item,tx,before,record)
          record.calls.push(call)
          let target=null
          try{target=wireTarget(cfg,enc,call)}catch(e){
            doc.reachable=false
            record.pointers.push({step:record.calls.length-1,error:e.message})
          }
          record.targets.push(target)
          stage='step'
          await tx.step(call)
        }
        record.targets.push(wireTarget(cfg,enc,null))
        record.context.positionsAfter=enc.features.length
        stage='commit'
        const result=tx.finish()
        stage='remember'
        const outcome=await active.remember({...result,calls:record.calls,observations:tx.observations})
        const {session,presentation,interviewQuestion}=outcome
        const after=record.after=entry(session)
        const pieces=[]
        stage='reply'
        if(presentation.body){
          assert(outcome.replySyntax)
          pieces.push(outcome.replySyntax)
        }
        if(interviewQuestion){
          const q=questions.get(after.profile.questions.at(-1).axis)
          assert.equal(q.prompt,interviewQuestion)
          pieces.push(q.syntax)
        }
        record.reply=presentation.text
        record.replySyntax=pieces.join(' || ')
        record.exchange=session.transcript.at(-1)
        assert.equal(!!record.reply,!!record.exchange.reply.length)
        assert.equal(!!record.reply,!!record.replySyntax)
        assert(record.exchange.request.length)
        if(!record.reply)doc.spoken=false
        historyLength+=record.exchange.request.length+record.exchange.reply.length
        stage='transition'
        if(turn===0&&question)assert.equal(interviewQuestion,question)
        for(const {type,args} of record.calls){
          if(type==='tool.profile-close')assert.equal(after.profile.questions.find(q=>q.id===args.question)?.status,args.status.split('.')[1])
          if(type==='tool.profile-observe'||type==='tool.profile-infer'){
            const observed=after.profile.observations.find(o=>o.axis===args.axis.split('.')[1]&&o.turn===turn+1)
            assert.equal(observed?.score,+args.score.split('.')[1])
            assert.equal(observed.basis,args.source?'stated':'inferred')
            if(args.source)assert.equal(observed.source,record.evidence.syntax)
            const prior=before.profile.questions.find(q=>!q.status)
            if(prior&&record.calls.some(c=>c.type==='tool.profile-close'))
              assert(observed.answer&&after.profileSOP.some(w=>w.id===observed.answer&&get(w,'question')===prior.id))
          }
          if(type==='tool.profile-retract')assert(!after.profile.observations.some(o=>o.id===args.observation))
          if(type==='tool.knowledge-get'){
            const proof=tx.observations.find(w=>w.type==='knowledge.answer')
            assert(proof&&get(proof,'proof'))
            assert(presentation.citations.length)
            record.citations=presentation.citations
          }
        }
        archive?.capture?.(enc,record)
        doc.turns.push(record)
        state=session
        before=after
        record=null
      }
      assert.deepEqual(state.transcript,doc.turns.map(t=>t.exchange))
      doc.committed=true
    }catch(e){
      doc.failure={turn:doc.turns.length,stage,error:e.message,partial:record,steps}
    }
    doc.accepted=doc.committed&&doc.reachable&&doc.spoken
    return doc
  }
  return {run,active,close:async()=>{await closeReader();await runtime.lib.close()}}
}
