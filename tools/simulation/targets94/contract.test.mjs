// Contract-level checks require no model, reader, fixture board or text.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import base from '../../../wireVMTools/common/effect-profile.mjs'
import {compileMenu} from '../../../wireVMTools/common/policy-contract.mjs'
import {wire,ref} from '../../../wireVMTools/common/wires.mjs'
import {endpointMenu} from '../../../wireVMTools/diagram/endpoint-menu.mjs'
import {targetMenu,targetProfile,targetValue,targetSources,targetOperations} from '../../../wireVMTools/diagram/target-menu.mjs'

const config=()=>compileMenu({classes:[null,'draw.node','draw.edge','draw.group']},
  ['tool.draw-arrow','tool.draw-rename','tool.draw-scale','tool.draw-set','tool.draw-inspect','tool.draw-delete'],
  base.profile)

test('only the three approved positions widen and the base menu is immutable',()=>{
  const original=config(),before=structuredClone(original)
  const expanded=targetMenu(original)
  assert.deepEqual(original,before)
  assert.deepEqual(expanded.ops,original.ops)
  assert.deepEqual(expanded.classes,original.classes)
  assert.deepEqual(expanded.types,original.types)
  assert.deepEqual(expanded.slots,original.slots)
  assert.deepEqual(targetOperations,['tool.draw-set','tool.draw-rename','tool.draw-scale'])
  const changed=[]
  for(const [i,op] of original.ops.entries()){
    for(const [j,row] of original.domain[i].entries()){
      const widen=original.slots[i][j]==='target'&&targetOperations.includes(op)
      assert.equal(expanded.currentSlots[i][j],widen)
      for(const [k,allowed] of row.entries()){
        if(expanded.domain[i][j][k]!==allowed)changed.push([op,original.slots[i][j],original.classes[k]])
      }
    }
  }
  assert.deepEqual(changed,['tool.draw-rename','tool.draw-scale','tool.draw-set'].map(op=>[op,'target','vm.value']))
  assert.throws(()=>targetMenu(endpointMenu(original)),/Incompatible/)
})

test('the executor keeps object, edge and node constraints on identity-based targets',()=>{
  const profile=targetProfile(base.profile)
  for(const op of targetOperations){
    const root=op==='tool.draw-scale'?'draw.node':'draw.object'
    assert.deepEqual(base.profile.fields[op].target.to,[root])
    assert.deepEqual(profile.fields[op].target.to,[root,'vm.value'])
    for(const key of Object.keys(profile.fields[op])){
      if(key!=='target')assert.equal(profile.fields[op][key],base.profile.fields[op][key])
    }
  }
  assert.equal(profile.fields['tool.draw-delete'],base.profile.fields['tool.draw-delete'])
  assert.equal(profile.fields['tool.draw-arrow'],base.profile.fields['tool.draw-arrow'])
})

test('a model hint needs both a current pointer and a permitted current source',()=>{
  const value=wire('v','vm.value',ref('source','src'))
  const current=new Set(['v','src'])
  const operation='tool.draw-set'
  const visible=(evidence,source,op=operation,key='target',w=value)=>targetValue(op,key,w,evidence,
    new Map([['v',w],['src',wire('src',source)]]))
  for(const source of targetSources)assert(visible(current,source))
  assert(!visible(new Set(['v']),'syntax.nominal'))
  assert(!visible(new Set(['src']),'syntax.nominal'))
  assert(!visible(current,'vm.catalog'))
  assert(!visible(current,'draw.node'))
  assert(!visible(current,'syntax.nominal','tool.draw-delete'))
  assert(!visible(current,'syntax.nominal',operation,'property'))
  const duplicate=wire('v','vm.value',ref('source','src'),ref('source','src'))
  assert(!visible(current,'syntax.nominal',operation,'target',duplicate))
})
