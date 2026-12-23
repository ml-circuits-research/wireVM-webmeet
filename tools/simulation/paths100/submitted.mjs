// Read the existing subscription ledger. No writer or language reader.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {digest,file,load} from '../backward31/core.mjs'
import {recoverAnswer} from '../author38/recover.mjs'
import {checksum} from '../pairs96/verify.mjs'
import {validateAssignments} from '../contrasts74/dispatch.mjs'
import {top,where,checkArchive,campaignNames,active} from './unsent.mjs'

export {top}
export function registry(){
  const [lock]=load(top+'allocation.json')
  const entries=load(top+'assignments.jsonl'),order=load(top+'order.jsonl')
  assert(!lock.preview&&lock.count===10000&&lock.packets===100)
  assert.equal(entries.length,lock.count)
  assert.equal(order.length,lock.packets)
  const assignment=JSON.parse(readFileSync(file(top+'writers.json')))
  const shared={split:'train',plans:lock.sha256,index:digest(entries),order:digest(order),
    script:checksum(readFileSync(new URL('./assign.mjs',import.meta.url))),initial:checkArchive()}
  for(const [k,v] of Object.entries(shared))assert.equal(assignment[k],v)
  assert.equal(assignment.installer,checksum(readFileSync(new URL('./unsent.mjs',import.meta.url))))
  for(const [name,token] of Object.entries(assignment.files))assert.equal(checksum(readFileSync(file(active(name)))),token)
  const batches={}
  for(const campaign of campaignNames){
    const dir=where(campaign)
    const packets=batches[campaign]=load(dir+'inputs.jsonl')
    const [proof]=load(dir+'allocation.json')
    assert.deepEqual(proof,{campaign,writer:campaign.split('paths100')[0],...shared,
      inputs:digest(packets),n:100*packets.length})
  }
  assert.deepEqual(Object.values(batches).map(q=>q.length),[34,33,33])
  assert.equal(validateAssignments(batches,entries),lock.count)
  for(const [i,{campaign,part,request}] of order.entries()){
    assert.equal(campaign,campaignNames[i%3])
    assert.equal(part,Math.floor(i/3))
    assert.equal(request,digest(batches[campaign][part]))
  }
  function receipt(part){
    const {campaign,part:writerPart,request}=order[part]
    const dir=where(campaign)
    const writer=campaign.split('paths100')[0]
    const path=file(dir+'part-'+writerPart+'.jsonl'),claim=file(dir+'sent-'+writerPart+'.json')
    if(!existsSync(path))return null
    const packet=batches[campaign][writerPart]
    assert.equal(packet.i,writerPart)
    const group=entries.slice(part*100,part*100+100)
    assert(group.every(r=>r.campaign===campaign&&r.part===writerPart))
    assert.deepEqual(group.map(r=>r.id),packet.ids)
    const raw=readFileSync(path),sent=readFileSync(claim)
    assert.deepEqual(JSON.parse(sent),{campaign,group:part,i:writerPart,packet:request,index:assignment.index})
    const record=JSON.parse(raw)
    assert.equal(record.provider,'claude-code')
    assert.equal(record.args[record.args.indexOf('--model')+1],writer)
    assert.equal(record.request,digest(packet.body))
    assert.deepEqual(record.ids,packet.ids)
    const ok=record.code===0&&record.num_turns===1&&record.model?.includes(writer)
    const {items,format,edits}=ok?recoverAnswer(record,packet.ids):{items:[],format:'invalid'}
    if(items.length)assert.deepEqual(items.map(t=>t.key),group.map((v,i)=>i))
    return {part,writerPart,campaign,sourceHash:digest(record),writer:record.model??campaign,request,
      file:checksum(raw),claim:checksum(sent),plans:lock.sha256,items,format,edits}
  }
  return {receipt,entries,lock,order}
}

function status({order,receipt},onlyReady){
  const rows=Object.fromEntries(campaignNames.map(k=>[k,{packets:0,unclaimed:0,claimed:0,received:0,
    missingText:0,ready:0,replayed:0}]))
  const ready=[]
  for(const [i,{campaign,part}] of order.entries()){
    const row=rows[campaign]
    row.packets++
    const claimed=existsSync(file(where(campaign)+'sent-'+part+'.json'))
    const packet=receipt(i)
    if(!packet){row[claimed?'claimed':'unclaimed']++;continue}
    assert(claimed)
    row.received++
    if(!packet.items.length)row.missingText++
    const path=file(top+'replay/part-'+i+'.json')
    if(existsSync(path)){
      assert.equal(JSON.parse(readFileSync(path)).sourceHash,packet.sourceHash)
      row.replayed++
    }else{
      row.ready++
      ready.push(i)
    }
  }
  if(!onlyReady)console.table(rows)
  console.log(ready.join(' '))
}

if(process.argv[1]&&resolve(process.argv[1])===import.meta.filename){
  const info=registry()
  if(['--status','--ready'].includes(process.argv[2]))status(info,process.argv[2]==='--ready')
  else for(const part of process.argv.slice(2).map(Number)){
    assert(Number.isInteger(part)&&part>=0&&part<100)
    const packet=info.receipt(part)
    assert(packet,'Missing writer packet '+part)
    console.log(JSON.stringify(packet))
  }
}
