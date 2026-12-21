// Offline labels only. The supervised call and the intended outcome never enter
// a policy input. The browser VM constructs every next decision's visible wires.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {gzipSync,gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {dataset,openModel} from '../../models/common/release.mjs'
import {sentences} from '../../models/common/training/translate.mjs'
import {parseProgram} from '../../wireVMTools/common/vm.mjs'
import {initial,start,add} from '../../wireVMTools/diagram/scene.mjs'
import {dump} from '../../wireVMTools/common/state.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
import {turn,handle,get,serialize} from '../../wireVMTools/common/wires.mjs'
import {interviewPolicy} from '../../wireVMTools/profiling/sequence.mjs'
import {policyConfig} from '../../models/profiling/interview/policy-config.mjs'
import {prepare,visitors} from '../interview/sequence.mjs'
import {digest} from '../interview/sol.mjs'

export const home=join(dataset,'datasets/common/simulation')
const read=async key=>(await readFile(join(home,'authors',key+'.jsonl'),'utf8')).trim().split('\n').map(JSON.parse)
const hash=obj=>digest(JSON.stringify(obj))
const sop=rows=>rows.map(serialize)
const input=syntax=>sentences(syntax).flatMap((s,i)=>turn(s,i,'user').slice(1))
const literal=s=>'literal.'+handle(s)
const require=(ok,msg)=>{if(!ok)throw Error(msg)}

// Resolve structured author labels against the independently maintained expected
// graph. Never inspect the visitor's wording to choose an operation or argument.
function boardLabel(host,scene,{op,target,value}){
  const node=s=>scene.objects.find(o=>o.kind==='node'&&o.label===s)
  if(op==='node'){
    const [next,id]=add(scene,'node',target)
    if(scene.layout)next.layout={...scene.layout,order:[...scene.layout.order,id]}
    return [next,{type:'tool.draw-node',args:{name:literal(target)}}]
  }
  const a=node(target)
  require(a,'Missing author target '+target)
  if(op==='remove'){
    require(!scene.objects.some(o=>o.start===a.id||o.end===a.id||o.members.includes(a.id)),
      'A node with links or group membership cannot be removed alone')
    const next={...scene,objects:scene.objects.filter(o=>o!==a),revision:scene.revision+1}
    if(scene.layout)next.layout={...scene.layout,order:scene.layout.order.filter(k=>k!==a.id)}
    return [next,{type:'tool.draw-remove',args:{target:a.id}}]
  }
  if(op==='connect'){
    const b=node(value)
    require(b,'Missing author destination '+value)
    return [add(scene,'edge','',{start:a.id,end:b.id})[0],{type:'tool.draw-arrow',args:{from:a.id,to:b.id}}]
  }
  const change=(patch,action,args)=>[{...scene,revision:scene.revision+1,
    objects:scene.objects.map(o=>o===a?{...o,...patch}:o)},{type:'tool.draw-'+action,args:{target:a.id,...args}}]
  if(op==='rename')return change({label:value},'rename',{name:literal(value)})
  if(op==='colour')return change({colour:value},'set',{property:'p.colour',value:literal(value)})
  assert.equal(op,'grow')
  const sizes=Object.keys(host.book.scale)
  return change({size:sizes[sizes.indexOf(a.size)+1]},'scale',{direction:'p.grow'})
}

function teachingCalls(state,row,syntax){
  const current=state.interviewView.questions.at(-1)
  assert(!current.status&&current.prompt===row.prompt)
  const old=input(row.syntax),fresh=input(syntax)
  return row.trace.calls.map(({type,args})=>{
    if(type==='tool.profile-close')return {type,args:{...args,question:current.id}}
    if(type!=='tool.profile-observe')return {type,args}
    const prior=old.find(w=>'source.'+(row.i+1)+'.'+w.id===args.source)
    assert(prior)
    const proof=fresh.find(w=>serialize(w)===serialize(prior))
    require(proof,'Original evidence is not the same syntax wire')
    return {type,args:{...args,source:'source.'+(state.index/2+1)+'.'+proof.id}}
  })
}

function snapshot(runtime,state){
  return {editor:dump(runtime.host,state),profile:state.interview.toSOP(),history:(state.interviewHistory??[]).map(sop)}
}

export async function emptyProfile(runtime,visitor,conversation=true){
  const available=visitor.bank.map(id=>policyConfig.bank.find(a=>a.id===id))
  const active=await interviewPolicy(runtime,policyConfig,{available,positions:4096,conversation})
  const tools=active.interview
  return {active,state:{...start(initial([])),interview:tools.initial,interviewView:tools.snapshot()}}
}

export async function record(runtime,visitor,script,conversation=true,keep=false){
  const {active,state:first}=script.emptyProfile?await emptyProfile(runtime,visitor,conversation):
    await prepare(runtime,visitor,4096,conversation)
  const config=active.lib.config
  const pack={visitor:visitor.id,split:'train',seed:visitor.bank,source:script.id,
    policy:config.dataset,mode:runtime.lib.config.dataset,initial:snapshot(active,first),turns:[],accepted:false}
  const train=[]
  let state=first
  try{
    for(const part of script.turns){
      const {say,syntax,original,edits=[],reference}=part
      const row={index:state.index/2+1,open:state.interviewView.questions.at(-1)??null,say,syntax,edits,
        before:hash(snapshot(active,state)),steps:[]}
      pack.turns.push(row)
      require(syntax,'Unreadable turn')
      const tx=request(active,state,sentences(syntax))
      row.visible={state:sop(tx.stateWires),input:sop(tx.inputWires),markers:sop(tx.markers)}
      row.start=tx.enc.features.length
      const calls=reference?parseProgram(reference.calls):part.proposal?structuredClone(part.proposal):teachingCalls(state,original,syntax)
      let expected=state.scene
      const labels=[]
      for(const edit of edits){
        const [next,item]=boardLabel(active.host,expected,edit)
        labels.push(item)
        expected=next
      }
      if(labels.length){
        if(!calls.length)calls.push(...labels)
        else{
          assert.equal(calls.at(-1).type,'tool.profile-ask')
          calls.splice(calls.length-1,0,...labels)
        }
      }
      const targets=[]
      for(const item of calls){
        const step={at:tx.enc.features.length,call:item}
        row.steps.push(step)
        const start=tx.observations.length
        step.target=wireTarget(config,tx.enc,item)
        targets.push(step.target)
        await tx.step(item)
        step.outputs=sop(tx.observations.slice(start))
        assert.equal(step.at+step.outputs.length+1,tx.enc.features.length)
      }
      row.stop=wireTarget(config,tx.enc,null)
      targets.push(row.stop)
      const result=tx.finish()
      const previous=state
      state=result.session
      assert.deepEqual(state.scene,expected)
      if(reference||part.proposal?.length===0){
        if(reference)assert.equal(result.response,reference.expected)
        assert.equal(previous.interview.toSOP(),state.interview.toSOP())
      }else{
        const opening=part.behaviour==='open'
        if(opening){
          assert(script.emptyProfile&&row.index===1&&row.open===null)
          assert.equal(state.interviewView.questions.length,1)
          assert.equal(state.interview.select('profile.answer').length,0)
          assert(!tx.markers.some(w=>w.type==='profile.open-reading'))
        }
        const answers=opening?[]:state.interview.select('profile.answer',{question:row.open.id})
        assert.equal(answers.length,opening?0:1)
        if(part.behaviour){
          const decline=part.behaviour==='decline'||part.behaviour==='switch'
          if(!opening)assert.equal(get(answers[0],'status'),decline?'status.declined':'status.answered')
          assert.equal(calls.at(-1).args.action,part.behaviour==='switch'?'action.switch':
            part.behaviour==='resume'?'action.resume':'action.continue')
          const retractions=state.interview.select('profile.retraction',{turn:String(row.index)})
          assert.equal(retractions.length,Number(part.behaviour==='correct'))
          if(part.behaviour==='correct'){
            const prior=previous.interviewView.observations.find(o=>o.id===part.retract)
            assert(prior&&prior.turn<row.index)
            assert.equal(get(retractions[0],'observation'),prior.id)
            assert(!state.interviewView.observations.some(o=>o.id===prior.id))
          }
          const preserved=previous.interviewView.observations.filter(o=>o.id!==part.retract)
          assert.deepEqual(state.interviewView.observations.filter(o=>o.turn<row.index),preserved)
          if(decline)assert(!calls.some(c=>c.args.axis))
        }
        const observations=state.interview.select('profile.observation',{turn:String(row.index)})
        const scores=calls.filter(c=>c.args.axis)
        assert.equal(observations.length,scores.length)
        for(const [i,w] of observations.entries()){
          assert.equal(get(w,'answer'),opening?'':answers[0].id)
          assert.equal(get(w,'axis'),scores[i].args.axis)
          assert.equal(get(w,'score'),scores[i].args.score)
        }
        assert.equal(result.interviewQuestion,state.interviewView.questions.at(-1).prompt)
        if(script.id===visitor.id)assert.equal(digest(state.interview.toSOP()),original.after)
      }
      row.response=result.response
      row.after=hash(snapshot(active,state))
      if(keep)train.push({enc:tx.enc,targets})
    }
    pack.final=snapshot(active,state)
    pack.accepted=true
  }catch(e){
    pack.rejection={index:pack.turns.length,reason:e.message}
    if(keep)throw e
  }
  return {active,pack,train,state}
}

export async function scripts(kind){
  const sources=await visitors()
  if(kind==='profile')return sources.map(v=>[v,{id:v.id,turns:v.turns.map(t=>({original:t,say:t.say,syntax:t.syntax}))}])
  assert.equal(kind,'mixed')
  const readings=new Map((await read('readings')).map(r=>[r.input,r.syntax]))
  const interludes=await read('knowledge-pilot')
  return (await read('pilot-a')).map(s=>{
    const visitor=sources.find(v=>v.id===s.source)
    assert(visitor&&visitor.split===s.split&&s.split==='train')
    const detour=interludes.find(k=>k.id===s.id)
    const turns=[]
    for(const [i,t] of s.turns.entries()){
      const original=visitor.turns[i]
      assert.equal(original.prompt,t.question)
      assert.equal(original.say,t.answer)
      assert(t.say.startsWith(t.answer))
      if(detour?.beforeTurn===i+1)turns.push({...detour,syntax:readings.get(digest(detour.say))})
      turns.push({...t,original,syntax:readings.get(digest(t.say))})
    }
    return [visitor,{id:s.id,turns}]
  })
}

if(import.meta.main){
  const [kind,name,option]=process.argv.slice(2)
  assert(/^[a-z0-9-]+$/.test(name))
  const verify=option==='--verify'
  const dir=join(home,'batches',name)
  const file=join(dir,'records.jsonl.gz')
  const {runtime}=await openModel('wireVSS',{weights:false})
  const reports=[],lines=[]
  try{
    for(const [v,script] of await scripts(kind)){
      const {pack}=await record(runtime,v,script)
      reports.push({id:pack.source,visitor:pack.visitor,accepted:pack.accepted,turns:pack.turns.length,
        rejection:pack.rejection,hash:hash(pack)})
      lines.push(JSON.stringify(pack)+'\n')
      if(!pack.accepted)console.log(pack.source,JSON.stringify(pack.rejection).slice(0,250))
    }
  }finally{await runtime.lib.close()}
  const stream=lines.join('')
  const meta={kind,version:1,split:'train',source:'verified-author-labels',policyDecisions:false,
    digest:digest(stream),sessions:reports.length,accepted:reports.filter(r=>r.accepted).length,reports}
  if(verify){
    assert.equal(digest(gunzipSync(await readFile(file))),meta.digest)
    assert.deepEqual(JSON.parse(await readFile(join(dir,'manifest.json'))),JSON.parse(JSON.stringify(meta)))
  }else{
    await mkdir(dir,{recursive:true})
    await writeFile(file,gzipSync(stream),{flag:'wx'})
    await writeFile(join(dir,'manifest.json'),JSON.stringify(meta,null,2)+'\n',{flag:'wx'})
    const selected=reports.findIndex(r=>r.accepted)
    if(selected>=0)await writeFile(join(dir,'example.json'),JSON.stringify(JSON.parse(lines[selected]),null,2)+'\n',{flag:'wx'})
  }
  console.log(kind,verify?'reproduced':'recorded',meta.accepted,'of',meta.sessions,meta.digest)
}
