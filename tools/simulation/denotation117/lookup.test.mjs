import assert from 'node:assert/strict'
import test from 'node:test'
import {atom,ref,wire} from '../../../wireVMTools/common/wires.mjs'
import {attempt,category,conservative,target} from './lookup.mjs'

const plan={focus:'x',goal:{references:[
  {role:'from',object:'x',phrase:'A',mode:'name'},
  {role:'to',object:'y',phrase:'B',mode:'name'}]},
  trail:[{proof:{outcomes:[{objects:['y'],basis:['label']},{objects:['x'],basis:['label']}]},
    intents:[{hints:[{status:'found',objects:['y'],phrase:'B'},{status:'found',objects:['x'],phrase:'A'}]}]}]}

test('destination-first lookups retain arrow orientation and the existing selection',()=>{
  const end=target(plan,0),start=target(plan,1)
  assert.deepEqual(end,{role:'to',id:'y',mode:'name',basis:['label'],other:'x',inFocus:false})
  assert.equal(start.role,'from')
  assert.equal(start.id,'x')
  assert(start.inFocus)
  const inconsistent=structuredClone(plan)
  inconsistent.trail[0].proof.outcomes[0].objects=['x']
  assert.throws(()=>target(inconsistent,0))
})

test('typed results distinguish ambiguity, weak evidence and the opposite endpoint',()=>{
  const q=target(plan,0)
  const result={status:'found',objects:['y'],skipped:[]}
  assert.equal(category(q,result),'target-strict')
  assert.equal(category(q,{...result,skipped:['v']}),'target-weak')
  assert.equal(category(q,{...result,guessed:'overlap'}),'target-weak')
  assert.equal(category(q,{...result,objects:['x']}),'opposite-strict')
  assert.equal(category(q,{...result,objects:['z']}),'other-strict')
  assert.equal(category(q,{...result,status:'ambiguous',objects:['x','y']}),'ambiguous')
  assert.equal(category(q,{status:'missing'}),'missing')
  assert.throws(()=>category(q,{...result,objects:['x','y']}))
})

test('same object does not by itself justify giving an address training credit',()=>{
  const base={source:'body',anchor:'reference',spans:[[1,3]],basis:['label'],category:'target-strict'}
  assert(conservative({...base,spans:[[2,3]]},base))
  for(const change of [{source:'aside'},{source:'shared'},{source:'catalog'},{anchor:'both'},
    {anchor:'outside'},{anchor:'other-anchor'},{spans:[[1,2],[3,4]]},{basis:['focus']},
    {category:'target-weak'},{category:'other-strict'}]){
    assert(!conservative({...base,...change},base))
    assert(!conservative(base,{...base,...change}))
  }
})

test('a rejected address cannot alter the next candidate or commit a focus change',()=>{
  const vm={projection:{focus:'x',scene:{},revision:'rev',pending:null},probes:0,
    savepoint(){
      const saved=this.projection
      return ()=>{this.projection=saved}
    },
    step({type,args}){
      this.probes++
      if(args.query==='bad'){
        this.projection={...this.projection,focus:'y'}
        throw Error('refused')
      }
      if(args.query==='mutation')this.projection={...this.projection,focus:'z'}
      return [wire('t1',type,ref('query',args.query)),
        wire('d1','draw.outcome',ref('by','t1'),atom('status','found'),ref('object','x'))]
    }}
  assert.equal(attempt(vm,'bad').status,'rejected')
  assert.equal(vm.projection.focus,'x')
  assert.throws(()=>attempt(vm,'mutation'))
  assert.equal(vm.projection.focus,'x')
  assert.deepEqual(attempt(vm,'good').objects,['x'])
  assert.equal(vm.probes,3)
})
