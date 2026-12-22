// The author's completed packets are immutable. Replay can start while later packets are written.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {digest,file,load} from '../backward31/core.mjs'
import {answer} from '../author38/result.mjs'
import {gunzipSync} from 'node:zlib'
import {lineage} from './menu.mjs'
import {byId,valid as original,runRoot,lines} from './pool.mjs'

const studies={
  original:['drawauthor38','drawsingles38','drawPlans38'],
  fill:['drawfillauthor39','drawfill39','drawFill39'],
  schema:['drawschemaauthor39','drawschema39','drawSchema39']
}
export const study=process.env.DRAW_STUDY??'original'
const [author,labels,name]=studies[study]
export const campaign=author
export const runs=new URL('../'+name+'/',runRoot)
function replacements(){
  const read=file=>readFileSync(new URL('drawFill39/'+file,lineage))
  const summary=JSON.parse(read('summary.json'))
  const raw=gunzipSync(read('witnesses.jsonl.gz')).toString()
  const ledger=read('allocation.jsonl').toString()
  assert.equal(digest(raw),summary.witnesses)
  assert.equal(digest(ledger),summary.allocation)
  const active=new Set(lines(ledger).filter(row=>row.name===name&&row.accepted).map(r=>r.id))
  assert.equal(active.size,summary.groups[name].drafts)
  return lines(raw).filter(w=>active.has(w.id))
}
export const valid=study==='original'?original:replacements()
export const source='subscription/'+campaign+'/'
export const destination='subscription/'+labels+'/'
export const packets=load(source+'inputs.jsonl')
const [allocation]=load(source+'allocation.json')
assert.equal(digest(packets),allocation.inputs)
export const byWorld=new Map(valid.map(w=>[w.id,w]))
const allocated=packets.flatMap(p=>p.ids)
assert.equal(allocated.length,byWorld.size)
assert.equal(new Set(allocated).size,byWorld.size)
assert(allocated.every(k=>byWorld.has(k)))
export const cache=packet=>new URL('replay-'+packet.i+'.jsonl',runs)
export function completed(packet){
  const path=file(source+'part-'+packet.i+'.jsonl')
  if(!existsSync(path))return
  const text=readFileSync(path,'utf8')
  if(!text.endsWith('\n'))return
  const [record]=lines(text)
  assert.equal(record.request,digest(packet.body))
  assert.deepEqual(packet.ids,record.ids)
  const {items}=answer(record,packet.ids)
  return packet.ids.map((id,key)=>{
    const request=items[key],w=byWorld.get(id)
    const receipt={campaign,index:packet.i,key}
    const row={id,parent:w.parent,receipt}
    if(typeof request?.say!=='string'||!request.say.trim())row.error=request?.error??record.error??'missing reply'
    else{
      row.say=request.say.trim()
      if(Array.isArray(request.prior)&&request.prior.every(s=>typeof s==='string'))row.prior=request.prior
    }
    return {row,model:record.model,request:record.request}
  })
}
export function cohort(w){
  if(w.form==='composition')return 'compositions'
  const op=byId.get(w.parent).op
  if(['ask','ask-link','complete-link','cancel','undo','redo','reset','explain'].some(k=>op==='tool.draw-'+k))return 'procedural'
  return 'accepted'
}
