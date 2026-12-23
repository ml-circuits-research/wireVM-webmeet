// Offline only. The CLI writes one placeholder per missing or repeated key.
// Keep them empty, with the original IDs, reason and complete receipt hash.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {digest,file,load} from '../backward31/core.mjs'
import {checksum} from '../pairs96/verify.mjs'

export function partialKeys(record){
  if(!Array.isArray(record.output)||!record.output.some(t=>t?.error))return null
  const raw=JSON.parse(record.raw).messages
  assert(Array.isArray(raw))
  const missing=[],duplicate=[]
  const items=record.ids.map((id,key)=>{
    const matches=raw.filter(t=>t.key===key)
    if(matches.length===1){
      const item=matches[0]
      assert.equal(item.key,key)
      assert.equal(typeof item.say,'string')
      assert.deepEqual(record.output[key],item)
      return item
    }
    assert.deepEqual(record.output[key],{error:'Missing or duplicate key'})
    ;(matches.length?duplicate:missing).push(key)
    return {key,error:record.output[key].error}
  })
  assert.equal(record.output.length,record.ids.length)
  const unassigned=raw.filter(t=>!Number.isInteger(t.key)||t.key<0||t.key>=items.length).map(t=>t.key)
  assert(missing.length+duplicate.length>0)
  return {items,partial:{missing,duplicate,unassigned,complete:items.length-missing.length-duplicate.length}}
}

export function withPartial(original,design){
  const {top,where,stage}=design
  const assignment=JSON.parse(readFileSync(file(top+'writers.json')))
  const decoder=checksum(readFileSync(import.meta.filename))
  function receipt(part){
    const {campaign,part:i,request}=original.order[part]
    const folder=where(campaign)
    const name=file(folder+'part-'+i+'.jsonl')
    if(!existsSync(name))return null
    const bytes=readFileSync(name),record=JSON.parse(bytes)
    const decoded=partialKeys(record)
    if(!decoded)return original.receipt(part)
    const packet=load(folder+'inputs.jsonl')[i]
    assert.equal(request,digest(packet))
    const sent=readFileSync(file(folder+'sent-'+i+'.json'))
    assert.deepEqual(JSON.parse(sent),{campaign,group:part,i,packet:request,index:assignment.index})
    assert.equal(record.provider,'claude-code')
    const writer=campaign.split(stage)[0]
    assert.equal(record.args[record.args.indexOf('--model')+1],writer)
    assert.equal(record.request,digest(packet.body))
    assert.deepEqual(record.ids,packet.ids)
    assert(record.code===0&&record.num_turns===1&&record.subtype==='success'&&record.model?.includes(writer))
    return {part,writerPart:i,campaign,sourceHash:digest(record),writer:record.model,request,
      file:checksum(bytes),claim:checksum(sent),plans:original.lock.sha256,format:'partial direct JSON',
      decoder,...decoded}
  }
  return {...original,receipt}
}
