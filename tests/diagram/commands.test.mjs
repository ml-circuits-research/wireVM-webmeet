import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../common/fixture.mjs'
import {begin} from '../../wireVMTools/common/vm.mjs'
import {serialize} from '../../wireVMTools/common/wires.mjs'
import {start,initial,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {guide,shortcut} from '../../wireVMTools/diagram/guide.mjs'
import {executeControl} from '../../wireVMTools/diagram/controls.mjs'
import {render,verifyImage} from '../../wireVMTools/diagram/svg.mjs'

const {host:c}=runtime
const empty=()=>start(initial([]))
const plan=(s,text)=>shortcut(text,{...s.scene,ink:c.ink,pending:s.pending,focus:s.focus})
const act=(s,cmd)=>executeControl(c,()=>[],s,[],cmd,begin,serialize)
function say(s,text){
  const command=plan(s,text)
  assert.ok(command,text)
  const {session,calls}=act(s,command)
  const {scene}=session
  assert.deepEqual(scene.bars,[])
  assert.ok(calls.every(({type})=>type.startsWith('tool.draw-')&&type!=='tool.draw-bar'))
  verifyImage(c,scene,render(c,scene))
  return session
}
const labels=s=>nodes(s.scene).map(o=>o.label)
function paths(s){
  const names=new Map(nodes(s.scene).map(o=>[o.id,o.label]))
  return s.scene.objects.filter(o=>o.kind==='edge').map(o=>[names.get(o.start),names.get(o.end)])
}

test('diagram counts, polite requests and misspelled command words create connected shapes',()=>{
  for(const text of ['Could you please craete a small network of four nodes?', 'please build a simple diagram containing 4 boxes','Draw me a graph with 4 vertices.']){
    const s=say(empty(),text)
    assert.equal(labels(s).length,4)
    assert.equal(paths(s).length,3)
    assert.equal(new Set(paths(s).flat()).size,4)
    assert.equal(s.scene.layout.axis,'flow')
    assert.equal(s.back.length,1)
  }
})
test('a standalone collection stays unconnected and extends existing labels',()=>{
  let s=say(empty(),'Generate seven random shapes')
  assert.equal(s.scene.layout.axis,'grid')
  assert.equal(paths(s).length,0)
  assert.ok(nodes(s.scene).every(o=>o.colour!=='grey'))
  s=say(s,'add two nodes')
  assert.equal(new Set(labels(s)).size,9)
  assert.equal(new Set(nodes(s.scene).map(o=>o.x+','+o.y)).size,9)
  s=say(s,'connect the nodes in a ring')
  assert.equal(paths(s).length,9)
  assert.deepEqual(paths(s).at(-1),[labels(s).at(-1),labels(s)[0]])
})
test('compound node descriptions retain each shape, colour and quoted label',()=>{
  const s=say(empty(),'Sketch a network of three nodes, one is a blue diamond, one a teal star and the other is a square.')
  assert.deepEqual(nodes(s.scene).map(o=>[o.shape,o.colour]),[['diamond','blue'],['star','teal'],['square','grey']])
  const named=say(empty(),'Add a cloud named “Buy and Sell” and a red database called “Index, Inc.”')
  assert.deepEqual(labels(named),['Buy and Sell','Index, Inc.'])
  assert.deepEqual(nodes(named.scene).map(o=>o.shape),['cloud','database'])
  const linked=say(named,'link “Buy and Sell” to “Index, Inc.”')
  assert.deepEqual(paths(linked),[['Buy and Sell','Index, Inc.']])
  const repeated=say(empty(),'Insert a diamond with the labels "First, Inc." and "Pick and Pack".')
  assert.deepEqual(labels(repeated),['First, Inc.','Pick and Pack'])
  assert.ok(nodes(repeated.scene).every(o=>o.shape==='diamond'))
})
test('an explicit connection can start a board and reuse endpoints later',()=>{
  let s=say(empty(),'Link Poll to Count')
  s=say(s,'draw an arrow from count to Announce')
  assert.deepEqual(labels(s),['Poll','Count','Announce'])
  assert.deepEqual(paths(s),[['Poll','Count'],['Count','Announce']])
  s=say(s,'turn the second node into a circle')
  s=say(s,'make the circle purple')
  s=say(s,'change the label of the circle to Results')
  s=say(s,'move Announce below Results')
  assert.deepEqual(paths(s),[['Poll','Results'],['Results','Announce']])
  const [,middle,end]=nodes(s.scene)
  assert.equal(middle.colour,'purple')
  assert.equal(middle.shape,'circle')
  assert.ok(end.y>middle.y)
  assert.equal(end.x,middle.x)
})
test('a label typo can refer to the only node, never to an arbitrary one',()=>{
  let s=say(empty(),'Draw a square.')
  s=say(s,'Rename the lable to Loud')
  assert.deepEqual(labels(s),['Loud'])
  s=say(s,'Add a box named Quiet')
  assert.equal(plan(s,'Rename the lable to Archive').kind,'incomplete')
  assert.deepEqual(labels(s),['Loud','Quiet'])
})
test('whole graphs with more VM calls than one turn round trip through one undo',()=>{
  const original=say(empty(),'add a star named Source')
  const s=say(original,'Build a graph with eight teal ellipses and 10 edges in a ring')
  assert.equal(s.scene.layout.axis,'ring')
  assert.equal(s.back.length,2)
  assert.equal(paths(s).length,10)
  assert.equal(new Set(paths(s).map(e=>e.join('/'))).size,10)
  assert.ok(nodes(s.scene).slice(1).every(o=>o.shape==='ellipse'&&o.colour==='teal'))
  const reverted=say(s,'Undo the last edit')
  assert.deepEqual(reverted.scene.objects,original.scene.objects)
  assert.deepEqual(reverted.scene.layout,original.scene.layout)
  const restored=say(reverted,'Redo')
  assert.deepEqual(restored.scene.objects,s.scene.objects)
})
test('an error in a later VM batch cannot commit part of the graph',()=>{
  const s=say(empty(),'create a circle named Seed')
  const before=structuredClone(s.scene)
  const cmd=plan(s,'Draw a tree with seven blue diamonds')
  cmd.styles.at(-1).shape='unknown'
  assert.throws(()=>act(s,cmd),/shape/)
  assert.deepEqual(s.scene,before)
  assert.equal(s.back.length,1)
})
test('invalid counts, impossible edges and duplicates require clarification',()=>{
  for(const text of ['draw zero nodes','create 25 squares','add three nodes named A, B','draw two stars named Joy and joy','draw a graph with two nodes and four edges']){
    const cmd=plan(empty(),text)
    assert.equal(cmd?.kind,'incomplete',text)
    assert.throws(()=>act(empty(),cmd))
  }
})
test('arrangement commands are distinct from graph instructions and questions',()=>{
  let s=say(empty(),'Draw a tree with 6 nodes')
  assert.equal(s.scene.layout.axis,'tree')
  assert.deepEqual(paths(s).slice(0,2),[['Node 1','Node 2'],['Node 1','Node 3']])
  for(const [text,preset] of [['arrange all nodes in a circle','ring'],['grid layout','grid'],['layout: vertical','column'],['switch the layout to horizontal','row']]){
    s=say(s,text)
    assert.equal(s.scene.layout.axis,preset)
  }
  for(const text of ['Help with graphs','Why did you draw bars instead of nodes?','How do I draw a diagram?']){
    const cmd=plan(s,text)
    assert.equal(cmd.kind,'help')
    assert.equal(cmd.topic,'graph')
    assert.ok(guide(s.scene,text,cmd.topic).parts.some(p=>p.example&&plan(s,p.body)?.kind==='graph'))
    assert.deepEqual(say(s,text).scene,s.scene)
  }
  assert.equal(plan(s,'Help with charts').topic,'charts')
  for(const text of ['I enjoy drawing diagrams','What is a directed graph?','I work in a team of three','Draw a bar chart: Rain 9, Sun 12.'])
    assert.equal(plan(s,text),null,text)
})
test('quantities can refer to a previous shape or a desired total without deleting extras',()=>{
  let s=say(empty(),'Could we begin with a couple of violet hexagons on our canvas?')
  assert.equal(nodes(s.scene).length,2)
  s=say(s,'Now put four more of those, thanks.')
  assert.equal(nodes(s.scene).length,6)
  assert.ok(nodes(s.scene).every(o=>o.shape==='hexagon'))
  s=say(s,'Make it nine hexagons in total.')
  assert.equal(nodes(s.scene).length,9)
  assert.equal(plan(s,'Make it six hexagons in total').kind,'incomplete')
  assert.equal(act(s,plan(s,'How many hexagons do we have?')).response,'I count 9 hexagons.')
  s=say(s,'Actually, I would like half a dozen ovals too')
  assert.equal(nodes(s.scene).filter(o=>o.shape==='ellipse').length,6)
  assert.equal(nodes(s.scene).length,15)
})
test('pending links work in both directions and can be cancelled without losing an edit',()=>{
  let s=say(empty(),'Add two clouds named Start and End')
  const initialBoard=s.scene
  s=say(s,'Create a link to End')
  assert.equal(s.pending[0],'from')
  s=say(s,'From Start')
  assert.deepEqual(paths(s),[['Start','End']])
  assert.equal(s.pending,null)
  s=say(s,'Undo')
  assert.deepEqual(s.scene.objects,initialBoard.objects)
  s=say(s,'Add an edge from End')
  assert.equal(s.pending[0],'to')
  s=say(s,'Never mind')
  assert.equal(s.pending,null)
  assert.equal(s.back.length,1)
  assert.deepEqual(s.scene.objects,initialBoard.objects)
})
test('a relation can be a drawing instruction or a statement about existing nodes',()=>{
  let s=say(empty(),'Cart goes to Payment and then Payment routes to Receipt and Retry. Sketch it.')
  assert.deepEqual(paths(s),[['Cart','Payment'],['Payment','Receipt'],['Payment','Retry']])
  s=say(s,'Retry forwards the order back to Cart')
  assert.deepEqual(paths(s).at(-1),['Retry','Cart'])
  s=say(s,'Next, join Receipt back to Cart using a line')
  assert.deepEqual(paths(s).at(-1),['Receipt','Cart'])
  assert.equal(plan(s,'I send the order to Cart'),null)
  assert.equal(plan(s,'Retry forwards the order to an unknown customer'),null)
  assert.equal(plan(s,'Move Cart above the node named Elsewhere').kind,'incomplete')
})
test('corrections leave labels intact and repeated edits do not duplicate nodes',()=>{
  let s=say(empty(),'Please create a triangel named “Delviery”.')
  assert.equal(nodes(s.scene)[0].shape,'triangle')
  assert.deepEqual(labels(s),['Delviery'])
  s=say(s,'Make it a purple hexagon.')
  assert.equal(nodes(s.scene)[0].shape,'hexagon')
  assert.equal(nodes(s.scene)[0].colour,'purple')
  s=say(s,'I meant, rename Delviery to Delivery')
  const before=s.scene
  s=say(s,'Rename Delviery to Delivery')
  s=say(s,'Sorry, a hexagon called Delivery.')
  assert.deepEqual(s.scene,before)
  assert.deepEqual(labels(s),['Delivery'])
})
test('ordinary requests and profile statements do not become drawing commands',()=>{
  for(const text of ['I need a circle of friends.','I need a code.','I need a note from my manager.','I would like some time to think.','I also work with boxes.','We sold half a dozen cakes.','I don’t like bars.'])
    assert.equal(plan(empty(),text),null,text)
})
test('comma-separated paths, quoted names and compound sources keep their own endpoints',()=>{
  const s=say(empty(),'Sketch a process with the following stages: "Wet, Inc." and Dry → Mill, Mill → Screen, Mill → Sort.')
  assert.deepEqual(labels(s),['Wet, Inc.','Dry','Mill','Screen','Sort'])
  assert.deepEqual(paths(s),[['Wet, Inc.','Mill'],['Dry','Mill'],['Mill','Screen'],['Mill','Sort']])
  assert.equal(act(s,plan(s,'How many links are there?')).response,'4.')
})
test('plain named inventories leave connections to the user while explicit workflows connect them',()=>{
  const inventory=say(empty(),'Build a diagram with four circles named Acid, Base, Salt and Water.')
  assert.deepEqual(paths(inventory),[])
  const flow=say(empty(),'Build a workflow with four circles named Acid, Base, Salt and Water.')
  assert.deepEqual(paths(flow),[['Acid','Base'],['Base','Salt'],['Salt','Water']])
  assert.deepEqual(labels(flow),labels(inventory))
  const after=say(inventory,'Draw a cloud representing the Outside world.')
  assert.equal(labels(after).at(-1),'Outside world')
})
test('names in property requests override focus and attributes remain distinct',()=>{
  let s=say(empty(),'Create a rectangle for the Local store')
  s=say(s,'Create a second rectangle named Mirror')
  s=say(s,'Set the colour of Local store to cyan')
  s=say(s,"Change Mirror’s shape to an ellipse.")
  s=say(s,'Fill Local store with gold')
  const [store,mirror]=nodes(s.scene)
  assert.equal(store.colour,'cyan')
  assert.equal(store.background,'gold')
  assert.equal(store.shape,'rectangle')
  assert.equal(mirror.shape,'ellipse')
  assert.equal(mirror.colour,'grey')
  assert.equal(plan(s,'Set the shape of Unknown to a circle').kind,'incomplete')
})
test('named arrows can be created in one edit, referred to by endpoints, reversed and restored',()=>{
  let s=say(empty(),'Link Compiler to Runner with the caption "Build and run".')
  const arrow=()=>s.scene.objects.find(o=>o.kind==='edge')
  assert.deepEqual(labels(s),['Compiler','Runner'])
  assert.equal(arrow().label,'Build and run')
  assert.equal(s.back.length,1)
  s=say(s,'Join Compiler to Runner')
  assert.equal(paths(s).length,1)
  assert.equal(s.back.length,1)
  s=say(s,'Make the link from Compiler to Runner dashed')
  assert.equal(arrow().style,'dashed')
  s=say(s,'Label the link between Runner and Compiler as "Install"')
  assert.equal(arrow().label,'Install')
  s=say(s,'Flip the connection from Compiler to Runner')
  assert.deepEqual(paths(s),[['Runner','Compiler']])
  assert.equal(arrow().label,'Install')
  s=say(s,'Undo')
  assert.deepEqual(paths(s),[['Compiler','Runner']])
  s=say(s,'Create an edge from Runner to Compiler marked "Retry"')
  assert.deepEqual(s.scene.objects.filter(o=>o.kind==='edge').map(o=>o.label),['Install','Retry'])
  assert.equal(plan(s,'Delete the link between Compiler and Runner').kind,'incomplete')
})
test('a failed arrow label rolls back auto-created endpoints',()=>{
  const s=say(empty(),'Draw a diamond named Keep')
  const snapshot=structuredClone(s.scene)
  assert.throws(()=>say(s,'Join Start to Stop with the label Keep'),/Duplicate name/)
  assert.deepEqual(s.scene,snapshot)
})
test('text removal proposals request consent and expose all affected objects before adoption',()=>{
  const original=say(empty(),'Draw Rain → Stream → Ocean, Rain → Snow.')
  const snapshot=structuredClone(original.scene)
  for(const [text,operation,remaining] of [
    ['Erase the connection from Rain to Snow','delete',6],
    ['Remove the Stream node','delete',4],
    ['Empty our canvas','clear',0]
  ]){
    const cmd=plan(original,text)
    assert.equal(cmd.requiresConsent,true)
    assert.equal(cmd.kind,operation)
    const proposal=act(original,cmd)
    assert.equal(proposal.calls[0].type,'tool.draw-'+operation)
    assert.deepEqual(original.scene,snapshot)
    assert.equal(proposal.session.scene.objects.length,remaining)
    assert.deepEqual(say(proposal.session,'Undo that removal').scene.objects,snapshot.objects)
  }
  assert.equal(plan(original,'Delete the node').kind,'incomplete')
  assert.equal(plan(empty(),'Disconnect my account'),null)
  assert.equal(plan(empty(),'Clear my schedule'),null)
})

test('an unqualified collection clears the whole canvas with consent and a single undo',()=>{
  const s=say(empty(),'Draw a path: Clock -> Table -> Cup.')
  assert.equal(s.scene.objects.length,5)
  for(const text of ['Erase all the objects from my drawing.','Remove everything on this board.','Clear all elements.']){
    assert.deepEqual(plan(s,text),{kind:'clear',requiresConsent:true})
    const cleared=say(s,text)
    assert.equal(cleared.scene.objects.length,0)
    assert.deepEqual(labels(say(cleared,'Undo.')),labels(s))
  }
  for(const text of ['Remove every blue node.','Delete all arrows.','Delete all elements in red.','Remove all items from my shopping list.']){
    assert.notEqual(plan(s,text)?.kind,'clear')
  }
})

test('correcting case updates one unambiguous label',()=>{
  const s=say(empty(),'Create two boxes named "north" and "south".')
  assert.deepEqual(labels(say(s,'Rename label to North.')),['North','south'])
})

test('editing resolves each name against the live graph after dragging and changing focus',()=>{
  let s=empty()
  assert.equal(plan(s,'Make Check blue.').kind,'incomplete')
  s=say(s,'Draw a box Check')
  s=say(s,'Make Check blue.')
  s=say(s,'Make Check background red .')
  s=say(s,'Draw a diagram: Intake -> Check -> Release. Intake -> Hold -> Review.')
  const node=label=>nodes(s.scene).find(o=>o.label===label)
  for(const [name,x,y] of [['Intake',311,-218],['Release',660,-120],['Hold',963,260],['Release',681,-217]])
    s=act(s,{kind:'properties',target:node(name).id,fields:{x,y}}).session
  assert.equal(s.focus,node('Release').id)
  for(const [text,name,field,value] of [
    ['make Realse blue','Release','colour','blue'],
    ['make Revew green','Review','colour','green'],
    ['make Hold bigger','Hold','size','large']
  ]){
    const before=structuredClone(s.scene.objects)
    assert.equal(plan(s,text).target,node(name).id)
    s=say(s,text)
    assert.equal(node(name)[field],value)
    assert.deepEqual(s.scene.objects.filter(o=>o.id!==node(name).id),before.filter(o=>o.id!==node(name).id))
  }
  assert.equal(node('Check').background,'red')
  assert.equal(plan(s,'Delete Revew').kind,'incomplete')
  assert.equal(plan(s,'Make Missing blue').kind,'incomplete')
  s=say(s,'Add a node named Renew.')
  assert.equal(plan(s,'Make Revew green').kind,'incomplete')
  assert.equal(plan(s,'Make Review green').target,node('Review').id)
})
