// Contract audit, not a policy evaluation. No natural language, prompts, model weights
// or benchmark labels are read. Test the public node constant on an empty board.
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {wireTarget} from '../../wireVMTools/common/policy-contract.mjs'
const results={}
for(const mode of ['toolVSS','wireVSS']){
  const {runtime}=await openModel(mode,{weights:false})
  const {lib}=runtime
  try{
    const {positions,limit}=lib.config
    const rows=[]
    for(let length=1;length<=limit;length++){
      const tx=request(runtime,start(initial([])),[])
      const item={type:'tool.draw-shape',args:{shape:'p.node'}}
      const report={length,initial:tx.enc.features.length}
      try{
        for(let i=0;i<length;i++){
          wireTarget(lib.config,tx.enc,item)
          await tx.step(item)
        }
        wireTarget(lib.config,tx.enc,null)
        const scene=tx.finish().session.scene
        const nodes=scene.objects.filter(o=>o.kind==='node')
        assert.equal(nodes.length,length)
        assert.equal(new Set(nodes.map(n=>n.label)).size,length)
        assert.equal(scene.objects.length,length)
        report.labels=nodes.map(n=>n.label)
        report.positions=tx.enc.features.length
        report.availableForSyntax=positions-report.positions
      }catch(e){report.error=e.message}
      rows.push(report)
    }
    results[mode]={limit,positions,rows}
  }finally{await lib.close()}
}
console.log(JSON.stringify({weights:false,syntax:[],operation:'tool.draw-shape',argument:'p.node',results},null,2))
