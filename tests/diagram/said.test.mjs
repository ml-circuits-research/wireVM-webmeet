// The reply to an edit as a sentence about what changed (version 11 of execution).
import test from 'node:test'
import assert from 'node:assert/strict'
import {saidEdit,saidSeries,saidLinks,saidSketch,saidRow,saidThing,saidDrawing,saidCount,article} from '../../wireVMTools/diagram/said.mjs'
import {initial,add,edit} from '../../wireVMTools/diagram/scene.mjs'

const c={book:{scale:{small:1,medium:2,large:3}}}
const before=initial([['Kiln','grey'],['Glaze','grey'],['Depot','grey']])
const id=(scene,label)=>scene.objects.find(o=>o.label===label).id
const [linked]=add(before,'edge','',{start:id(before,'Kiln'),end:id(before,'Glaze')})
const change=(scene,label,fields)=>({...scene,objects:scene.objects.map(o=>o.label===label?{...o,...fields}:o)})

test('a new node, an arrow and a deletion are named by what is on the drawing',()=>{
  const [more]=add(before,'node','Shipping',{})
  assert.equal(saidEdit(c,'node',{name:'Shipping'},before,more),'I added “Shipping”.')
  assert.equal(saidEdit(c,'arrow',{from:id(before,'Kiln'),to:id(before,'Glaze')},before,linked),'I drew an arrow from “Kiln” to “Glaze”.')
  const gone={...linked,objects:linked.objects.filter(o=>o.label!=='Kiln'&&o.kind!=='edge')}
  assert.equal(saidEdit(c,'delete',{target:id(linked,'Kiln')},linked,gone),'I deleted “Kiln” and its arrow.')
  const edge=linked.objects.find(o=>o.kind==='edge')
  assert.equal(saidEdit(c,'delete',{target:edge.id},linked,{...linked,objects:linked.objects.filter(o=>o.kind!=='edge')}),'I deleted the arrow from “Kiln” to “Glaze”.')
})
test('a change of look, of size and of name says the new one',()=>{
  const target=id(before,'Kiln')
  assert.equal(saidEdit(c,'set',{target},before,change(before,'Kiln',{colour:'blue'})),'I made “Kiln” blue.')
  assert.equal(saidEdit(c,'set',{target},before,change(before,'Kiln',{shape:'circle'})),'I made “Kiln” a circle.')
  assert.equal(saidEdit(c,'scale',{target},change(before,'Kiln',{size:'medium'}),change(before,'Kiln',{size:'large'})),'I made “Kiln” bigger.')
  assert.equal(saidEdit(c,'rename',{target},before,change(before,'Kiln',{label:'Oven'})),'I renamed “Kiln” to “Oven”.')
  assert.equal(saidEdit(c,'set',{target},before,before),'I changed “Kiln”.')
})
test('a layout, a history step, a series, a connection of everything and a sketch',()=>{
  const members=before.objects.map(o=>o.id)
  assert.equal(saidEdit(c,'layout',{members,axis:'ring'},before,before),'I arranged the drawing as a ring.')
  assert.equal(saidEdit(c,'layout',{members:members.slice(0,2),axis:'row'},before,before),'I arranged 2 nodes as a row.')
  assert.equal(saidEdit(c,'undo',{},before,before),'I undid the last change.')
  assert.equal(saidSeries(['L1','L2','L3']),'I added 3 nodes, L1 to L3.')
  assert.equal(saidSeries(['L1']),'I added “L1”.')
  assert.equal(saidSeries(['L1'],{colour:'red'}),'I added “L1”, a red node.')
  assert.equal(saidSeries(['L1'],{colour:'orange',shape:'circle'}),'I added “L1”, an orange circle.')
  const [round]=add(before,'node','Circle',{shape:'circle'})
  assert.equal(saidEdit(c,'shape',{shape:'circle'},before,round),'I added “Circle”, a circle.')
  assert.equal(saidSeries(['L1','L2','L3'],{colour:'red',shape:'square'}),'I added 3 red squares, L1 to L3.')
  assert.equal(saidSeries(['L1']),'I added “L1”.')
  assert.equal(saidLinks(2,'row'),'I connected the nodes with 2 arrows, as a row.')
  assert.equal(saidSketch(['Dina —lit→ Lamp','Dina —lit on→ Pier']),'I drew Dina —lit→ Lamp and Dina —lit on→ Pier.')
})

test('from version 14 a question about the drawing is answered in sentences',()=>{
  const [more]=add(linked,'edge','',{start:id(linked,'Depot'),end:id(linked,'Glaze')})
  assert.equal(saidThing(more,more.objects.find(o=>o.label==='Kiln')),'“Kiln” is a medium, grey rounded box. It points to “Glaze”.')
  assert.equal(saidThing(more,more.objects.find(o=>o.label==='Glaze')),'“Glaze” is a medium, grey rounded box. “Kiln” and “Depot” point to it.')
  assert.equal(saidThing(before,before.objects.find(o=>o.label==='Depot')),'“Depot” is a medium, grey rounded box. It has no arrows.')
  assert.equal(saidThing(linked,linked.objects.find(o=>o.kind==='edge')),'The arrow runs from “Kiln” to “Glaze”.')
  assert.equal(saidDrawing(linked),'The drawing has 3 nodes: “Kiln”, “Glaze” and “Depot”. It has 1 arrow: “Kiln” → “Glaze”.')
  assert.equal(saidDrawing(before),'The drawing has 3 nodes: “Kiln”, “Glaze” and “Depot”. It has no arrows.')
  assert.equal(saidDrawing({...before,objects:[]}),'The drawing is empty.')
  assert.deepEqual([saidCount(6),saidCount(1),saidCount(0)],['There are 6.','There is 1.','There are none.'])
})

test('from version 14 a layout or a shape that opens with a vowel takes "an"',()=>{
  const later={...c,saidAnswers:true}
  assert.deepEqual([article('oval'),article('ring'),article('ellipse')],['an','a','an'])
  assert.equal(saidEdit(later,'layout',{axis:'oval'},before,before),'I arranged the drawing as an oval.')
  assert.equal(saidEdit(c,'layout',{axis:'oval'},before,before),'I arranged the drawing as a oval.')
  const round=change(before,'Kiln',{shape:'ellipse'})
  assert.equal(saidEdit(later,'set',{target:id(before,'Kiln')},before,round),'I made “Kiln” an ellipse.')
  const all={...before,objects:before.objects.map(o=>({...o,shape:'ellipse'}))}
  assert.equal(saidRow(later,'set',before,all,before.objects.map(o=>o.id)),'I gave all 3 nodes the shape of an ellipse.')
})
