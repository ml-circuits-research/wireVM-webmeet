// Hand-built typed SOP fixtures. No model or visitor text interpreter is run.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {atom,handle,perception,ref,str,wire} from '../../../wireVMTools/common/wires.mjs'
import {handle as objectHandle} from '../../../wireVMTools/common/state.mjs'
import {initial,edit} from '../../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {links99} from './links.mjs'

const board=initial([['Jet','blue'],['Bell','grey'],['Pipe','orange']])
const c={book:{issue:{},shape:{},scale:{}},ink:{blue:'#123'},links99:'local-v1',
  copyGroup:{type:'syntax.nominal',head:'head',parts:'dependent'},nominalSpans:true,sourceOrder:true}
const literal=text=>'literal.'+handle(text)
const nominal=(id,...atoms)=>wire(id,'syntax.nominal',
  ...atoms.slice(0,-1).map(t=>str('dependent',t)),str('head',atoms.at(-1)))
const clause=(id,head,...members)=>wire(id,'syntax.clause',atom('form','imperative'),
  str('verb',head),...members.map(n=>ref('complement',n)))
const relation=(id,marker,from,to)=>wire(id,'syntax.relation',str('marker',marker),ref('from',from),ref('to',to))
function make(rows,source){
  rows.sourceOrder=source.map(([id,value],i)=>({wires:[id],value,first:i,last:i}))
  const input=perception(c,[rows],0)
  const mem=new Map([...input,...board.objects.map(objectHandle)].map(w=>[w.id,w]))
  const evidence=new Set(input.map(w=>w.id))
  const scope=requestScope([rows])
  const run=(op,a,args=a,settings=c)=>links99(settings,board,a,scope,
    {type:'tool.draw-'+op,args,mem,evidence})
  return {scope,mem,evidence,run}
}
function ranked(negation=false){
  const head=clause('c','Link','a')
  if(negation)head.slots.push(str('negation','not'))
  const input=make([head,nominal('a','Jet'),relation('r','to','c','b'),
    nominal('b','the','third'),relation('s','from','c','d'),nominal('d','the','left')],
  [['c','Link'],...negation?[['c','not']]:[],['a','Jet'],['r','to'],['b','the'],['b','third'],
    ['s','from'],['d','the'],['d','left']])
  input.scope.references.push({id:'obj1',query:'Jet'},{id:'obj3',query:'the third from the left'})
  return input
}
const forward={from:'obj1',to:'obj3'}
const backward={from:'obj3',to:'obj1'}

test('only an external role can reverse the same pair, without mutating the request',()=>{
  const {scope,run}=ranked()
  const before=structuredClone({board,scope,backward})
  const {resolved,resolution}=run('arrow',backward)
  assert.deepEqual(resolved,forward)
  assert.deepEqual(resolution.hint,backward)
  assert.deepEqual(resolution.selectedPair,['obj3','obj1'])
  assert.equal(resolution.confidence,'strong')
  assert.equal(resolution.decision,'rule')
  assert.deepEqual(resolution.consumed,[2])
  assert.deepEqual(resolution.internalRelations[0].indices,[5])
  assert.deepEqual(resolution.markers[0].wires,['u0.r'])
  assert.deepEqual({board,scope,backward},before)
  assert.equal(run('arrow',forward).resolution.decision,'both')
  const [after]=edit(c,board,'arrow',resolved)
  assert.equal(after.objects.length,board.objects.length+1)
  assert.equal(after.objects.at(-1).start,forward.from)
  assert.equal(after.objects.at(-1).end,forward.to)
  scope.notes.push(resolution)
  assert.deepEqual(run('arrow',backward).resolved,backward)
})
test('a duplicate has no second selected endpoint even after two successful lookups',()=>{
  const {run}=ranked()
  const duplicate={from:'obj1',to:'obj1'}
  const {resolved,resolution}=run('arrow',duplicate)
  assert.deepEqual(resolution.selectedPair,['obj1','obj1'])
  assert.deepEqual(resolved,duplicate)
  assert.equal(resolution.overrode,false)
  assert.throws(()=>edit(c,board,'arrow',resolved),/Two different nodes/)
})
test('a nonselected third object or an unbound endpoint cannot repair a call',()=>{
  const {run}=ranked()
  for(const pair of [{from:'obj3',to:'obj2'},{from:'gone',to:'obj1'}]){
    const r=run('arrow',pair)
    assert.equal(r.resolution.overrode,false)
    assert.deepEqual(r.resolved,pair)
  }
  assert.deepEqual(run('arrow',backward,forward).resolved,backward)
})
test('negation on an explicit local direction keeps the editor contradiction',()=>{
  const {run}=ranked(true)
  assert.throws(()=>run('arrow',backward),e=>e.resolution?.decision==='ask'&&
    e.resolution.confidence==='strong'&&!e.resolution.overrode)
})
test('two different commands cannot lend each other an endpoint',()=>{
  const {run}=make([clause('c','Link','a'),nominal('a','Jet'),relation('r','to','c','b'),
    nominal('b','Pipe'),wire('j','syntax.coordination',str('conjunction','then'),ref('conjunct','c'),ref('conjunct','h')),
    clause('h','link','d'),nominal('d','Bell'),relation('s','to','h','e'),nominal('e','Jet')],
  [['c','Link'],['a','Jet'],['r','to'],['b','Pipe'],['j','then'],['h','link'],['d','Bell'],['s','to'],['e','Jet']])
  const unrelated={from:'obj3',to:'obj2'}
  assert.deepEqual(run('arrow',unrelated).resolved,unrelated)
  assert.deepEqual(run('arrow',backward).resolved,forward)
  assert.deepEqual(run('arrow',{from:'obj1',to:'obj2'}).resolved,{from:'obj2',to:'obj1'})
})
function naming(){
  return make([clause('c','Rename','a','b'),nominal('a','Jet'),nominal('b','cedar','lane')],
    [['c','Rename'],['a','Jet'],['b','cedar'],['b','lane']])
}
test('rename and set-label keep the subject and bind the exact offered nominal',()=>{
  const {run}=naming()
  for(const fragment of ['cedar','lane']){
    const {resolved,resolution}=run('rename',{target:'obj1',name:fragment},{target:'obj1',name:literal(fragment)})
    assert.deepEqual(resolved,{target:'obj1',name:'cedar lane'})
    assert.deepEqual(resolution.offer.wires,['u0.b'])
    assert.equal(resolution.subject,'obj1')
    assert.equal(resolution.offer.pointer,literal('cedar lane'))
    const [after]=edit(c,board,'rename',resolved)
    assert.equal(after.objects[0].label,'cedar lane')
    assert.deepEqual(after.objects.slice(1),board.objects.slice(1))
  }
  const {resolved}=run('set',{target:'obj1',property:'label',value:'lane'},
    {target:'obj1',property:'p.label',value:literal('lane')})
  assert.deepEqual(resolved,{target:'obj1',property:'label',value:'cedar lane'})
})
test('a public value, an unrelated subject, or missing evidence cannot extend a name',()=>{
  const {run,evidence,mem,scope}=naming()
  const a={target:'obj1',name:'cedar'},args={target:'obj1',name:literal('cedar')}
  mem.set('palette',wire('palette','vm.value',str('text','cedar'),ref('source','user')))
  assert.deepEqual(run('rename',a,{...args,name:'palette'}).resolved,a)
  const wrong={...a,target:'obj2'}
  assert.deepEqual(run('rename',wrong,{...args,target:'obj2'}).resolved,wrong)
  scope.notes.push({rule:'name',consumed:[3]})
  assert.deepEqual(run('rename',a,args).resolved,a)
  scope.notes.pop()
  evidence.delete(literal('cedar lane'))
  assert.deepEqual(run('rename',a,args).resolved,a)
})
test('a complete offered name stays separate from a following attachment',()=>{
  const {run}=make([clause('c','named','b'),nominal('b','cedar','lane'),
    relation('s','before','c','d'),nominal('d','Tuesday')],
  [['c','named'],['b','cedar'],['b','lane'],['s','before'],['d','Tuesday']])
  assert.deepEqual(run('node',{name:'lane'},{name:literal('lane')}).resolved,{name:'cedar lane'})
  assert.deepEqual(run('node',{name:'cedar lane'},{name:literal('cedar lane')}).resolved,{name:'cedar lane'})
})
test('an occurrence merged from two current nominals has no unique attachment',()=>{
  const {run}=make([clause('c','named','b','d'),nominal('b','Lake','Grove'),nominal('d','Lake','Path')],
    [['c','named'],['b','Lake'],['b','Grove'],['d','Lake'],['d','Path']])
  assert.deepEqual(run('node',{name:'Lake'},{name:literal('Lake')}).resolved,{name:'Lake'})
})
test('the flag and operation filter are explicit and existing edge edits are untouched',()=>{
  const {run}=ranked()
  assert.deepEqual(run('arrow',backward,backward,{}),{resolved:backward})
  assert.deepEqual(run('arrow',backward,backward,{...c,links99Operations:['tool.draw-rename']}),{resolved:backward})
  for(const [op,a] of [['reverse',{edge:'obj4'}],['redirect',{edge:'obj4',to:'obj2'}],
    ['reconnect',{edge:'obj4',start:'obj2'}],['set',{target:'obj4',property:'colour',value:'blue'}]]){
    assert.deepEqual(run(op,a),{resolved:a})
  }
})
