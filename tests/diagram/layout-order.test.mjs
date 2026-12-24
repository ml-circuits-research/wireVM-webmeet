// Which node stands where when the whole drawing is laid out: version 9 of execution. Mechanics only, no policy
// accuracy.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {initial,edit,add,nodes,layouts,dimensions} from '../../wireVMTools/diagram/scene.mjs'
import {executions} from '../../models/common/editor-execution.mjs'
const plain=runtime.host,c={...runtime.host,layoutOrder:true}
const drawing=(labels,pairs)=>{
  let scene=initial(labels.map(k=>[k,'grey']))
  const id=k=>nodes(scene).find(o=>o.label===k).id
  for(const [a,b] of pairs)[scene]=add(scene,'edge','',{start:id(a),end:id(b)})
  return scene
}
const centre=(scene,id)=>{const o=scene.objects.find(q=>q.id===id);return [o.x,o.y]}
const side=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))
// Arrows as straight lines between centres: the pairs that cross.
function crossings(scene){
  const lines=scene.objects.filter(o=>o.kind==='edge').map(o=>[o.start,o.end,centre(scene,o.start),centre(scene,o.end)])
  let n=0
  for(const [i,[s,e,a,b]] of lines.entries())for(const [u,v,p,q] of lines.slice(i+1))
    if(u!==s&&u!==e&&v!==s&&v!==e&&side(a,b,p)*side(a,b,q)<0&&side(p,q,a)*side(p,q,b)<0)n++
  return n
}
const all=scene=>nodes(scene).map(o=>o.id)
test('a ring takes the order in which its arrows do not cross',()=>{
  // A chain written out of order: on a ring in the order of writing, its arrows cross.
  const scene=drawing(['A','B','C','D','E','F'],[['A','D'],['D','B'],['B','E'],['E','C'],['C','F']])
  const [old]=edit(plain,scene,'layout',{members:all(scene),axis:'ring'})
  const [now]=edit(c,scene,'layout',{members:all(scene),axis:'ring'})
  assert(crossings(old)>0)
  assert.equal(crossings(now),0)
  // The places are those of the layout: the same set of points, measured from the first place.
  const points=s=>{const first=centre(s,s.layout.order[0]);return nodes(s).map(o=>(o.x-first[0])+','+(o.y-first[1])).sort()}
  assert.deepEqual(points(now),points(old))
  assert.deepEqual([...now.layout.order].sort(),all(scene).sort())
})
test('a row puts linked nodes side by side, so that no arrow runs over a node',()=>{
  const scene=drawing(['A','B','C','D'],[['A','C'],['C','B'],['B','D']])
  const [now]=edit(c,scene,'layout',{members:all(scene),axis:'row'})
  const label=id=>now.objects.find(o=>o.id===id).label
  const order=now.layout.order.map(label).join('')
  assert(['ACBD','DBCA'].includes(order),order)
})
test('a hub takes the node with the arrows to its centre',()=>{
  const scene=drawing(['A','B','C','D','E'],[['C','A'],['C','B'],['C','D'],['C','E']])
  const [now]=edit(c,scene,'layout',{members:all(scene),axis:'hub'})
  assert.equal(now.objects.find(o=>o.id===now.layout.order[0]).label,'C')
})
test('a drawing without arrows, a clear one, and a part of a drawing keep their order',()=>{
  const bare=drawing(['A','B','C','D','E'],[])
  for(const axis of layouts)assert.deepEqual(edit(c,bare,'layout',{members:all(bare),axis})[0],edit(plain,bare,'layout',{members:all(bare),axis})[0],axis)
  const chain=drawing(['A','B','C','D','E'],[['A','B'],['B','C'],['C','D'],['D','E']])
  for(const axis of ['row','column','ring'])
    assert.deepEqual(edit(c,chain,'layout',{members:all(chain),axis})[0].layout.order,all(chain),axis)
  const tangled=drawing(['A','B','C','D','E','F'],[['A','D'],['D','B'],['B','E'],['E','C'],['C','F']])
  const part=all(tangled).slice(0,4)
  assert.deepEqual(edit(c,tangled,'layout',{members:part,axis:'ring'})[0],edit(plain,tangled,'layout',{members:part,axis:'ring'})[0])
})
test('a tree orders a row by the row above',()=>{
  // Two roots, A left of B. X hangs from both and is found first; Y hangs from A only.
  const scene=drawing(['A','B','X','Y'],[['A','X'],['A','Y'],['B','X']])
  const [old]=edit(plain,scene,'layout',{members:all(scene),axis:'tree'})
  const [now]=edit(c,scene,'layout',{members:all(scene),axis:'tree'})
  assert.equal(crossings(old),1)
  assert.equal(crossings(now),0)
  const x=k=>nodes(now).find(o=>o.label===k).x
  assert(x('Y')<x('X'))
  // A tree that is clear already keeps its rows.
  const clear=drawing(['R','P','Q','Q1','P1','Q2','P2'],[['R','P'],['R','Q'],['Q','Q1'],['P','P1'],['Q','Q2'],['P','P2']])
  assert.deepEqual(edit(c,clear,'layout',{members:all(clear),axis:'tree'})[0],edit(plain,clear,'layout',{members:all(clear),axis:'tree'})[0])
})
test('version 9 of execution is version 8 with the order of a layout, and earlier versions do not have it',()=>{
  assert.equal(executions[9].host.layoutOrder,true)
  for(const v of [2,5,6,7,8])assert.equal(executions[v].host.layoutOrder,undefined)
  const {host:a,...nine}=executions[9],{host:b,...eight}=executions[8]
  assert.deepEqual(nine,eight)
  assert.deepEqual({...a,layoutOrder:undefined},{...b,layoutOrder:undefined})
  // Version 10 is version 9 with the wording of an acknowledgement.
  const {host:c,...ten}=executions[10]
  assert.deepEqual(ten,nine)
  assert.deepEqual({...c,variedReplies:undefined,reshapeArranges:undefined},{...a,variedReplies:undefined,reshapeArranges:undefined})
  assert.equal(c.variedReplies,true)
  assert.equal(c.reshapeArranges,true)
})
test('from version 10 a shape that would stand on its neighbour lays the drawing out again',()=>{
  const ten={...runtime.host,layoutOrder:true,reshapeArranges:true}
  const scene=drawing(['Ines','Old Pell','Mila','Veil','Smoker'],[['Old Pell','Ines'],['Old Pell','Mila']])
  const [ring]=edit(ten,scene,'layout',{members:all(scene),axis:'ring'})
  const pell=nodes(ring).find(o=>o.label==='Old Pell').id
  const apart=s=>{
    const boxes=nodes(s).map(o=>{const [w,h]=dimensions(ten,o);return [o.x-w/2,o.y-h/2,o.x+w/2,o.y+h/2]})
    return boxes.every((p,i)=>boxes.slice(0,i).every(q=>p[2]+8<=q[0]||q[2]+8<=p[0]||p[3]+8<=q[1]||q[3]+8<=p[1]))
  }
  // A star is twice as wide and as tall as it is wide: on the ring of five it reaches its neighbour.
  const [before]=edit(plain,ring,'set',{target:pell,property:'shape',value:'star'})
  const [after]=edit(ten,ring,'set',{target:pell,property:'shape',value:'star'})
  assert.equal(apart(before),false)
  assert.equal(apart(after),true)
  assert.equal(after.layout.axis,'ring')
  // A change that crowds nothing moves nothing.
  const [coloured]=edit(ten,ring,'set',{target:pell,property:'colour',value:'red'})
  assert.deepEqual(nodes(coloured).map(o=>[o.x,o.y]),nodes(ring).map(o=>[o.x,o.y]))
  // Placed by hand: the drawing is left as the visitor put it.
  const [moved]=edit(ten,ring,'shift',{target:pell,direction:'up',distance:'400'})
  const [kept]=edit(ten,moved,'set',{target:nodes(moved).find(o=>o.label==='Ines').id,property:'colour',value:'red'})
  assert.equal(kept.layout.manual,true)
})
test('from version 10 a part of the drawing that is arranged onto other nodes moves to a free place',()=>{
  const ten={...runtime.host,layoutOrder:true,reshapeArranges:true}
  const scene=drawing(['Kiln','Crating','Glaze','Shipping','Orders'],[])
  const id=k=>nodes(scene).find(o=>o.label===k).id
  const apart=s=>{
    const boxes=nodes(s).map(o=>{const [w,h]=dimensions(ten,o);return [o.x-w/2,o.y-h/2,o.x+w/2,o.y+h/2]})
    return boxes.every((p,i)=>boxes.slice(0,i).every(q=>p[2]+8<=q[0]||q[2]+8<=p[0]||p[3]+8<=q[1]||q[3]+8<=p[1]))
  }
  // Kiln and Orders in a row: Orders would stand where Crating is.
  const members=[id('Kiln'),id('Orders')]
  const [before]=edit(plain,scene,'layout',{members,axis:'row'})
  const [after]=edit(ten,scene,'layout',{members,axis:'row'})
  assert.equal(apart(before),false)
  assert.equal(apart(after),true)
  const at=(s,k)=>nodes(s).find(o=>o.label===k)
  // The pair keeps its shape, side by side, and the nodes left out stay where they were.
  assert.equal(at(after,'Kiln').y,at(after,'Orders').y)
  assert.equal(at(after,'Orders').x-at(after,'Kiln').x,at(before,'Orders').x-at(before,'Kiln').x)
  for(const k of ['Crating','Glaze','Shipping'])assert.deepEqual([at(after,k).x,at(after,k).y],[at(scene,k).x,at(scene,k).y])
  // A part that meets nothing stays where the layout puts it.
  const free=[id('Kiln'),id('Crating')]
  assert.deepEqual(edit(ten,scene,'layout',{members:free,axis:'row'})[0],edit(plain,scene,'layout',{members:free,axis:'row'})[0])
})
