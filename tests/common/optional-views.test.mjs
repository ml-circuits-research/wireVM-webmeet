// The archived model and the live document must both validate on the same open.
import test from 'node:test'
import assert from 'node:assert/strict'
import {manifest,openModel} from '../../models/common/release.mjs'
import schema from '../../wireVMTools/common/state-profile.mjs'

for(const mode of ['toolVSS','wireVSS']){
  test(mode+' retains its verified release contract and accepts optional connector fields',async()=>{
    const {runtime}=await openModel(mode,{weights:false})
    try{
      assert.equal(runtime.lib.config.dataset,manifest.active[mode].dataset)
      for(const k of ['routing','startcap','endcap']){
        const slot=schema.fields['draw.view'][k]
        assert(slot&&!slot.required)
        assert.deepEqual(runtime.lib.profile.fields['draw.view'][k],slot)
        assert.deepEqual(runtime.host.sessionProfile.fields['draw.view'][k],slot)
      }
    }finally{await runtime.lib.close()}
  })
}
