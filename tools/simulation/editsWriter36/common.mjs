import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {digest,file,mk,load,put,nodes,edges} from '../backward31/core.mjs'

export const folder=(stage,round)=>'subscription/edits'+stage+round+'/'
export const first=folder('writer',36)
export const planFile=new URL('../../../runs/editPairs36/plans.jsonl',import.meta.url)
export const planHash='e5f6d337a3e2ef66934cfc5ffcc510737a669f5ec6c88025540a1b0761c55c37'
const source=readFileSync(existsSync(planFile)?planFile:file(first+'plans.jsonl'),'utf8')
assert.equal(digest(source),planHash)
export const plans=source.trimEnd().split('\n').map(JSON.parse)
assert.equal(plans.length,165)
assert.equal(plans.filter(p=>p.calls.length===1).length,18)
export const byPlan=new Map(plans.map(p=>[p.id,p]))
assert.equal(byPlan.size,plans.length)
export const styles=['named-brief','by-position','named-context','relative-position','free']
export function snapshot(scene){
  const row=nodes(scene)
  assert.equal(row.length,2)
  assert(row[0].x<row[1].x)
  const position=id=>row.findIndex(o=>o.id===id)+1
  return {row:row.map(({label,colour,shape,size})=>[label,colour,shape,size]),
          arrows:edges(scene).map(o=>[position(o.start),position(o.end)])}
}
const goals=new Set()
for(const p of plans){
  assert.deepEqual(p.scene,plans[0].scene)
  assert.deepEqual(p.calls,p.steps.map(t=>t.call))
  assert.deepEqual(p.indexes.map(i=>plans[i].calls[0]),p.calls)
  const value=snapshot(p.goal)
  assert(!isDeepStrictEqual(value,snapshot(p.scene)))
  if(p.calls.length===2)for(const i of p.indexes)assert(!isDeepStrictEqual(value,snapshot(plans[i].goal)))
  assert(!goals.has(digest(value)))
  goals.add(digest(value))
}

export function save(path,rows){
  mk(path.slice(0,path.lastIndexOf('/')))
  if(existsSync(file(path)))assert.deepEqual(load(path),JSON.parse(JSON.stringify(rows)))
  else put(path,rows)
}
export function packet(i,ids,system,examples){
  return {i,ids,body:{system,messages:[{role:'user',content:JSON.stringify({examples})}]}}
}
export function receipts(stage,round){
  const root=folder(stage,round)
  const results=new Map()
  for(const {i,ids,body} of load(root+'inputs.jsonl')){
    const [receipt]=load(root+'part-'+i+'.jsonl')
    assert.equal(receipt.i,i)
    assert.equal(receipt.provider,'claude-code')
    assert.equal(receipt.request,digest(body))
    assert.equal(receipt.prompt,digest(body.system+'\nReturn the JSON object directly. Do not use markdown fences.\n'+body.messages[0].content))
    assert.deepEqual(receipt.ids,ids)
    assert(receipt.args.includes('opus')&&receipt.args.includes('--no-session-persistence')&&receipt.args.includes('--safe-mode'))
    assert.equal(receipt.args[receipt.args.indexOf('--tools')+1],'')
    if(!receipt.error){
      assert(receipt.model.includes('opus'))
      assert.equal(receipt.num_turns,1)
    }
    const {examples}=JSON.parse(body.messages[0].content)
    for(const [k,id] of ids.entries()){
      const output=receipt.output?.[k]
      assert(!results.has(id))
      results.set(id,{i,key:k,prompt:examples[k],digest:receipt.request,model:receipt.model,
        value:output,error:receipt.error??output?.error})
    }
  }
  return results
}
