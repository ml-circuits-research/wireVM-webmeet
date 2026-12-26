import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {openModel,dataset} from '../../models/common/release.mjs'
import {exchangeProjection} from '../../models/common/exchanges.mjs'
import {prepare} from '../../tools/interview/sequence.mjs'
import {readReply,closeReader} from '../../tools/simulation/exchanges/reader.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {get} from '../../wireVMTools/common/wires.mjs'
import {sentences} from '../../models/common/training/translate.mjs'

test('A committed drawing and a factual interruption reach the next VSS decision in issue order',async t=>{
  const fixture=JSON.parse(await readFile(join(dataset,'datasets/common/simulation/batches/mixed-v2/example.json')))
  const {runtime}=await openModel('wireVSS',{weights:false})
  t.after(async()=>{await closeReader();await runtime.lib.close()})
  const {active,state:initial}=await prepare(runtime,{bank:fixture.seed},4096)
  exchangeProjection(active,'input4',readReply)
  let state=initial
  const speakers=['assistant']
  const bodies=[]
  for(const [i,step] of fixture.turns.entries()){
    const tx=request(active,state,sentences(step.syntax))
    assert.deepEqual(tx.enc.context.turns,speakers)
    const earlier=state.transcript?.flatMap(r=>r.reply)??[]
    for(const w of earlier)assert(tx.enc.handles.includes(w.id))
    assert(!tx.enc.handles.some(id=>id?.startsWith('past.'+(i+1)+'.assistant.')))
    if(i===4){
      const prior=state.transcript.at(-1)
      assert(prior.reply.some(w=>w.slots.some(([k,t,v])=>t==='str'&&v==='Brussels')))
      assert.equal(state.interviewView.questions.at(-1).prompt,step.open.prompt)
      assert.deepEqual(speakers.slice(-3),['assistant','user','assistant'])
    }
    const calls=step.steps.map(s=>s.call)
    for(const call of calls)await tx.step(call)
    const r=await active.remember({...tx.finish(),observations:tx.observations,calls})
    assert.equal(r.response,step.response)
    assert.equal(r.presentation.text,i===3?'The capital of Belgium is Brussels.':step.response)
    assert.equal(state.index,i*2)
    assert.equal(r.session.transcript.length,i+2)
    const group=r.session.transcript.at(-1)
    assert.equal(group.request[0].type,'channel.turn')
    speakers.push('user',...group.reply.filter(w=>w.type==='channel.turn').map(w=>get(w,'speaker')))
    bodies.push(r.presentation.body)
    state=r.session
    const failed=await active.remember({session:state,error:'rejected'})
    assert.equal(failed.session,state)
  }
  assert.deepEqual(bodies,['node Lyon.','arrow.','arrow.','The capital of Belgium is Brussels.','set Seville.','arrow.'])
  assert.equal(state.interview.toSOP(),fixture.final.profile)
  assert.deepEqual(request(active,initial,sentences(fixture.turns[0].syntax)).enc.context.turns,['assistant'])
})
