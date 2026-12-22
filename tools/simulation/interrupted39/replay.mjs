// Offline ground-truth replay. Only existing training calls enter the executor.
import {createInterface} from 'node:readline'
import {open} from 'node:fs/promises'
import {encoder} from '../../context/encode.mjs'
import {assert,hash,digest} from '../profile31/common.mjs'
import {suite} from '../conversationPlans38/run.mjs'
import {readerHash} from '../exchanges/reader.mjs'

// Reconstruct the archived interruption schedule with its original state.
const {run,active,close}=await suite({interactive:false})
const codec=encoder(active)
const encoded=await open(process.argv[2],'wx')
const snapshot=p=>({
  questions:p.questions.map(q=>[q.axis,q.prompt,q.status]),
  observations:p.observations.map(o=>[o.axis,o.score,o.basis])
})

async function replay(row){
  const {id,ref,axis,opener,drawing,answer,expected,parent}=row
  const steps=[opener,drawing.draw,answer]
  const plan={id,parent,axis,kind:'interrupted39',question:opener.reply,
    origin:{visitor:ref,donor:drawing.ref},steps:steps.map(({say,calls})=>({say,calls}))}
  const receipt={id,kind:ref.file,axis,admitted:false}
  let final
  try{
    assert.equal(row.reader,readerHash)
    assert.equal(row.contract,codec.header.config.dataset)
    const doc=await run(plan,{turns:steps,capture(enc,t){
      if(t.turn===2)final={enc,targets:t.targets}
    }})
    if(!doc.accepted){
      receipt.failure=doc.failure??{stage:'invalid',reachable:doc.reachable,spoken:doc.spoken,
        pointers:doc.turns.map(t=>t.pointers)}
      return receipt
    }
    assert(doc.committed&&!doc.policyUsed&&doc.split==='train')
    const [first,middle,last]=doc.turns
    for(const [i,t] of doc.turns.entries()){
      const original=steps[i]
      assert.equal(t.syntax,original.syntax)
      assert.deepEqual(t.calls,original.calls)
      assert.equal(t.reply,original.reply)
      assert.equal(t.replySyntax,original.replySyntax)
      assert(t.exchange.request.length&&t.exchange.reply.length)
      assert.equal(t.before,hash(i?doc.turns[i-1].after:doc.initial))
    }
    assert.equal(first.after.profile.questions.length,1)
    assert.equal(first.after.profile.questions[0].axis,axis)
    assert.equal(first.after.profile.questions[0].status,null)
    assert.equal(first.after.profile.observations.length,0)
    assert.equal(first.after.scene.objects.length,0)
    assert.deepEqual(first.after.profile,middle.after.profile)
    assert.deepEqual(middle.after.scene,drawing.scene)
    assert.equal(middle.after.scene.objects.length,1)
    assert.equal(middle.after.scene.objects[0].kind,'node')
    assert.equal(middle.after.scene.bars.length,0)
    assert.deepEqual(last.after.scene,middle.after.scene)
    assert.deepEqual(snapshot(last.after.profile),expected)
    const {enc,targets}=final
    assert.deepEqual(enc.context.turns,['user','assistant','user','assistant'])
    assert.equal(enc.context.history,[first,middle].reduce((n,t)=>
      n+t.exchange.request.length+t.exchange.reply.length,0))
    assert.equal(enc.context.condition,'input4')
    assert.equal(targets.length,answer.calls.length+1)
    assert.equal(targets.at(-1)[1],0)
    const slot=targets.at(-2)
    receipt.trace={id:id+'#2',doc:id,parent,turns:2,input:digest(last.syntax),
      message:digest(last.say),before:last.before,after:hash(last.after),labels:hash(last.calls),
      context:enc.context,operation:slot[1],step:slot[0],prefix:last.calls.length-1,
      candidates:[],excluded:[]}
    receipt.history=hash([first.exchange,middle.exchange])
    receipt.replies=hash(doc.turns.map(t=>t.replySyntax))
    receipt.targets=hash(targets)
    receipt.score=last.after.profile.observations[0]?.score??null
    receipt.closed=last.after.profile.questions[0].status
    receipt.reading=hash(enc.features)
    receipt.totalPositions=enc.features.length
    const rowData={...codec.encode([final]),memory:[enc.worldCount]}
    await encoded.writeFile(JSON.stringify(rowData)+'\n')
    receipt.admitted=true
  }catch(error){
    receipt.failure={stage:'replay verification',error:error.message}
  }
  return receipt
}

try{
  for await(const line of createInterface({input:process.stdin})){
    console.log(JSON.stringify(await replay(JSON.parse(line))))
  }
}finally{await encoded.close();await close()}
