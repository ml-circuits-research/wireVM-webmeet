// Offline training only. Projected groups retain their real multiple
// closed readings. Re-serializing as one utterance would change the input.
import assert from 'node:assert/strict'
import {mod,digest} from './source.mjs'

export async function runtime(root,meta){
  const use=key=>mod(root,key+'.mjs')
  const {openModel}=await use('models/common/release')
  const {sentences}=await use('models/common/training/translate')
  const {withAcknowledgement}=await use('wireVMTools/misc/acknowledgement')
  const {policy}=await use('tools/simulation/arms')
  const {request}=await use('wireVMTools/common/inference')
  const {wireTarget}=await use('wireVMTools/common/policy-contract')
  const {constantFeatures}=await use('models/common/encoder')
  const {space}=await use('models/common/space')
  const {inputRoles,valueRoles}=await use('models/common/binding')
  const {encoder}=await use('tools/context/encode')
  const {trainingSession,verifyWorld}=await use('tools/simulation/live55/world')
  const {all,get}=await use('wireVMTools/common/wires')
  const {default:project}=await use('tools/simulation/boundary92/project')
  const {readerId,readReply,close}=await use('tools/simulation/contrasts74/reader')
  const {closeReader}=await use('tools/simulation/exchanges/reader')
  assert.deepEqual(readerId,meta.reader)
  const {runtime:base}=await openModel('wireVSS',{weights:false,tools:withAcknowledgement,observer:'typed'})
  Object.assign(base.host,{sourceOrder:true,nominalSpans:true,discussionFocus:true,partialResults:true})
  Object.assign(base,{inputCondition:'input4',readReply})
  const active=await policy(base,'frozen')
  const cfg=active.lib.config,codec=encoder(active)
  const {header}=codec,constants=constantFeatures(cfg),convert=space(cfg)
  assert.deepEqual(JSON.parse(JSON.stringify(header.config)),meta.menu)
  const baseline=constants.map(convert),roles=constants.map(valueRoles)
  const read=r=>sentences(r.syntax,r.sourceOrder)
  const start=r=>trainingSession(r.scene,r.focus)
  function query(enc,end){
    const input=baseline.concat(enc.features.slice(0,end).map(convert))
    const values=roles.concat(enc.features.slice(0,end).map(valueRoles))
    return digest(inputRoles(values,input,constants.length+enc.worldCount,constants.length+end))
  }

  async function execute(before,reading,def,turn,ref=null){
    const {calls}=def
    assert(calls.length&&calls.length<=cfg.limit)
    assert.deepEqual(before.scene,def.before)
    assert.equal(before.focus,def.beforeFocus)
    const prior=before.transcript??[]
    const transcript=digest(prior)
    assert.equal(prior.length,turn)
    const tx=request(active,before,reading)
    verifyWorld(before,tx)
    const {enc}=tx
    const expectedStart=digest([enc.features,enc.handles])
    assert.deepEqual(enc.context.turns,prior.flatMap(()=>['user','assistant']))
    if(ref){
      assert.equal(expectedStart,ref.expectedStart,ref.id+' initial input')
      assert.deepEqual(enc.context,ref.context)
    }
    const targets=[]
    const r=await tx.predict({begin:()=>current=>{
      assert(targets.length<=calls.length)
      const action=calls[targets.length]??null
      const target=wireTarget(cfg,current,action)
      assert.equal(cfg.ops[target[1]],action?.type??null)
      for(const [j,k] of cfg.slots[target[1]].entries())
        assert.equal(current.handles[target[j+2]],action.args[k])
      targets.push(target)
      return structuredClone(action)
    }})
    if(r.error||r.partial||r.interrupted)throw Error(r.error||r.interrupted||'Partial edit')
    assert.deepEqual(r.calls,calls)
    assert.equal(r.decisions,calls.length+1)
    assert.equal(targets.at(-1)[1],0)
    assert.equal(r.receipts.length,calls.length)
    assert(!r.session.pending&&r.receipts.every(x=>!x.issue&&!x.resolution))
    const items=r.observations.filter(w=>w.type==='draw.outcome')
    assert.equal(items.length,calls.filter(c=>c.type==='tool.draw-find').length)
    for(const item of items){
      assert.equal(get(item,'status'),'found')
      assert.equal(all(item,'object').length,1)
      assert(!get(item,'guessed')&&!all(item,'skipped').length)
    }
    const lookups=items.map(w=>all(w,'object'))
    const created=r.observations.filter(w=>w.type==='draw.node').map(w=>w.id)
    const afterDigest=digest(r.session.scene)
    assert.equal(afterDigest,def.end,'Different final drawing')
    assert.equal(r.session.scene.revision-before.scene.revision,calls.length-lookups.length)
    if(!ref){
      assert.deepEqual(created,def.created)
      assert.deepEqual(lookups,def.lookups)
      assert.equal(r.session.focus,def.focus)
    }
    const done=await active.remember(r),after=done.session
    assert(!done.interviewQuestion&&done.replySyntax&&done.presentation.text)
    assert.equal(after.transcript.length,turn+1)
    assert.equal(digest(prior),transcript)
    assert.equal(digest(after.transcript.slice(0,-1)),transcript)
    const exchange=after.transcript.at(-1)
    assert.equal(exchange.request.length,reading.flat().length+1)
    assert.equal(get(exchange.request[0],'speaker'),'user')
    assert.equal(get(exchange.reply[0],'speaker'),'assistant')
    assert(exchange.reply.length>1)
    const signature=digest(exchange)
    const trace={id:def.id,parent:def.parent,writer:def.writer,turns:turn,
      input:ref?digest(ref.syntax):digest(reading.map(rows=>({syntax:rows,sourceOrder:rows.sourceOrder}))),
      before:digest(before.scene),after:afterDigest,labels:digest(calls),
      query:query(enc,targets[0][0]),context:enc.context,step:targets.at(-2)[0],
      operation:targets.at(-2)[1],prefix:calls.length-1,candidates:[],excluded:[]}
    if(ref){
      assert.deepEqual(trace,ref.trace,ref.id+' training trace')
      assert.deepEqual(targets,ref.targets,ref.id+' targets')
      assert.equal(done.presentation.text,ref.reply)
      assert.equal(done.replySyntax,ref.replySyntax)
      assert.equal(signature,ref.exchange,ref.id+' history')
    }
    const record={trace,expectedStart,transcript,exchange:signature,requestWires:exchange.request.length,
      replyWires:exchange.reply.length,reply:done.presentation.text,replySyntax:done.replySyntax,
      focus:after.focus,created,lookups,calls,targets,receipts:r.receipts}
    const packed={...codec.encode([{enc,targets}]),memory:[enc.worldCount]}
    return {record,packed,after}
  }
  async function reference(source){
    let state=start(source[0])
    const items=[]
    for(const [i,p] of source.entries()){
      const def={id:p.id,parent:p.parent,writer:p.writer,before:p.scene,beforeFocus:p.focus,
        calls:p.calls,end:p.afterDigest}
      const {record,packed,after}=await execute(state,read(p),def,i,p)
      items.push({record,packed})
      state=after
    }
    return items
  }
  return {header,read,start,execute,reference,project,close:async()=>{
    await closeReader()
    await close()
    await base.lib.close()
  }}
}
