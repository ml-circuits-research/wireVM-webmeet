// Assign all writers to identical training plans and to disjoint development boards.
import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {put,digest,mk,rng,shuffled,load,file} from '../backward31/core.mjs'
const train='subscription/composeauthor60/'
const base=load(train+'inputs.jsonl')
const proof=load(train+'allocation.json')[0]
const raw=gunzipSync(readFileSync(file('../composition60/plans.jsonl.gz'))).toString()
assert.equal(proof.source,digest(raw))
assert.equal(proof.inputs,digest(base))
const plans=raw.trimEnd().split('\n').map(JSON.parse)
const held=shuffled(plans.filter(r=>r.split==='writer-transfer'),rng('held-composition60'))
const seen=new Set(base.flatMap(r=>r.ids))
assert.equal(seen.size,proof.n)
assert.equal(held.length,proof.n)
assert(held.every(r=>!seen.has(r.id)))
const voices={
  opus:'You are leaving short voice notes between site visits. Use natural pauses, self-interruptions and occasional polite phrasing.',
  sonnet:'Write like a colleague handing work off in a project chat. Front-load decisions and group actions as a person on a deadline would.',
  haiku:'Use succinct fragments like an editor making margin notes to their illustrator, with occasional full sentences.',
  sol:'You are typing directions with one hand on a phone while watching someone share their screen. Use conversational sentence boundaries.',
  terra:'Write like a facilitator recapping decisions after a meeting and requesting the resulting edits in one chat message.',
  luna:'You are sharing a screen and talking a collaborator through a visual revision. Vary emphasis, clauses and connecting words.'
}
for(const [writer,voice] of Object.entries(voices)){
  for(const split of ['train','dev']){
    if(split==='train'&&['opus','sol'].includes(writer))continue
    const campaign=writer+(split==='dev'?'dev60':'compose60'),folder='subscription/'+campaign+'/'
    const packets=[]
    if(split==='train')packets.push(...base)
    else for(let i=0;i<held.length;i+=100){
      const block=held.slice(i,i+100)
      const tasks=block.map((r,key)=>({key,changes:r.intents.map(t=>({...t.intent,names:t.hints.map(h=>h.phrase)}))}))
      const system=base[0].body.system+' '+voice
      packets.push({i:packets.length,ids:block.map(r=>r.id),body:{system,messages:[{role:'user',content:JSON.stringify(tasks)}]}})
    }
    const lock={campaign,writer,split,source:proof.source,n:proof.n,inputs:digest(packets)}
    mk(folder)
    if(existsSync(file(folder+'allocation.json'))){
      assert.deepEqual(lock,load(folder+'allocation.json')[0])
      assert.deepEqual(packets,load(folder+'inputs.jsonl'))
    }else{
      put(folder+'inputs.jsonl',packets)
      put(folder+'allocation.json',[lock])
    }
    console.log(campaign,lock.n,packets.length)
  }
}
