// The acknowledgement option only enables an existing operation. Check that
// every operation, pointer domain and constant still agrees with product38.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {openModel} from '../../../models/common/release.mjs'
import {policy} from '../arms.mjs'
import {withAcknowledgement} from '../../../wireVMTools/misc/acknowledgement.mjs'
const contract=JSON.parse(readFileSync(new URL('../../../tests/lineage/simulation/product38/menu.json',import.meta.url)))
for(const mode of ['toolVSS','wireVSS']){
  const {runtime}=await openModel(mode,{weights:false,tools:withAcknowledgement,observer:'typed'})
  runtime.inputCondition='input4'
  try{
    const active=await policy(runtime,'frozen')
    const cfg=active.lib.config
    assert.equal(cfg.dataset,contract.contracts.find(r=>r.mode===mode&&r.input==='input4').dataset)
    assert.deepEqual(cfg.public.map(({id,type})=>({id,type})),contract.constants)
    assert.equal(cfg.ops.length,contract.operations.length)
    for(const {index,op,slots,owner} of contract.operations){
      assert.equal(cfg.ops[index]??'STOP',op)
      const actual=cfg.slots[index].map((key,j)=>({key,types:cfg.classes.filter((x,k)=>cfg.domain[index][j][k])}))
      assert.deepEqual(actual,slots)
      if(index){
        active.tools.check(op)
        assert.equal(active.tools.owner(op),op==='tool.dialog-reply'?'acknowledgement':owner)
      }
    }
    console.log(mode,cfg.dataset,cfg.ops.length,'including STOP. Only speech.ack is permitted for tool.dialog-reply.')
  }finally{await runtime.lib.close()}
}
