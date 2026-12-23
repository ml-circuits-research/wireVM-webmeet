// Read-only verification of assigned cards and original writer receipts.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {digest,file,load} from '../backward31/core.mjs'
import {recoverAnswer} from '../author38/recover.mjs'
import {envelope} from '../paths100/repair2.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
import {campaigns,fold,stage,top,where} from './design.mjs'
import {publicBrief,system} from './assign.mjs'

const body=path=>readFileSync(file(path))
const pin=path=>checksum(body(path))
export function registry(){
  const manifest=JSON.parse(body(top+'manifest.json'))
  assert(manifest.stage===stage&&manifest.split==='train'&&manifest.forced&&!manifest.preview&&!manifest.policyInference)
  for(const [name,hash] of Object.entries(manifest.files))assert.equal(pin(top+name),hash,name)
  const [lock]=load(top+'allocation.json')
  assert(!lock.preview&&lock.count===3000&&lock.packets===30)
  const entries=load(top+'assignments.jsonl'),order=load(top+'order.jsonl')
  assert.equal(entries.length,lock.count)
  assert.equal(order.length,lock.packets)
  const assignment=JSON.parse(body(top+'writers.json'))
  const shared={split:'train',plans:lock.sha256,index:digest(entries),order:digest(order),
    script:checksum(readFileSync(new URL('./assign.mjs',import.meta.url))),manifest:pin(top+'manifest.json')}
  for(const [k,v] of Object.entries(shared))assert.equal(assignment[k],v,k)
  const batches={}
  for(const [name,token] of Object.entries(assignment.files))
    assert.equal(pin((name.includes('/')?'subscription/':top)+name),token,name)
  for(const campaign of campaigns){
    const dir=where(campaign)
    const packets=batches[campaign]=load(dir+'inputs.jsonl')
    const [proof]=load(dir+'allocation.json')
    assert.deepEqual(proof,{campaign,writer:campaign.split(stage)[0],...shared,inputs:digest(packets),n:1000})
    assert.equal(packets.length,10)
  }
  assert.equal(validateAssignments(batches,entries),lock.count)
  const raw=gunzipSync(body(top+'plans.jsonl.gz')).toString()
  assert.equal(digest(raw),lock.sha256)
  const plans=raw.trimEnd().split('\n').map(JSON.parse)
  assert.equal(plans.length,entries.length)
  for(const [i,{campaign,part,request}] of order.entries()){
    assert.equal(campaign,campaigns[i%3])
    assert.equal(part,Math.floor(i/3))
    const packet=batches[campaign][part]
    assert.equal(request,digest(packet))
    const rows=plans.slice(i*100,i*100+100)
    assert.equal(rows.length,100)
    assert.deepEqual(packet.ids,rows.map(r=>r.id))
    assert.deepEqual(packet.body,{system,messages:[{role:'user',content:JSON.stringify(rows.map(publicBrief))}]})
    for(const [j,p] of rows.entries()){
      assert.equal(p.fold,fold(p.family))
      assert.deepEqual(entries[100*i+j],{id:p.id,key:p.key,family:p.family,campaign,part})
    }
  }
  function receipt(part){
    const {campaign,part:writerPart,request}=order[part]
    const path=where(campaign)+'part-'+writerPart+'.jsonl',claim=where(campaign)+'sent-'+writerPart+'.json'
    if(!existsSync(file(path)))return null
    const packet=batches[campaign][writerPart]
    const sent=body(claim)
    assert.deepEqual(JSON.parse(sent),{campaign,group:part,i:writerPart,packet:request,index:assignment.index})
    const bytes=body(path),record=JSON.parse(bytes),writer=campaign.split(stage)[0]
    assert.equal(record.provider,'claude-code')
    assert.equal(record.args[record.args.indexOf('--model')+1],writer)
    assert.equal(record.request,digest(packet.body))
    assert.deepEqual(record.ids,packet.ids)
    const ok=record.code===0&&record.num_turns===1&&record.model?.includes(writer)
    let {items,format,edits}=ok?recoverAnswer(record,packet.ids):{items:[],format:'invalid'}
    let envelopeProof
    if(!items.length&&ok&&record.subtype==='success'&&record.raw){
      // A secondary recovery is allowed only for a complete 100-key array
      // with byte-identical string literals and reversible punctuation edits.
      try{
        const rebuilt=envelope(record.raw)
        items=rebuilt.items
        envelopeProof=rebuilt.evidence
        format=envelopeProof.method
      }catch{/* Keep the original rejection and all one hundred plan IDs. */}
    }
    if(items.length)assert.deepEqual(items.map(t=>t.key),packet.ids.map((_,i)=>i))
    return {part,writerPart,campaign,sourceHash:digest(record),writer:record.model??campaign,request,
      file:checksum(bytes),claim:checksum(sent),plans:lock.sha256,items,format,
      ...(edits?{edits}:{}),...(envelopeProof?{envelopeProof}:{})}
  }
  return {manifest,entries,order,plans,lock,receipt}
}

function status(args){
  const {order,receipt}=registry()
  const ready=[],invalid=[]
  const stats=Object.fromEntries(campaigns.map(c=>[c,{assigned:0,claimed:0,received:0,valid:0,replayed:0}]))
  for(const [i,{campaign,part}] of order.entries()){
    const row=stats[campaign]
    row.assigned++
    if(existsSync(file(where(campaign)+'sent-'+part+'.json')))row.claimed++
    const r=receipt(i)
    if(!r)continue
    row.received++
    if(r.items.length)row.valid++
    else invalid.push(i)
    const name=top+'replay/part-'+i+'.json'
    if(existsSync(file(name))){
      assert.equal(JSON.parse(body(name)).sourceHash,r.sourceHash)
      row.replayed++
    }else ready.push(i)
  }
  if(args[0]==='--ready')console.log(ready.join(' '))
  else{
    assert(args.length===1&&args[0]==='--status')
    console.table(stats)
    console.log({ready,invalid})
  }
}
if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename)status(process.argv.slice(2))
