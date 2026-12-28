// What the sketch reads from the clauses of a message, and the layout that fits a drawing.
import test from 'node:test'
import assert from 'node:assert/strict'
import {told as relate,fitting} from '../../wireVMTools/diagram/sketch.mjs'
import {requestScope} from '../../wireVMTools/diagram/parameters/scope.mjs'
import {groupsOf} from '../../wireVMTools/common/chunks.mjs'

const w=(id,type,...slots)=>({id,type,slots:slots.map(([k,v])=>[k,String(v).startsWith('→')?'ref':'str',String(v).replace(/^→/,'')])})
// The wires stand in the order of the text, and so do the words of each.
const told=(sentences,value)=>relate(requestScope(sentences.map(rows=>{
  rows.sourceOrder=rows.flatMap(row=>row.slots.filter(([k,kind])=>kind==='str'&&k!=='form').flatMap(([,,v])=>v.split(' ').map(value=>({value,wires:[row.id]}))))
  return rows
})).chunks,value)
// "I'm Sam, Leo's dad. I organize pickup at our primary school."
const sam=[[
  w('w1','syntax.nominal',['head','I']),
  w('w2','syntax.clause',['form','declarative'],['verb',"'m"],['subject','→w1'],['complement','→w7']),
  w('w3','syntax.nominal',['head','Sam']),
  w('w4','syntax.nominal',['head','Leo']),
  w('w5','syntax.relation',['marker',"'s"],['from','→w6'],['to','→w4']),
  w('w6','syntax.nominal',['head','dad']),
  w('w7','syntax.coordination',['conjunct','→w3'],['conjunct','→w6'])
],[
  w('w8','syntax.nominal',['head','I']),
  w('w9','syntax.clause',['form','declarative'],['verb','organize'],['subject','→w8'],['complement','→w10']),
  w('w10','syntax.nominal',['head','pickup']),
  w('w11','syntax.relation',['marker','at'],['from','→w9'],['to','→w12']),
  w('w12','syntax.nominal',['dependent','our'],['dependent','primary'],['head','school'])
]]
// "On Monday I saw my son waiting alone by the side gate while his friends traded football stickers."
const gate=[[
  w('w15','syntax.nominal',['head','I']),
  w('w16','syntax.clause',['form','declarative'],['verb','saw'],['subject','→w15']),
  w('w17','syntax.nominal',['dependent','my'],['head','son']),
  w('w18','syntax.clause',['form','nonfinite'],['verb','waiting'],['modifier','alone'],['subject','→w17']),
  w('w19','syntax.relation',['marker','by'],['from','→w18'],['to','→w20']),
  w('w20','syntax.nominal',['dependent','the'],['dependent','side'],['head','gate']),
  w('w23','syntax.relation',['marker','while'],['from','→w18'],['to','→w25']),
  w('w24','syntax.nominal',['dependent','his'],['head','friends']),
  w('w25','syntax.clause',['form','declarative'],['verb','traded'],['subject','→w24'],['complement','→w26']),
  w('w26','syntax.nominal',['dependent','football'],['head','stickers']),
  w('w27','syntax.relation',['from','→w16'],['to','→w18'])
]]
const show=r=>(r.from.speaker?'me':r.from.back?'back':r.from.label)+' '+r.label+' '+(r.to.speaker?'me':r.to.back?'back':r.to.label)

test('the speaker says who he is and what he does',()=>{
  const {named,relations}=told(sam,'I')
  assert.equal(named,'Sam')
  assert.deepEqual(relations.map(show),['me dad Leo','me organize Pickup','me organize at Primary school'])
})
test('a clause under a verb of seeing gives the one who is seen',()=>{
  assert.deepEqual(told(gate,'I').relations.map(show),['me saw Son'])
})
test('a subject is found by its head, by its phrase and by its name without the determiner',()=>{
  for(const value of ['son','my son','Son'])assert.deepEqual(told(gate,value).relations.map(show),['Son waiting by Side gate'])
  assert.deepEqual(told(gate,'his friends').relations.map(show),['Friends traded Football stickers'])
})
test('a clause of another subject, a command, a question and a denial are not drawn',()=>{
  assert.deepEqual(told(gate,'gate').relations,[])
  const order=[[w('a','syntax.clause',['form','imperative'],['verb','Add'],['complement','→b']),w('b','syntax.nominal',['head','Kiln'])]]
  assert.deepEqual(told(order,'Kiln').relations,[])
  const denial=[[w('a','syntax.nominal',['head','Lena']),w('b','syntax.clause',['form','declarative'],['negation',"n't"],['verb','cry'],['subject','→a'],['complement','→c']),w('c','syntax.nominal',['head','tears'])]]
  assert.deepEqual(told(denial,'Lena').relations,[])
})
test('a pronoun, a number and a word that names nothing are no node',()=>{
  const rows=[[w('a','syntax.nominal',['head','Theo']),
    w('b','syntax.clause',['form','declarative'],['verb','gave'],['subject','→a'],['complement','→c'],['complement','→d'],['complement','→e']),
    w('c','syntax.nominal',['dependent','each'],['head','one']),w('d','syntax.nominal',['dependent','a'],['head','name']),w('e','syntax.nominal',['head','14'])]]
  assert.deepEqual(told(rows,'Theo').relations.map(show),['Theo gave Name'])
  const he=[[w('a','syntax.nominal',['head','He']),w('b','syntax.clause',['form','declarative'],['verb','held'],['subject','→a'],['complement','→c']),w('c','syntax.nominal',['dependent','the'],['head','lid'])]]
  assert.deepEqual(told(he,'He').relations.map(show),['back held Lid'])
})
test('a phrase before the subject sets the scene and "it" as the thing acted on is no node',()=>{
  // "In August a seal found the ropes."
  const august=[[w('x0','syntax.relation',['marker','In'],['from','→x3'],['to','→x1']),w('x1','syntax.nominal',['head','August']),
    w('x2','syntax.nominal',['dependent','a'],['head','seal']),w('x3','syntax.clause',['form','declarative'],['verb','found'],['subject','→x2'],['complement','→x4']),
    w('x4','syntax.nominal',['dependent','the'],['head','ropes'])]]
  assert.deepEqual(told(august,'a seal').relations.map(show),['Seal found Ropes'])
  // "Grandma brought it on the bus."
  const bus=[[w('a','syntax.nominal',['head','Grandma']),w('b','syntax.clause',['form','declarative'],['verb','brought'],['subject','→a'],['complement','→c']),
    w('c','syntax.nominal',['head','it']),w('d','syntax.relation',['marker','on'],['from','→b'],['to','→e']),w('e','syntax.nominal',['dependent','the'],['head','bus'])]]
  assert.deepEqual(told(bus,'Grandma').relations.map(show),['Grandma brought on Bus'])
})
test('a nominal that ends in a name is the node of that name',()=>{
  const rows=[[w('a','syntax.nominal',['dependent','My'],['dependent','neighbour'],['head','Ines']),
    w('b','syntax.clause',['form','declarative'],['verb','held'],['subject','→a'],['complement','→c']),w('c','syntax.nominal',['dependent','the'],['dependent','old'],['head','lid']),
    w('d','syntax.nominal',['dependent','Old'],['head','Pell']),w('e','syntax.clause',['form','declarative'],['verb','thanked'],['subject','→d'],['complement','→f']),
    w('f','syntax.nominal',['dependent','her'],['dependent','daughter'],['head','Mila'])]]
  assert.deepEqual(told(rows,'My neighbour Ines').relations.map(show),['Ines held Old lid'])
  assert.deepEqual(told(rows,'Ines').relations.map(show),['Ines held Old lid'])
  assert.deepEqual(told(rows,'neighbour Ines').relations.map(show),['Ines held Old lid'])
  assert.deepEqual(told(rows,'neighbour').relations,[])
  assert.deepEqual(told(rows,'Old Pell').relations.map(show),['Old Pell thanked Mila'])
})
test('"I" and "we" are the same speaker',()=>{
  // "I am Petra. We keep sheep."
  const petra=[[w('w1','syntax.nominal',['head','I']),w('w2','syntax.clause',['form','declarative'],['verb','am'],['subject','→w1'],['complement','→w3']),w('w3','syntax.nominal',['head','Petra']),
    w('w6','syntax.nominal',['head','we']),w('w7','syntax.clause',['form','declarative'],['verb','keep'],['subject','→w6'],['complement','→w8']),w('w8','syntax.nominal',['head','sheep'])]]
  for(const value of ['I','we']){
    const {named,relations}=told(petra,value)
    assert.equal(named,'Petra')
    assert.deepEqual(relations.map(show),['me keep Sheep'])
  }
})
test('the layout that fits: a hub, a flow, a ring',()=>{
  const nodes=['a','b','c','d'].map(id=>({id})),e=(start,end)=>({start,end})
  assert.deepEqual(fitting(nodes,[e('a','b'),e('a','c'),e('a','d')]),{axis:'hub',first:'a'})
  assert.deepEqual(fitting(nodes,[e('a','b'),e('b','c'),e('c','d')]),{axis:'flow'})
  assert.deepEqual(fitting(nodes,[e('a','b'),e('b','c'),e('c','a')]),{axis:'ring'})
  assert.equal(fitting(nodes.slice(0,2),[e('a','b')]),undefined)
  assert.equal(fitting(nodes,[]),undefined)
})

// "Her daughter Mila fears the bees. Mila hid behind the door." as syntacticChunker may read it: the name is a nominal of its own.
test('a person and the name right after are one, also in the next sentence',()=>{
  const groups=(...list)=>{
    let i=0
    const sourceOrder=[],chunks=list.map(([id,text,rest])=>({id,text,...rest,parts:text.split(' ').map(value=>(sourceOrder.push({value,wires:[]}),i++))}))
    return groupsOf(Object.assign([],{chunks,sourceOrder}))
  }
  const mila=[
    groups(['k1','Her daughter',{kind:'nominal',verb:'k3',role:'subject'}],['k2','Mila',{kind:'nominal',verb:'k1',role:'subject'}],['k3','fears',{kind:'verb',form:'declarative'}],['k4','the bees',{kind:'nominal',verb:'k3',role:'complement'}]),
    groups(['k1','Mila',{kind:'nominal',verb:'k2',role:'subject'}],['k2','hid',{kind:'verb',form:'declarative'}],['k3','behind',{kind:'marker'}],['k4','the door',{kind:'nominal',verb:'k2',marker:'behind'}])
  ]
  const both=[{from:{label:'Mila'},to:{label:'Bees'},label:'fears'},{from:{label:'Mila'},to:{label:'Door'},label:'hid behind'}]
  assert.deepEqual(relate(mila,'Her daughter Mila').relations,both)
  assert.deepEqual(relate(mila,'Mila').relations,both)
  assert.deepEqual(relate(mila,'Her daughter').relations,both.slice(0,1))
  // A nominal after another that is no name of it stays apart: "the bees" of "the box the bees".
  const apart=[groups(['k1','The box',{kind:'nominal',verb:'k3',role:'subject'}],['k2','the lid',{kind:'nominal',verb:'k1'}],['k3','holds',{kind:'verb',form:'declarative'}],['k4','honey',{kind:'nominal',verb:'k3',role:'complement'}])]
  assert.deepEqual(relate(apart,'The box').relations,[{from:{label:'Box'},to:{label:'Honey'},label:'holds'}])
})
