// Real rVSS readings and original typed effects only. A failed search does not
// remove a legal one-step label from its matched control.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {setTimeout as sleep} from 'node:timers/promises'
import {gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {get,all,perception} from '../../../wireVMTools/common/wires.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {digest,file,load,literal} from '../backward31/core.mjs'
import {readReply,readerHash,closeReader} from '../exchanges/reader.mjs'
import {answer} from '../author38/result.mjs'
import {policy} from '../arms.mjs'
import {publish,text,lines} from '../drawPlans38/pool.mjs'

const study=process.env.DRAW_TEXT_STUDY??'find39'
assert(['find39','rename39'].includes(study))
const lineage=new URL('../../../tests/lineage/simulation/'+study+'/',import.meta.url)
const root=new URL('../../../runs/'+study+'/',import.meta.url)
const original=study==='find39'?'findauthor39':'renameauthor39',parent='subscription/'+original+'/'
const supplement=process.argv.includes('--codex-missing')
const campaign=supplement?study+'-codex':original
const plans=gunzipSync(readFileSync(new URL('fresh-witnesses.jsonl.gz',lineage))).toString()
const summary=JSON.parse(readFileSync(new URL('fresh.json',lineage),'utf8'))
assert.equal(summary.witnesses,digest(plans))
const byId=new Map(lines(plans).map(w=>[w.id,w]))
const packets=load(parent+'inputs.jsonl')
assert.deepEqual(packets.flatMap(p=>p.ids).sort(),[...byId.keys()].sort())
const [lane=0,n=1]=process.argv.slice(2,4).map(Number)
assert(lane>=0&&n>lane)
const path=p=>new URL((supplement?'codex-read-':'read-')+p.i+'.jsonl',root)
const input=p=>file((supplement?campaign+'/':parent)+'part-'+p.i+'.jsonl')
const queue=packets.filter(p=>p.i%n===lane&&(process.argv.includes('--check')||!existsSync(path(p))))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
async function run(w,syntax,calls){
  const entry={targets:[]}
  let stage='open'
  try{
    const tx=request(active,start(w.scene),syntax)
    for(const call of calls){
      stage='pointer'
      entry.targets.push(wireTarget(cfg,tx.enc,call))
      stage='step'
      await tx.step(call)
      if(call.type==='tool.draw-find'){
        const outcome=tx.observations.find(item=>item.type==='draw.outcome')
        entry.finding={id:outcome.id,objects:all(outcome,'object'),status:get(outcome,'status')}
        assert.deepEqual(entry.finding.objects,[w.target])
        assert.equal(entry.finding.status,'found')
      }
    }
    stage='finish'
    entry.targets.push(wireTarget(cfg,tx.enc,null))
    const actual=await active.remember({...tx.finish(),observations:tx.observations,calls})
    assert.deepEqual(actual.session.scene,w.after)
    assert.equal(actual.presentation.text,w.reply)
    assert(actual.replySyntax)
    entry.replySyntax=actual.replySyntax
    entry.after=digest(actual.session.scene)
  }catch(e){
    entry.stage=stage
    entry.error=e.message
  }
  return entry
}
async function replay(p){
  const [initial]=load(parent+'part-'+p.i+'.jsonl')
  let record=initial
  if(supplement){
    // A separate, attributed author can complete an empty packet without
    // rewriting the original receipt or replacing any returned wording.
    assert.equal(answer(initial,p.ids).items.length,0)
    const output=load(campaign+'/part-'+p.i+'.jsonl')
    assert.deepEqual(output.map(r=>r.id),p.ids)
    assert(output.every(r=>typeof r.say==='string'&&r.say.trim()))
    record={model:'Codex',ids:initial.ids,request:initial.request,output}
  }
  assert.equal(record.request,digest(p.body))
  assert.deepEqual(record.ids,p.ids)
  const items=answer(record,p.ids).items,rows=[]
  for(const [key,id] of p.ids.entries()){
    const item=items[key],w=byId.get(id)
    const row={id,parent:w.parent,receipt:{campaign,index:p.i,key},author:record.model,
      prompt:record.request,reader:readerHash,menu:cfg.dataset}
    rows.push(row)
    if(typeof item?.say!=='string'||!item.say.trim()){
      row.error=item?.error??record.error??'missing reply'
      continue
    }
    row.say=item.say.trim()
    try{row.syntax=await readReply(row.say)}catch(e){row.error=e.message;continue}
    const syntax=sentences(row.syntax)
    if(study==='rename39'){
      // Count pointer availability for the assigned name and its component
      // words. Only the full pointer from the original plan can be executed.
      const inputs=perception(active.host,syntax,0)
      const byId=new Map(inputs.map(w=>[w.id,w]))
      const pointer=byId.get(w.calls[0].args.name)
      const source=pointer&&byId.get(get(pointer,'source'))
      assert.equal(literal(w.newName),w.calls[0].args.name)
      row.names={whole:!!pointer,parts:w.newName.split(' ').map(part=>byId.has(literal(part))),
        source:source?.type}
    }
    row.direct=await run(w,syntax,w.calls)
    if(study==='rename39'&&row.direct.after)assert(row.names.whole)
    if(w.search)row.search=await run(w,syntax,w.search)
    if(row.search?.after)assert.equal(row.search.after,row.direct.after)
  }
  publish(path(p),text(rows))
  console.log('packet',p.i,'direct',rows.filter(r=>r.direct?.after).length,'find',rows.filter(r=>r.search?.after).length,
    'pending',queue.length,'RSS',Math.ceil(process.memoryUsage().rss/1048576))
}
try{
  while(queue.length){
    const packet=queue.find(p=>existsSync(input(p))&&readFileSync(input(p),'utf8').endsWith('\n'))
    if(!packet){
      if(!process.argv.includes('--wait'))break
      await sleep(4000)
      continue
    }
    await replay(packet)
    queue.splice(queue.indexOf(packet),1)
  }
}finally{await closeReader();await runtime.lib.close()}
