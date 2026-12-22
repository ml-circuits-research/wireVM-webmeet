// Conditional diagnostic only. Compare one exact find prefix with autonomous predictions from the same request.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual as eq} from 'node:util'
import {loadCandidate} from '../load.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {closeReader} from '../exchanges/reader.mjs'
import {digest} from '../backward31/core.mjs'
import {lines,text,publish} from '../drawPlans38/pool.mjs'
import {lineage,development} from './split.mjs'

const [mode,stage,source]=process.argv.slice(2)
assert(['toolVSS','wireVSS'].includes(mode)&&['joint','query'].includes(stage))
assert(['training','development'].includes(source))
const repo=new URL('../../../',import.meta.url)
const archive=new URL('runs/mass38/'+mode+'-mass38-'+stage+'-731.zip',repo)
const weights=createHash('sha256').update(readFileSync(archive)).digest('hex')
const filename=source==='training'?'scene.jsonl':'development.jsonl'
const body=readFileSync(new URL('runs/find39/'+filename,repo),'utf8')
const rows=lines(body).filter(r=>r.how==='property'&&r.calls[0].type==='tool.draw-find')
if(source==='training'){
  assert.equal(rows.length,354)
  assert.equal(digest(body),'693e1ef4229b3626619cb3488117db730284426bfaa1e5001e3770856ea0d339')
}else assert(rows.length&&rows.length<=200)
assert(rows.every(r=>source==='training'?r.split==='train'&&!development.has(r.parent):r.split==='development'&&development.has(r.parent)))
const {model,runtime}=await loadCandidate(mode,archive,undefined,undefined,{reusePrefix:false})
const cfg=runtime.lib.config
const trial=[],groups={}
function add(group,flags){
  const record=groups[group]??={requests:0}
  record.requests++
  for(const [k,v] of Object.entries(flags))record[k]=(record[k]??0)+Number(v)
}
try{
  for(const r of rows){
    const [lookup,goal]=r.calls
    assert.equal(r.calls.length,2)
    const state=start(r.scene)
    const syntax=sentences(r.syntax)
    const slot=r.slot??(goal.type==='tool.draw-arrow'?'from':'target')
    const target=goal.args[slot]
    assert(target)
    // The first operation in this diagnostic is externally supplied. Its
    // input, output and every subsequent decision use the normal transaction.
    const probe=request(runtime,state,syntax)
    wireTarget(cfg,probe.enc,lookup)
    await probe.step(lookup)
    const wire=probe.observations.find(w=>w.type==='draw.outcome')
    assert.equal(get(wire,'status'),'found')
    assert.deepEqual(all(wire,'object'),[target])
    const choose=model.begin()
    const actor={initial:'provided draw-find',outcome:wire}
    try{
      actor.call=choose(probe.enc)
      if(actor.call){
        await probe.step(actor.call)
        actor.follow=choose(probe.enc)
        if(!actor.follow){
          const final=probe.finish()
          actor.effect=!final.session.pending&&eq(final.session.scene,r.after)
        }
      }
    }catch(e){actor.error=e.message}
    // Independent autonomous execution never receives the supplied prefix.
    const own=await request(runtime,start(r.scene),syntax).predict(model)
    const [first,second]=own.calls
    const sameFirst=eq(first,lookup)
    if(sameFirst&&actor.call)assert.deepEqual(second,actor.call)
    const flags={
      nextOp:actor.call?.type===goal.type,
      nextSlot:actor.call?.args?.[slot]===target,
      nextOpAndSlot:actor.call?.type===goal.type&&actor.call?.args?.[slot]===target,
      nextExact:!!actor.call&&eq(actor.call,goal),
      nextEffectAndStop:!!actor.effect,
      autonomousFind:first?.type==='tool.draw-find',
      autonomousExactFind:sameFirst,
      autonomousFindThenSlot:sameFirst&&second?.args?.[slot]===target,
      autonomousFindThenExact:sameFirst&&eq(second,goal),
      autonomousEffect:!own.error&&!own.session.pending&&eq(own.session.scene,r.after)
    }
    for(const key of ['all','slot/'+slot,'operation/'+goal.type,'size/'+r.size])add(key,flags)
    trial.push({id:r.id,parent:r.parent,slot,target,expected:r.calls,actor,
      autonomous:{calls:own.calls,error:own.error},flags})
    if(trial.length%100===0)console.log(mode,stage,source,trial.length)
  }
}finally{await runtime.lib.close();await closeReader()}
const tag='second-'+source+'-'+mode+'-'+stage,path=new URL(tag+'.jsonl.gz',lineage)
const raw=text(trial)
if(!existsSync(path))writeFileSync(path,gzipSync(raw,{level:9}),{flag:'wx'})
assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(raw))
const summary={mode,stage,weights,seed:731,source,corpus:digest(body),menu:cfg.dataset,
  subset:rows.length,cases:digest(rows.map(r=>r.id)),raw:digest(raw),groups}
publish(tag+'.json',JSON.stringify(summary,null,2)+'\n',lineage)
console.log(mode,stage,source,groups.all)
