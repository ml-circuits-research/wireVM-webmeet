import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {runtime} from '../common/fixture.mjs'
import {begin} from '../../wireVMTools/common/vm.mjs'
import {serialize} from '../../wireVMTools/common/wires.mjs'
import {start,initial,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {render,verifyImage} from '../../wireVMTools/diagram/svg.mjs'
import {shortcut} from '../../wireVMTools/diagram/guide.mjs'
import {diagramBrief} from '../../wireVMTools/diagram/brief.mjs'
import {executeControl} from '../../wireVMTools/diagram/controls.mjs'

const {host}=runtime
const apply=(s,command)=>executeControl(host,()=>[],s,[],command,begin,serialize)
function existing(){
  const board=initial([['Previous title','red'],['Clock','blue']])
  board.bars.push(['Old activity',14])
  return apply(start(board),{kind:'arrow',target:'obj1',to:'obj2'}).session
}
function review(s,text,expected){
  const prior=structuredClone(s.scene)
  const cmd=shortcut(text,{...s.scene,ink:host.ink,focus:s.focus,pending:s.pending})
  assert.equal(cmd?.kind,'graph',cmd?.reason??text)
  assert.equal(cmd.replace,true)
  assert.equal(cmd.requiresConsent,true)
  const proposal=apply(s,cmd)
  assert.equal(proposal.calls[0].type,'tool.draw-clear')
  assert.ok(proposal.calls.every(call=>call.type.startsWith('tool.draw-')&&call.type!=='tool.draw-bar'))
  // The UI can reject this proposal. Adopting it is the caller's decision.
  assert.deepEqual(s.scene,prior)
  const next=proposal.session
  assert.equal(next.back.length,s.back.length+1)
  assert.deepEqual(next.scene.bars,[])
  const objects=next.scene.objects,ns=nodes(next.scene)
  assert.equal(objects.some(o=>prior.objects.some(old=>old.id===o.id)),false)
  assert.equal(ns.length,expected.count)
  assert.deepEqual(ns.map(n=>n.label).sort(),expected.labels.slice().sort())
  assert.equal(new Set(ns.map(n=>n.x+','+n.y)).size,ns.length)
  assert.equal(next.scene.layout.axis,expected.layout)
  for(const node of ns){
    assert.equal(node.shape,expected.nodeShapes[node.label]??'rounded',node.label)
    assert.equal(node.colour,expected.colours[node.label]??'grey',node.label)
  }
  const name=id=>ns.find(n=>n.id===id).label
  const links=objects.filter(o=>o.kind==='edge').map(edge=>{
    const path=name(edge.start)+'>'+name(edge.end)
    assert.equal(edge.label,expected.edgeLabels[path]??'',path)
    return path
  })
  assert.deepEqual(links.sort(),expected.edges.slice().sort())
  assert.equal(ns.length+links.length,objects.length)
  const image=render(host,next.scene)
  verifyImage(host,next.scene,image)
  const reverted=apply(next,{kind:'undo'}).session
  assert.deepEqual(reverted.scene.objects,prior.objects)
  assert.deepEqual(reverted.scene.bars,prior.bars)
  assert.deepEqual(reverted.scene.layout,prior.layout)
  assert.equal(reverted.focus,s.focus)
  return next
}
const briefing=[
  'Please start a new diagram for the night bus.',
  'Clock connects to East Stop and West Stop.',
  'Both routes end at Garage.',
  'Use a purple circle for Clock. Make Garage a navy rectangle.',
  'Label the path from Clock to West Stop "after midnight".',
  'Show the stops as a tree.'
]
test('replacement starts from the empty scene and offers one undo even when labels overlap',()=>{
  review(existing(),briefing.join('\r\n'),{
    count:4,labels:['Clock','East Stop','West Stop','Garage'],layout:'tree',
    edges:['Clock>East Stop','Clock>West Stop','East Stop>Garage','West Stop>Garage'],
    edgeLabels:{'Clock>West Stop':'after midnight'},
    nodeShapes:{Clock:'circle',Garage:'rectangle'},colours:{Clock:'purple',Garage:'navy'}
  })
})
test('a failing setter after the proposed clear cannot publish a partial replacement',()=>{
  const s=existing(),prior=structuredClone(s.scene)
  const cmd=diagramBrief(briefing.join('\n'),s.scene)
  cmd.styles.at(-1).shape='mystery'
  assert.throws(()=>apply(s,cmd),/shape/)
  assert.deepEqual(s.scene,prior)
  assert.equal(s.back.length,1)
  cmd.requiresConsent=false
  assert.throws(()=>apply(s,cmd),/replacement/)
})
test('declared shapes and quoted names are resolved against the new drawing only',()=>{
  review(existing(),[
    'Set up a fresh network diagram.',
    'Add a teal rectangle called “Rivers, Inc.”.',
    'Create two circles named Drafting and Survey.',
    'Link “Rivers, Inc.” to Drafting and Survey.',
    'Use a tree layout.'
  ].join('\n'),{
    count:3,labels:['Rivers, Inc.','Drafting','Survey'],layout:'tree',
    edges:['Rivers, Inc.>Drafting','Rivers, Inc.>Survey'],edgeLabels:{},
    nodeShapes:{'Rivers, Inc.':'rectangle',Drafting:'circle',Survey:'circle'},colours:{'Rivers, Inc.':'teal'}
  })
})
test('uncertain directions, conflicting styles, unknown references and mixed operations stop before clearing',()=>{
  const s=existing()
  for(const invalid of [
    ['Begin with Clock.','Connect it to something.'],
    ['Clock goes to Stop.','Make Stop red.','Make Stop blue.'],
    ['Clock goes to Stop.','Make Ghost a blue circle.'],
    ['Clock goes to Stop.','Label the arrow from Stop to Clock "late".'],
    ['Clock goes to Stop.','Replace my profile too.'],
    ['Clock goes to East and West.','It goes to Garage.'],
    ['Clock goes to Clock.'],
    ['Clock goes to Stop.','Use a ring layout.','Use a tree layout.'],
    ['Clock goes to Stop.','Use a grid or tree layout.'],
    ['Clock goes to Stop.','Add a diamond named Alone.'],
    ['These are notes to discuss.']
  ]){
    const cmd=diagramBrief([briefing[0],...invalid].join('\n'),s.scene)
    assert.equal(cmd?.kind,'incomplete',invalid.join(' '))
    assert.equal(cmd.requiresConsent,undefined)
    assert.throws(()=>apply(s,cmd))
  }
})
test('ordinary flow descriptions and unrelated conversations are left to their own tools',()=>{
  for(const text of [
    'A -> B\nB -> C','Draw a flow from A to B.','How do I start a new diagram?\nI need help.',
    'I enjoy starting fresh.\nMy team likes diagrams.','Start a new job.\nMake time for hobbies.',
    'My old diagram looked fine.\nI want to keep it.','Add two boxes.\nConnect them.',
    'Draw a map of New York.\nQueens leads to Manhattan.',
    'Draw a diagram for new clients.\nStart leads to Finish.'
  ])assert.equal(diagramBrief(text),null,text)
})

// The demo is a separate repository. Its authored examples are not a runtime
// dependency, and a standalone checkout keeps the independent tests above.
const examples=new URL('../../../nlu-demo/benchmarks/webmeet/stories/diagram.jsonl',import.meta.url)
test('all available demo briefs pass through the real VM on a populated board',{skip:!existsSync(examples)},()=>{
  const rows=readFileSync(examples,'utf8').trim().split('\n').map(line=>JSON.parse(line))
  assert.ok(rows.length>=70)
  assert.equal(new Set(rows.map(row=>row.id)).size,rows.length)
  const s=existing()
  for(const {id,say,expected} of rows){
    assert.ok([5,6].includes(say.split('\n').length),id)
    try{review(s,say,expected)}catch(error){error.message=id+' — '+error.message;throw error}
  }
})
