import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,ref,str,atom,handle,perception} from '../resolution95/fixture.mjs'
import {initial} from '../../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {lookupObjects} from '../../../wireVMTools/diagram/lookup.mjs'
import {unique107} from './resolve.mjs'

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
function setup(lists,hint,arm='goal'){
  const inputs=perception(c,lists,0)
  const args={query:'literal.'+handle(hint)}
  const call={type:'tool.draw-find',args,mem:new Map(inputs.map(w=>[w.id,w])),evidence:new Set(inputs.map(w=>w.id))}
  const scope=requestScope(lists)
  const raw=lookupObjects(c,board,hint)
  const run=()=>unique107({...c,unique107:arm},board,hint,'',scope,call,raw)
  return {raw,run,scope,call}
}
test('a unique object in a separate group is a visible weak inference',()=>{
  const {scope,call,run}=setup([clause('Paint',['Cabin'],{modifier:'red'})],'red')
  const before=structuredClone({scope,board,call})
  const {result,resolution}=run()
  assert.deepEqual(result.objects,['obj1'])
  assert.equal(resolution.confidence,'weak')
  assert.equal(resolution.hint.query,'red')
  assert.deepEqual(resolution.disclosure,{source:'Cabin',label:'Cabin',id:'obj1'})
  assert.deepEqual({scope,board,call},before)
})
test('a unique named attribute group is distinct from a bare replacement colour',()=>{
  const unique=setup([clause('Paint',['green one'])],'Paint')
  assert.deepEqual(unique.run().result.objects,['obj2'])
  assert.equal(setup([clause('Paint',['green'])],'Paint').run().result.status,'missing')
  assert.equal(setup([clause('Paint',['blue one'])],'Paint').run().result.status,'missing')
})
test('an earlier failed hint can refer to a separate sentence only in the goal arm',()=>{
  const sentences=[clause('Lost',['raincoat']),clause('Resize',['Mill'])]
  assert.equal(setup(sentences,'raincoat','local').run().result.status,'missing')
  assert.deepEqual(setup(sentences,'raincoat').run().result.objects,['obj2'])
  assert.equal(setup([clause('Lost',['Jetty']),...sentences],'raincoat').run().result.status,'missing')
})
test('no promotion on competing, already consumed, negative or unavailable evidence',()=>{
  assert.equal(setup([clause('Edit',['Mill','Cabin'])],'Edit').run().result.status,'missing')
  assert.equal(setup([clause('Edit',['Mill'],{negative:true})],'Edit').run().result.status,'missing')
  const f=setup([clause('Edit',['Mill'])],'Edit')
  f.scope.references.push({id:'obj2'})
  assert.equal(f.run().result.status,'missing')
  f.scope.references.pop()
  f.call.evidence.delete(f.call.args.query)
  assert.equal(f.run().result.status,'missing')
})
test('the policy keeps ambiguous, successful and explicitly restricted readings',()=>{
  for(const hint of ['Cabin','blue']){
    const f=setup([clause('Paint',['Mill',hint])],hint)
    assert.notEqual(f.raw.status,'missing')
    assert.equal(f.run().result,f.raw)
  }
  const f=setup([clause('Edit',['Cabin'])],'Edit')
  f.scope.selected={first:0,last:0}
  assert.equal(f.run().result,f.raw)
})
