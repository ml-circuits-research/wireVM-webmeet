// Conditional next-call transfer. The initial world and first tool result are both genuine.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as eq} from 'node:util'
import {loadCandidate} from '../load.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {digest} from '../backward31/core.mjs'
import {lines,text,publish} from '../drawPlans38/pool.mjs'
import {lineage,development} from './split.mjs'
const [mode,stage,source]=process.argv.slice(2)
assert(['toolVSS','wireVSS'].includes(mode)&&['joint','query'].includes(stage)&&['training','development'].includes(source))
const repo=new URL('../../../',import.meta.url)
const archive=new URL('runs/mass38/'+mode+'-mass38-'+stage+'-731.zip',repo)
const weights=createHash('sha256').update(readFileSync(archive)).digest('hex')
const filename=source==='training'?'scene':'development'
const body=readFileSync(new URL('runs/find39/'+filename+'.jsonl',repo),'utf8')
const inputs=new Map(lines(body).map(r=>[r.id,r]))
function load(tag){
  const meta=JSON.parse(readFileSync(new URL(tag+'.json',lineage),'utf8'))
  const bytes=gunzipSync(readFileSync(new URL(tag+'.jsonl.gz',lineage))).toString()
  assert.equal(meta.raw,digest(bytes))
  assert.equal(meta.corpus,digest(body))
  return {meta,rows:lines(bytes)}
}
const regular=load('second-'+source+'-'+mode+'-'+stage)
assert.equal(regular.meta.weights,weights)
const swaps=load('swaps-'+source)
assert.deepEqual(regular.rows.map(r=>r.id),swaps.rows.map(r=>r.id))
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,{reusePrefix:false})
const report=[],groups={}
function count(group,flags){
  const d=groups[group]??={pairs:0}
  d.pairs++
  for(const [k,v] of Object.entries(flags))d[k]=(d[k]??0)+Number(v)
}
try{
  for(const [index,pair] of swaps.rows.entries()){
    if(!pair.alternate)continue
    const r=inputs.get(pair.id),first=regular.rows[index]
    assert.equal(development.has(r.parent),source==='development')
    assert.equal(pair.before,digest(r.scene))
    assert.deepEqual(pair.lookup,r.calls[0])
    assert.equal(pair.target,first.target)
    assert.equal(pair.slot,first.slot)
    assert.equal(pair.alternate,pair.edit.args[pair.slot])
    const tx=request(runtime,start(pair.scene),sentences(r.syntax))
    await tx.step(pair.lookup)
    const result=tx.observations.find(w=>w.type==='draw.outcome')
    assert.equal(get(result,'status'),'found')
    assert.deepEqual(all(result,'object'),[pair.alternate])
    let call,error
    try{call=model.begin()(tx.enc)}catch(e){error=e.message}
    const secondSlot=call?.args?.[pair.slot],secondRight=secondSlot===pair.alternate
    const flags={
      originalSlot:first.flags.nextSlot,swappedSlot:secondRight,
      bothSlots:first.flags.nextSlot&&secondRight,
      bothOperations:first.flags.nextOp&&call?.type===pair.edit.type,
      bothOpAndSlot:first.flags.nextOpAndSlot&&secondRight&&call?.type===pair.edit.type,
      bothExact:first.flags.nextExact&&eq(call,pair.edit),
      retainedOriginalCorrectSlot:first.flags.nextSlot&&secondSlot===pair.target,
      reusedSlotWithAnyTarget:!!secondSlot&&secondSlot===first.actor.call?.args?.[pair.slot]
    }
    for(const group of ['all','slot/'+pair.slot,'size/'+r.size,'operation/'+pair.edit.type])count(group,flags)
    report.push({id:r.id,slot:pair.slot,originalTarget:pair.target,alternate:pair.alternate,
      first:first.actor.call,second:call,error,flags})
  }
}finally{await runtime.lib.close();await closeReader()}
const tag='follow-'+source+'-'+mode+'-'+stage,raw=text(report),path=new URL(tag+'.jsonl.gz',lineage)
if(!existsSync(path))writeFileSync(path,gzipSync(raw,{level:9}),{flag:'wx'})
assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(raw))
const summary={mode,stage,weights,seed:731,source,corpus:digest(body),pairs:swaps.meta.raw,
  original:regular.meta.raw,raw:digest(raw),skipped:swaps.rows.length-report.length,groups}
publish(tag+'.json',JSON.stringify(summary,null,2)+'\n',lineage)
console.log(mode,stage,source,groups.all)
