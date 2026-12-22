import test from 'node:test'
import assert from 'node:assert/strict'
import {syntaxCircuits} from '../../models/common/circuits.mjs'
import {installCircuits} from '../../models/common/circuit-policy.mjs'
import {wire,ref,str,atom,get} from '../../wireVMTools/common/wires.mjs'

const clause=(id,v,rest=[],form='imperative')=>wire(id,'syntax.clause',atom('form',form),...(v?[str('verb',v)]:[]),...rest)
const nominal=(id,v)=>wire(id,'syntax.nominal',str('head',v))
const join=(a,b)=>wire('j','syntax.coordination',ref('conjunct',a),ref('conjunct',b))
const rows=(ws,ids)=>{
  ws.sourceOrder=ids.map((v,i)=>({first:i,last:i,wires:[v],value:'token'+i}))
  return ws
}
const independent=()=>rows([clause('a','v1',[ref('complement','x')]),nominal('x','X'),
  join('a','b'),clause('b','v2',[ref('complement','y')]),nominal('y','Y')],['a','x','j','b','y'])
test('A circuit includes the dependents, ordered tokens and original coordination evidence',()=>{
  const graph=independent(),copy=structuredClone(graph)
  const {parts,original}=syntaxCircuits([graph])
  assert.deepEqual(parts.map(([unit])=>unit.map(w=>w.id)),[['a','x'],['b','y']])
  assert.deepEqual(parts[1][0].sourceOrder.map(t=>[t.value,t.first,t.last]),[['token3',0,0],['token4',1,1]])
  assert.deepEqual(original[0].joins.map(t=>[t.wire.id,t.units]),[['j',[0,1]]])
  assert.deepEqual(graph,copy)
})
test('A shared nominal, nominal coordination, subordinate clause or crossing span keeps the original circuit',()=>{
  for(const group of [
    rows([clause('a','v',[ref('complement','j')]),nominal('b','B'),nominal('c','C'),join('b','c')],['a','b','j','c']),
    rows([clause('a','v',[ref('complement','b')]),clause('b','v2')],['a','b']),
    rows([clause('a','v',[ref('complement','x')]),clause('b','v2',[ref('complement','x')]),nominal('x','X')],['a','b','x']),
    rows([clause('a','v',[ref('complement','x')]),clause('b','v2'),nominal('x','X')],['a','b','x']),
    rows([clause('a','v'),clause('b','v',[],'nonfinite')],['a','b'])
  ])assert.equal(syntaxCircuits([group]).parts[0][0],group)
})
test('Only explicit ellipsis shares a verb and its negation',()=>{
  const graph=rows([clause('a','v',[str('negation','n')]),clause('b',null,[ref('ellipsis','a'),
    ref('complement','x')],'fragment'),nominal('x','X')],['a','a','x'])
  graph.sourceOrder[0].value='n'
  graph.sourceOrder[1].value='v'
  const {parts,original}=syntaxCircuits([graph])
  assert.equal(parts.length,2)
  assert.equal(get(parts[1][0][0],'verb'),'v')
  assert.equal(get(parts[1][0][0],'negation'),'n')
  assert.deepEqual(parts[1][0].sourceOrder.map(t=>t.wires),[['b'],['b'],['x']])
  assert.deepEqual(original[0].joins,[{ellipsis:'b',head:'a',units:[0,1]}])
})
const before={index:0,scene:{revision:1},focus:'obj2',back:[],forward:[]}
function step(state,failed){
  const id=state.index+2
  const session={...state,index:id,scene:{revision:id}}
  return {decisions:2,calls:[{type:'tool.draw-set',args:{target:'obj2'}}],
    observations:[wire('t1','tool.draw-set'),wire('d1','draw.result',ref('by','t1'),str('text','d1'))],
    receipts:[{position:1,type:'tool.draw-set',rows:['t1','d1']}],session,
    ...(failed?{error:'Failed'}:{changed:true,response:'answer'+id,presentation:{text:'answer'+id,sources:['source']}})}
}
test('Every circuit invokes the same policy, carries committed state and keeps local references',async()=>{
  const seen=[]
  const model={run(runtime,s,group){seen.push([s.index,group[0][0].id]);return step(s,false)}}
  installCircuits(model)
  const r=await model.run({},before,[independent()])
  assert.deepEqual(seen,[[0,'a'],[2,'b']])
  assert.equal(r.session.index,4)
  assert.deepEqual(r.session.back,[[before.scene,before.focus]])
  assert.equal(r.decisions,4)
  assert.equal(r.presentation.text,'answer2\nanswer4')
  assert.deepEqual(r.receipts[1].rows,['t2','d2'])
  assert.equal(get(r.observations[3],'by'),'t2')
  assert.equal(get(r.observations[3],'text'),'d1')
  assert.equal(get(r.circuits[1].observations[1],'by'),'t1')
  assert.throws(()=>installCircuits(model))
})
test('A rejected part cannot supply its draft to another circuit and does not count as success',async()=>{
  const seen=[]
  const model={run(runtime,s){seen.push(s.index);return step(s,seen.length===1)}}
  installCircuits(model)
  const r=await model.run({},before,[independent()])
  assert.deepEqual(seen,[0,0])
  assert.equal(r.session.index,2)
  assert.equal(r.circuits[0].error,'Failed')
  assert.equal(r.partial,true)
  assert.equal(r.presentation.text,'Failed\nanswer2')
  const refusal={run:(rt,s)=>step(s,true)}
  installCircuits(refusal)
  const failed=await refusal.run({},before,[independent()])
  assert.equal(failed.session,before)
  assert(failed.error)
})
