import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {findObjects} from '../../wireVMTools/diagram/lookup.mjs'
import {initial,start,add} from '../../wireVMTools/diagram/scene.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {get,all,wire,ref,atom,str,handle} from '../../wireVMTools/common/wires.mjs'

function scene(){
  const s=initial([['Port Six','blue'],['A77','blue'],['Dock','grey'],['Port Ten','red']])
  Object.assign(s.objects[0],{shape:'circle',x:800,size:'large'})
  Object.assign(s.objects[1],{shape:'circle',x:400})
  Object.assign(s.objects[2],{shape:'diamond',x:1200})
  s.objects[3].x=0
  return s
}
function check(query,status,ids,s=scene(),focus=''){
  const match=findObjects(runtime.host,s,query,focus)
  assert.equal(match.status,status,query)
  assert.deepEqual(match.objects,ids,query)
  assert.equal(match.basis.length,ids.length)
  return match
}
test('the same value slot supports descriptors, whole names and intersecting hints',()=>{
  check('  PoRT  Six ','found',['obj1'])
  check('Port','missing',[])
  check('the largest blue disc','found',['obj1'])
  check('medium blue circle','found',['obj2'])
  check('the gray diamond','found',['obj3'])
  check('node Port Ten','found',['obj4'])
  check('the blue one','ambiguous',['obj1','obj2'])
  for(const term of ['','the','blue navy','orange A77','blue unknown','make A77 red','0 node','6 from the left'])
    check(term,'missing',[])
  const s=scene()
  s.objects[3].label='Red'
  assert.deepEqual(check('red','ambiguous',['obj4'],s).basis,['colour label'])
  s.objects[3].label='Blue'
  check('blue','ambiguous',['obj1','obj2','obj4'],s)
})
test('filter first and rank by coordinates, preserving ties and underspecification',()=>{
  check('second blue circle from the right','found',['obj2'])
  check('the last node on the right','found',['obj4'])
  check('3 from the left','found',['obj1'])
  check('middle node','ambiguous',['obj1','obj2'])
  const s=scene()
  Object.assign(s.objects[0],{x:400,y:-600})
  check('second from the left','ambiguous',['obj1','obj2'],s)
  check('topmost shape','found',['obj1'],s)
  check('the first node','ambiguous',['obj1','obj2','obj3','obj4'],s)
  check('first blue node','found',['obj1'],s)
})
test('relative lookup accepts a named anchor, a selected object, or another description',()=>{
  check('blue circle to the left of Port Six','found',['obj2'])
  check('blue node right of A77','found',['obj1'])
  check('the large circle on the left of the grey diamond','found',['obj1'])
  check('the blue node left of it','missing',[])
  check('the blue node left of it','found',['obj2'],scene(),'obj1')
  check('red node left of the circle','ambiguous',['obj4'])
  check('node below an unknown node','missing',[])
})
test('typed group and connector descriptions use their real kinds',()=>{
  let s=scene()
  ;[s]=add(s,'edge','Next',{start:'obj1',end:'obj2',colour:'teal'})
  ;[s]=add(s,'group','Batch',{members:['obj1','obj3']})
  check('the teal link','found',['obj5'],s)
  check('Batch','found',['obj6'],s)
  check('the group','found',['obj6'],s)
  check('rounded edge','missing',[],s)
})
test('relation values are SOP pointers, selected explicitly, with per-result basis on the real wire',async()=>{
  for(const attachment of ['clause','n']){
    const state=start(scene())
    const sop=[wire('clause','syntax.clause',atom('form','imperative'),str('verb','Paint'),ref('complement','n')),
      wire('n','syntax.nominal',str('dependent','second'),str('head','node')),
      wire('rel','syntax.relation',ref('from',attachment),ref('to','side'),str('marker','from')),
      wire('side','syntax.nominal',str('dependent','the'),str('dependent','right'),str('head','green'))]
    const tx=request(runtime,state,[sop])
    const query='literal.'+handle('second node from the right')
    assert(tx.inputWires.some(w=>w.id===query))
    assert.equal(tx.observations.length,0)
    await tx.step({type:'tool.draw-find',args:{query}})
    const result=tx.observations.at(-1)
    assert.equal(get(result,'status'),'found')
    assert.deepEqual(all(result,'object'),['obj1'])
    assert.deepEqual(all(result,'basis'),['kind ordinal side'])
    assert.deepEqual(tx.finish().session.scene,state.scene)
  }
})
