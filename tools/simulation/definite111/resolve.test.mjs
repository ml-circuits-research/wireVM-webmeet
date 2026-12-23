import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,ref,str,atom,handle,perception} from '../resolution95/fixture.mjs'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {lookupObjects} from '../../../wireVMTools/diagram/lookup.mjs'
import {configure} from './configure.mjs'

const board=initial([['Cabin','blue'],['Mill','green'],['Jetty','blue']])
const c={book:{scale:{medium:'1'},shape:{}},ink:{green:'#117356',blue:'#1759ab',red:'#bd324e'},
  sourceOrder:true,nominalSpans:true,discussionFocus:true,
  copyGroup:{type:'syntax.nominal',head:'head',parts:'dependent'}}
function clause(verb,nouns,{modifier,negative}={}){
  const list=[wire('c','syntax.clause',atom('form','imperative'),str('verb',verb),
    ...negative?[str('negation','not')]:[],...nouns.map((_,i)=>ref('complement','n'+i)),
    ...modifier?[str('modifier',modifier)]:[])]
  const order=list.sourceOrder=[]
  function show(id,value){order.push({wires:[id],value,first:order.length,last:order.length})}
  show('c',verb)
  nouns.forEach((text,i)=>{
    const terms=text.split(' '),id='n'+i
    list.push(wire(id,'syntax.nominal',...terms.slice(0,-1).map(s=>str('dependent',s)),str('head',terms.at(-1))))
    terms.forEach(t=>show(id,t))
  })
  if(modifier)show('c',modifier)
  return list
}
function setup(lists,hint,arm='place111'){
  const inputs=perception(c,lists,0)
  const args={query:'literal.'+handle(hint)}
  const call={type:'tool.draw-find',args,mem:new Map(inputs.map(w=>[w.id,w])),evidence:new Set(inputs.map(w=>w.id))}
  const scope=requestScope(lists)
  const raw=lookupObjects(c,board,hint)
  const host={...c}
  configure(host,arm)
  const run=()=>host.resolveMissing(host,board,hint,'',scope,call,raw)
  return {raw,run,scope,call}
}
test('a definite reference in a later SOP group can identify a unique node',()=>{
  const lists=[clause('Edit',['soon']),clause('Use',['the green one'])]
  for(const variant of ['place111','definite111','near111']){
    const {run,raw,scope,call}=setup(lists,'soon',variant)
    const before=structuredClone({scope,board,call})
    const {result,resolution}=run()
    if(variant==='near111'){assert.equal(result,raw);continue}
    assert.deepEqual(result.objects,['obj2'])
    assert.equal(resolution.confidence,'weak')
    assert.deepEqual(resolution.disclosure,{source:'the green one',label:'Mill',id:'obj2'})
    assert.deepEqual({scope,board,call},before)
  }
})
test('a property is not a referent without a definite group',()=>{
  for(const text of ['a green one','green','a Mill','left','bigger']){
    const {run,raw}=setup([clause('Use',[text])],'Use')
    assert.equal(run().result,raw,text)
  }
  const f=setup([clause('Use',['a green one','Cabin'])],'Use')
  assert.deepEqual(f.run().result.objects,['obj1'])
})
test('a missing pronoun can use a positional group while the restricted arm cannot',()=>{
  const lists=[clause('Select',['the second from the left']),clause('Try',['it'])]
  const f=setup(lists,'it')
  assert.equal(f.raw.status,'missing')
  assert.deepEqual(f.run().result.objects,['obj2'])
  assert.equal(setup(lists,'it','definite111').run().result.status,'missing')
})
test('leave ambiguity, conflicting subjects, negated and consumed groups alone',()=>{
  for(const nouns of [['the blue one'],['Jetty','Mill'],['the blue one','Mill']]){
    const f=setup([clause('Try',nouns)],'Try')
    assert.equal(f.run().result,f.raw)
  }
  const n=setup([clause('Try',['Mill'],{negative:true})],'Try')
  assert.equal(n.run().result,n.raw)
  const f=setup([clause('Try',['Mill'])],'Try')
  f.scope.references.push({id:'obj2'})
  assert.equal(f.run().result,f.raw)
  f.scope.references.pop()
  f.scope.notes.push({rule:'lookup',resolved:{status:'found'},consumed:[1]})
  assert.equal(f.run().result,f.raw)
  f.scope.notes.pop()
  f.call.evidence.delete(f.call.args.query)
  assert.equal(f.run().result,f.raw)
})
test('never replace a resolver outcome or escape a selected extent or tool',()=>{
  for(const hint of ['Mill','blue']){
    const f=setup([clause('Try',['Jetty',hint])],hint)
    assert.notEqual(f.raw.status,'missing')
    assert.equal(f.run().result,f.raw)
  }
  const f=setup([clause('Try',['Jetty'])],'Try')
  f.scope.selected={first:0,last:0}
  assert.equal(f.run().result,f.raw)
  f.call.type='tool.draw-set'
  assert.throws(f.run,/Undeclared/)
})
