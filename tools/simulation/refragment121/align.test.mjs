import assert from 'node:assert/strict'
import test from 'node:test'
import {align,compile} from './align.mjs'

// Training fixtures refer only to typed coordinates, commands and receipts.
const order=(...ids)=>ids.map(id=>({value:'v.'+id,wires:[id]}))
const pieces=['a','b','c','d'].map(id=>({sourceOrder:order(id)}))
const whole={sourceOrder:pieces.flatMap(q=>q.sourceOrder)}
const unit=(...ids)=>ids.map(id=>({id}))

test('A projected group may contain multiple closed subgraphs and goals',()=>{
  const got=align(whole,pieces,[[unit('a'),unit('b')],[unit('c','d')]])
  assert.deepEqual(got,{groups:[[0,1],[2,3]],skipped:0})
})

test('A teacher goal divided between runtime parts is never split by hand',()=>{
  const assigned=[{sourceOrder:order('a','b')},{sourceOrder:order('c','d')}]
  assert.equal(align(whole,assigned,[[unit('a')],[unit('b','c','d')]]).reason,'goalDivided')
})

test('Absent, shared, reordered and differently tokenized groups stay unmatched',()=>{
  assert.equal(align(whole,pieces,[[unit('a')],[unit('b','c')]]).reason,'emptyRange')
  assert.equal(align(whole,pieces,[[unit('a','b')],[unit('b','c','d')]]).reason,'ambiguousCoordinate')
  assert.equal(align(whole,pieces,[[unit('d')],[unit('a','b','c')]]).reason,'nonMonotone')
  assert.equal(align(whole,pieces.slice(1),[[unit('a')],[unit('b')]]).reason,'differentCoordinates')
})

test('A coordination coordinate absent from the projected SOP stays explicit',()=>{
  const teachers=[{sourceOrder:order('a','b')},{sourceOrder:order('c','d')}]
  assert.deepEqual(align(whole,teachers,[[unit('a','b')],[unit('d')]]),
    {groups:[[0],[1]],skipped:1})
})

const node=id=>({id,kind:'node'})
const create={type:'tool.draw-node',args:{name:'literal.X'}}
const query=key=>({type:'tool.draw-find',args:{query:key}})
const arrow={type:'tool.draw-arrow',args:{from:'obj2',to:'obj1'}}
const original=[{scene:{objects:[node('obj1')]},calls:[create],focus:'obj1',afterDigest:'one'},
  {scene:{objects:[node('obj1'),node('obj2')]},calls:[query('literal.X'),query('literal.Y'),arrow],
   focus:'obj2',afterDigest:'two'}]
const refs=[{lookups:[],created:['obj2'],focus:'obj2'},{lookups:[['obj2'],['obj1']],created:[],focus:'obj3'}]

test('A same-transaction introduction can replace only its own subsequent lookup',()=>{
  const copy=structuredClone(original)
  const together=compile([0,1],original,refs)
  assert.deepEqual(together.calls,[create,query('literal.Y'),arrow])
  assert.deepEqual(together.lookups,[['obj1']])
  assert.deepEqual(together.omitted,[{index:1,at:0,id:'obj2'}])
  assert.deepEqual(together.created,['obj2'])
  assert.equal(together.focus,'obj3')
  assert.equal(together.end,'two')
  const alone=compile([1],original,refs)
  assert.deepEqual(alone.calls,original[1].calls)
  assert.deepEqual(alone.omitted,[])
  assert.deepEqual(original,copy)
})

test('An unproved introduction or wrong arrow owner aborts the candidate',()=>{
  const missing=structuredClone(refs)
  missing[0].created=[]
  assert.throws(()=>compile([0,1],original,missing),/introduced object/)
  const wrong=structuredClone(refs)
  wrong[1].lookups[0]=['obj9']
  assert.throws(()=>compile([0,1],original,wrong))
  const multiple=structuredClone(refs)
  multiple[1].lookups[0]=['obj2','obj1']
  assert.throws(()=>compile([0,1],original,multiple))
})
