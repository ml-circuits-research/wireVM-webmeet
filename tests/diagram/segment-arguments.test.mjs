// Structural and executor checks only. Program pointers are supplied here.
// End-to-end accuracy is measured by freely decoded panels.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start} from '../../wireVMTools/diagram/scene.mjs'
import {wire,str,ref,get,all,atom} from '../../wireVMTools/common/wires.mjs'
import {sourceSegments} from '../../wireVMTools/common/source-segments.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
Object.assign(runtime.host,{nominalSpans:true,sourceOrder:true,partialResults:true,segmentValues:true})
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())
function reading(){
  const rows=[
    wire('v','syntax.clause',atom('form','imperative'),str('verb','paint'),ref('complement','n'),ref('complement','p')),
    wire('n','syntax.nominal',str('dependent','Market'),str('head','Square')),
    wire('p','syntax.nominal',str('head','red')),
    wire('c','syntax.coordination',str('conjunction','and'),ref('conjunct','v'),ref('conjunct','w')),
    wire('w','syntax.clause',atom('form','imperative'),str('verb','paint'),ref('complement','q'),ref('complement','g')),
    wire('q','syntax.nominal',str('dependent','Market'),str('head','Square')),
    wire('g','syntax.nominal',str('head','green'))
  ]
  rows.sourceOrder=rows.flatMap(w=>w.slots.filter(([,k])=>k==='str').map(([,k,value])=>({value,wires:[w.id]})))
    .map((p,i)=>({...p,first:i,last:i}))
  return [rows]
}
const base=()=>start(initial([['Market Square','blue'],['Arcade','orange']]))
test('repeated nominals retain distinct positions and clauses stop at coordination',()=>{
  const segments=[...sourceSegments(reading()).values()]
  assert.deepEqual(segments.map(s=>s.surface),['Market Square','Market Square','paint Market Square red','paint Market Square green'])
  assert.equal(new Set(segments.map(s=>s.id)).size,4)
  assert.deepEqual(segments.map(s=>[s.first,s.last]),[[1,2],[6,7],[0,3],[5,8]])
  assert.deepEqual(segments[2].wires,['u0.v','u0.n','u0.p'])
})
test('SOP nominal extensions include attached prepositional groups and stop at a boundary',()=>{
  const nouns=[wire('a','syntax.nominal',str('dependent','the'),str('head','circle')),
    wire('r','syntax.relation',str('marker','near'),ref('from','a'),ref('to','b')),
    wire('b','syntax.nominal',str('head','Dock'))]
  nouns.sourceOrder=['the','circle','near','Dock'].map((value,i)=>({value,first:i,last:i,wires:[['a','a','r','b'][i]]}))
  assert.deepEqual([...sourceSegments([nouns]).values()].map(s=>s.surface),['the circle','the circle near Dock'])
  nouns.sourceOrder[2].boundary=true
  assert.deepEqual([...sourceSegments([nouns]).values()].map(s=>s.surface),['the circle'])
})
test('every selectable segment points back to the exact SOP attachments',()=>{
  const tx=request(active,base(),reading())
  const wires=new Map(tx.inputWires.map(w=>[w.id,w]))
  for(const s of sourceSegments(reading()).values()){
    const w=wires.get(s.id)
    assert.equal(w.type,'vm.value')
    assert.equal(get(w,'text'),s.surface)
    const trace=wires.get(get(w,'source'))
    assert.equal(trace.type,'vm.evidence')
    assert.deepEqual(all(trace,'source'),s.wires)
    assert.equal(get(trace,'turn'),'user')
  }
})
test('the same typed operation resolves only the segment actually selected by the policy',async()=>{
  for(const seg of [...sourceSegments(reading()).values()].filter(s=>s.kind==='clause')){
    const action={type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:seg.id}}
    let i=0
    const state=base()
    const r=await request(active,state,reading()).predict({begin:()=>()=>i++?null:action})
    assert.equal(r.error,undefined)
    assert.deepEqual(r.calls,[action])
    assert.equal(r.session.scene.objects[0].colour,seg.last===3?'red':'green')
    assert.deepEqual(r.session.scene.objects[1],state.scene.objects[1])
    assert.equal(r.receipts[0].resolution.selected.id,seg.id)
    assert.equal(r.receipts[0].resolution.decision,'rule')
  }
})
test('an ordinary literal remains an ordinary literal and an unselected segment has no effect',async()=>{
  const action={type:'tool.draw-set',args:{target:'obj1',property:'p.colour',value:'literal.green'}}
  let i=0
  const r=await request(active,base(),reading()).predict({begin:()=>()=>i++?null:action})
  assert.equal(r.session.scene.objects[0].colour,'green')
  assert.equal(r.receipts[0].resolution,undefined)
  const baseline={...active,host:{...active.host,segmentValues:false}}
  const tx=request(baseline,base(),reading())
  assert(!tx.inputWires.some(w=>w.id.startsWith('segment.')))
})

test('a malformed SOP fixture without clause form is rejected before any operation',()=>{
  const [rows]=reading()
  for(const w of rows)w.slots=w.slots.filter(([key])=>key!=='form')
  assert.throws(()=>request(active,base(),[rows]),/Missing field form/)
})
