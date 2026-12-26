// A series of nodes from one call of the node tool. Executor contract and the reading of the series: the calls
// in this file are fixtures and receive no policy credit.
import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {openModel} from '../../models/common/release.mjs'
import {policy} from '../../tools/simulation/arms.mjs'
import {request} from '../../wireVMTools/common/inference.mjs'
import {initial,start,nodes} from '../../wireVMTools/diagram/scene.mjs'
import {requestScope,parameters} from '../../wireVMTools/diagram/parameters/index.mjs'
import {wire,str,ref,atom} from '../../wireVMTools/common/wires.mjs'

const {runtime}=await openModel('wireVSS',{weights:false,observer:'typed'})
runtime.host.partialResults=true
runtime.host.parameterRules={series:true}
const active=await policy(runtime,'frozen')
after(()=>runtime.lib.close())
const c={ink:{red:1},cat:{style:{}},book:{shape:{circle:1},scale:{small:1}},parameterRules:{series:true}}
// One sentence: a verb, then nominals of one or more words, in the order of the text.
let verb='Add'
function said(...chunks){
  const rows=[wire('c','syntax.clause',atom('form','imperative'),str('verb',verb),ref('complement','n0'))],order=[[verb,'c']]
  for(const [i,chunk] of chunks.entries()){
    const words=[chunk].flat()
    rows.push(wire('n'+i,'syntax.nominal',...words.map((v,j)=>str(j===words.length-1?'head':'dependent',v))))
    for(const v of words)order.push([v,'n'+i])
  }
  rows.sourceOrder=order.map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
  return rows
}
const read=(hint,scene,...chunks)=>parameters(c,scene,'node',{name:hint},requestScope([said(...chunks)]))
const empty=initial([])
test('two names with the same stem and rising numbers are a series; names that follow one another are a list',()=>{
  assert.deepEqual(read('A1',empty,['5','nodes'],'labels','A1','A5').series,['A1','A2','A3','A4','A5'])
  assert.deepEqual(read('5 nodes',empty,['5','nodes'],'labels','A1','A5').series,['A1','A2','A3','A4','A5'])
  assert.deepEqual(read('Step 1',empty,['Step','1'],'through',['Step','4']).series,['Step 1','Step 2','Step 3','Step 4'])
  assert.equal(read('A1',empty,'A1','A2','A3').series,undefined)
  assert.equal(read('Gate 2',empty,['Gate','2'],'and',['Gate','5']).series,undefined)
  // "Add Stage 1 to Stage 3" is a series, "Connect Stage 1 to Stage 3" an arrow. So are two numbers side by side, a
  // name that is on the drawing, and a second pair of the same names.
  const stages=[['Stage','1'],'to',['Stage','3']]
  assert.deepEqual(read('Stage 1',empty,...stages).series,['Stage 1','Stage 2','Stage 3'])
  assert.equal(read('Stage 1',empty,['Stage','1'],'to',['Stage','2']).series,undefined)
  assert.equal(read('Stage 3',initial([['Stage 1','red']]),...stages).series,undefined)
  assert.equal(read('Stage 1',empty,...stages,['Stage','3'],'to',['Stage','5']).series,undefined)
  verb='Connect'
  assert.equal(read('Stage 1',empty,...stages).series,undefined)
  assert.deepEqual(read('N1',empty,'nodes','N1','to','N4').series,['N1','N2','N3','N4'])
  // The word for several nodes may come after the names; the word for one node says nothing of a series.
  assert.deepEqual(read('T10',empty,'T10','to','T13','as','nodes').series,['T10','T11','T12','T13'])
  assert.equal(read('T10',empty,'node','T10','to','T13').series,undefined)
  verb='Add'
})
test('a number of nodes without names is numbered on from the labels of the drawing; a number that differs is refused',()=>{
  assert.deepEqual(read('3 nodes',empty,['3','nodes']).series,['L1','L2','L3'])
  // The number may be said as a word.
  assert.deepEqual(read('four nodes',empty,['four','nodes']).series,['L1','L2','L3','L4'])
  assert.deepEqual(read('Nine boxes',empty,['Nine','boxes']).series,['L1','L2','L3','L4','L5','L6','L7','L8','L9'])
  assert.equal(read('Parser',empty,['two','nodes'],'Parser','Cache').series,undefined)
  assert.deepEqual(read('3 nodes',initial([['L1','red'],['L7','red'],['Lab','red']]),['3','nodes']).series,['L8','L9','L10'])
  assert.throws(()=>read('A1',empty,['4','nodes'],'labels','A1','A5'),/asks for 4 nodes and names 5/)
  assert.throws(()=>read('N1',empty,'nodes','N1','to','N90'),/at most 40/)
  // A number that ends a name and stands before "Box" is no number of boxes: "Box Truck 35, Box Truck 36".
  assert.equal(read('Box Truck 35',empty,['Box','Truck','35'],['Box','Truck','36']).series,undefined)
  // Names are given: the number is no series.
  assert.equal(read('Parser',empty,['3','nodes'],'Parser','Cache','Queue').series,undefined)
})
test('one call of the node tool makes every node of the series, and the reply says which',async()=>{
  const reading=[said(['10','nodes'])]
  let k=0
  const steps=[{type:'tool.draw-node',args:{name:'literal.10_20nodes'}}]
  const r=await request(active,start(initial([['Kiln','red']])),reading).predict({begin:()=>()=>steps[k++]??null})
  assert.equal(r.error,undefined)
  assert.deepEqual(nodes(r.session.scene).map(o=>o.label),['Kiln','L1','L2','L3','L4','L5','L6','L7','L8','L9','L10'])
  assert.match(r.response,/10 nodes, L1 to L10\./)
  assert.equal(r.receipts[0].resolution.reason,'a number of nodes without names')
})
test('a node asked for by the short id of a node of the drawing is that node; a label of that spelling is a new name',async()=>{
  runtime.host.reuseNodes=true
  runtime.host.parameterRules={series:true,lookup:true}
  const reuse=await policy(runtime,'frozen')
  const state=start(initial([['Kiln','red'],['Crating','red']]))
  const reading=[said('n2')]
  let k=0
  const steps=[{type:'tool.draw-node',args:{name:'literal.n2'}}]
  const r=await request(reuse,state,reading).predict({begin:()=>()=>steps[k++]??null})
  assert.equal(r.error,undefined)
  assert.deepEqual(nodes(r.session.scene).map(o=>o.label),['Kiln','Crating'])
  assert.match(r.response,/“Crating” is already on the drawing\./)
  // "n9" is no id here: the node is made.
  k=0
  const fresh=await request(reuse,state,[said('n9')]).predict({begin:()=>()=>[{type:'tool.draw-node',args:{name:'literal.n9'}}][k++]??null})
  assert.deepEqual(nodes(fresh.session.scene).map(o=>o.label),['Kiln','Crating','n9'])
})

// Owner, 26 December: "add 7 new random nodes" drew two nodes with these words as names.
const full={ink:{red:1,green:1},cat:{style:{}},book:{shape:{circle:'circle',square:'square',diamond:'diamond',node:'rounded'},scale:{small:1,medium:1}},parameterRules:{series:true}}
const ask=(hint,scene,...chunks)=>parameters(full,scene,'node',{name:hint},requestScope([said(...chunks)]))
test('a word for nodes or for a shape names nothing: the group says how many and how they look',()=>{
  for(const hint of ['7 new random nodes','random nodes','random','7'])
    assert.deepEqual(ask(hint,empty,['7','new','random','nodes']).series,['L1','L2','L3','L4','L5','L6','L7'],hint)
  assert.equal(ask('few',empty,['a','few','nodes']).series.length,3)
  assert.equal(ask('more nodes',empty,['three','more','nodes']).series.length,3)
  assert.equal(ask('dozen nodes',empty,['a','dozen','nodes']).series.length,12)
  assert.deepEqual(ask('3 red squares',empty,['3','red','squares']).look,{shape:'square',colour:'red'})
  assert.deepEqual(ask('green nodes',empty,['5','small','green','nodes']).look,{size:'small',colour:'green'})
  assert.deepEqual(ask('another node',empty,['another','node']).series,['L1'])
})
test('any other word is what the nodes are, and gives their names',()=>{
  assert.deepEqual(ask('payment nodes',empty,['3','payment','nodes']).series,['payment 1','payment 2','payment 3'])
  assert.deepEqual(ask('payment nodes',initial([['payment 1','grey'],['payment 2','grey']]),['2','payment','nodes']).series,['payment 3','payment 4'])
})
test('a name stays a name: written with capitals, one node with a word of its own, a number after the word',()=>{
  assert.equal(ask('Seven Circles',empty,['Seven','Circles']).series,undefined)
  assert.equal(ask('payment node',empty,['a','payment','node']).series,undefined)
  assert.equal(ask('node 5',empty,['node','5']).series,undefined)
  assert.equal(ask('Kiln',empty,['3','nodes'],'called','Kiln').series,undefined)
})
test('the same words pointed at twice give their nodes once',()=>{
  const context=requestScope([said(['7','new','random','nodes'])])
  assert.equal(parameters(full,empty,'node',{name:'7 new random nodes'},context).series.length,7)
  assert.throws(()=>parameters(full,empty,'node',{name:'random nodes'},context),/on the drawing already/)
})
test('a couple of small boxes: the quantity is a noun of its own, and the whole of it can be pointed at',()=>{
  const couple=()=>{
    const rows=[wire('c','syntax.clause',atom('form','imperative'),str('verb','Add'),ref('complement','q')),
      wire('q','syntax.nominal',str('dependent','a'),str('head','couple'),ref('modifier','of')),
      wire('of','syntax.phrase',str('marker','of'),ref('complement','n')),wire('n','syntax.nominal',str('dependent','small'),str('head','boxes'))]
    rows.sourceOrder=[['Add','c'],['a','q'],['couple','q'],['of','of'],['small','n'],['boxes','n']].map(([value,k],i)=>({value,first:i,last:i,wires:[k]}))
    return requestScope([rows])
  }
  for(const hint of ['couple of small boxes','small boxes','couple']){
    const a=parameters(full,empty,'node',{name:hint},couple())
    assert.deepEqual([a.series,a.look],[['L1','L2'],{size:'small'}],hint)
  }
})
test('a word for an arrow between the nodes and two names of one stem: the names are its ends, not a series',()=>{
  assert.deepEqual(ask('5 nodes',empty,['5','nodes'],'connect','N1','to','N3').series,['L1','L2','L3','L4','L5'])
  assert.deepEqual(ask('3 red nodes',empty,['3','red','nodes'],'N1','to','N3'),{name:'N1',series:['N1','N2','N3'],look:{colour:'red'}})
})
test('names come from the words right before the word for nodes; a number of them may stand after',()=>{
  assert.deepEqual(ask('two vendor boxes',empty,['maybe','two','vendor','boxes']).series,['vendor 1','vendor 2'])
  assert.deepEqual(ask('3 nodes',empty,['just','3','nodes']).series,['L1','L2','L3'])
  const pink=ask('2 bright pink squares',empty,['2','bright','red','squares']);assert.equal(pink.series,undefined)
  assert.deepEqual(ask('squares',empty,['2','bright','red','squares']).series,['L1','L2'])
  assert.deepEqual(ask('sensor nodes',empty,['sensor','nodes'],'4','of','them').series,['sensor 1','sensor 2','sensor 3','sensor 4'])
  assert.equal(ask('nodes',empty,['nodes'],'until','there','are','10').series,undefined)
  assert.equal(ask('CIRCLES',empty,['TWO','CIRCLES']).series.length,2)
})
test('a name that ends in a number and stands before the word for a node is a name, not as many nodes',()=>{
  assert.equal(ask('Color Sorter 63',empty,['Color','Sorter','63','node']).series,undefined)
  assert.equal(ask('Eyepiece 42',empty,['a','Eyepiece','42','box']).series,undefined)
  assert.deepEqual(ask('4 nodes',empty,['exactly','4','nodes']).series,['L1','L2','L3','L4'])
})
test('a look right after the group is said of all of them, a look of something else is not',()=>{
  const look=(hint,...after)=>ask(hint,empty,hint.split(' '),...after).look??{}
  assert.equal(look('three circles','in','red').colour,'red')
  assert.equal(look('two boxes','both','red').colour,'red')
  assert.equal(look('3 circles','and',['red','squares']).colour,undefined)
  assert.equal(look('4 nodes','red','and',['green','ones']).colour,undefined)
})
