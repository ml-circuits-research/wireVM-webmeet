// Supervised transactions, never an inference path. The source is the
// complete admitted training split in its original shard and episode order.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import {Readable} from 'node:stream'
import {gzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {policy} from '../arms.mjs'
import {readReply,readerId,close} from '../contrasts74/reader.mjs'
import {trainingSession,verifyWorld} from '../live55/world.mjs'
import {fixtures} from './menu.mjs'
import {add,describe,registry} from './plans.mjs'
import {introduce,operation} from './relation.mjs'
import {dataset,install} from './runtime.mjs'
import {digest,hash,json,lineage,read,root} from './source.mjs'

const native={
  whole:'9f581a9d31fd518662f2423f750fe5c49faf9b40b2a01099ab19b9475373de48',
  pieces:'a2c150856e095a8b4362cff98902667cf667b429e1d84a73c5bedd8fd1c0e224'}
const [lane,number,folder='replay',limit]=process.argv.slice(2)
const probe=folder!=='replay'
assert(Object.hasOwn(native,lane)&&/^(all|[0-4])$/.test(number))
assert(probe?/^probe-[a-z0-9-]+$/.test(folder)&&Number.isSafeInteger(+limit)&&+limit>0:!limit)
const parts=lane==='pieces',sources=registry(),plans=new Map()
const report=lineage+'relation107/'+lane+'-b.json'
assert.equal(hash(read(report)),native[lane])
const census=json(report)
assert.deepEqual(census.provenance,sources.provenance)
assert(!census.policyRun&&!census.readerRun&&!census.limit)
assert.deepEqual(readerId,sources.collection.reader)
const retained=new Set(census.rejected.map(r=>r.id))
assert.equal(retained.size,parts?0:3)
const assets=fixtures()
assert.equal(census.checks.core,assets.checks.core)

function pins(){
  const files=[
    ...['replay','plans','runtime','source','menu','relation'].map(k=>'tools/simulation/relation107/'+k),
    ...['arms','contrasts74/reader','live55/world'].map(k=>'tools/simulation/'+k),
    ...['release','exchanges','encoder','space','training/translate','committed-replies'].map(k=>'models/common/'+k),
    ...['inference','vm','state','wires','policy-contract','receipts','source-order','tool-contract',
      'sop-world-instance'].map(k=>'wireVMTools/common/'+k),
    ...['diagram/scene','diagram/draw','diagram/svg','diagram/endpoint-menu','diagram/parameters/target',
      'diagram/parameters/scope','profiling/frames','profiling/sequence','misc/acknowledgement',
      'misc/reply'].map(k=>'wireVMTools/'+k)]
  return Object.fromEntries(files.map(file=>[file+'.mjs',hash(read(file+'.mjs'))]))
}
const tools=pins()
for await(const {p,entry} of sources.plans()){
  if(entry.fold!=='train'||entry.quarantine||!entry.verified[lane]||parts&&p.goals.length===1)continue
  plans.set(p.id,{groups:describe(p,parts),program:p.program,parent:p.family,writer:entry.writer,
    first:digest(p.scene),focus:p.focus})
}

function program(row){
  const plan=plans.get(row.situation)
  assert(plan&&plan.parent===row.parent&&plan.program===row.program&&plan.writer===row.writer)
  assert.equal(row.split,'train')
  assert.equal(row.kind,lane)
  assert.equal(row.goals,plan.groups.length)
  assert.equal(row.history.length,row.turn)
  assert.equal(row.isFinal,!parts||row.turn+1===row.goals)
  assert.equal(row.focus,row.turn?plan.groups[row.turn-1].focus:plan.focus)
  assert.equal(digest(row.scene),row.turn?plan.groups[row.turn-1].effect:plan.first)
  const groups=structuredClone(parts?[plan.groups[row.turn]]:plan.groups)
  // The archive proved each equivalent pointer against its actual receipt.
  // Use that exact pointer in the new slot, including its original spelling.
  const bindings=census.bindings.filter(change=>change.id===row.id)
  const before=groups.flatMap(g=>g.before)
  for(const change of bindings){
    const {step,role,expected,chosen,slot}=change
    assert.equal(change.receipt,row.receipt)
    const old=before[step],group=groups.find(g=>g.before.includes(old))
    assert.equal(old.type,'tool.draw-find')
    assert.equal(slot,'query')
    assert.equal(old.args[slot],expected)
    assert.equal(group.forms[role],'lookup')
    assert.deepEqual(change.matched,[group.before.at(-1).args[role]])
    assert.equal(group.after.at(-1).args[role],expected)
    old.args[slot]=group.after.at(-1).args[role]=chosen
  }
  assert.deepEqual(before,row.calls)
  assert.equal(row.afterDigest,groups.at(-1).effect)
  const keep=retained.has(row.id)
  const calls=[],links=new Map()
  for(const g of groups){
    calls.push(...(keep?g.before:g.after))
    if(g.forms)links.set(calls.length-1,g)
  }
  if(keep)assert.deepEqual(calls,row.calls)
  return {calls,links,groups,keep,bindings}
}

function aliases(tx,config){
  const {enc}=tx
  const added=tx.inputWires.filter(w=>w.type===introduce)
  return added.map((w,i)=>{
    const address=enc.handles.length-1-added.length+i
    const source=enc.handles.indexOf(get(w,'name'))
    assert.equal(enc.handles[address],w.id)
    assert(source>=config.public.length+enc.worldCount+enc.context.history&&source<address)
    assert.equal(config.classes[enc.types[address]],introduce)
    assert.equal(config.classes[enc.types[source]],'vm.value')
    return source
  })
}

function receipts(result,plan){
  const {links,calls,keep}=plan
  const wires=new Map(result.observations.map(w=>[w.id,w]))
  assert.equal(wires.size,result.observations.length)
  assert.equal(result.receipts.length,calls.length)
  const stats={linked:0,handleOnly:0,newEnds:0,lookups:0}
  for(const [i,r] of result.receipts.entries()){
    const call=calls[i],group=links.get(i)
    assert(!r.issue&&r.position===i+1&&r.type===call.type)
    const rows=r.rows.map(k=>wires.get(k))
    const actions=rows.filter(w=>w.type===call.type)
    assert.equal(actions.length,1)
    for(const [k,key] of Object.entries(call.args))assert.equal(get(actions[0],k),key)
    if(!group){assert(!r.resolution);continue}
    assert.equal(call.type,operation)
    assert.equal(r.status,'changed')
    const direct=group.before.at(-1).args
    const answer=rows.find(w=>w.type==='draw.result')
    assert.equal(get(rows.find(w=>w.type==='draw.focus'),'object'),group.focus)
    if(keep||!group.fresh.length&&!group.lookups){
      assert.deepEqual(call.args,direct)
      assert(!r.resolution)
      stats.handleOnly++
      continue
    }
    const proof=r.resolution
    assert.equal(proof.by,actions[0].id)
    assert.deepEqual(proof.hint,call.args)
    assert.deepEqual(proof.resolved,direct)
    assert.equal(proof.edge,group.focus)
    assert.equal(get(answer,'revision'),proof.revision)
    assert.equal(proof.created.length,group.fresh.length)
    assert.deepEqual(rows.filter(w=>w.type==='draw.node').map(w=>w.id),proof.created)
    assert.deepEqual(all(answer,'object'),[...proof.created,group.focus])
    for(const key of ['from','to']){
      const e=proof.endpoints[key]
      assert.equal(e.form,group.forms[key])
      assert.equal(e.pointer,call.args[key])
      assert.equal(e.id,direct[key])
      if(e.form==='new')assert(e.proof.spans.length&&proof.created.includes(e.id))
      if(e.form==='lookup')assert.deepEqual(e.result.objects,[e.id])
    }
    stats.linked++
    stats.newEnds+=proof.created.length
    stats.lookups+=group.lookups
  }
  return stats
}

function previous(row,after){
  const {say,syntax,sourceOrder,scene,focus,expectedStart,calls,reply,replySyntax,afterDigest,exchange,id}=row
  return {say,syntax,sourceOrder,scene,focus,expectedStart,calls,reply,replySyntax,afterDigest,exchange,id,after}
}

async function force(active,row,state,history){
  const {id,turn}=row
  const plan=program(row),{calls,groups,keep,bindings}=plan
  assert.deepEqual(state.scene,row.scene)
  assert.equal(state.focus,row.focus)
  assert.equal(turn,history.length)
  const before=digest(state.scene)
  const tx=request(active,state,sentences(row.syntax,row.sourceOrder))
  verifyWorld(state,tx)
  const {config}=active.lib
  const expectedStart=digest([tx.enc.features,tx.enc.handles])
  const anchors=aliases(tx,config)
  const targets=[]
  const result=await tx.predict({begin:()=>enc=>{
    assert(targets.length<=calls.length)
    const call=calls[targets.length]??null
    const target=wireTarget(config,enc,call)
    assert.equal(config.ops[target[1]],call?.type??null)
    for(const [i,key] of config.slots[target[1]].entries())
      assert.equal(enc.handles[target[2+i]],call.args[key])
    targets.push(target)
    return structuredClone(call)
  }})
  if(result.error||result.partial||result.interrupted)
    throw Error(JSON.stringify({id,error:result.error,interrupted:result.interrupted,receipts:result.receipts}))
  assert.deepEqual(result.calls,calls)
  assert.equal(targets.length,calls.length+1)
  assert.equal(result.decisions,targets.length)
  assert.equal(targets.at(-1)[1],0)
  const stats=receipts(result,plan)
  const changed=row.calls.some(c=>c.type!=='tool.dialog-reply')
  assert.equal(result.changed,changed)
  assert(!result.session.pending)
  assert.equal(result.session.back.length,state.back.length+Number(changed))
  assert.equal(result.session.focus,groups.at(-1).focus)
  assert.equal(digest(result.session.scene),row.afterDigest)
  const done=await active.remember(result)
  const session=done.session
  assert(!done.interviewQuestion&&done.presentation.text&&done.replySyntax)
  assert.equal(digest(state.scene),before)
  assert.equal(digest(session.scene),row.afterDigest)
  assert.equal(session.transcript.length,turn+1)
  assert.deepEqual(session.transcript.slice(0,-1),state.transcript??[])
  const exchange=session.transcript.at(-1)
  assert(exchange.request.length&&exchange.reply.length)
  const out={...row,history,expectedStart,context:tx.enc.context,targets,calls,
    reply:done.presentation.text,replySyntax:done.replySyntax,exchange:digest(exchange)}
  assert.equal(row.calls.length-calls.length,stats.lookups+stats.newEnds)
  if(out.reply===row.reply)assert.equal(out.replySyntax,row.replySyntax)
  Object.assign(stats,{rows:1,withHistory:Number(turn>0),original:row.calls.length+1,decisions:targets.length,
    situations:Number(!turn),bindings:bindings.length,retained:Number(keep),aliases:anchors.length,
    changedReply:Number(out.reply!==row.reply),changedProgram:Number(calls.length!==row.calls.length)})
  const proof={id,program:row.program,receipt:row.receipt,oldCalls:row.calls,oldTargets:digest(row.targets),
    prior:digest(row),current:digest(out),bindings,retained:keep,anchors,stats,receipts:result.receipts,
    before,after:row.afterDigest,focus:session.focus}
  return {out,session,proof}
}

async function run(active,index){
  const suffix=lane+'-'+index,key='paths100-'+suffix
  const spec=sources.collection.shards[key]
  const blob=read('runs/'+key+'/scene.jsonl')
  assert.equal(hash(blob),spec.accepted)
  assert.equal(census.shards[key],spec.accepted)
  const dir=new URL('runs/relation107/'+folder+'/'+suffix+'/',root)
  const header={stage:'relation107',forced:true,policyInference:false,reader:readerId,tools,lane,index,key,probe,
    limit:limit?+limit:null,dataset,menu:hash(JSON.stringify(assets)+'\n'),source:spec.accepted,
    provenance:sources.provenance,native:native[lane]}
  const manifest=new URL('proof.json',dir)
  if(existsSync(manifest)){
    const old=JSON.parse(readFileSync(manifest))
    for(const [k,v] of Object.entries(header))assert.deepEqual(old[k],v)
    for(const [file,sha] of Object.entries(old.outputs))assert.equal(hash(readFileSync(new URL(file,dir))),sha)
    console.log('Already verified',suffix,old.counts)
    return
  }
  const rows=[],records=[],counts={},retainedIds=[],seen=new Set()
  let state,history=[],original=[],situation
  for await(const line of createInterface({input:Readable.from([blob])})){
    const row=JSON.parse(line)
    assert(!seen.has(row.id))
    seen.add(row.id)
    if(!state){
      assert(!row.turn)
      situation=row.situation
      state=trainingSession(row.scene,row.focus)
    }
    assert.equal(row.situation,situation)
    assert.deepEqual(row.history,original)
    const {out,proof,session}=await force(active,row,state,history)
    rows.push(JSON.stringify(out))
    records.push(JSON.stringify(proof))
    add(counts,proof.stats)
    if(proof.retained)retainedIds.push(row.id)
    if(row.isFinal){
      state=null
      original=[]
      history=[]
      if(limit&&counts.situations>=+limit)break
    }else{
      state=session
      history=[...history,previous(out,state.scene)]
      original=[...original,previous(row,state.scene)]
    }
  }
  assert(!state)
  if(!probe)assert.equal(rows.length,spec.rows)
  assert.deepEqual(tools,pins())
  const scene=rows.join('\n')+'\n',raw=records.join('\n')+'\n',ledger=gzipSync(raw)
  const outputs={'scene.jsonl':hash(scene),'ledger.jsonl.gz':hash(ledger)}
  const report={...header,counts,retainedIds,outputs,raw:hash(raw)}
  mkdirSync(dir,{recursive:true})
  for(const [file,bytes] of [['scene.jsonl',scene],['ledger.jsonl.gz',ledger],['proof.json',JSON.stringify(report,null,2)+'\n']]){
    const path=new URL(file,dir)
    if(existsSync(path))assert.equal(hash(readFileSync(path)),hash(bytes))
    else writeFileSync(path,bytes,{flag:'wx'})
  }
  console.log('Verified',suffix,counts)
}

const {runtime}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
try{
  Object.assign(runtime.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(runtime,{inputCondition:'input4',readReply})
  const active=await install(await policy(runtime,'frozen'),assets)
  assert.equal(active.lib.config.dataset,dataset)
  for(const index of number==='all'?[0,1,2,3,4]:[+number])await run(active,index)
}finally{await runtime.lib.close();await close()}
