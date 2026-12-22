// Teacher-forced, real executor, input4. The author supplied zero call labels.
import {join} from 'node:path'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {sentences} from '../../../models/common/training/translate.mjs'
import {open,fresh,apply,readerHash} from './executor.mjs'
import {data,ledger,lines,read,scenes,digest,hash,save} from './plans.mjs'

const round=process.argv[2]
assert(/^[a-z]$/.test(round))
const campaign='facts'+round+'38'
const base=join(data,'../backward31/subscription',campaign)
const protocol=read(join(base,'protocol.json'))
const proofs=lines(join(data,'proof-a.jsonl'))
assert.equal(protocol.proof,hash(join(data,'proof-a.jsonl')))
assert.equal(protocol.inputs,hash(join(base,'inputs.jsonl')))
const responses=new Map(),authors=[]
for(const packet of lines(join(base,'inputs.jsonl'))){
  const file=join(base,'part-'+packet.i+'.jsonl')
  const receipts=lines(file)
  assert.equal(receipts.length,1)
  const author=receipts[0]
  assert.equal(author.i,packet.i)
  assert.equal(author.request,digest(packet.body))
  assert.equal(author.provider,'claude-code')
  assert.deepEqual(author.ids,packet.ids)
  if(!author.error)assert(!author.code&&author.num_turns===1&&author.model)
  const sha=hash(file)
  authors.push({i:packet.i,sha256:sha,model:author.model,error:author.error})
  for(const [i,id] of author.ids.entries()){
    assert(!responses.has(id))
    const entry=author.output?.[i]
    responses.set(id,{source:{campaign,part:packet.i,key:i,provider:author.provider,model:author.model,
        sha256:sha,request:author.request},
      error:author.error??entry?.error??(entry?.key===i?null:'Unexpected message key'),say:entry?.say})
  }
}
const shape=s=>digest(sentences(s).map(row=>row.map(w=>[w.type,w.slots.map(([k,t,v])=>[k,t,t==='str'?null:v])])))
const setup=await open()
const results=[]
try{
  for(const [i,group] of scenes.entries()){
    if(!responses.has(group.id+'.1'))continue
    const attempt={id:group.id,parent:group.id,split:group.split,plan:group.plan,variant:group.variant,
      round,readerHash,menu:setup.cfg.dataset,policy:'none',decisions:0,turns:[],complete:false}
    results.push(attempt)
    const proof=proofs[i]
    assert.equal(group.id,proof.id)
    let state=fresh()
    for(const [turn,t] of group.turns.entries()){
      const id=group.id+'.'+(turn+1)
      const {source,error,say}=responses.get(id)
      const item={id,turn,receipt:source,say}
      attempt.turns.push(item)
      try{
        if(error)throw Error(error)
        assert(typeof say==='string'&&say.trim(),'Empty utterance')
        item.scene=state.scene
        item.focus=state.focus
        item.initialSOP=setup.snapshot(state)
        item.beforeFacts=state.world??null
        const next=await apply(setup,state,t,say,item)
        const expected=proof.steps[turn]
        for(const key of ['before','after','calls','state','reply','replySyntax']){
          assert.deepEqual(item[key],expected[key],'Different '+key)
        }
        item.shape=shape(item.syntax)
        item.afterSOP=setup.snapshot(next)
        item.afterScene=next.scene
        item.exchange=next.transcript.at(-1)
        assert.equal(next.transcript.length,turn+1)
        assert(item.exchange.request.length&&item.exchange.reply.length)
        assert.equal(item.context.condition,'input4')
        assert.deepEqual(item.context.turns,Array.from({length:turn},()=>['user','assistant']).flat())
        assert.equal(item.context.history,next.transcript.slice(0,turn).reduce((n,r)=>n+r.request.length+r.reply.length,0))
        state=next
      }catch(e){
        item.error=e.message.slice(0,520)
        console.error(id,item.error)
        break
      }
    }
    attempt.complete=attempt.turns.length===group.turns.length&&!attempt.turns.at(-1).error
  }
}finally{await setup.close()}
assert.equal(results.reduce((n,r)=>n+scenes.find(p=>p.id===r.id).turns.length,0),responses.size)
const path=join(data,'attempts-'+round+'.jsonl.gz')
save(path,gzipSync(results.map(t=>JSON.stringify(t)).join('\n')+'\n'))
const receipt={round,readerHash,menu:setup.cfg.dataset,plans:hash(join(data,'plans.jsonl')),inputs:protocol.inputs,
  typedProof:protocol.proof,attempts:hash(path),authors,complete:results.filter(r=>r.complete).length,
  incomplete:results.filter(r=>!r.complete).map(r=>({id:r.id,failed:r.turns.at(-1).id,error:r.turns.at(-1).error}))}
save(join(ledger,'replay-'+round+'.json'),JSON.stringify(receipt,null,2)+'\n')
console.log('complete',receipt.complete,'incomplete',receipt.incomplete.length)
