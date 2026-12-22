// Static checks on the SOP declarations and pointer masks. No model or reader.
import assert from 'node:assert/strict'
import legacy from '../../../wireVMTools/common/effect-profile.mjs'
import {compileMenu,wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {endpointProfile,endpointMenu,endpointValue,endpointDigest} from '../../../wireVMTools/diagram/endpoint-menu.mjs'

const operations=Object.keys(legacy.effects).filter(t=>!legacy.host.includes(t)).sort()
const classes=[null,...Object.keys(legacy.profile.bases)]
const original=compileMenu({classes},operations,legacy.profile)
const op=original.ops.indexOf('tool.draw-arrow')
const snapshot=JSON.stringify(original)
const profile=endpointProfile(legacy.profile)
const updated=endpointMenu(original)
const before=original.domain,after=updated.domain
assert.equal(JSON.stringify(original),snapshot)
assert.equal(legacy.profile.fields['tool.draw-arrow'].from.to.length,1)
for(const k of Object.keys(original))if(k!=='domain')assert.equal(updated[k],original[k])
const diff=[]
for(const [i,row] of before.entries())for(const [j,bits] of row.entries()){
  for(const [k,value] of bits.entries()){
    if(after[i][j][k]!==value)diff.push([i,j,classes[k],value,after[i][j][k]])
  }
}
assert.deepEqual(diff,[[op,0,'vm.value',false,true],[op,1,'vm.value',false,true]])
assert.throws(()=>endpointMenu(updated))
assert.throws(()=>endpointProfile(profile))
for(const position of [0,1]){
  for(const kind of ['draw.node','draw.edge','vm.value']){
    const broken=structuredClone(original)
    const cells=broken.domain[op][position],k=classes.indexOf(kind)
    cells[k]=!cells[k]
    assert.throws(()=>endpointMenu(broken))
  }
}

const one={id:'obj1',type:'draw.node'},two={id:'obj2',type:'draw.node'}
const edge={id:'obj3',type:'draw.edge'}
const source={id:'live',type:'syntax.nominal'}
const hint=id=>({id,type:'vm.value',slots:[['source','ref',source.id]]})
const a=hint('value1'),b=hint('value2'),old=hint('prior')
const publicValue={id:'constant',type:'vm.value',slots:[['source','ref','palette']]}
const mem=new Map([one,two,edge,source,a,b,old,publicValue,{id:'palette',type:'vm.catalog'}].map(w=>[w.id,w]))
const evidence=new Set([source.id,a.id,b.id])
const types=Array.from(mem.values(),w=>classes.indexOf(w.type))
const enc={handles:[...mem.keys(),null],features:Array(mem.size+1),types:[...types,0]}
const call=(from,to)=>({type:'tool.draw-arrow',args:{from:from.id,to:to.id}})
const wire=({type,args})=>({type,id:'t1',slots:Object.entries(args).map(([key,v])=>[key,'ref',v])})
for(const from of [one,a])for(const to of [two,b]){
  const test=call(from,to)
  validateWire(profile,wire(test),mem)
  assert.equal(wireTarget(updated,enc,test)[1],op)
  if(from===one&&to===two){
    validateWire(legacy.profile,wire(test),mem)
    assert.deepEqual(wireTarget(original,enc,test),wireTarget(updated,enc,test))
  }else{
    assert.throws(()=>validateWire(legacy.profile,wire(test),mem))
    assert.throws(()=>wireTarget(original,enc,test))
  }
}
for(const test of [call(edge,b),call(one,edge)]){
  assert.throws(()=>validateWire(profile,wire(test),mem))
  assert.throws(()=>wireTarget(updated,enc,test))
}
for(const key of ['from','to']){
  for(const w of [a,b])assert(endpointValue('tool.draw-arrow',key,w,evidence,mem))
  for(const w of [one,edge,publicValue,old])assert(!endpointValue('tool.draw-arrow',key,w,evidence,mem))
}
assert(!endpointValue('tool.draw-arrow','target',a,evidence,mem))
assert(!endpointValue('tool.draw-find','from',a,evidence,mem))
assert(!endpointValue('tool.draw-arrow','from',a,new Set([a.id]),mem))
// The neural mask admits all values, including palette constants. An endpoint
// must still pass the transaction's current input check in the executor.
assert.equal(wireTarget(updated,enc,call(publicValue,two))[1],op)
assert(!endpointValue('tool.draw-arrow','from',publicValue,new Set(mem.keys()),mem))
console.log(JSON.stringify({digest:endpointDigest,operations:operations.length,diff}))
