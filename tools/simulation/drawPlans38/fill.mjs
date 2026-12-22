// Replacement assignments use the same parent and role with a newly sampled board.
// Validate published wires against the same frame contract as the language interface.
import assert from 'node:assert/strict'
import {gzipSync,gunzipSync} from 'node:zlib'
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {policy} from '../arms.mjs'
import {load,digest,rng,shuffled} from '../backward31/core.mjs'
import {lineage} from './menu.mjs'
import {specimen} from './world.mjs'
import {builder} from './builder.mjs'
import {brief} from './briefs.mjs'
import {valid,byId,publish,text,runRoot} from './pool.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const active=await policy(runtime,'frozen')
const {witness}=builder(runtime)
const base=new URL('drawFill39/',lineage)
const failed=load('subscription/drawsingles38/failed.jsonl')
const initial=new Map(valid.map(w=>[w.id,w]))
const seen=new Set(valid.map(w=>digest(w.scene)))
const sample=[],ledger=[],groups={drawFill39:[],drawSchema39:[]}
function projectionError(w){
  const c=runtime.host
  let state=start(w.scene)
  for(const h of w.history){
    const tx=begin(c,runtime.parse,state,[],h.provided)
    for(const call of h.calls)tx.step(call)
    state=tx.finish().session
  }
  const tx=begin(c,runtime.parse,state,[],w.provided)
  const observations=tx.step(w.call)
  tx.finish()
  const mem=new Map([...active.lib.config.public,...tx.inputs,...tx.state,...observations].map(r=>[r.id,r]))
  try{
    for(const row of observations)validateWire(active.lib.profile,row,mem)
  }catch(e){return e.message}
  return null
}
try{
  for(const failure of failed){
    const old=initial.get(failure.id),row=byId.get(old.parent)
    assert(!old.composed)
    const problem=projectionError(old)
    const name=problem?'drawSchema39':'drawFill39'
    const w=witness(specimen(runtime.host,row,old.index+24),row)
    assert.equal(w.mode,old.mode)
    assert(!seen.has(digest(w.scene)))
    seen.add(digest(w.scene))
    const accepted=w.form!=='rejected'
    const verdict=accepted?projectionError(w):w.direct.reason
    if(accepted)assert.equal(verdict,problem)
    sample.push(w)
    ledger.push({id:w.id,parent:w.parent,replaces:old.id,previous:failure.stage,problem,verdict,accepted,name})
    if(!accepted)continue
    const entry=brief(w)
    const values=w.provided.filter(t=>t.type==='vm.value').map(t=>get(t,'text'))
    if(values.length)entry.exact=values
    groups[name].push(entry)
  }
  mkdirSync(base,{recursive:true})
  const raw=text(sample),path=new URL('witnesses.jsonl.gz',base)
  if(!existsSync(path))writeFileSync(path,gzipSync(raw,{level:9}),{flag:'wx'})
  assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(raw))
  publish('allocation.jsonl',text(ledger),base)
  const instructions=readFileSync(new URL('prompt.txt',import.meta.url),'utf8').trimEnd()+
    '\nWhen exact is present, these are visible labels, options or measurement values. Include each in say, preserving exact spelling, case and spacing even when a synonym would sound natural. Use numerals separated from units, e.g. 17 pixels, and quote a comma-separated bend path as one value. Keep say focused and short. Where history is present, supply exactly the same number of prior messages. Do not mention the assignment.'
  const summary={original:digest(failed),witnesses:digest(raw),allocation:digest(text(ledger)),groups:{}}
  for(const [name,drafts] of Object.entries(groups)){
    const out=new URL('../'+name+'/',runRoot)
    const body=text(shuffled(drafts,rng('replacement/'+name)))
    publish('system.txt',instructions,out)
    publish('briefs.jsonl',body,out)
    summary.groups[name]={drafts:drafts.length,system:digest(instructions),briefs:digest(body)}
  }
  publish('summary.json',JSON.stringify(summary,null,2)+'\n',base)
  console.log(summary)
}finally{await runtime.lib.close()}
