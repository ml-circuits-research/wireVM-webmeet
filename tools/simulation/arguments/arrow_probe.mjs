// Examine the second slot on a fixed read-only decision. Never feed a counterfactual to the executor.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {loadCandidate} from '../load.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../../wireVMTools/diagram/scene.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const stage=process.argv[2]
assert(/^[a-z]+[0-9]+$/.test(stage))
const base=new URL('../../../tests/lineage/simulation/lookup41/',import.meta.url)
const root=new URL('../../../models/wireVSS/weights/candidates/mass38/',import.meta.url)
const archive=new URL('wireVSS-mass38-'+stage+'-731.zip',root)
const sha=b=>createHash('sha256').update(b).digest('hex')
const key='wireVSS-'+stage+'-transfer'
const proof=JSON.parse(readFileSync(new URL(key+'.json',base)))
const raw=gunzipSync(readFileSync(new URL(key+'.jsonl.gz',base)))
const fixtures=readFileSync(new URL('transfer.jsonl',base))
assert.equal(proof.raw,sha(raw))
assert.equal(proof.weights,sha(readFileSync(archive)))
assert.equal(proof.fixtures,sha(fixtures))
const refs=new Map(fixtures.toString().trimEnd().split('\n').map(JSON.parse).map(r=>[r.id,r.objects]))
let inspect
const trace=()=>{}
trace.inspect=fn=>{inspect=fn}
const {runtime,model}=await loadCandidate('wireVSS',archive,undefined,trace,{reusePrefix:false,acknowledgement:true})
const probes=[]
const best=s=>Object.keys(s).reduce((a,b)=>s[b]>s[a]?b:a)
try{
  for(const r of raw.toString().trimEnd().split('\n').map(JSON.parse)){
    if(!r.base.calls.some(c=>c.type==='tool.draw-arrow'))continue
    const objects=refs.get(r.id)
    const scene=initial(objects.map(o=>[o.label,o.colour]))
    scene.layout.manual=true
    for(const [i,o] of objects.entries())Object.assign(scene.objects[i],o)
    const tx=request(runtime,start(scene),sentences(r.syntax))
    assert.equal(sha(JSON.stringify([tx.enc.features,tx.enc.handles])),r.base.input)
    const observer={begin(){
      const choose=model.begin()
      return rep=>{
        const turn=choose(rep)
        if(turn?.type==='tool.draw-arrow'){
          const {from,to}=turn.args
          const inspectTo=h=>inspect(turn.type,'to',[h])
          const scores=inspectTo(from)
          assert.equal(best(scores),to)
          const alternatives=[]
          for(const id of Object.keys(scores)){
            if(id===from)continue
            const other=inspectTo(id)
            const delta=Math.max(...Object.keys(scores).map(k=>Math.abs(other[k]-scores[k])))
            const margin=other[id]-other[to]-(scores[id]-scores[to])
            alternatives.push({from:id,to:best(other),delta,margin,originalTo:id===to})
          }
          probes.push({id:r.id,from,to,alternatives})
        }
        return turn
      }
    }}
    const own=await tx.predict(observer)
    assert.deepEqual(own.calls,r.base.calls)
    assert.deepEqual(own.session.scene,r.base.after)
  }
}finally{await runtime.lib.close();await closeReader()}
const counts={arrows:probes.length,
  differentScores:probes.filter(p=>p.alternatives.some(x=>x.delta>0)).length,
  differentChoice:probes.filter(p=>p.alternatives.some(x=>x.to!==p.to)).length,
  atDestination:probes.filter(p=>p.from!==p.to).length,
  retainsDestination:probes.filter(p=>p.alternatives.some(x=>x.originalTo&&x.to===p.to)).length}
const out=new URL(key+'-probe.json',base)
const result={weights:proof.weights,raw:proof.raw,counts,probes}
if(existsSync(out))assert.deepEqual(JSON.parse(readFileSync(out)),result)
else writeFileSync(out,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
console.log(counts)
