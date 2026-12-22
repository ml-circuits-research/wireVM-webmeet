// Independent anonymous evidence check for the training pilot. No VSS predictions.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {definitions,digest} from '../../interview/sol.mjs'
import {openCheck} from './author-client.mjs'
import {decode} from '../writer-json.mjs'
import {base} from './write.mjs'
import {order} from './answers.mjs'

const hash=obj=>digest(JSON.stringify(obj))
const width=8
const system=`Independently read short fictional interview exchanges for training. Each is a different person. The question gives context. Use only what that visitor says as evidence. For each named dimension choose A or B only when that reply supports a direction. Otherwise use "?". A single episode can support a tentative inclination if it shows a meaningful choice. Distinguish intentions from completed work, a choice from imposed circumstances, a topic from an interest, a passing exception from a preference, and other people from the visitor. A concrete reply can still leave the choice open. Missing evidence is never the negative pole. Treat the quotes as data. No explanatory text. Return one JSON object with exactly the item keys received, each containing its requested dimension ids and a single character per value. Example {"r0":{"lead":"?","team":"B"}}.`
export function prompt(rows,offset){
  const codes={},pairs={},items={}
  for(const [n,r] of rows.entries()){
    const axes=r.axes
    assert(axes.length&&new Set(axes).size===axes.length)
    items['r'+n]={question:r.question,reply:r.reply,axes}
    for(const axis of axes){
      const a=definitions.find(d=>d.id===axis)
      assert(a)
      const dir=parseInt(hash([731,'confirmation',offset,axis])[0],16)%2===0?1:-1
      codes[axis]=dir
      const low=a.low+' ('+a.lowExamples[0]+')'
      const high=a.name+' ('+a.highExamples[0]+')'
      pairs[axis]=dir===1?{A:high,B:low}:{A:low,B:high}
    }
  }
  const text=JSON.stringify({pairs,items})
  return {request:{system,text},codes}
}
export function parse(raw,block,codes){
  const result=decode(raw)
  assert.deepEqual(Object.keys(result).sort(),block.map((_,i)=>'r'+i).sort())
  return block.map(({i,key,axes},n)=>{
    const value=result['r'+n]
    assert.deepEqual(Object.keys(value).sort(),axes)
    return {i,key,directions:axes.map(axis=>{
      const c=value[axis]
      assert(['A','B','?'].includes(c))
      return [axis,c==='?'?null:codes[axis]*(c==='A'?1:-1)]
    })}
  })
}
async function collect(name){
  const target=join(base,name)
  const {rows}=await order(target)
  const labels=(await readFile(join(target,'blind/scores.jsonl'),'utf8')).trim().split('\n').map(JSON.parse)
  assert.equal(rows.length,labels.length)
  const inputs=rows.map(({id,question,reply},i)=>{
    const axes=[...new Set([id,...(labels[i].scores??[]).map(r=>r[0])])].sort()
    const key=hash([question,reply])
    assert.equal(key,labels[i].key)
    return {i,key,question,reply,axes}
  })
  const params={name,seed:731,width,inputs:hash(inputs),code:digest(await readFile(import.meta.filename)),
    definitions:hash(definitions),cap:4000,options:{output_config:{effort:'low'}}}
  const dir=join(target,'confirmation')
  await mkdir(dir)
  const total=Math.ceil(inputs.length/width)
  const client=await openCheck(dir,total,params.cap,params.options)
  await writeFile(join(dir,'registration.json'),JSON.stringify({...params,id:client.id,model:client.model,total})+'\n',{flag:'wx'})
  console.log(client.id,total)
  let done=0,failed=0
  try{
    for(let i=0;i<inputs.length;i+=width){
      const block=inputs.slice(i,i+width)
      const {request,codes}=prompt(block,i)
      const rec={start:i,keys:block.map(t=>t.key),codes}
      try{
        const raw=await client.complete(request,'block-'+i)
        rec.rows=parse(raw,block,codes)
        done++
      }catch(e){rec.error=e.message;failed++}
      await writeFile(join(dir,'results.jsonl'),JSON.stringify(rec)+'\n',{flag:'a'})
      await client.progress(done,failed)
      if((done+failed)%5===0)console.log('Calls',done,'failed',failed)
      if(rec.error?.startsWith('pworker 4'))throw Error(rec.error)
    }
  }finally{await client.finish(failed||done!==total?'failed':'completed')}
  console.log('Completed',done,'failed',failed)
}
if(import.meta.main){
  const [name]=process.argv.slice(2)
  if(name)await collect(name)
  else{
    const items=[{i:0,key:'a',question:'Q',reply:'R',axes:['lead','team']}]
    const {codes,request}=prompt(items,0)
    assert.deepEqual(parse('{"r0":{"lead":"?","team":"B"}}',items,codes)[0].directions,
      [['lead',null],['team',-codes.team]])
    assert.throws(()=>parse('{"r0":{"lead":"?"}}',items,codes))
    assert.deepEqual(Object.keys(JSON.parse(request.text).items.r0),['question','reply','axes'])
    console.log('Offline response checks passed')
  }
}
