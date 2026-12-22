// Intervention on training/development worlds only. No model decisions are read.
// Preserve all identifiers, labels, geometry, slot roles and non-focal arguments.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {verifyImage,render} from '../../../wireVMTools/diagram/svg.mjs'
import {all,get} from '../../../wireVMTools/common/wires.mjs'
import {digest,rng,shuffled} from '../backward31/core.mjs'
import {policy} from '../arms.mjs'
import {lines,text,publish} from '../drawPlans38/pool.mjs'
import {lineage,development} from './split.mjs'
const source=process.argv[2]
assert(['training','development'].includes(source))
const filename=source==='training'?'scene':'development'
const body=readFileSync(new URL('../../../runs/find39/'+filename+'.jsonl',import.meta.url),'utf8')
const rows=lines(body).filter(r=>r.how==='property'&&r.calls[0].type==='tool.draw-find')
assert(rows.length)
assert(rows.every(r=>source==='training'?r.split==='train'&&!development.has(r.parent):r.split==='development'&&development.has(r.parent)))
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const cfg=active.lib.config
const effects=[]
try{
  for(const row of rows){
    const [lookup,edit]=row.calls
    const slot=row.slot??(edit.type==='tool.draw-arrow'?'from':'target')
    const target=edit.args[slot]
    assert(target&&row.history.length===0&&!row.focus)
    const others=Object.entries(edit.args).filter(([k])=>k!==slot).map(([,v])=>v)
    const candidates=shuffled(row.scene.objects.filter(o=>o.kind==='node'&&o.id!==target&&!others.includes(o.id)),
      rng('find39/colour-transfer/'+row.id))
    const pair={id:row.id,source,parent:row.parent,slot,target,before:digest(row.scene),considered:[]}
    effects.push(pair)
    const syntax=sentences(row.syntax)
    for(const alternate of candidates){
      const scene=structuredClone(row.scene)
      const a=scene.objects.find(o=>o.id===target),b=scene.objects.find(o=>o.id===alternate.id)
      assert.notEqual(a.colour,b.colour)
      ;[a.colour,b.colour]=[b.colour,a.colour]
      const attempt={alternate:b.id}
      pair.considered.push(attempt)
      const call={type:edit.type,args:{...edit.args,[slot]:b.id}}
      try{
        verifyImage(active.host,scene,render(active.host,scene))
        const tx=request(active,start(scene),syntax)
        wireTarget(cfg,tx.enc,lookup)
        await tx.step(lookup)
        const result=tx.observations.find(w=>w.type==='draw.outcome')
        assert.equal(get(result,'status'),'found')
        assert.deepEqual(all(result,'object'),[b.id])
        wireTarget(cfg,tx.enc,call)
        await tx.step(call)
        const actual=tx.finish()
        assert(!actual.session.pending)
        assert.notDeepEqual(actual.session.scene,scene)
        Object.assign(pair,{alternate:b.id,scene,edit:call,lookup,after:actual.session.scene,reply:actual.response})
        break
      }catch(e){attempt.error=e.message}
    }
  }
}finally{await runtime.lib.close()}
const raw=text(effects)
const path=new URL('swaps-'+source+'.jsonl.gz',lineage)
if(!existsSync(path))writeFileSync(path,gzipSync(raw,{level:9}),{flag:'wx'})
assert.equal(digest(gunzipSync(readFileSync(path)).toString()),digest(raw))
const summary={source,corpus:digest(body),cases:effects.length,executable:effects.filter(e=>e.alternate).length,
  raw:digest(raw),attempted:effects.reduce((n,e)=>n+e.considered.length,0),
  failed:effects.reduce((n,e)=>n+e.considered.filter(a=>a.error).length,0)}
publish('swaps-'+source+'.json',JSON.stringify(summary,null,2)+'\n',lineage)
console.log(summary)
