// Additional development fixtures. No live policy or reader is involved.
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {initial,edit} from '../../../wireVMTools/diagram/scene.mjs'
import {wire,ref,str,atom,handle,perception} from './fixture.mjs'
import {requestScope} from '../../../wireVMTools/diagram/parameters/scope.mjs'
import {resolve95} from './resolve.mjs'

const scene=initial([['Gate','green'],['Loft','blue']])
const c={book:{shape:{},scale:{small:'0.75',medium:'1',large:'1.25'},delta:{grow:'1',shrink:'-1'}},
  ink:{green:'#117356',blue:'#1759ab'},sourceOrder:true,nominalSpans:true,discussionFocus:true,
  copyGroup:{type:'syntax.nominal',parts:'dependent',head:'head'}}
const clause=(id,verb,n,...rest)=>wire(id,'syntax.clause',atom('form','imperative'),
  str('verb',verb),ref('complement',n),...rest)
const nominal=(id,name)=>wire(id,'syntax.nominal',str('head',name))
function probe(wires,parts,hint,direction='grow',board=scene){
  const rows=wires.slice()
  rows.sourceOrder=parts.map(([id,value],i)=>({value,wires:[id],first:i,last:i}))
  const inputs=perception(c,[rows],0)
  const pub=wire('p.'+direction,'vm.value',str('text',direction),ref('source','palette'))
  const mem=new Map([...inputs,pub].map(w=>[w.id,w]))
  const args={target:'literal.'+handle(hint),direction:pub.id}
  const call={type:'tool.draw-scale',args,evidence:new Set(inputs.map(w=>w.id)),mem}
  const scope=requestScope([rows])
  const run=resolution95=>resolve95({...c,resolution95},board,hint,'',scope,call)
  return {run,scope}
}

test('an explicitly selected direction can confirm a modifier and cannot be inverted',()=>{
  const rows=[clause('c','Make','n',str('modifier','larger')),nominal('n','Loft')]
  const order=[['c','Make'],['n','Loft'],['c','larger']]
  const f=probe(rows,order,'larger')
  assert.equal(f.run('strict').result.status,'missing')
  const {result,resolution}=f.run('evidence')
  assert.equal(resolution.report.link,'typed direction')
  assert.deepEqual(result.objects,['obj2'])
  const [after]=edit(c,scene,'scale',{target:result.objects[0],direction:'grow'})
  assert.equal(after.objects[1].size,'large')
  assert.deepEqual(after.objects[0],scene.objects[0])
  assert.equal(probe(rows,order,'larger','shrink').run('evidence').result.status,'missing')
})
test('an incidental clause pointer cannot supply a second nominal',()=>{
  const rows=[clause('c','Enlarge','n',str('discourse','Please')),nominal('n','Gate')]
  const order=[['c','Please'],['c','Enlarge'],['n','Gate']]
  const f=probe(rows,order,'Please')
  assert.equal(f.run('strict').result.status,'missing')
  assert.deepEqual(f.run('evidence').result.objects,['obj1'])
  rows[0].slots.push(ref('complement','q'))
  rows.push(nominal('q','Annex'))
  order.push(['q','Annex'])
  assert.equal(probe(rows,order,'Please').run('evidence').result.status,'missing')
})
test('independent coordinated clauses keep their own references',()=>{
  const rows=[clause('a','Shrink','s'),nominal('s','Gate'),
    wire('join','syntax.coordination',str('conjunction','and'),ref('conjunct','a'),ref('conjunct','b')),
    clause('b','Enlarge','t'),nominal('t','Loft')]
  const order=[['a','Shrink'],['s','Gate'],['join','and'],['b','Enlarge'],['t','Loft']]
  const f=probe(rows,order,'Enlarge')
  f.scope.notes.push({consumed:[1]})
  const {result,resolution}=f.run('evidence')
  assert.deepEqual(result.objects,['obj2'])
  assert.equal(resolution.report.clause,'u0.b')
  assert.deepEqual(resolution.consumed,[4])
})
test('an unknown extension stays unresolved even with a better overlap than its rival',()=>{
  const board=initial([['Sunset Dock','blue'],['Sunset Row','green']])
  const rows=[clause('c','Enlarge','n'),wire('n','syntax.nominal',str('dependent','Sunset'),
    str('dependent','Dock'),str('head','Annex'))]
  const f=probe(rows,[['c','Enlarge'],['n','Sunset'],['n','Dock'],['n','Annex']],'Enlarge','grow',board)
  const {result,resolution}=f.run('evidence')
  assert.equal(result.status,'missing')
  assert.deepEqual(resolution.report.target.result.objects,['obj1'])
  assert.equal(resolution.report.target.class,'partial')
  const rival=resolution.report.alternatives.find(a=>a.text==='Sunset')
  assert.deepEqual(rival.result.objects,['obj1','obj2'])
})
