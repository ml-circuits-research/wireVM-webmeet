// Typed fixtures use only labels from the paths100 training plans.
import assert from 'node:assert/strict'
import test from 'node:test'
import {atom,get,handle as key,perception,ref,str,wire} from '../../../wireVMTools/common/wires.mjs'
import {handle} from '../../../wireVMTools/common/state.mjs'
import {edit,initial} from '../../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {allowedPointer} from '../../../wireVMTools/common/policy-contract.mjs'
import {assets} from './source.mjs'
import {introduce,operation,relation,relationInputs} from './relation.mjs'

const {host,menu}=await assets()
const value=s=>'literal.'+key(s)
const fresh=s=>'new.'+value(s)
const arrow=(from,to,id='t1')=>wire(id,operation,ref('from',from),ref('to',to))
function fixture(labels=[],names=['Tablet','Barge']){
  const scene=initial(labels.map(s=>[s,'grey']))
  const words=names.map((s,i)=>wire('n'+i,'syntax.nominal',str('head',s)))
  words.sourceOrder=names.map((value,i)=>({first:i,last:i,value,wires:[words[i].id],boundary:i>0}))
  const inputs=perception(host,[words],0)
  const options=relationInputs(inputs,requestScope([words]))
  const mem=new Map([...host.public,...inputs,...options.added,...scene.objects.map(handle)].map(w=>[w.id,w]))
  return {mem,options,host,scene,focus:'',remainingWires:host.workingWires-mem.size,remainingPositions:host.positions}
}
function rejected(context,call,test){
  const scene=structuredClone(context.scene)
  const before=[...context.mem]
  assert.throws(()=>relation(context,call),err=>{
    assert(err.resolution)
    assert.deepEqual(err.resolution.created,[])
    return test(err)
  })
  assert.deepEqual(context.scene,scene)
  assert.deepEqual([...context.mem],before)
}

test('only two endpoint masks widen and neither accepts public constants',()=>{
  assert.deepEqual(menu.ops,host.ops)
  assert.deepEqual(menu.slots,host.slots)
  const i=menu.ops.indexOf(operation),j=menu.classes.indexOf(introduce)
  for(const [op,slots] of menu.domain.entries())for(const [k,row] of slots.entries()){
    assert.equal(row[j],op===i&&k<2)
    for(const [t,allowed] of host.domain[op][k].entries())
      assert.equal(row[t],allowed||(op===i&&k<2&&menu.classes[t]==='vm.value'))
  }
  assert(!allowedPointer(menu,i,0,[menu.classes.indexOf('vm.value')],0))
})

test('storage follows the typed mention order independently of direction',()=>{
  const c=fixture(),r=relation(c,arrow(fresh('Barge'),fresh('Tablet')))
  let [draft]=edit(host,c.scene,'node',{name:'Tablet'})
  ;[draft]=edit(host,draft,'node',{name:'Barge'})
  const [expected,focus]=edit(host,draft,'arrow',{from:'obj2',to:'obj1'})
  assert.deepEqual(r.scene,expected)
  assert.equal(r.focus,focus)
  assert.deepEqual(r.receipt.created,['obj1','obj2'])
  assert.deepEqual(r.receipt.resolved,{from:'obj2',to:'obj1'})
  assert.equal(r.events.filter(w=>w.type==='draw.revision').length,1)
  assert.equal(r.events.filter(w=>w.type==='draw.view').length,3)
  assert.equal(get(r.events.at(-1),'by'),'t1')
  assert.equal(c.scene.objects.length,0)
})

test('existing lookups and direct references do not request any implicit creation',()=>{
  for(const from of [value('Tablet'),'obj1'])for(const to of [value('Barge'),'obj2']){
    const c=fixture(['Tablet','Barge'])
    const r=relation(c,arrow(from,to))
    assert.deepEqual(r.receipt.created,[])
    assert.deepEqual(r.scene,edit(host,c.scene,'arrow',{from:'obj1',to:'obj2'})[0])
  }
  for(const [from,to] of [[value('Tablet'),fresh('Barge')],[fresh('Barge'),'obj1']]){
    const r=relation(fixture(['Tablet']),arrow(from,to))
    assert.deepEqual(r.receipt.created,['obj2'])
    assert.equal(r.scene.objects.at(-1).start,from===value('Tablet')?'obj1':'obj2')
  }
})

test('a missing or ambiguous old end cannot produce a new node on either side',()=>{
  for(const q of ['Tablet','grey']){
    const c=fixture(['Foundry','Rail Spur'],[q,'Barge'])
    for(const pair of [[fresh('Barge'),value(q)],[value(q),fresh('Barge')]]){
      rejected(c,arrow(...pair),err=>err.resolution.decision==='ask'&&
        Object.values(err.resolution.endpoints).some(x=>x.result?.status===(q==='grey'?'ambiguous':'missing')))
    }
  }
})

test('stale handles, duplicate titles, duplicate endpoints, forged aliases and exhausted budgets are atomic',()=>{
  const c=fixture(['Tablet'])
  rejected(c,arrow(fresh('Tablet'),fresh('Barge')),e=>/Duplicate name/.test(e.message))
  rejected(c,arrow('obj1','obj1'),e=>/different nodes/.test(e.message))
  rejected(c,arrow(fresh('Barge'),fresh('Barge')),e=>e.resolution.decision==='ask')
  rejected({...c,remainingPositions:8},arrow('obj1',fresh('Barge')),e=>/capacity/.test(e.message))
  const mem=new Map(c.mem)
  mem.set('forged',wire('forged',introduce,ref('name',value('Barge'))))
  rejected({...c,mem},arrow('obj1','forged'),e=>/Stale endpoint/.test(e.message))
  rejected({...c,scene:initial([])},arrow('obj1',fresh('Barge')),e=>/Stale board/.test(e.message))
})

test('no creation after unresolved lookups, failed calls or a pending question',()=>{
  const c=fixture()
  for(const w of [wire('miss','draw.outcome',atom('status','missing')),
    wire('q','draw.pending',str('field','which')),wire('r','host.rejection')]){
    const mem=new Map(c.mem).set(w.id,w)
    rejected({...c,mem},arrow(fresh('Barge'),fresh('Tablet')),e=>
      e.resolution.decision==='ask'&&e.resolution.blockedBy===w.id)
  }
})
