// Check the real exported tensor key. Run this suite through pworker.
import test from 'node:test'
import assert from 'node:assert/strict'
import {asset,manifest,openModel} from '../../models/common/release.mjs'
import {openStrategy} from '../../models/index.mjs'
import {unpack} from '../../models/common/archive.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'

for(const mode of ['toolVSS','wireVSS']){
  test(mode+' validates the actual position table before using a larger window',async()=>{
    const item=manifest.active[mode]
    const files=await unpack(await asset(item.name+'.zip'))
    const pos=files.get('manifest.json').tensors['pos.weight']
    for(const positions of [256,1024,4096]){
      const {runtime}=await openModel(mode,{weights:false})
      const {lib,host}=runtime
      assert.equal(lib.config.positions,256)
      host.positions=lib.config.positions=positions
      const load=()=>openStrategy(mode,{item,runtime,load:asset})
      if(mode==='wireVSS'&&positions!==pos.shape[0]){
        await assert.rejects(load,/Mismatched position table/)
        continue
      }
      try{
        const {model}=await load()
        const tx=request(runtime,start(initial([])),[])
        if(mode==='toolVSS'&&positions>256){
          assert.equal(pos,undefined)
          host.limit=lib.config.limit=positions
          while(tx.enc.features.length<=256)await tx.step({type:'tool.draw-shape',args:{shape:'p.node'}})
          assert.equal(tx.enc.features.length,263)
          let values
          const traced=await openStrategy(mode,{item,runtime,load:asset,trace:row=>{values=row.logits}})
          try{traced.model.begin()(tx.enc)}catch(e){assert.match(e.message,/Missing argument/)}
          assert.ok(values.length>0&&values.every(Number.isFinite))
        }else assert.equal(model.mode,mode)
      }finally{await lib.close()}
    }
  })
}
