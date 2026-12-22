// Counterfactual reachability on visible prepared boards only. Never run under
// a model name. Replay the reference operations on the exact archived reading.
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
import {openModel} from '../../../models/common/release.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {start,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {get} from '../../../wireVMTools/common/wires.mjs'
import {wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {grade} from '../../../../nlu-demo/benchmarks/webmeet/scripts/context/clutter.mjs'
import {policy} from '../arms.mjs'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const dir=new URL('../../../tests/lineage/simulation/lookup41/',import.meta.url)
const demo=new URL('../../../../nlu-demo/benchmarks/webmeet/',import.meta.url)
const inputs={}
function load(root,name){
  const b=readFileSync(new URL(name,root))
  inputs[name]=sha(b)
  return (name.endsWith('.gz')?gunzipSync(b):b).toString().trimEnd().split('\n').map(JSON.parse)
}
const old='cases/context/invariance35/'
const short=load(demo,old+'inputs.jsonl.gz').filter(r=>r.arm==='original')
const gold=load(demo,old+'goals.jsonl.gz').filter(r=>r.arm==='original')
const transfer=load(dir,'transfer.jsonl')
const logs=load(dir,'wireVSS-balanced45-transfer.jsonl.gz')
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed',tools:withAcknowledgement})
runtime.inputCondition='input4'
const active=await policy(runtime,'frozen')
const results=[]
const normalize=s=>s.toLowerCase().replace(/\s+/gu,' ').trim()
async function measure(panel,r,labels,syntax,scene,calls,values){
  const tx=request(active,start(scene),sentences(syntax))
  const pointers=tx.inputWires.filter(w=>w.type==='vm.value')
  const available=new Set(pointers.map(w=>normalize(get(w,'text'))))
  const roles=labels.map(x=>({name:x,full:available.has(normalize(x)),parts:normalize(x).split(' ').every(w=>available.has(w))}))
  const row={panel,id:r.id,syntax:sha(syntax),roles,allNames:roles.every(a=>a.full),parts:roles.every(a=>a.parts),
    allValues:values.every(v=>available.has(normalize(v)))}
  if(calls){
    try{
      for(const item of calls){
        wireTarget(active.lib.config,tx.enc,item)
        await tx.step(item)
      }
      wireTarget(active.lib.config,tx.enc,null)
      const after=tx.finish().session
      row.reference=grade(active.host,scene,after.scene,r.expected).matches&&!after.pending
    }catch(e){row.reference=false;row.error=e.message}
  }
  results.push(row)
}
try{
  for(const [i,r] of short.entries()){
    const goal=gold[i]
    assert.equal(r.id,goal.id)
    const labels=goal.expected.flatMap(g=>g.op==='connect'?[g.target,g.value]:[g.target])
    await measure('short',goal,labels,r.syntax,r.scene,goal.calls,goal.expected.filter(g=>g.op!=='connect'&&typeof g.value==='string').map(g=>g.value))
  }
  for(const [i,r] of transfer.entries()){
    const log=logs[i]
    assert.equal(log.id,r.id)
    const labels=r.goals.flatMap(g=>g.action==='remark'?[]:g.action==='arrow'?[g.target,g.to]:[g.target])
    const scene=initial(r.objects.map(o=>[o.label,o.colour]))
    scene.layout.manual=true
    for(const [j,o] of r.objects.entries())Object.assign(scene.objects[j],o)
    await measure('transfer',r,labels.map(i=>r.objects[i].label),log.syntax,scene,null,r.goals.filter(g=>g.action==='colour').map(g=>g.value))
  }
}finally{await active.lib.close()}
assert.equal(results.length,444)
const text=JSON.stringify({inputs,results},null,2)+'\n'
const file=new URL('balanced45/available.json',dir)
if(existsSync(file))assert.equal(readFileSync(file,'utf8'),text)
else writeFileSync(file,text,{flag:'wx'})
for(const p of ['short','transfer']){
  const r=results.filter(x=>x.panel===p)
  console.log(p,r.length,...['allNames','allValues','parts','reference'].map(k=>[k,r.filter(x=>x[k]).length]),r.flatMap(x=>x.roles).filter(x=>x.full).length)
}
