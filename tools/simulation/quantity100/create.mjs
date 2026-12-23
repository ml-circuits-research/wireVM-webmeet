// Isolated typed executor for a policy-selected draw-node call. This file
// never reads the request, invokes another tool or changes the chosen form.
import {atom,get,ref,str,wire} from '../../../wireVMTools/common/wires.mjs'
import {handle,view} from '../../../wireVMTools/common/state.mjs'
import {edit,requireThat as require} from '../../../wireVMTools/diagram/scene.mjs'
import {validateWire} from '../../../wireVMTools/common/sop-world-instance.mjs'
import {checkDeclaredEffect} from '../../../wireVMTools/common/tool-contract.mjs'
import {verifyEdits} from '../../../wireVMTools/common/vm.mjs'
import {operation,version} from './cardinals.mjs'

// Same first-free labels as scene.mjs for the public p.node primitive.
function automatic(scene){
  const used=new Set(scene.objects.map(o=>o.label.toLowerCase()))
  let next=1
  return ()=>{
    for(;;){
      const n=next++,label=n===1?'Node':'Node '+n
      if(!used.has(label.toLowerCase()))return label
    }
  }
}

// remainingPositions is the unused part of the host's actual policy window.
// The parent reserves any mandatory finalization wires in remainingWires.
export function createNodes({host,scene,mem,contract,options,remainingPositions,remainingWires},call){
  require(call?.type===operation&&!mem.has(call.id),'Expected a fresh draw-node call')
  validateWire(contract.profile,call,mem)
  // A standalone snapshot can be supplied alongside a request-only map.
  // Rebuild the existing handle table from the actual board before checking
  // published views. The live editor normally provides these handles already.
  const cursor=new Map(mem)
  for(const object of scene.objects){
    const prior=cursor.get(object.id)
    if(!prior)cursor.set(object.id,handle(object))
    else require(prior.type==='draw.'+object.kind&&get(prior,'id')===object.id,'Stale board handle')
  }
  const pointer=get(call,'name'),input=mem.get(pointer)
  const named=input.type==='vm.value'
  const proof=named?{source:'name',id:pointer,quantity:1}:options.selected(input,mem)
  const count=proof.quantity
  require(Number.isSafeInteger(remainingWires)&&Number.isSafeInteger(remainingPositions)&&
    remainingWires<=host.workingWires-mem.size&&remainingPositions<=host.positions,
    'Missing or inconsistent host budget')
  // Call, revision, focus and result plus one handle and one view per new
  // object. Moving older objects under a layout may need further views.
  const existing=cursor.size-mem.size
  const fit=events=>require(events+existing<=remainingWires&&events+existing+1<=remainingPositions,
    'Insufficient capacity for the entire creation and next decision')
  fit(4+2*count)
  const labels=automatic(scene),created=[]
  let draft=scene
  for(let i=0;i<count;i++){
    const name=named?get(input,'text'):labels()
    const [next,id]=edit(host,draft,'node',{name})
    created.push(id)
    draft=next
  }
  const next={...draft,revision:scene.revision+1}
  const focus=created.at(-1)
  const events=[]
  const put=w=>{
    require(!cursor.has(w.id),'Duplicate transaction wire')
    cursor.set(w.id,w)
    events.push(w)
    return w.id
  }
  const id=()=>call.id+'.out.'+events.length
  const by=put(call)
  const revision=put(wire(id(),'draw.revision',atom('number',next.revision),ref('by',by)))
  const old=new Map(scene.objects.map(o=>[o.id,o]))
  for(const o of next.objects){
    const before=old.get(o.id)
    if(!before)put(handle(o))
    if(!before||before.x!==o.x||before.y!==o.y)put(view(host,id(),o,revision))
  }
  put(wire(id(),'draw.focus',ref('object',focus)))
  const response=named?'node '+get(input,'text')+'.':'Added '+count+(count===1?' node.':' nodes.')
  put(wire(id(),'draw.result',ref('by',by),ref('revision',revision),atom('status','changed'),
    str('text',response),...created.map(k=>ref('object',k))))
  fit(events.length)
  require(events.filter(w=>w.type==='draw.node').length===count&&next.objects.length===old.size+count,
    'Incorrect number of published nodes')
  verifyEdits(host,scene,next,events,revision)
  checkDeclaredEffect(contract,events,cursor,['document'])
  return {scene:next,focus,mem:cursor,events,response,receipt:{
    version,by,pointer,form:named?'name':'quantity',proof,created,revision,changedViews:
      events.filter(w=>w.type==='draw.view').map(w=>get(w,'object'))
  }}
}
