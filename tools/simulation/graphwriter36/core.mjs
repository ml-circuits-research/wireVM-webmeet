// Offline training archive. Never used by inference, the demo or independent tests.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {digest,load,put,mk,file} from '../backward31/core.mjs'
export {assert,digest,load,file}
export const round=Number(process.argv[2])
assert(Number.isInteger(round)&&round>=0&&round<=5)
export const check=process.argv.includes('--check')
export const section=(role,n=round)=>'subscription/graph'+role+'36'+(n||'')+'/'
export const original=section('writer',0)
export const plans=load(original+'plans.jsonl')
export const lookup=new Map(plans.map(p=>[p.id,p]))
export const parent=id=>id.slice(0,id.lastIndexOf('-'))
export const attempt=id=>Number(id.slice(id.lastIndexOf('-')+1))
export const store=(path,rows)=>{
  if(check)assert.deepEqual(load(path),JSON.parse(JSON.stringify(rows)))
  else{mk(path.slice(0,path.lastIndexOf('/')));put(path,rows)}
}
export function packet(index,system,ids,rows){
  assert.equal(ids.length,rows.length)
  assert.equal(new Set(ids.map(parent)).size,ids.length,'Related cases cannot share a packet')
  const prompts=rows.map((row,key)=>({key,...row}))
  return {i:index,ids,body:{system,messages:[{role:'user',content:JSON.stringify(prompts)}]}}
}
export function readPacket(role,row,n=round){
  const path=section(role,n)+'part-'+row.i+'.jsonl'
  const lines=load(path)
  assert.equal(lines.length,1)
  const [result]=lines
  const {body,ids}=row
  assert.equal(result.i,row.i)
  assert.deepEqual(result.ids,ids)
  assert.equal(result.request,digest(body))
  assert.equal(result.provider,'claude-code')
  assert.equal(result.prompt,digest(body.system+'\nReturn the JSON object directly. Do not use markdown fences.\n'+body.messages[0].content))
  if(!result.error){
    assert(result.code===0&&result.num_turns===1&&result.model)
    assert.equal(result.output.length,ids.length)
  }
  const items=JSON.parse(body.messages[0].content)
  const keys=new Set()
  const sha=digest(readFileSync(file(path)))
  return ids.map((id,key)=>{
    const p=lookup.get(parent(id))
    assert(p&&!keys.has(p.id))
    keys.add(p.id)
    const request=items[key],answer=result.output?.[key]
    const error=result.error??answer?.error??(answer?.key===key?null:'Unexpected response key')
    const receipt={round:n,role,part:row.i,key,request:result.request,sha,model:result.model}
    assert.equal(request.key,key)
    if(role==='writer'){
      assert.equal(request.situation,p.topic)
      assert.deepEqual([...request.nodes].sort(),[...p.labels].sort())
      assert.deepEqual([...request.arrows].sort(),[...p.arrows].sort())
    }
    return {id,p,request,answer,receipt,error}
  })
}
export function all(role,n=round){
  const rows=load(section(role,n)+'inputs.jsonl').flatMap(row=>readPacket(role,row,n))
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
  return rows
}
export const usable=r=>!r.error&&typeof r.answer?.say==='string'&&r.answer.say.trim().length>0
export function graph(names,links){
  assert(Array.isArray(names)&&names.every(s=>typeof s==='string'))
  assert(Array.isArray(links)&&links.every(e=>Array.isArray(e)&&e.length===2&&e.every(s=>names.includes(s))))
  assert.equal(new Set(names).size,names.length)
  assert.equal(new Set(links.map(e=>JSON.stringify(e))).size,links.length)
  return {nodes:names.toSorted(),arrows:links.map(l=>JSON.stringify(l)).sort().map(JSON.parse)}
}
