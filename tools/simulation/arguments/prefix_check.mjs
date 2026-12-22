// Verify exact pre-fit behavior and causal dependence on a real archived policy.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {loadCandidate} from '../load.mjs'
import {sentences} from '../../../models/common/training/translate.mjs'
import {request} from '../../../wireVMTools/common/inference.mjs'
import {restoreSession} from '../train70/state.mjs'
import {closeReader} from '../exchanges/reader.mjs'
const data=new URL('../../../tests/lineage/simulation/train70/inputs-compose71.jsonl.gz',import.meta.url)
const examples=gunzipSync(readFileSync(data)).toString().trimEnd().split('\n').map(JSON.parse)
const dir=process.argv[2]
async function probe(mode,path,sample){
  const actions=[]
  let probes
  const trace=row=>actions.push(row)
  trace.inspect=score=>{probes=score}
  const {model,runtime}=await loadCandidate(mode,path,undefined,trace,{reusePrefix:false})
  try{
    const paired=[]
    for(const row of sample){
      const state=restoreSession(runtime,row)
      const turn=request(runtime,state,sentences(row.syntax))
      const handles=state.scene.objects.map(o=>o.id)
      const answer=model.begin()(turn.enc)
      const prefix=path.toString().includes('identity.zip')||path.toString().includes('zero.zip')
      const value=h=>probes('tool.draw-set','value',prefix?[h,'p.colour']:'p.colour')
      const a=value(handles[0]),b=value(handles[1])
      assert(Object.keys(a).length>1)
      paired.push({answer,a,b})
    }
    return {actions,paired}
  }finally{await runtime.lib.close()}
}
try{
  for(const mode of ['wireVSS']){
    const sample=examples.slice(0,6)
    const archive=new URL('../../../models/'+mode+'/weights/candidates/mass38/'+mode+'-mass38-align66-731.zip',import.meta.url)
    const baseline=await probe(mode,archive,sample)
    const zero=await probe(mode,join(dir,mode+'-zero.zip'),sample)
    assert.deepEqual(zero,baseline)
    const check=await probe(mode,join(dir,mode+'-identity.zip'),sample)
    for(const [i,comparison] of check.paired.entries()){
      assert.deepEqual(check.actions[i].logits,baseline.actions[i].logits)
      assert.deepEqual(check.actions[i].scores[0],baseline.actions[i].scores[0])
      assert.notDeepEqual(comparison.a,comparison.b)
    }
    console.log(mode,sample.length,'exact initial logits and all pointer scores. Diagnostic matrices change value scores when only the first key changes.')
  }
}finally{await closeReader()}
