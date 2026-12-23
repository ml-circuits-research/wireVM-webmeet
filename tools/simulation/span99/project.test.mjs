import assert from 'node:assert/strict'
import {test} from 'node:test'
import {wire,atom,str,ref,all} from '../../../wireVMTools/common/wires.mjs'
import {admissibleCuts,cutMask,projectCuts} from './project.mjs'
import {inspect} from './audit.mjs'

const noun=(id,...values)=>wire(id,'syntax.nominal',
  ...values.slice(0,-1).map(s=>str('dependent',s)),str('head',values.at(-1)))
const clause=(id,...objects)=>wire(id,'syntax.clause',atom('form','imperative'),
  str('verb',id),...objects.map(k=>ref('complement',k)))
const join=(id,...children)=>wire(id,'syntax.coordination',str('conjunction',id),
  ...children.map(k=>ref('conjunct',k)))
const link=(id,a,b,...slots)=>wire(id,'syntax.relation',ref('from',a),ref('to',b),str('marker',id),...slots)
function graph(rows,source){
  let cursor=0
  rows.sourceOrder=source.map(item=>{
    const e=typeof item==='string'?{value:item,wires:[item]}:item
    const first=cursor
    cursor+=e.width??1
    return {...e,first,last:cursor-1}
  })
  return rows
}
const ids=result=>result.parts.map(part=>part.flatMap(r=>r.map(w=>w.id)))
const clauses=connector=>graph([clause('c','a'),noun('a','a'),connector,clause('d','b'),noun('b','b')],
  ['c','a',connector.id,'d','b'])

test('only the supplied entries split a reading and no input is mutated',()=>{
  const rows=clauses(join('j','c','d'))
  const before=structuredClone(rows)
  assert.equal(projectCuts(rows,[]).parts[0][0],rows)
  for(const mode of ['tight','shared'])for(const cut of [2,3]){
    const result=inspect([rows],[cut],mode)
    assert.deepEqual(ids(result),[['c','a'],['d','b']])
    assert.deepEqual(result.original[0].joins[0].offsets,[2])
    assert.deepEqual(result.spans[cut===2?1:0].joins,[2])
  }
  assert.deepEqual(rows,before)
})
test('cross-clause relation remains available as a complete connector',()=>{
  const rows=clauses(link('r','c','d'))
  const result=inspect([rows],[2],'tight')
  assert.deepEqual(ids(result),[['c','a'],['d','b']])
  assert.equal(result.original[0].joins[0].wire,rows[2])
})
test('a common governor can bind two separate coordinated nominals without a dangling join',()=>{
  const rows=graph([clause('c','j'),noun('a','a'),join('j','a','b'),noun('b','b')],['c','a','j','b'])
  assert.equal(inspect([rows],[2],'tight').accepted,false)
  const result=inspect([rows],[2],'shared')
  assert.deepEqual(ids(result),[['c','a'],['c','b']])
  assert.deepEqual(result.parts.map(part=>all(part[0][0],'complement')),[['a'],['b']])
  assert.deepEqual(result.spans[1].support,[0])
  assert.equal(result.parts[1][0].sourceOrder[1].boundary,true)
  assert.equal(result.original[0].joins[0].changes.length,2)
})
test('sharing an explicit ellipsis keeps its actual head and no foreign object',()=>{
  const fragment=wire('f','syntax.clause',atom('form','fragment'),ref('ellipsis','c'),ref('complement','b'))
  const rows=graph([clause('c','a'),noun('a','a'),join('j','c','f'),fragment,noun('b','b')],['c','a','j','b'])
  const result=inspect([rows],[2],'shared')
  assert.deepEqual(ids(result),[['c','a'],['c','f','b']])
  assert.deepEqual(all(result.parts[1][0][1],'ellipsis'),['c'])
  assert.deepEqual(result.original[0].details[1].detached,[{owner:'c',slot:ref('complement','a')}])
  assert.equal(inspect([rows],[2],'tight').accepted,false)
})
test('ambiguous support is carried only with both original endpoints',()=>{
  const rows=graph([clause('c','a'),noun('a','a'),link('r','a','b',atom('attachment','ambiguous')),
    clause('d','b'),noun('b','b')],['c','a','r','d','b'])
  const result=inspect([rows],[3],'shared')
  assert.deepEqual(result.spans[0].support,[4])
  assert.deepEqual(result.spans[1].support,[1,2])
  assert.deepEqual(ids(result),[['c','a','r','b'],['a','r','d','b']])
  assert.equal(inspect([rows],[3],'tight').accepted,false)
})
test('multiple complements retain the local link and record each removed sibling',()=>{
  const rows=graph([clause('c','a','b'),noun('a','a'),clause('d','b'),noun('b','b')],['c','a','d','b'])
  const result=inspect([rows],[2],'tight')
  assert.deepEqual(ids(result),[['c','a'],['d','b']])
  assert.deepEqual(result.original[0].details[0].detached,[{owner:'c',slot:ref('complement','b')}])
})
test('a whole literal keeps every owner and its exact width',()=>{
  const rows=graph([clause('c','a','b'),noun('a','north'),noun('b','bay station'),clause('d','f'),noun('f','f')],
    ['c',{value:'north bay station',width:3,literal:'quote',wires:['a','b']},'d','f'])
  const result=inspect([rows],[2],'tight')
  assert.deepEqual(ids(result),[['c','a','b'],['d','f']])
  assert.deepEqual(result.parts[0][0].sourceOrder[1],rows.sourceOrder[1])
  assert.equal(result.parts[1][0].sourceOrder[0].first,0)
  assert.equal(cutMask(rows).length,4)
})
test('nominal interiors are masked independently of spelling and token lengths',()=>{
  const rows=graph([clause('c','a'),noun('a','north','point'),clause('d','b'),noun('b','b')],
    ['c',{wires:['a'],value:'north'},{wires:['a'],value:'point'},'d','b'])
  for(const mode of ['tight','shared']){
    assert.deepEqual(admissibleCuts(rows,{mode}),[1,3,4])
    assert.equal(inspect([rows],[2],mode).accepted,false)
  }
})
test('one invalid or invisible unit retains the entire message, never a partial proposal',()=>{
  const rows=clauses(join('j','c','d'))
  for(const cuts of [[2,3],[2,2],[3,2],[0],[5],[2.5],[-1]]){
    assert.equal(inspect([rows],cuts,'shared').accepted,false)
  }
  const bad=graph([clause('c','missing'),clause('d')],['c','d'])
  assert.deepEqual(admissibleCuts(bad),[])
  assert.equal(inspect([bad],[1],'shared').accepted,false)
})
test('support cannot cross two cuts and a copied-only component cannot survive',()=>{
  const rows=graph([clause('c','a'),noun('a','a'),clause('d','b'),noun('b','b'),
    wire('f','syntax.clause',atom('form','fragment'),ref('ellipsis','c'),ref('complement','h')),
    noun('h','h')],['c','a','d','b','h'])
  assert.equal(inspect([rows],[2,4],'shared').accepted,false)
  const copy=graph([clause('c','a'),noun('a','a')],['c','a'])
  assert.equal(inspect([copy],[1],'shared').accepted,false)
})
test('sentence-local IDs are never conflated and cuts use concatenated entry offsets',()=>{
  const one=graph([clause('c','a'),noun('a','a')],['c','a'])
  const two=clauses(join('j','c','d'))
  const input=[one,two]
  const result=inspect(input,[2,5],'tight')
  assert.deepEqual(ids(result),[['c','a'],['c','a'],['d','b']])
  assert.deepEqual(result.original[1].positions,[1,2])
  assert.deepEqual(result.original[1].joins[0].units,[0,1])
  assert.deepEqual(result.original[1].joins[0].offsets,[4])
  assert.equal(inspect(input,[5],'tight').parts[0].length,2)
  assert.equal(inspect(input,[],'tight').parts[0],input)
})
