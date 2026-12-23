// Typed synthetic structures only. No parser, visitor prompts, model, or board.
import test from 'node:test'
import assert from 'node:assert/strict'
import {wire,atom,ref,str} from '../../../wireVMTools/common/wires.mjs'
import {islands,chooseScope,provenance,restrict} from './islands.mjs'
import {maskedEncoding} from './mask.mjs'

function parts({marked=true}={}){
  const a=wire('a','syntax.clause',atom('form','imperative'),ref('complement','b'))
  const b=wire('b','syntax.nominal',str('head','01'))
  const c=wire('c','syntax.clause',atom('form','declarative'),ref('subject','d'))
  const d=wire('d','syntax.nominal',str('head','02'))
  const rows=[a,b,c,d]
  rows.sourceOrder=rows.map((w,i)=>({wires:[w.id],first:i,last:i,value:String(i)}))
  rows.sourceOrder[2].boundary=marked
  return [rows]
}
const inputs=[
  wire('v1','vm.value',ref('source','u0.b')),
  wire('v2','vm.value',ref('source','u0.c')),
  wire('v3','vm.value',ref('source','pair')),
  wire('pair','vm.evidence',ref('source','u0.b'),ref('source','u0.d')),
  wire('v4','vm.value',ref('source','other')),
  wire('v5','vm.value',ref('source','local')),
  wire('local','vm.evidence',ref('source','u0.c'),ref('source','u0.d'))
]

test('unshared local values can be excluded, shared and unattached values cannot',()=>{
  const graph=islands(parts())
  const owners=provenance(graph,inputs)
  assert.deepEqual([...owners],[['v1',0],['v2',1],['v3',null],['v4',null],['v5',1]])
  const left=chooseScope([[0,1],[1,0]],graph,'marked')
  const right=chooseScope([[1,0],[0,1]],graph,'marked')
  assert.deepEqual(restrict(owners,left),['v2','v5'])
  assert.deepEqual(restrict(owners,right),['v1'])
  assert.deepEqual(restrict(provenance(graph,inputs.slice(1)),left),[])
})

test('two positive scores, no positive or tied scores retain every candidate',()=>{
  const graph=islands(parts()),owners=provenance(graph,inputs)
  for(const scores of [[[0,1],[0,1]],[[1,0],[1,0]],[[1,1],[0,1]]])
    assert.deepEqual(restrict(owners,chooseScope(scores,graph,'all')),[])
})

test('scope variants differ only on the structural boundary constraint',()=>{
  const graph=islands(parts({marked:false})),scores=[[0,1],[1,0]]
  assert.deepEqual(chooseScope(scores,graph,'marked').remove,[])
  assert.deepEqual(chooseScope(scores,graph,'all').remove,[1])
})

test('slot string contents and order do not identify the goal',()=>{
  const [rows]=parts()
  const before=islands([rows]).groups.map(g=>g.features)
  for(const row of rows)for(const slot of row.slots)if(slot[1]==='str')slot[2]='99'
  for(const part of rows.sourceOrder)part.value='98'
  assert.deepEqual(islands([rows]).groups.map(g=>g.features),before)
  rows.sourceOrder=[2,3,0,1].map((i,k)=>({...rows.sourceOrder[i],first:k,last:k,boundary:k===2}))
  assert.deepEqual(islands([rows]).groups.map(g=>g.features),before.reverse())
})

test('crossing, open, elliptical, contracted and shared structures cannot be cut',()=>{
  const [a]=parts()
  a.sourceOrder[1].wires.push('d')
  assert.equal(islands([a]).reason,'sharedCoordinate')
  const [b]=parts()
  b[2].slots.push(ref('ellipsis','a'))
  assert.equal(islands([b]).reason,'fewDetached')
  const [c]=parts()
  c[0].slots.push(ref('subject','x'))
  assert.equal(islands([c]).reason,'openWire')
  const [d]=parts()
  d.sourceOrder[1].wires=['d']
  d.sourceOrder[3].wires=['b']
  assert.equal(islands([d]).reason,'crossing')
  const [e]=parts()
  e[0].slots[0][2]='fragment'
  assert.equal(islands([e]).reason,'fewDetached')
  assert.equal(islands([...parts(),...parts()]).reason,'multipleReadings')
})

function example(){
  const cfg={public:[{}],classes:[null,'vm.value','state','history'],domain:[[[false,true,true,true]]]}
  const enc={worldCount:1,handles:['public','current','old','u0.b','v1','v2',null],
    types:[2,1,3,2,1,1,0],features:[1,2,3,4,5,6],context:{condition:'input4',world:1,history:1},
    add(events){
      for(const [key,c] of [...events,[null,0]]){
        enc.types.push(c)
        enc.handles.push(key)
        enc.features.push(99)
      }
    }}
  return {cfg,enc}
}

test('current literal argument mask leaves the model graph and subsequent results intact',()=>{
  const {cfg,enc}=example()
  const {view,excluded}=maskedEncoding(enc,cfg,['v2'])
  assert.deepEqual(excluded,[5])
  assert.strictEqual(view.features,enc.features)
  assert.strictEqual(view.handles,enc.handles)
  assert.strictEqual(view.context,enc.context)
  assert.equal(view.worldCount,enc.worldCount)
  assert.deepEqual(enc.types,[2,1,3,2,1,1,0])
  assert.deepEqual(view.types,[2,1,3,2,1,0,0])
  view.add([['e1',1],['e2',2]])
  view.add([['e3',3]])
  assert.deepEqual(view.types,[2,1,3,2,1,0,0,1,2,0,3,0])
  assert.deepEqual(enc.types,[2,1,3,2,1,1,0,1,2,0,3,0])
  assert.strictEqual(maskedEncoding(enc,cfg,[]).view,enc)
})

test('world addresses, graph wires, unavailable values and active mask sentinels fail closed',()=>{
  const {cfg,enc}=example()
  for(const id of ['public','current','old','u0.b','missing'])
    assert.throws(()=>maskedEncoding(enc,cfg,[id]))
  cfg.domain[0][0][0]=true
  assert.throws(()=>maskedEncoding(enc,cfg,['v2']))
})
