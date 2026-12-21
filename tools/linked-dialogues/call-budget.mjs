// Isolate the editor guard from the network's position budget. No language or weights.
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'

const call={type:'tool.draw-shape',args:{shape:'p.node'}}
const results={}
for(const mode of ['toolVSS','wireVSS']){
  const {runtime}=await openModel(mode,{weights:false})
  const {lib,host}=runtime
  const {positions,limit}=lib.config
  assert.equal(host.limit,limit)
  const rows=[]
  try{
    for(const [budget,length] of [[limit,limit],[limit,limit+1],[limit+1,limit+1],[19,19],[positions,positions]]){
      // Both the public transaction and its inner executor enforce the same guard.
      host.limit=lib.config.limit=budget
      const state=start(initial([])),tx=request(runtime,state,[])
      const row={budget,length,used:[tx.enc.features.length]}
      try{
        for(let i=0;i<length;i++){
          wireTarget(lib.config,tx.enc,call)
          await tx.step(call)
          row.used.push(tx.enc.features.length)
          if(tx.enc.features.length>positions){
            row.firstPrefixBeyondPositions=i+1
            break
          }
        }
      }catch(e){row.rejection=e.message}
      assert.equal(state.scene.objects.length,0)
      if(row.rejection){
        assert.equal(row.rejection,'Operation limit exceeded')
        assert.equal(row.used.length-1,budget)
      }else if(!row.firstPrefixBeyondPositions){
        row.stop=wireTarget(lib.config,tx.enc,null)
        const scene=tx.finish().session.scene
        row.nodes=scene.objects.filter(o=>o.kind==='node').length
        assert.equal(row.nodes,length)
      }
      rows.push(row)
    }
    results[mode]={limit,positions,rows}
  }finally{
    host.limit=lib.config.limit=limit
    await lib.close()
  }
}
console.log(JSON.stringify({weights:false,syntax:[],call,results},null,2))
