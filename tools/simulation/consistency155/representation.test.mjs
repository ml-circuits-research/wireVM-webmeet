// Structural witness only. No model, grade, reader or resolver is loaded.
import test from 'node:test'
import assert from 'node:assert/strict'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {space} from '../../../models/common/space.mjs'
import {wire,atom,ref,str} from '../../../wireVMTools/common/wires.mjs'
import {rejection} from '../../../wireVMTools/common/receipts.mjs'
import {visible,context} from '../edges143/features.mjs'
import {observed as positions} from '../position133/runtime.mjs'

const config={bins:16384,public:[],classes:['','draw.node','vm.value'],positions:64}
const words=['A','B','C']
const name=(id,text)=>wire(id,'draw.node',str('id',id),str('label',text))
const board=[wire('rev','draw.revision',atom('number',1)),name('obj1','A'),name('obj2','B')]
const values=words.map(v=>wire(v,'vm.value',str('text',v)))
const transform=space(config)

function inspect(events){
  const enc=encodeCircuit(config,board,values)
  const labels=new Map(words.map((w,i)=>[enc.handles.indexOf(w),i]))
  enc.order133={spans:[...labels].map(([id,i])=>[id,[[i,i+1]]]),tokens:[1,2,3],flags:[8,0,16],length:3}
  enc.add(events)
  const rows=enc.features.map(transform)
  const {initial,blocks}=visible(rows,enc,0)
  const state=context(labels,initial)
  assert.equal(blocks.length,1)
  state.advance(blocks[0])
  return {linked:rows.map(w=>w.linked),args:blocks[0][0][2],handles:enc.handles,
    relation:state.snapshot(),location:positions(rows,enc,0)}
}

function lookup(status,ids){
  return inspect([wire('t1','tool.draw-find',ref('query','C')),
    wire('d1','draw.outcome',ref('by','t1'),ref('revision','rev'),atom('status',status),
         ...ids.map(id=>ref('object',id)))])
}

test('unresolved lookup preserves its query and status in the base circuit',()=>{
  const missing=lookup('missing',[]),ambiguous=lookup('ambiguous',['obj1','obj2'])
  const found=lookup('found',['obj1'])
  assert.equal(missing.args[0][0],missing.handles.indexOf('C'))
  assert.notDeepEqual(missing.linked,ambiguous.linked)
  assert.notDeepEqual(missing.linked,found.linked)
  // Only the additional projections coincide. These are not the full policy.
  assert.deepEqual(missing.location,ambiguous.location)
  assert.deepEqual(missing.location,found.location)
  assert.deepEqual(missing.relation,ambiguous.relation)
  assert.notDeepEqual(missing.relation,found.relation)
  assert.equal(missing.relation.history[2][3],0)
  assert.equal(found.relation.history[2][3],1)
})

test('a rejection preserves argument strings but no typed argument links',()=>{
  function refused(id){
    return inspect([rejection(1,{type:'tool.draw-arrow',args:{from:id,to:id}},
                                  'Two different nodes required')])
  }
  const a=refused('obj1'),b=refused('obj2')
  assert.deepEqual(a.args,[])
  assert.deepEqual(b.args,[])
  assert.notDeepEqual(a.linked,b.linked)
  assert.deepEqual(a.relation,b.relation)
  assert.deepEqual(a.location,b.location)
})

test('a new object has both a physical handle and a source alias on exact equality',()=>{
  const r=inspect([wire('t1','tool.draw-node',ref('name','C')),
                   wire('d1','draw.revision',atom('number',2),ref('by','t1')),
                   name('obj3','C'),
                   wire('d2','draw.view',ref('object','obj3'),ref('revision','d1'),str('label','C')),
                   wire('d3','draw.result',ref('by','t1'),ref('revision','d1'),atom('status','changed'),
                        str('text','node C.'),ref('object','obj3'))])
  assert.equal(r.args[0][0],r.handles.indexOf('C'))
  assert.deepEqual(r.relation.aliases.at(-1),[r.handles.indexOf('obj3'),2])
  assert.equal(r.relation.history[2][2],1)
})
