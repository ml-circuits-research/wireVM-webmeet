import assert from 'node:assert/strict'
import {test} from 'node:test'
import {atom,ref,wire,str,perception,handle,all,get} from '../../../wireVMTools/common/wires.mjs'
import {initial,edit} from '../../../wireVMTools/diagram/scene.mjs'
import {argumentWidth,wireTarget} from '../../../wireVMTools/common/policy-contract.mjs'
import {encodeCircuit} from '../../../models/common/encoder.mjs'
import {quantityMenu,quantityInputs,operation} from './cardinals.mjs'
import {fixtures} from './sources.mjs'
import {createNodes} from './create.mjs'

const {host,menu,baseline,contract,index,catalog}=await fixtures()
const literal=text=>'literal.'+handle(text)
const call=(pointer,op=operation)=>wire('t1',op,ref('name',pointer))
function inputs(...values){
  const nouns=values.map((value,i)=>wire('n'+i,'syntax.nominal',str('head',value)))
  const predicate=wire('c','syntax.clause',atom('form','fragment'),...nouns.map(n=>ref('complement',n.id)))
  return perception(host,[[predicate,...nouns]],0)
}
function prepare(rows,scene=initial([])){
  const options=quantityInputs(rows,contract,index)
  const current=[...rows,...options.added]
  const mem=new Map(current.map(w=>[w.id,w]))
  return {options,contract,scene,mem,current,host,remainingPositions:host.positions-current.length,
    remainingWires:host.workingWires-mem.size}
}

test('the added class keeps the complete old domain, width, constants and all literal addresses',()=>{
  assert.equal(menu.ops,baseline.ops)
  assert.equal(menu.constants,baseline.constants)
  assert.equal(menu.slots,baseline.slots)
  assert.equal(argumentWidth(menu),argumentWidth(baseline))
  assert.equal(menu.classes.at(-1),'vm.num')
  assert.throws(()=>quantityMenu(menu,'other'))
  const op=menu.ops.indexOf(operation)
  for(const [i,cells] of menu.domain.entries())for(const [j,bits] of cells.entries()){
    assert.deepEqual(bits.slice(0,-1),baseline.domain[i][j])
    assert.equal(bits.at(-1),i===op&&j===0)
  }
  const rows=inputs('5')
  const {current,options}=prepare(rows)
  const config={...menu,public:catalog}
  const encoded=encodeCircuit(config,[],current)
  const old=encodeCircuit({...config,classes:menu.classes.slice(0,-1)},[],rows)
  const name=literal('5'),cardinal=options.added[0].id
  assert.equal(old.handles.indexOf(name),encoded.handles.indexOf(name))
  const target=pointer=>wireTarget(config,encoded,{type:operation,args:{name:pointer}})
  assert.deepEqual(target(name).slice(1,3),[op,encoded.handles.indexOf(name)])
  assert.deepEqual(target(cardinal).slice(1,3),[op,encoded.handles.indexOf(cardinal)])
  assert.notEqual(target(name)[2],target(cardinal)[2])
  assert.throws(()=>wireTarget(baseline,encoded,{type:operation,args:{name:cardinal}}))
  assert.throws(()=>wireTarget(config,encoded,{type:'tool.draw-find',args:{query:cardinal}}))
})

test('the very same source can name a node 5, add five nodes, or remain untouched',()=>{
  const tx=prepare(inputs('5'))
  const one=createNodes(tx,call(literal('5')))
  assert.deepEqual(one.scene.objects.map(o=>o.label),['5'])
  assert.equal(one.receipt.form,'name')
  const five=createNodes(tx,call(tx.options.proofs[0].id))
  assert.deepEqual(five.scene.objects.map(o=>o.label),['Node','Node 2','Node 3','Node 4','Node 5'])
  assert.equal(five.scene.revision,1)
  assert.equal(five.receipt.form,'quantity')
  assert.equal(five.receipt.proof.source,'digit')
  assert.equal(five.receipt.proof.nominal,'u0.n0')
  assert.equal(five.focus,'obj5')
  assert.equal(five.events.filter(w=>w.type.startsWith('tool.')).length,1)
  assert.equal(five.events.filter(w=>w.type==='draw.revision').length,1)
  assert.equal(five.events.filter(w=>w.type==='draw.view').length,5)
  assert.deepEqual(all(five.events.at(-1),'object'),five.receipt.created)
  assert.deepEqual(tx.scene,initial([]))
  assert.equal(tx.mem.has('obj5'),false)
  assert.equal(five.mem.get('obj5').type,'draw.node')
})

test('all matching cardinals stay selectable and labels containing numbers stay literal',()=>{
  const tx=prepare(inputs('Six','3','Line 8','Six'))
  assert.deepEqual(tx.options.proofs.map(p=>[p.source,p.quantity,p.nominal]),
    [['word',6,'u0.n0'],['digit',3,'u0.n1'],['word',6,'u0.n3']])
  assert.equal(createNodes(tx,call(literal('Line 8'))).scene.objects[0].label,'Line 8')
  assert.equal(createNodes(tx,call(literal('Six'))).scene.objects[0].label,'Six')
  for(const proof of tx.options.proofs){
    const r=createNodes(tx,call(proof.id))
    assert.equal(r.scene.objects.length,proof.quantity)
    assert.equal(r.receipt.proof,proof)
  }
})

test('typed current vm.num is used directly, fractions, ordinals and stale pointers are rejected',()=>{
  const rows=inputs('3')
  const supplied=wire('trusted','vm.num',atom('value',3),ref('of','u0.n0'))
  const tx=prepare([...rows,supplied])
  assert.equal(tx.options.added.length,0)
  assert.equal(tx.options.proofs[0].source,'supplied')
  assert.equal(createNodes(tx,call('trusted')).scene.objects.length,3)
  for(const invalid of [wire('bad','vm.num',atom('value',1),ref('of','previous')),
    wire('bad','vm.num',atom('value',1),ref('of','u0.n0'),atom('form','ordinal')),
    wire('bad','vm.num',atom('value',0),ref('of','u0.n0')),
    wire('bad','vm.num',atom('value',1.5),ref('of','u0.n0')),
    wire('bad','vm.num',atom('value',1),ref('by','t0'))])assert.throws(()=>prepare([...rows,invalid]))
  const stale={...tx,mem:new Map(tx.mem)}
  stale.mem.set('user',structuredClone(tx.mem.get('user')))
  assert.throws(()=>createNodes(stale,call('trusted')),/stale/)
  const spoofed={...tx,mem:new Map(tx.mem)}
  spoofed.mem.set('trusted',structuredClone(supplied))
  assert.throws(()=>createNodes(spoofed,call('trusted')),/stale/)
  assert.throws(()=>createNodes(tx,call('unknown')))
  assert.throws(()=>createNodes(tx,call('trusted','tool.draw-shape')))
})

test('unsupported cardinal interpretations never select a default quantity',()=>{
  const tx=prepare(inputs('0','-2','0.5','2e2','third','couple','a dozen','first','0x3','04'))
  assert.deepEqual(tx.options.proofs,[])
  assert.equal(createNodes(tx,call(literal('04'))).scene.objects[0].label,'04')
  assert.throws(()=>createNodes(tx,wire('t1',operation)))
  assert.throws(()=>createNodes(tx,wire('t1',operation,ref('quantity',literal('0.5')))))
})

test('the effect matches repeated shape primitives on a nonempty board, including current layout and collisions',()=>{
  let scene=initial([['NODE','green'],['Node 3','red'],['C','grey']])
  ;[scene]=edit(host,scene,'layout',{axis:'ring',members:scene.layout.order})
  const tx=prepare(inputs('3'),scene)
  const result=createNodes(tx,call(tx.options.proofs[0].id))
  let expected=scene
  for(let i=0;i<3;i++)[expected]=edit(host,expected,'shape',{shape:'node'})
  assert.deepEqual(result.scene,{...expected,revision:scene.revision+1})
  assert.deepEqual(result.scene.objects.slice(-3).map(o=>o.label),['Node 2','Node 4','Node 5'])
  assert(result.receipt.changedViews.length>3)
  assert.throws(()=>createNodes({...tx,remainingPositions:11},call(tx.options.proofs[0].id)),/capacity/)
  assert.equal(scene.objects.length,3)
})

test('a capacity failure cannot truncate the number or leave partial results',()=>{
  const tx=prepare(inputs('5','1000000000'))
  const earlier=structuredClone(tx.scene),keys=[...tx.mem.keys()]
  const request=call(tx.options.proofs[0].id)
  assert.throws(()=>createNodes({...tx,remainingPositions:14},request),/capacity/)
  assert.throws(()=>createNodes({...tx,remainingWires:13},request),/capacity/)
  assert.throws(()=>createNodes(tx,call(tx.options.proofs[1].id)),/capacity/)
  assert.deepEqual(tx.scene,earlier)
  assert.deepEqual([...tx.mem.keys()],keys)
  const result=createNodes({...tx,remainingWires:14,remainingPositions:15},request)
  assert.equal(result.events.length,14)
  assert.equal(get(result.events.at(-1),'status'),'changed')
})
