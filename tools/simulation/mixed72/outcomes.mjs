// Rebuild the complete requested board from the typed assignments, independently
// of author text and candidate predictions. The training replay verifies the same digest.
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {begin} from '../../../wireVMTools/common/vm.mjs'
import {start} from '../../../wireVMTools/diagram/scene.mjs'
import {withValue} from '../drawPlans38/world.mjs'
import {file,digest} from '../backward31/core.mjs'

const raw=gunzipSync(readFileSync(file('../mixed72/plans.jsonl.gz'))).toString()
const info=JSON.parse(readFileSync(file('../mixed72/allocation.json')))
assert.equal(digest(raw),info.sha256)
const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
const rows=[]
try{
  for(const plan of raw.trimEnd().split('\n').map(JSON.parse)){
    const values=new Set(plan.intents.flatMap(g=>[...g.hints.map(h=>h.phrase),g.intent.value].filter(Boolean)))
    const tx=begin(runtime.host,runtime.parse,start(plan.scene),[],[...values].map(withValue))
    for(const goal of plan.intents){
      for(const call of goal.calls)if(call.type!=='tool.draw-find')tx.step(call)
    }
    const {session}=tx.finish()
    assert(!session.pending)
    assert.equal(digest(session.scene),plan.effect)
    rows.push({id:plan.id,after:session.scene,effect:plan.effect})
  }
}finally{await runtime.lib.close()}
const data=rows.map(r=>JSON.stringify(r)+'\n').join('')
writeFileSync(process.argv[2],gzipSync(data),{flag:'wx'})
console.log(rows.length,info.sha256,digest(data))
