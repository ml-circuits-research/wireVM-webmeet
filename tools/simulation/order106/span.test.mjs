import assert from 'node:assert/strict'
import test from 'node:test'
import {seed} from '../../../models/common/encoder.mjs'
import {handle} from '../../../wireVMTools/common/wires.mjs'
import {project} from './span.mjs'

// Abstract SOP fixtures. Source positions and wire declaration order vary
// independently. No parser other than the archived SOP decoder is used.
const pointer=(name,...owners)=>({id:'literal.'+handle(name),atom:seed('v'+name),owners})
const nominal=seed('vsyntax.nominal')
const clause=seed('vsyntax.clause')
const typed=(sequence,marked=false,link=false)=>({
  syntax:'@a syntax.nominal head="A" @b syntax.nominal head="B" '+
         '@x syntax.clause form=declarative verb="X"'+(link?' complement=$a':''),
  pointers:[[pointer('A',0)],[pointer('B',1)]],
  sourceOrder:sequence.map((value,i)=>({
    value,first:i,last:i,wires:[value.toLowerCase()],boundary:marked&&i===1
  })),
  liveTypes:[nominal,nominal,clause]
})

test('four cells use archived source coordinates, including inverse SOP order',()=>{
  for(const [sequence,order] of [[['A','B'],'object'],[['B','A'],'value']]){
    for(const prefix of [false,true]){
      const result=project(typed(prefix?['X',...sequence]:sequence,prefix))
      assert.equal(result.order,order)
      assert.equal(result.prior,prefix?'detached':'none')
      assert.equal(result.cut,Number(prefix))
      assert.deepEqual(result.problems,[])
    }
  }
})

test('same component, shared evidence, fragment and unmarked separation stay unresolved',()=>{
  const seq=['X','A','B']
  assert.equal(project(typed(seq,true,true)).prior,'linked')
  assert.equal(project(typed(seq)).prior,'unmarked')
  const shared=typed(seq,true)
  shared.sourceOrder[1].wires.push('x')
  shared.pointers[0][0].owners.push(2)
  assert.equal(project(shared).prior,'shared')
  assert.equal(project(shared).shared,true)
  const fragment=typed(seq,true)
  fragment.syntax=fragment.syntax.replace('syntax.clause form=declarative verb','syntax.nominal head')
  fragment.liveTypes[2]=nominal
  assert.equal(project(fragment).prior,'fragment')
})

test('repeated spans crossing the other operand are ambiguous',()=>{
  const r=project(typed(['B','A','B']))
  assert.equal(r.order,'overlap')
  assert.deepEqual(r.matches[1],[[[0,0],[2,2]]])
  assert.deepEqual(r.problems,['repeatedSpan','overlap'])
  const allBefore=project(typed(['B','B','A']))
  assert.equal(allBefore.order,'value')
  assert.deepEqual(allBefore.problems,['repeatedSpan'])
})

test('a multi-piece name cannot cross a marked boundary',()=>{
  const a=typed(['X','A','B'])
  a.pointers[0]=[pointer('X A',0,2)]
  assert.deepEqual(project(a).matches[0],[[[0,1]]])
  a.sourceOrder[1].boundary=true
  const r=project(a)
  assert.equal(r.order,'unknown')
  assert.deepEqual(r.problems,['noExactSpan'])
})

test('catalog values and unsupported owners have no recoverable mention order',()=>{
  const a=typed(['A','B'])
  a.pointers[1]=[]
  assert.deepEqual(project(a).problems,['missingPointer'])
  a.pointers[1]=[pointer('B',0)]
  const r=project(a)
  assert.equal(r.order,'unknown')
  assert.deepEqual(r.problems,['partialOwnership'])
})

test('reject broken atom, owner, live type or source coordinates',()=>{
  for(const corrupt of [
    input=>input.pointers[0][0].atom++,
    input=>input.sourceOrder[1].wires=['missing'],
    input=>input.liveTypes[1]=clause,
    input=>input.sourceOrder[1].first=7
  ]){
    const input=typed(['B','A'])
    corrupt(input)
    assert.throws(()=>project(input),assert.AssertionError)
  }
})
