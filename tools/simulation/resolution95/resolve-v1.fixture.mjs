// Constructed SOP only. Exercise live perception, source links and lookup.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {wire,str,ref,atom,handle,perception} from '../../../wireVMTools/common/wires.mjs'
import {initial,add} from '../../../wireVMTools/diagram/scene.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {lookupObjects} from '../../../wireVMTools/diagram/lookup.mjs'
import {resolve95} from './resolve.mjs'

const board=initial([['Cabin','blue'],['Mill','green'],['Jetty','blue']])
const c={book:{scale:{medium:'1'},shape:{}},ink:{green:'#117356',blue:'#1759ab',red:'#bd324e'},
  sourceOrder:true,nominalSpans:true,discussionFocus:true,
  copyGroup:{type:'syntax.nominal',head:'head',parts:'dependent'}}
const literal=x=>'literal.'+handle(x)
const operation='tool.draw-'
const scale={type:operation+'scale',direction:'p.grow'}
const find={type:operation+'find'}
const rename=name=>({type:operation+'rename',name:literal(name)})
const paint=value=>({type:operation+'set',property:'p.colour',value:literal(value)})
function setup({names,modifier,negative,anchor,quoted,verb='Enlarge',op=scale,hint=verb,scene=board,focus=''}){
  const rows=[wire('c','syntax.clause',atom('form','imperative'),str('verb',verb),
    ...negative?[str('negation','not')]:[],...names.map((_,i)=>ref('complement','n'+i)),
    ...modifier?[str('modifier',modifier)]:[])]
  rows.sourceOrder=[]
  const part=(id,value)=>{const i=rows.sourceOrder.length
    rows.sourceOrder.push({first:i,last:i,value,wires:[id],...quoted&&id==='n0'?{literal:'quoted'}:{}})}
  part('c',verb)
  if(negative)part('c','not')
  names.forEach((name,i)=>{
    const tokens=Array.isArray(name)?name:[name],id='n'+i
    rows.push(wire(id,'syntax.nominal',...tokens.slice(0,-1).map(t=>str('dependent',t)),str('head',tokens.at(-1))))
    tokens.forEach(t=>part(id,t))
  })
  if(modifier)part('c',modifier)
  if(anchor){
    rows.push(wire('r','syntax.relation',str('marker','left'),str('marker','of'),ref('from','n0'),ref('to','a')),
      wire('a','syntax.nominal',str('head',anchor)))
    part('r','left');part('r','of');part('a',anchor)
  }
  const input=perception(c,[rows],0)
  const pub=wire('p.colour','vm.value',str('text','colour'),ref('source','palette'))
  const mem=new Map([...input,pub].map(w=>[w.id,w]))
  const {type,...rest}=op,args={[type===find.type?'query':'target']:literal(hint),...rest}
  const scope=requestScope([rows])
  const call={type,args,mem,evidence:new Set(input.map(w=>w.id))}
  const raw=lookupObjects(c,scene,hint,focus)
  const run=arm=>resolve95({...c,resolution95:arm},scene,hint,focus,scope,call,raw)
  return {run,scope,call,raw}
}
function choose(fixture,arm,id,kind){
  const before=structuredClone(fixture.scope)
  const {result,resolution}=fixture.run(arm)
  assert.deepEqual(result.objects,[id],JSON.stringify(resolution))
  assert.equal(resolution.report.target.class,kind)
  assert.equal(resolution.decision,'rule')
  assert.equal(resolution.raw,fixture.raw)
  assert.deepEqual(fixture.scope,before)
}
function keep(fixture,arm='evidence'){
  const {result,resolution}=fixture.run(arm)
  assert.equal(result,fixture.raw,JSON.stringify(resolution))
  assert.equal(resolution.decision,'hint')
  return resolution
}

test('strict control resolves the whole exact first complement and records its coordinates',()=>{
  const f=setup({names:['Mill']})
  assert.deepEqual(f.run(),{result:f.raw})
  choose(f,'strict','obj2','label')
  choose(f,'evidence','obj2','label')
  assert.deepEqual(f.run('strict').resolution.consumed,[1])
})
test('the second typed slot can locate the clause without becoming the subject',()=>{
  for(const options of [
    {names:['Cabin','Harbour'],verb:'Rename',op:rename('Harbour'),hint:'Harbour'},
    {names:['Cabin','red'],verb:'Paint',op:paint('red'),hint:'red'},
    {names:['Cabin'],modifier:'red',verb:'Paint',op:paint('red'),hint:'red'}
  ]){
    const f=setup(options)
    keep(f,'strict')
    choose(f,'evidence','obj1','label')
    assert.equal(f.run('evidence').resolution.report.link,'typed value')
  }
})
test('strict alone refuses focus, position, property and relative anchors',()=>{
  for(const [options,id,kind] of [
    [{names:['it'],focus:'obj3'},'obj3','focus'],
    [{names:[['the','second','node']],hint:'the'},'obj2','position'],
    [{names:[['green','node']],op:find},'obj2','property'],
    [{names:['node'],anchor:'Mill',hint:'of'},'obj1','relative']
  ]){
    const f=setup(options)
    keep(f,'strict')
    choose(f,'evidence',id,kind)
  }
})
test('valid, guessed, and ambiguous policy pointers retain their exact original result',()=>{
  for(const hint of ['Jetty','Jetty annex','blue']){
    const f=setup({names:[hint],hint})
    assert.notEqual(f.raw.status,'missing')
    keep(f,'strict')
    keep(f)
  }
})
test('a used reference or stale focus cannot turn into a fresh subject',()=>{
  const f=setup({names:['Cabin']})
  f.scope.references.push({id:'obj1',query:'Cabin'})
  assert.equal(keep(f).reason,'already consumed')
  f.scope.references.length=0
  f.scope.notes.push({consumed:[1]})
  assert.equal(keep(f).reason,'already consumed')
  const later=setup({names:['it'],focus:'obj1'})
  later.scope.preceding={status:'unresolved'}
  assert.equal(keep(later).reason,'unconfirmed focus')
})
test('a unique guessed overlap or a tie never becomes a new exact match',()=>{
  const partial=setup({names:[['Cabin','annex']]})
  assert.equal(keep(partial).report.target.class,'partial')
  const tie=setup({names:[['blue','node']]})
  tie.scope.references.push({id:'obj1'})
  const report=keep(tie).report
  assert.equal(report.target.class,'tie')
  assert.deepEqual(report.target.result.objects,['obj1','obj3'])
  assert.deepEqual(report.target.held,['obj1'])
})
test('no edits of absent or unrelated objects, reversed names or competing labels',()=>{
  for(const options of [
    {names:['Harbour','Mill'],op:rename('Mill')},
    {names:['Cabin','Mill'],op:rename('Mill')},
    {names:['Cabin','Harbour'],op:rename('Cabin')},
    {names:['Harbour','Cabin'],hint:'Harbour',op:find},
    {names:['Cabin','Jetty']},
    {names:['Cabin'],negative:true},
    {names:['green'],quoted:true},
    {names:['Cabin'],modifier:'Jetty'},
    {names:['node'],anchor:'Jetty'},
    {names:['node'],scene:initial([['Cabin','blue']])},
    {names:['Passage'],scene:add(board,'edge','Passage',{start:'obj1',end:'obj2'})[0]}
  ]){
    const f=setup(options)
    keep(f,'strict')
    keep(f)
  }
})
test('a repeated, external, or incomplete source is ineligible',()=>{
  const f=setup({names:['Cabin']})
  f.call.evidence.delete('u0.c')
  keep(f)
  const repeat=setup({names:['Cabin'],modifier:'Enlarge'})
  keep(repeat)
  const cut=setup({names:[['Cabin','annex']]})
  cut.scope.parts.pop()
  keep(cut)
})
